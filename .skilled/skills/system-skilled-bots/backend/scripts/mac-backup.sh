#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: MAC BACKUP
# ───────────────────────────────────────────────────────────────
# Fetches one encrypted backup of the bots each night and keeps the
# newest ones. It goes through the door that mac-unlock.sh paired, with
# the same SSH key and the same stored host key, and says one word there.
# The server packs, encrypts and answers with the file and its proof.
# This script cannot open a backup. It never reads, needs or sends the
# private key, and it never touches the key of the vault.
#
# The checks of the public address that guard an unlock are not repeated
# here, because nothing secret leaves the Mac. A copy of the server could
# only send a file, and a file that is sent never replaces an older one.
#
# Usage: mac-backup.sh run [--due]|status|install-job|remove-job
#
# Exit Codes:
#   0 - Done or nothing to do
#   1 - Wrong use
#   2 - No good backup came

set -euo pipefail
umask 077

readonly JOB_LABEL="com.skilled.bots-backup"
# The job looks every 15 minutes whether a backup is due. A Mac that slept
# through the night then fetches soon after it wakes, also after a shutdown,
# for which launchd makes up no missed time.
readonly JOB_SECONDS=900
readonly DUE_HOUR=3
# A little under an hour, so the fourth look after a failed try counts.
readonly RETRY_WAIT=3500
# The server waits 10 minutes for a busy run and packs for 15 at most. This is
# the end for a connection that hangs in any other way.
readonly FETCH_LIMIT=7200
readonly KEEP_FILES=14
readonly TRAILER_SIZE=96
readonly SERVER_BUSY=5
readonly LOG_LIMIT=1048576
readonly LOCK_WAIT=90
readonly LOCK_BUSY=75

HOME_DIR="${HOME:-}"
STATE_DIR="${BOTS_BACKUP_HOME:-${HOME_DIR}/.local/share/bots-backup}"
UNLOCK_DIR="${BOTS_UNLOCK_HOME:-${HOME_DIR}/.local/share/bots-unlock}"
FILES_DIR="${STATE_DIR}/files"
LOG_FILE="${STATE_DIR}/backup.log"
STATE_FILE="${STATE_DIR}/backup.state"
JOB_SCRIPT="${STATE_DIR}/mac-backup.sh"
JOB_PLIST="${HOME_DIR}/Library/LaunchAgents/${JOB_LABEL}.plist"
SSH_KEY="${UNLOCK_DIR}/ssh_key"
KNOWN_HOSTS="${UNLOCK_DIR}/known_hosts"
SERVER_CONF="${UNLOCK_DIR}/server.conf"
SSH_OPTIONS=(
    -F /dev/null -i "$SSH_KEY"
    -o UserKnownHostsFile="$KNOWN_HOSTS"
    -o GlobalKnownHostsFile=/dev/null
    -o StrictHostKeyChecking=yes
    -o UpdateHostKeys=no
    -o BatchMode=yes
    -o IdentitiesOnly=yes
    -o IdentityAgent=none
    -o ConnectTimeout=10
    -o ServerAliveInterval=5
    -o ServerAliveCountMax=3
    -o ForwardAgent=no
    -o ForwardX11=no
    -o PermitLocalCommand=no
)

SERVER_ADDR=""
SERVER_NAME=""
FIRST_AT="0"
LAST_GOOD_AT="0"
LAST_TRY_AT="0"
# The last good time a notice was already given for, so each gap gives one.
NOTICED_AT=""
NOW="0"
DUE_AT="0"
FETCH_PID=""
# The path of the file this run kept.
KEPT_FILE=""
FILES=()
FILE_COUNT=0

usage() {
    printf 'Usage: mac-backup.sh run [--due]|status|install-job|remove-job\n'
}

trim_spaces() {
    local value="$1"
    while [[ "$value" == ' '* ]]; do value="${value# }"; done
    while [[ "$value" == *' ' ]]; do value="${value% }"; done
    printf '%s' "$value"
}

file_size() {
    local size=""
    size="$(wc -c < "$1" 2>/dev/null)" || return 1
    trim_spaces "$size"
}

# macOS has shasum and a small Linux may only have sha256sum.
file_sum() {
    if command -v shasum >/dev/null 2>&1; then
        shasum -a 256 < "$1" | awk '{ print $1 }'
    else
        sha256sum < "$1" | awk '{ print $1 }'
    fi
}

