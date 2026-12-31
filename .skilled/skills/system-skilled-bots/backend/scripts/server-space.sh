#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: SERVER SPACE
# ───────────────────────────────────────────────────────────────
# Keeps a Linux server from filling up unnoticed. It measures the
# disk that holds Docker data and the disk that holds the bot data,
# warns before either runs low, and can set a limit on the Docker
# build cache. It never cleans anything by itself and never restarts
# Docker, because a wrong guess loses work and a restart stops runs.
#
# Usage: server-space.sh setup [--server-gb <n>|default] [--bots-gb <n>|default] [--cache-gb <n>] [--bots-path <dir>]
#        server-space.sh check [--short]
#        server-space.sh show
#
# Exit Codes:
#   0 - Done or enough free space
#   1 - Wrong use or not root
#   3 - A disk is low
#   4 - A refusal or a fault

set -euo pipefail

# Tests put a folder in front of every fixed path, like the vault script.
readonly ROOT="${SERVER_SPACE_TEST_ROOT:-}"
readonly CONF="${ROOT}/etc/server-space.conf"
readonly VAULT_CONF="${ROOT}/etc/server-vault.conf"
readonly SBIN="${ROOT}/usr/local/sbin"
readonly DAEMON_FILE="${ROOT}/etc/docker/daemon.json"
readonly KB_PER_GB=$((1024 * 1024))

STORED_SERVER_GB=""
STORED_BOTS_GB=""
STORED_BOTS_PATH=""
VAULT_PLACE=""
CANDIDATE=""
SELF_PART=""
CONF_PART=""
BACKUP_PART=""
CACHE_CHANGED=0
DAEMON_EXISTED=0
HAS_BOTS=0
BOTS_NOTE=""
MEAS_FS=""
MEAS_SIZE_KB=0
MEAS_FREE_KB=0
SERVER_FS=""
SERVER_SIZE_KB=0
SERVER_FREE_KB=0
SERVER_LIMIT_KB=0
BOTS_SIZE_KB=0
BOTS_FREE_KB=0
BOTS_LIMIT_KB=0

say() { printf 'server-space: %s\n' "$1" >&2; }
refuse() { say "$1"; exit 4; }
wrong_use() {
    say "$1"
    printf 'Usage: server-space setup [--server-gb <n>|default] [--bots-gb <n>|default] [--cache-gb <n>] [--bots-path <dir>]\n' >&2
    printf '       server-space check [--short]\n' >&2
    printf '       server-space show\n' >&2
    exit 1
}

