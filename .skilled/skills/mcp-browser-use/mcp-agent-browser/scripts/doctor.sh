#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER DOCTOR
# ───────────────────────────────────────────────────────────────
# Read-only diagnostics for agent-browser. It installs nothing and updates
# nothing. It fails when the program is missing, when the digest of the
# package folder differs from the record of the updater, or when the
# Chrome of its own test runs with a switch that weakens its sandbox. The
# test runs through agent-browser.sh, so a CHROME_PATH stand-in that adds
# such a switch shows up in the arguments of the running Chrome and fails here.
# A test with a failed digest runs no agent-browser command at all.
#
# Exit Codes:
#   0 - Program present, digest matches the record, sandbox test clean
#   1 - Program missing, no record or digest mismatch, or the sandbox
#       test found the switch or could not start its browser
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE
readonly STATE_DIR="${AGENT_BROWSER_UPDATE_HOME:-$HOME/.local/share/agent-browser-auto-update}"
readonly RECORD="${STATE_DIR}/installed"
# The switches the updater refuses too: one or two dashes, with or without a value.
readonly SANDBOX_OFF="(^| )--?(no-sandbox|disable-(setuid|namespace|gpu|seccomp-filter)-sandbox|no-zygote|single-process|in-process-gpu)(=[^ ]*)?( |$)"
TMP_DIR=""

log() { printf '%s\n' "$*"; }
ok() { printf '%s\n' "$*"; }
err() { printf 'doctor.sh: %s\n' "$*" >&2; }

# What still names the test folder: the test browser and its client. The session
# daemon has no arguments, so its own number file names it.
# shellcheck disable=SC2329
test_processes() {
    local file pid listing
    # Listed first, because awk carries the folder name and would find itself.
    listing="$(ps -Aww -o pid=,args= || true)"
    awk -v dir="${TMP_DIR##*/}" 'index($0, dir) { print $1 }' <<<"$listing" || true
    while IFS= read -r file; do
        pid="$(tr -dc '0-9' <"$file")"
        [[ -z "$pid" ]] || ps -ww -o pid=,args= -p "$pid" | awk '/agent-browser/ { print $1 }' || true
    done < <(find "${TMP_DIR}/sock" -name '*.pid' -type f 2>/dev/null)
}

# shellcheck disable=SC2329
cleanup_tmp() {
    local dir="${TMP_DIR:-}" signal pid tries
    [[ -n "$dir" && -d "$dir" ]] || return 0
    for signal in 0 TERM KILL; do
        for pid in $(test_processes); do
            kill -s "$signal" "$pid" 2>/dev/null || true
        done
        for (( tries = 0; tries < 15; tries++ )); do
            [[ -n "$(test_processes)" ]] || break 2
            sleep 0.2
        done
    done
    (
        cd "$dir" || exit 0
        find . -type f -exec rm -f {} + 2>/dev/null || true
        find . -type l -exec rm -f {} + 2>/dev/null || true
        find . -type s -exec rm -f {} + 2>/dev/null || true
        find . -depth -type d -exec rmdir {} \; 2>/dev/null || true
    ) || true
    rmdir "$dir" 2>/dev/null || true
}

# One digest over all files of a package folder. The same rule the updater
# records, written out here so this script stands on its own.
package_digest() {
    local dir="$1"
    (cd "$dir" && find . -type f -exec "${HASHER[@]}" {} + |
        LC_ALL=C sort | "${HASHER[@]}" | awk '{print $1}')
}

record_value() {
    sed -n "s/^$1=//p" "$RECORD" 2>/dev/null | head -1
}

# Args: $1=seconds, then the command. Output lands in the log files of the
# test folder. Returns 124 when the deadline kills the command.
run_bounded() {
    local seconds="$1"
    shift
    local ticks=$(( seconds * 2 )) result=0 pid
    "$@" >"${TMP_DIR}/out.log" 2>"${TMP_DIR}/err.log" &
    pid=$!
    while kill -0 "$pid" 2>/dev/null; do
        if (( ticks <= 0 )); then
            kill -TERM "$pid" 2>/dev/null || true
            sleep 1
            kill -KILL "$pid" 2>/dev/null || true
            wait "$pid" 2>/dev/null || true
            return 124
        fi
        ticks=$(( ticks - 1 ))
        sleep 0.5
    done
    wait "$pid" 2>/dev/null || result=$?
    return "$result"
}

case "${1:-}" in
    "") ;;
    -h | --help)
        log "Usage: doctor.sh   Read-only agent-browser diagnostics; takes no options."
        exit 0
        ;;
    *)
        err "unknown option: $1"
        exit 1
        ;;
esac

log "== mcp-agent-browser doctor (read-only) =="

if ! command -v node >/dev/null 2>&1; then
    err "node not found, the doctor cannot run"
    exit 1
fi
HASHER=(shasum -a 256)
command -v shasum >/dev/null 2>&1 || HASHER=(sha256sum)
if ! command -v "${HASHER[0]}" >/dev/null 2>&1; then
    err "neither shasum nor sha256sum found, the doctor cannot run"
    exit 1
fi