is_tailscale_addr() {
    [[ "$1" =~ ^100\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]] || return 1
    (( 10#${BASH_REMATCH[1]} >= 64 && 10#${BASH_REMATCH[1]} <= 127 )) || return 1
    (( 10#${BASH_REMATCH[2]} <= 255 && 10#${BASH_REMATCH[3]} <= 255 ))
}

ensure_state_dir() {
    mkdir -p "$FILES_DIR" 2>/dev/null && chmod 700 "$STATE_DIR" "$FILES_DIR" 2>/dev/null && return 0
    printf 'The folder %s cannot be made.\n' "$FILES_DIR" >&2
    return 1
}

# Both files are read line by line and never executed, so a value stays data.
load_config() {
    local line=""
    [[ -f "$SERVER_CONF" ]] || return 1
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            SERVER_ADDR=*) SERVER_ADDR="$(trim_spaces "${line#SERVER_ADDR=}")" ;;
            SERVER_NAME=*) SERVER_NAME="$(trim_spaces "${line#SERVER_NAME=}")" ;;
        esac
    done < "$SERVER_CONF"
    [[ -f "$SSH_KEY" && -f "$KNOWN_HOSTS" ]] && is_tailscale_addr "$SERVER_ADDR"
}

load_state() {
    local line="" value=""
    [[ -f "$STATE_FILE" ]] || return 0
    while IFS= read -r line || [[ -n "$line" ]]; do
        value="${line#*=}"
        [[ "$value" =~ ^[0-9]{1,12}$ ]] || continue
        case "$line" in
            FIRST_AT=*) FIRST_AT="$value" ;;
            LAST_GOOD_AT=*) LAST_GOOD_AT="$value" ;;
            LAST_TRY_AT=*) LAST_TRY_AT="$value" ;;
            NOTICED_AT=*) NOTICED_AT="$value" ;;
        esac
    done < "$STATE_FILE"
}

write_state() {
    local tmp="${STATE_FILE}.new.$$"
    printf 'FIRST_AT=%s\nLAST_GOOD_AT=%s\nLAST_TRY_AT=%s\nNOTICED_AT=%s\n' \
        "$FIRST_AT" "$LAST_GOOD_AT" "$LAST_TRY_AT" "$NOTICED_AT" 2>/dev/null >"$tmp" &&
        mv "$tmp" "$STATE_FILE" 2>/dev/null && return 0
    rm -f "$tmp"
    return 1
}

# A full disk must never change what a run did or the code it ends with.
write_log() {
    local size="" tmp="${LOG_FILE}.new.$$"
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" >>"$LOG_FILE" 2>/dev/null || true
    size="$(file_size "$LOG_FILE")" || return 0
    if (( size > LOG_LIMIT )); then
        # The cut can land inside a line, so the first partial line goes too.
        tail -c "$((LOG_LIMIT / 2))" "$LOG_FILE" 2>/dev/null | tail -n +2 >"$tmp" 2>/dev/null &&
            mv "$tmp" "$LOG_FILE" 2>/dev/null || rm -f "$tmp"
    fi
    return 0
}

# The text travels as an argument, after the script, so a name with
# quotes in it is data for the notice and never part of its source.
notify() {
    command -v osascript >/dev/null 2>&1 || return 0
    osascript -e 'on run argv' \
        -e 'display notification (item 2 of argv) with title (item 1 of argv)' \
        -e 'end run' -- "$1" "$2" >/dev/null 2>&1 || true
    return 0
}

self_path() {
    local dir=""
    dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || return 1
    printf '%s/%s\n' "$dir" "$(basename "${BASH_SOURCE[0]}")"
}

# Run this script again under a kernel lock, which ends with its holder
# however that holder dies. The first argument is the seconds to wait for it.
run_locked() {
    local wait_s="$1" self="" lock="${STATE_DIR}/backup.lock" result=0
    shift
    self="$(self_path)" || return 2
    ensure_state_dir || return 2
    if command -v lockf >/dev/null 2>&1; then
        BOTS_BACKUP_LOCK_HELD=1 lockf -k -s -t "$wait_s" "$lock" /bin/bash "$self" locked "$@" || result=$?
    elif command -v flock >/dev/null 2>&1; then
        BOTS_BACKUP_LOCK_HELD=1 flock -o -w "$wait_s" -E "$LOCK_BUSY" "$lock" /bin/bash "$self" locked "$@" || result=$?
    else
        printf 'Neither lockf nor flock is here to keep two runs apart.\n' >&2
        return 2
    fi
    if (( result == LOCK_BUSY )); then
        printf 'Another run is still busy, nothing was done.\n' >&2
        return 2
    fi
    return "$result"
}