# A settings file may name a path that a test already put under its root,
# so the root is not doubled.
prefixed_path() {
    local path="$1"
    if [[ -n "$ROOT" && ( "$path" == "$ROOT" || "$path" == "$ROOT"/* ) ]]; then
        printf '%s' "$path"
    else
        printf '%s%s' "$ROOT" "$path"
    fi
}

# The settings are read line by line and never executed.
load_space_conf() {
    local line="" value=""
    STORED_SERVER_GB=""
    STORED_BOTS_GB=""
    STORED_BOTS_PATH=""
    [[ -f "$CONF" ]] || return 0
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            SERVER_FREE_GB=*)
                value="${line#*=}"
                if [[ "$value" =~ ^[0-9]+$ && ${#value} -le 9 ]]; then STORED_SERVER_GB="$value"; fi
                ;;
            BOTS_FREE_GB=*)
                value="${line#*=}"
                if [[ "$value" =~ ^[0-9]+$ && ${#value} -le 9 ]]; then STORED_BOTS_GB="$value"; fi
                ;;
            BOTS_PATH=*)
                value="${line#*=}"
                if [[ "$value" == /* && ! "$value" =~ [[:cntrl:]] ]]; then STORED_BOTS_PATH="$value"; fi
                ;;
        esac
    done <"$CONF"
}

load_vault_place() {
    local line="" value=""
    VAULT_PLACE=""
    [[ -f "$VAULT_CONF" ]] || return 0
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            MOUNT_POINT=*)
                value="${line#*=}"
                if [[ "$value" == /* && ! "$value" =~ [[:cntrl:]] ]]; then VAULT_PLACE="$value"; fi
                ;;
        esac
    done <"$VAULT_CONF"
}

valid_gb() {
    local value="$1" number=0
    [[ "$value" =~ ^[0-9]+$ ]] || return 1
    (( ${#value} <= 18 )) || return 1
    number=$((10#$value))
    (( number >= 1 && number <= 99999 ))
}

normalised_gb() { printf '%d' "$((10#$1))"; }

# A Docker or a disk that hangs must not hold the one who asks.
limited() {
    if command -v timeout >/dev/null 2>&1; then timeout -k 2 8 "$@"; else "$@"; fi
}

docker_root_dir() {
    local out="" dir=""
    if command -v docker >/dev/null 2>&1; then
        out="$(limited docker info --format '{{.DockerRootDir}}' 2>/dev/null || true)"
        dir="$(printf '%s\n' "$out" | awk 'NR == 1 { print $0 }')"
        dir="${dir%$'\r'}"
        while [[ "$dir" == ' '* ]]; do dir="${dir# }"; done
        while [[ "$dir" == *' ' ]]; do dir="${dir% }"; done
    fi
    # A silent Docker can still keep its data on a disk of its own, and the
    # free space of another disk would say nothing about that one.
    if [[ "$dir" != /* && -f "$DAEMON_FILE" ]]; then
        dir="$(grep -oE '"data-root"[[:space:]]*:[[:space:]]*"[^"]*"' "$DAEMON_FILE" 2>/dev/null | sed -n '1s/.*"\([^"]*\)"$/\1/p' || true)"
    fi
    if [[ "$dir" != /* ]]; then
        dir="/var/lib/docker"
        if [[ ! -d "$(prefixed_path "$dir")" ]]; then dir="/"; fi
    fi
    printf '%s' "$dir"
}

# A failed measurement is a fault, never a guess at the free space.
measure_disk() {
    local path="$1" out="" line="" fs_name="" total="" free=""
    if ! out="$(limited df -Pk "$(prefixed_path "$path")" 2>/dev/null)"; then
        say "df cannot read ${path}"
        return 4
    fi
    line="$(printf '%s\n' "$out" | awk 'NR == 2 { print $1, $2, $4; exit }')"
    if [[ -z "$line" ]]; then
        say "df cannot read ${path}"
        return 4
    fi
    read -r fs_name total free <<<"$line"
    if [[ ! "$total" =~ ^[0-9]+$ || ! "$free" =~ ^[0-9]+$ ]]; then
        say "df cannot read ${path}"
        return 4
    fi
    MEAS_FS="$fs_name"
    MEAS_SIZE_KB=$((10#$total))
    MEAS_FREE_KB=$((10#$free))
    return 0
}

# Without a stored limit, 15 percent of the disk itself fits each size.
limit_for() {
    local stored="$1" size_kb="$2"
    if [[ "$stored" =~ ^[0-9]+$ && ${#stored} -le 9 ]]; then
        printf '%s' "$((10#$stored * KB_PER_GB))"
    else
        printf '%s' "$((size_kb * 15 / 100))"
    fi
}

collect_disks() {
    local docker_dir="" bots_path=""
    HAS_BOTS=0
    BOTS_NOTE=""
    load_space_conf
    docker_dir="$(docker_root_dir)"
    if ! measure_disk "$docker_dir"; then return 4; fi
    SERVER_FS="$MEAS_FS"
    SERVER_SIZE_KB="$MEAS_SIZE_KB"
    SERVER_FREE_KB="$MEAS_FREE_KB"
    SERVER_LIMIT_KB="$(limit_for "$STORED_SERVER_GB" "$SERVER_SIZE_KB")"

    if [[ -n "$STORED_BOTS_PATH" ]]; then
        bots_path="$STORED_BOTS_PATH"
    elif [[ -f "$VAULT_CONF" ]]; then
        load_vault_place
        if [[ -n "$VAULT_PLACE" ]]; then
            if mountpoint -q "$(prefixed_path "$VAULT_PLACE")" 2>/dev/null; then
                bots_path="$VAULT_PLACE"
            else
                # Below a locked vault the place is an empty folder on the server disk.
                BOTS_NOTE="bots: not measured, ${VAULT_PLACE} is not mounted"
            fi
        else
            BOTS_NOTE="bots: not measured, the vault place is not mounted"
        fi
    fi
    [[ -n "$bots_path" ]] || return 0
    if ! measure_disk "$bots_path"; then return 4; fi
    # One file system is one disk, however many folders stand on it. It then
    # carries both limits, so a stored limit of the bot data counts when higher.
    if [[ "$MEAS_FS" == "$SERVER_FS" ]]; then
        if [[ -n "$STORED_BOTS_GB" ]]; then
            BOTS_LIMIT_KB="$(limit_for "$STORED_BOTS_GB" "$SERVER_SIZE_KB")"
            if (( BOTS_LIMIT_KB > SERVER_LIMIT_KB )); then SERVER_LIMIT_KB="$BOTS_LIMIT_KB"; fi
        fi
        return 0
    fi
    HAS_BOTS=1
    BOTS_SIZE_KB="$MEAS_SIZE_KB"
    BOTS_FREE_KB="$MEAS_FREE_KB"
    BOTS_LIMIT_KB="$(limit_for "$STORED_BOTS_GB" "$BOTS_SIZE_KB")"
    return 0
}

any_low() {
    if (( SERVER_FREE_KB < SERVER_LIMIT_KB )); then return 0; fi
    if (( HAS_BOTS == 1 && BOTS_FREE_KB < BOTS_LIMIT_KB )); then return 0; fi
    return 1
}

print_disk_line() {
    local name="$1" free_kb="$2" size_kb="$3" limit_kb="$4" state="ok"
    if (( free_kb < limit_kb )); then state="low"; fi
    printf '%s: %s GB free of %s GB, limit %s GB, %s\n' \
        "$name" "$((free_kb / KB_PER_GB))" "$((size_kb / KB_PER_GB))" "$((limit_kb / KB_PER_GB))" "$state"
}

do_check() {
    local short="$1" word="ok"
    if ! collect_disks; then return 4; fi
    if any_low; then word="low"; fi
    if [[ "$short" == "1" ]]; then
        printf '%s server %s %s' "$word" "$((SERVER_FREE_KB / KB_PER_GB))" "$((SERVER_LIMIT_KB / KB_PER_GB))"
        if (( HAS_BOTS == 1 )); then
            printf ' bots %s %s' "$((BOTS_FREE_KB / KB_PER_GB))" "$((BOTS_LIMIT_KB / KB_PER_GB))"
        fi
        printf '\n'
        if [[ "$word" == "low" ]]; then return 3; fi
        return 0
    fi
    print_disk_line "server" "$SERVER_FREE_KB" "$SERVER_SIZE_KB" "$SERVER_LIMIT_KB"
    if (( HAS_BOTS == 1 )); then
        print_disk_line "bots" "$BOTS_FREE_KB" "$BOTS_SIZE_KB" "$BOTS_LIMIT_KB"
    elif [[ -n "$BOTS_NOTE" ]]; then
        printf '%s\n' "$BOTS_NOTE"
    fi
    if [[ "$word" == "low" ]]; then
        printf 'Space is low. Run server-space show for what can be cleaned.\n'
        return 3
    fi
    return 0
}

print_cache_block() {
    printf '{\n  "builder": {\n    "gc": {\n      "enabled": true,\n      "defaultKeepStorage": "%sGB"\n    }\n  }\n}\n' "$1"
}

cache_limit() {
    local value=""
    if [[ ! -f "$DAEMON_FILE" ]] || ! grep -qi '"builder"' "$DAEMON_FILE" 2>/dev/null; then
        printf 'no limit'
        return 0
    fi
    # The names below build on each other, so a plain text search would guess.
    if ! command -v python3 >/dev/null 2>&1; then
        printf 'unknown without python3, read builder in /etc/docker/daemon.json'
        return 0
    fi
    value="$(python3 - "$DAEMON_FILE" 2>/dev/null <<'PY' || true
import json
import sys

with open(sys.argv[1], encoding="utf-8") as handle:
    data = json.load(handle)
builder = data.get("builder") if isinstance(data, dict) else None
gc = builder.get("gc") if isinstance(builder, dict) else None
if isinstance(gc, dict) and gc.get("enabled") is not False:
    # Docker matches these names without regard to case. A policy or a rule on
    # free space decides on its own, so no single number is the limit then.
    rules = {key.lower(): rule for key, rule in gc.items() if rule}
    value = rules.get("defaultmaxusedspace")
    if "policy" in rules or ("defaultminfreespace" in rules and not value):
        value = "set by your own cache rules in daemon.json"
    print(value or rules.get("defaultreservedspace") or rules.get("defaultkeepstorage") or "")
PY
)"
    printf '%s' "${value:-no limit}"
}

do_show() {
    local out=""
    if ! collect_disks; then return 4; fi
    print_disk_line "server" "$SERVER_FREE_KB" "$SERVER_SIZE_KB" "$SERVER_LIMIT_KB"
    if (( HAS_BOTS == 1 )); then
        print_disk_line "bots" "$BOTS_FREE_KB" "$BOTS_SIZE_KB" "$BOTS_LIMIT_KB"
    elif [[ -n "$BOTS_NOTE" ]]; then
        printf '%s\n' "$BOTS_NOTE"
    fi
    printf 'docker system df:\n'
    if out="$(docker system df 2>/dev/null)"; then
        if [[ -n "$out" ]]; then printf '%s\n' "$out"; fi
    else
        printf 'Docker out of reach, docker system df was not printed.\n'
    fi
    printf 'cache limit: %s\n' "$(cache_limit)"
    printf 'What can be cleaned (nothing is cleaned here):\n'
    printf 'build cache: docker builder prune\n'
    printf 'images that no tag names: docker image prune\n'
    printf 'finished agent jobs: bots cloud list, then bots cloud remove <job>\n'
    printf 'kept bot copies: bots host trees\n'
    return 0
}

# Everything a setup writes is made whole beside its place first. A full disk
# then stops the setup before anything changed, and a running check never
# meets half a program.
stage_setup() {
    local self="${BASH_SOURCE[0]}" kept="${DAEMON_FILE}.before-server-space"
    mkdir -p "$SBIN" "$(dirname "$CONF")" || return 1
    if [[ ! "$self" -ef "${SBIN}/server-space" ]]; then
        SELF_PART="$(mktemp "${SBIN}/.server-space.XXXXXX")" || return 1
        install -m 755 "$self" "$SELF_PART" || return 1
    fi
    CONF_PART="$(mktemp "${CONF}.XXXXXX")" || return 1
    printf 'SERVER_FREE_GB=%s\nBOTS_FREE_GB=%s\nBOTS_PATH=%s\n' "$1" "$2" "$3" >"$CONF_PART" || return 1
    chmod 644 "$CONF_PART" || return 1
    if (( CACHE_CHANGED == 1 && DAEMON_EXISTED == 1 )) && [[ ! -e "$kept" && ! -L "$kept" ]]; then
        BACKUP_PART="$(mktemp "${kept}.XXXXXX")" || return 1
        cp -p "$DAEMON_FILE" "$BACKUP_PART" || return 1
    fi
}

# The Docker settings go first. When they cannot take their place, nothing
# else has changed yet and the copy of the old file goes away again.
commit_setup() {
    local kept="${DAEMON_FILE}.before-server-space"
    if [[ -n "$BACKUP_PART" ]]; then mv "$BACKUP_PART" "$kept" || refuse "the old daemon.json cannot be kept, nothing changed"; fi
    if (( CACHE_CHANGED == 1 )) && ! mv "$CANDIDATE" "$DAEMON_FILE"; then
        if [[ -n "$BACKUP_PART" ]]; then rm -f "$kept"; fi
        refuse "the new daemon.json cannot take its place, nothing changed"
    fi
    if [[ -n "$SELF_PART" ]]; then mv "$SELF_PART" "${SBIN}/server-space"; fi
    mv "$CONF_PART" "$CONF"
}

# The candidate stands beside daemon.json so the later move stays on one
# file system, and it is checked before anything takes its place.
prepare_cache() {
    local cache_gb="$1" daemon_dir="" rc=0
    CACHE_CHANGED=0
    DAEMON_EXISTED=0
    daemon_dir="$(dirname "$DAEMON_FILE")"
    mkdir -p "$daemon_dir"
    if [[ -L "$DAEMON_FILE" ]]; then
        refuse "daemon.json is a symlink, nothing changed"
    fi
    if [[ -e "$DAEMON_FILE" ]]; then DAEMON_EXISTED=1; fi
    CANDIDATE="$(mktemp "${daemon_dir}/.daemon.json.XXXXXX" 2>/dev/null || true)"
    if [[ -z "$CANDIDATE" ]]; then
        refuse "the new Docker settings cannot be written beside daemon.json, nothing changed"
    fi
    if ! command -v python3 >/dev/null 2>&1; then
        if [[ -e "$DAEMON_FILE" ]]; then
            print_cache_block "$cache_gb"
            refuse "python3 is missing, add this block to daemon.json by hand, nothing changed"
        fi
        print_cache_block "$cache_gb" >"$CANDIDATE"
        chmod 644 "$CANDIDATE"
        if command -v dockerd >/dev/null 2>&1; then
            if ! dockerd --validate --config-file "$CANDIDATE" >/dev/null 2>&1; then
                rm -f "$CANDIDATE"
                CANDIDATE=""
                refuse "dockerd refused the new daemon.json, nothing changed"
            fi
        fi
        CACHE_CHANGED=1
        return 0
    fi
    rc=0
    python3 - "$DAEMON_FILE" "$CANDIDATE" "$cache_gb" <<'PY' || rc=$?
import copy
import json
import os
import sys

src, dst, gb = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    with open(src, encoding="utf-8") as handle:
        data = json.load(handle)
except FileNotFoundError:
    data = {}
except Exception as exc:
    print("daemon.json cannot be read as JSON: %s" % exc, file=sys.stderr)
    sys.exit(1)
if not isinstance(data, dict):
    print("daemon.json is not a JSON object", file=sys.stderr)
    sys.exit(1)
before = copy.deepcopy(data)
builder = data.get("builder", {})
if not isinstance(builder, dict):
    print("the builder setting is not an object", file=sys.stderr)
    sys.exit(1)
gc = builder.get("gc", {})
if not isinstance(gc, dict):
    print("the builder.gc setting is not an object", file=sys.stderr)
    sys.exit(1)
# Docker reads the limit below as the space it may always keep. Next to any of
# these rules it no longer caps the cache, so the owner of the rules decides.
own = sorted(key for key in gc if key.lower() in ("policy", "defaultreservedspace", "defaultmaxusedspace", "defaultminfreespace"))
if own:
    print("daemon.json has cache rules of its own (%s), change those by hand" % ", ".join(own), file=sys.stderr)
    sys.exit(1)
# Docker reads these names in any case, so an old spelling must not stay beside the new one.
for key in [key for key in gc if key.lower() in ("enabled", "defaultkeepstorage")]:
    del gc[key]
gc["enabled"] = True
gc["defaultKeepStorage"] = "%dGB" % int(gb)
builder["gc"] = gc
data["builder"] = builder
try:
    with open(dst, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2)
        handle.write("\n")
    # The settings can hold a proxy password, so a closed file stays closed.
    os.chmod(dst, os.stat(src).st_mode & 0o777 if os.path.exists(src) else 0o644)
except Exception as exc:
    print("the new daemon.json cannot be written: %s" % exc, file=sys.stderr)
    sys.exit(1)
sys.exit(0 if data != before else 10)
PY
    if (( rc == 10 )); then
        rm -f "$CANDIDATE"
        CANDIDATE=""
        CACHE_CHANGED=0
        return 0
    fi
    if (( rc != 0 )); then
        rm -f "$CANDIDATE"
        CANDIDATE=""
        refuse "daemon.json cannot be updated safely, nothing changed"
    fi
    if ! dockerd --validate --config-file "$CANDIDATE" >/dev/null 2>&1; then
        rm -f "$CANDIDATE"
        CANDIDATE=""
        refuse "dockerd refused the new daemon.json, nothing changed"
    fi
    CACHE_CHANGED=1
    return 0
}

do_setup() {
    local server_gb="" server_set=0 bots_gb="" bots_set=0 cache_gb="" cache_set=0
    local bots_path_opt="" bots_path_set=0 new_server="" new_bots="" new_path=""
    while (( $# > 0 )); do
        case "$1" in
            --server-gb)
                (( $# > 1 )) || wrong_use "--server-gb needs a value"
                if [[ "$2" == "default" ]]; then
                    server_gb="default"
                elif valid_gb "$2"; then
                    server_gb="$(normalised_gb "$2")"
                else
                    wrong_use "--server-gb takes whole gigabytes from 1 to 99999, or default"
                fi
                server_set=1
                ;;
            --bots-gb)
                (( $# > 1 )) || wrong_use "--bots-gb needs a value"
                if [[ "$2" == "default" ]]; then
                    bots_gb="default"
                elif valid_gb "$2"; then
                    bots_gb="$(normalised_gb "$2")"
                else
                    wrong_use "--bots-gb takes whole gigabytes from 1 to 99999, or default"
                fi
                bots_set=1
                ;;
            --cache-gb)
                (( $# > 1 )) || wrong_use "--cache-gb needs a value"
                if valid_gb "$2"; then
                    cache_gb="$(normalised_gb "$2")"
                else
                    wrong_use "--cache-gb takes whole gigabytes from 1 to 99999"
                fi
                cache_set=1
                ;;
            --bots-path)
                (( $# > 1 )) || wrong_use "--bots-path needs a value"
                if [[ "$2" == /* && ! "$2" =~ [[:cntrl:]] ]]; then
                    bots_path_opt="$2"
                else
                    wrong_use "--bots-path takes an absolute path without control signs"
                fi
                bots_path_set=1
                ;;
            *) wrong_use "unknown option $1" ;;
        esac
        shift 2
    done
    if [[ -z "$ROOT" && "$(id -u)" != "0" ]]; then
        say "run this with sudo"
        exit 1
    fi
    load_space_conf
    new_server="$STORED_SERVER_GB"
    new_bots="$STORED_BOTS_GB"
    new_path="$STORED_BOTS_PATH"
    if (( server_set == 1 )); then
        if [[ "$server_gb" == "default" ]]; then new_server=""; else new_server="$server_gb"; fi
    fi
    if (( bots_set == 1 )); then
        if [[ "$bots_gb" == "default" ]]; then new_bots=""; else new_bots="$bots_gb"; fi
    fi
    if (( bots_path_set == 1 )); then new_path="$bots_path_opt"; fi
    # Every value stands checked before the cache candidate is made, so a
    # refusal below still leaves the installed files and settings alone.
    if (( cache_set == 1 )); then
        prepare_cache "$cache_gb"
    fi
    if ! stage_setup "$new_server" "$new_bots" "$new_path"; then
        refuse "the new files cannot be written, nothing changed"
    fi
    commit_setup
    if (( cache_set == 1 )); then
        if (( CACHE_CHANGED == 1 )); then
            printf 'The Docker settings changed, so Docker must restart for the new cache limit:\n'
            printf 'sudo systemctl restart docker\n'
            printf 'That restarts every container, look for running jobs first.\n'
        else
            printf 'daemon.json unchanged: nothing changed, Docker does not need a restart.\n'
        fi
    fi
    return 0
}

main() {
    local verb="${1:-}" short=0
    (( $# > 0 )) || wrong_use "a verb is missing"
    shift
    case "$verb" in
        setup) do_setup "$@" ;;
        check)
            while (( $# > 0 )); do
                case "$1" in
                    --short) short=1 ;;
                    *) wrong_use "check takes --short only" ;;
                esac
                shift
            done
            do_check "$short"
            ;;
        show)
            (( $# == 0 )) || wrong_use "show takes nothing else"
            do_show
            ;;
        *) wrong_use "unknown verb ${verb}" ;;
    esac
}

# A file that never took its place is taken away again.
# shellcheck disable=SC2329
cleanup() {
    local saved=$? part=""
    for part in "$CANDIDATE" "$SELF_PART" "$CONF_PART" "$BACKUP_PART"; do
        if [[ -n "$part" ]]; then rm -f "$part"; fi
    done
    exit "$saved"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
# Called plainly, because a call inside an || list would switch set -e off for everything below it.
main "$@"