program="${AGENT_BROWSER_BIN:-}"
pkg_dir=""
if [[ -n "${AGENT_BROWSER_UPDATE_PREFIX:-}" ]]; then
    pkg_dir="${AGENT_BROWSER_UPDATE_PREFIX}/lib/node_modules/agent-browser"
    if [[ -z "$program" && -x "${AGENT_BROWSER_UPDATE_PREFIX}/bin/agent-browser" ]]; then
        program="${AGENT_BROWSER_UPDATE_PREFIX}/bin/agent-browser"
    fi
fi
if [[ -z "$program" ]]; then
    program="$(command -v agent-browser || true)"
fi
if [[ -z "$program" || ! -x "$program" ]]; then
    err "agent-browser is not installed; run scripts/install.sh"
    exit 1
fi
if [[ -z "$pkg_dir" ]]; then
    real="$(node -e 'console.log(require("fs").realpathSync(process.argv[1]))' "$program" 2>/dev/null || true)"
    candidate="$(dirname "$(dirname "$real")")"
    if [[ -n "$real" && -f "${candidate}/package.json" ]]; then
        pkg_dir="$candidate"
    fi
fi
if [[ -z "$pkg_dir" || ! -f "${pkg_dir}/package.json" ]]; then
    err "the package folder of ${program} was not found"
    exit 1
fi

version="$(node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).version||"")}catch{}' "${pkg_dir}/package.json" 2>/dev/null || true)"
if [[ -z "$version" ]]; then
    err "no version in ${pkg_dir}/package.json"
    exit 1
fi
ok "agent-browser: ${program} (package ${version})"

if [[ ! -f "$RECORD" ]]; then
    err "no update record at ${RECORD}, so nobody proved this install; run scripts/install.sh"
    exit 1
fi
record_version="$(record_value version)"
record_digest="$(record_value digest)"
if [[ "$record_version" != "$version" || -z "$record_digest" ]]; then
    err "the record names version ${record_version:-none}, the package is ${version}"
    exit 1
fi
actual_digest="$(package_digest "$pkg_dir")"
if [[ ! "$actual_digest" =~ ^[0-9a-f]{64}$ ]]; then
    err "the digest of ${pkg_dir} could not be taken"
    exit 1
fi
if [[ "$actual_digest" != "$record_digest" ]]; then
    err "digest mismatch for ${pkg_dir}"
    printf 'doctor.sh: expected %s (record)\n' "$record_digest" >&2
    printf 'doctor.sh: actual   %s\n' "$actual_digest" >&2
    printf 'doctor.sh: no agent-browser command was run\n' >&2
    exit 1
fi
ok "package digest matches the record"

TMP_DIR="$(mktemp -d /tmp/agent-browser-doctor.XXXXXX)" || {
    err "no test folder could be made"
    exit 1
}
trap cleanup_tmp EXIT
mkdir -p "${TMP_DIR}/sock" "${TMP_DIR}/home" "${TMP_DIR}/prof"
session="doc$$"

# The test runs through the start script of the mode. A CHROME_PATH that
# the caller set stands, so a stand-in that adds the sandbox switch is
# part of this test and not replaced by it.
if ! run_bounded 60 env AGENT_BROWSER_BIN="$program" AGENT_BROWSER_SOCKET_DIR="${TMP_DIR}/sock" HOME="${TMP_DIR}/home" \
    "${HERE}/agent-browser.sh" --session "$session" --profile "${TMP_DIR}/prof" open about:blank; then
    err "the sandbox test browser did not start"
    head -5 "${TMP_DIR}/err.log" >&2 || true
    run_bounded 30 env AGENT_BROWSER_BIN="$program" AGENT_BROWSER_SOCKET_DIR="${TMP_DIR}/sock" HOME="${TMP_DIR}/home" \
        "${HERE}/agent-browser.sh" --session "$session" close >/dev/null 2>&1 || true
    exit 1
fi

marker="${TMP_DIR##*/}/prof"
found_lines=""
tries=0
while (( tries < 10 )); do
    # Helper processes carry a type and take their switches from the main one.
    found_lines="$(ps -Aww -o args= | awk -v mark="$marker" 'index($0, mark) && / --headless/ && !/ --type=/')" || found_lines=""
    if [[ -n "$found_lines" ]]; then
        break
    fi
    tries=$(( tries + 1 ))
    sleep 0.5
done

weak_line="$(grep -E -- "$SANDBOX_OFF" <<<"$found_lines" | head -1 || true)"

run_bounded 30 env AGENT_BROWSER_BIN="$program" AGENT_BROWSER_SOCKET_DIR="${TMP_DIR}/sock" HOME="${TMP_DIR}/home" \
    "${HERE}/agent-browser.sh" --session "$session" close >/dev/null 2>&1 || true

if [[ -z "$found_lines" ]]; then
    err "the sandbox test browser is not running, its arguments cannot be checked"
    exit 1
fi
if [[ -n "$weak_line" ]]; then
    err "the test browser runs with a switch that weakens its sandbox: ${weak_line}"
    err "remove the stand-in that adds the switch, then run this doctor again"
    exit 1
fi
ok "sandbox test: the running Chrome has no switch that weakens its sandbox"

log ""
log "Doctor is read-only. For setup, see install.sh and INSTALL-GUIDE.md."
exit 0