# Sets NOW and the last time a nightly backup fell due. Only plain date
# fields are used, because date reads a given time differently on each system.
# On the two days a year the clock is moved this is an hour off.
read_clock() {
    local hour="" minute="" second=""
    read -r NOW hour minute second <<<"$(date '+%s %H %M %S')"
    DUE_AT=$((NOW - 10#$hour * 3600 - 10#$minute * 60 - 10#$second + DUE_HOUR * 3600))
    if (( DUE_AT > NOW )); then DUE_AT=$((DUE_AT - 86400)); fi
}

# shellcheck disable=SC2329
cleanup() {
    if [[ -n "$FETCH_PID" ]]; then kill "$FETCH_PID" 2>/dev/null || true; fi
    if [[ "${BOTS_BACKUP_LOCK_HELD:-}" == "1" ]]; then drop_partials; fi
}

# Only the holder of the lock calls this, so no other run writes one of these.
drop_partials() {
    rm -f "$FILES_DIR"/.partial.*
}

# The last line a program wrote to a file. It goes into the log, so only
# plain signs of it pass.
last_words() {
    local line=""
    line="$(tail -n 1 "$1" | LC_ALL=C tr -cd ' -~' | cut -c 1-200)" || line=""
    printf '%s' "${line:-no reason given}"
}

fail_run() {
    write_log "$1"
    printf '%s\n' "$1" >&2
    return 2
}

# Fetches into a temporary name, proves the bytes and only then gives them a
# real name. No step before that rename touches a file that is already kept.
fetch_backup() {
    local answer="" words="" body="" rc=0 ends_at=0 size="" trailer="" name="" bytes=0 sum=""
    local pattern=$'^\nbots-backup 1 ([0-9]{15}) ([0-9a-f]{64})$'
    drop_partials
    answer="$(mktemp "${FILES_DIR}/.partial.XXXXXX")" || { fail_run "no backup, the folder ${FILES_DIR} cannot be written"; return 2; }
    words="$(mktemp "${FILES_DIR}/.partial.XXXXXX")" || return 2
    body="$(mktemp "${FILES_DIR}/.partial.XXXXXX")" || return 2
    ( exec ssh "${SSH_OPTIONS[@]}" -T "bots-unlock@${SERVER_ADDR}" backup ) </dev/null >"$answer" 2>"$words" &
    FETCH_PID=$!
    ends_at=$((SECONDS + FETCH_LIMIT))
    while (( SECONDS < ends_at )) && kill -0 "$FETCH_PID" 2>/dev/null; do
        sleep 0.2 || true
    done
    kill "$FETCH_PID" 2>/dev/null || true
    wait "$FETCH_PID" 2>/dev/null || rc=$?
    FETCH_PID=""
    size="$(file_size "$answer")" || size=0
    if (( rc == 255 && size == 0 )); then
        # The host was not stood down for this, so the next look may try at once.
        LAST_TRY_AT="0"
        # A changed host key and a refused key end here as well, and only the words of ssh tell them apart.
        fail_run "no backup, ssh made no connection: $(last_words "$words")"
        return 2
    fi
    if (( rc == SERVER_BUSY )); then
        fail_run "no backup, a bot run stayed busy for 10 minutes, next try in an hour"
        return 2
    fi
    if (( rc != 0 )); then
        fail_run "no backup, the server ended with ${rc}: $(last_words "$words")"
        return 2
    fi
    trailer="$(tail -c "$TRAILER_SIZE" "$answer" | LC_ALL=C tr -d '\000')" || trailer=""
    if [[ ! "$trailer" =~ $pattern ]]; then
        fail_run "no backup, the stream was cut after ${size} bytes"
        return 2
    fi
    bytes=$((10#${BASH_REMATCH[1]}))
    sum="${BASH_REMATCH[2]}"
    if (( bytes == 0 || size != bytes + TRAILER_SIZE )); then
        fail_run "no backup, ${size} bytes came and the server named ${bytes}"
        return 2
    fi
    # The sum is taken of the file that stays, so a fault while writing it shows too.
    if ! head -c "$bytes" "$answer" >"$body" || [[ "$(file_sum "$body")" != "$sum" ]]; then
        fail_run "no backup, the checksum of the file does not fit"
        return 2
    fi
    name="bots-$(date -u +%Y-%m-%dT%H%M%SZ).age"
    chmod 600 "$body" || return 2
    # A power cut after the rename must not leave a kept name without its bytes.
    sync || true
    if [[ -e "${FILES_DIR}/${name}" ]] || ! mv "$body" "${FILES_DIR}/${name}"; then
        fail_run "no backup, ${name} could not be put in place"
        return 2
    fi
    KEPT_FILE="${FILES_DIR}/${name}"
    write_log "backup ${name} kept, ${bytes} bytes"
    printf 'Backup kept: %s\n' "${FILES_DIR}/${name}"
}

# Lists the backups, the oldest first, because their names sort by time. Only
# the exact name this script gives counts, so anything else in the folder stays.
list_files() {
    local file=""
    FILES=()
    FILE_COUNT=0
    for file in "$FILES_DIR"/bots-[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z.age; do
        [[ -f "$file" ]] || continue
        FILES[FILE_COUNT]="$file"
        FILE_COUNT=$((FILE_COUNT + 1))
    done
}

# With a clock that is behind, the file of this run sorts as the oldest one.
# It is the only one known to be new, so it always stays.
drop_old_files() {
    local at=0 left=0
    list_files
    left="$FILE_COUNT"
    while (( left > KEEP_FILES && at < FILE_COUNT )); do
        if [[ "${FILES[at]}" != "$KEPT_FILE" ]]; then
            rm -f "${FILES[at]}"
            left=$((left - 1))
        fi
        at=$((at + 1))
    done
}

# One notice for each gap of two nights. It comes after a try of the second
# night failed, so a Mac that slept for a week first tries and then complains.
warn_of_missed_nights() {
    local since="$LAST_GOOD_AT" noticed="$NOTICED_AT" message=""
    if (( since == 0 )); then since="$FIRST_AT"; fi
    if (( since >= DUE_AT - 86400 )) || [[ "$NOTICED_AT" == "$since" ]]; then
        return 0
    fi
    # A notice that cannot be remembered would come back at every look, so on a
    # full disk it waits until the state can be written again.
    NOTICED_AT="$since"
    if ! write_state; then
        NOTICED_AT="$noticed"
        return 0
    fi
    message="${SERVER_NAME:-the server}: two nights without a good backup, see mac-backup.sh status"
    write_log "$message"
    notify "Bots backup missing" "$message"
}

do_run() {
    local result=0
    load_state
    read_clock
    # A good time that lies ahead comes from a clock that was wrong. It says
    # nothing about last night, so the nights count from now on.
    if (( LAST_GOOD_AT > NOW )); then
        LAST_GOOD_AT="0"
        FIRST_AT="$NOW"
    fi
    if (( FIRST_AT == 0 || FIRST_AT > NOW )); then FIRST_AT="$NOW"; fi
    if [[ "${1:-}" == "--due" ]]; then
        if (( LAST_GOOD_AT >= DUE_AT )); then return 0; fi
        # A try from the future is a clock that was set back and holds nothing up.
        if (( LAST_TRY_AT <= NOW && NOW - LAST_TRY_AT < RETRY_WAIT )); then return 0; fi
    fi
    # The try is stored first, so a run that is killed does not come back at once.
    LAST_TRY_AT="$NOW"
    write_state || true
    if load_config; then
        fetch_backup || result=2
    else
        fail_run "no backup, no server is paired in ${UNLOCK_DIR}, run mac-unlock.sh pair first" || result=2
    fi
    if (( result == 0 )); then
        LAST_GOOD_AT="$NOW"
        NOTICED_AT=""
        drop_old_files
    else
        warn_of_missed_nights
    fi
    write_state || true
    return "$result"
}

do_status() {
    local newest="none"
    load_config || true
    if [[ -f "$JOB_PLIST" ]]; then
        printf 'job: %s\n' "$JOB_PLIST"
    else
        printf 'job: none\n'
    fi
    printf 'server: %s\n' "${SERVER_NAME:-${SERVER_ADDR:-none}}"
    printf 'folder: %s\n' "$FILES_DIR"
    list_files
    if (( FILE_COUNT > 0 )); then newest="$(basename "${FILES[FILE_COUNT - 1]}")"; fi
    printf 'backups: %s, newest: %s\n' "$FILE_COUNT" "$newest"
    printf 'last log lines:\n'
    if [[ -s "$LOG_FILE" ]]; then
        tail -n 5 "$LOG_FILE" || true
    else
        printf 'none\n'
    fi
}

do_install_job() {
    local self="" uid="" tries=0 value="" tool=""
    ensure_state_dir || return 2
    for tool in plutil launchctl; do
        command -v "$tool" >/dev/null 2>&1 || {
            printf '%s is not on the PATH, so no job can be installed here.\n' "$tool" >&2
            return 2
        }
    done
    load_config || {
        printf 'No server is paired in %s. Run mac-unlock.sh pair first.\n' "$UNLOCK_DIR" >&2
        return 2
    }
    for value in "$HOME_DIR" "$STATE_DIR" "$UNLOCK_DIR"; do
        if [[ "$value" == *[\<\>\&]* ]]; then
            printf 'A path holds a sign that a job file cannot hold: %s\n' "$value" >&2
            return 2
        fi
    done
    self="$(self_path)" || return 2
    mkdir -p "$(dirname "$JOB_PLIST")" 2>/dev/null || return 2
    # The job runs its own copy, so a checkout that moves does not end the backups.
    if [[ "$self" != "$JOB_SCRIPT" ]]; then
        install -m 755 "$self" "${JOB_SCRIPT}.new" || return 2
        mv "${JOB_SCRIPT}.new" "$JOB_SCRIPT" || return 2
    fi
    if ! cat >"${STATE_DIR}/job.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${JOB_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>${JOB_SCRIPT}</string>
        <string>run</string>
        <string>--due</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/bin:/bin:/usr/sbin:/sbin</string>
        <key>BOTS_BACKUP_HOME</key>
        <string>${STATE_DIR}</string>
        <key>BOTS_UNLOCK_HOME</key>
        <string>${UNLOCK_DIR}</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>StartInterval</key>
    <integer>${JOB_SECONDS}</integer>
    <key>StandardErrorPath</key>
    <string>/dev/null</string>
</dict>
</plist>
EOF
    then
        printf 'The job file could not be written.\n' >&2
        return 2
    fi
    plutil -lint -s "${STATE_DIR}/job.plist" </dev/null >/dev/null 2>&1 || {
        printf 'The job file is not valid.\n' >&2
        return 2
    }
    uid="$(id -u)"
    launchctl bootout "gui/${uid}/${JOB_LABEL}" >/dev/null 2>&1 || true
    mv "${STATE_DIR}/job.plist" "$JOB_PLIST" || return 2
    while (( tries < 10 )); do
        if launchctl bootstrap "gui/${uid}" "$JOB_PLIST" >/dev/null 2>&1; then
            printf 'job installed: %s, each night after 0%s:00 or at the next wake\n' "$JOB_PLIST" "$DUE_HOUR"
            return 0
        fi
        sleep 1 || true
        tries=$((tries + 1))
    done
    rm -f "$JOB_PLIST"
    printf 'launchd refused the job, none is installed.\n' >&2
    return 2
}

do_remove_job() {
    launchctl bootout "gui/$(id -u)/${JOB_LABEL}" >/dev/null 2>&1 || true
    rm -f "$JOB_PLIST"
    if ! run_locked "$LOCK_WAIT" drain; then
        printf 'The job is removed, but its last run did not end yet.\n' >&2
        return 2
    fi
    printf 'job removed, the backups stay in %s\n' "$FILES_DIR"
}

main() {
    local verb="${1:-}" code=0
    case "$verb" in
        -h | --help) usage ;;
        run)
            [[ $# -eq 1 || ( $# -eq 2 && "$2" == "--due" ) ]] || { usage >&2; return 1; }
            run_locked 0 "$@" || code=$?
            ;;
        # Only run_locked calls this one, with the lock held.
        locked)
            [[ "${BOTS_BACKUP_LOCK_HELD:-}" == "1" ]] || { usage >&2; return 1; }
            case "${2:-}" in
                run) do_run "${3:-}" || code=$? ;;
                drain) ;;
                *) usage >&2; return 1 ;;
            esac
            ;;
        status | install-job | remove-job)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            "do_${verb//-/_}" || code=$?
            ;;
        *)
            usage >&2
            return 1
            ;;
    esac
    return "$code"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
code=0
main "$@" || code=$?
exit "$code"
