#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: BROWSER AUTO UPDATE
# ───────────────────────────────────────────────────────────────
# Keeps an existing npm install of Bladebro or agent-browser on the newest
# release. A new version is staged apart from the install, proved (a release
# digest and the npm signatures for Bladebro, the npm signatures and
# attestations for agent-browser) and walked on a local page. Only then it
# takes the place of the old one, which stays beside it. A version that
# fails after the move is taken out again and held until a newer one
# appears. The first install of agent-browser is the install verb. Bladebro
# keeps its pinned install script for its first install.
#
# The checks prove an unchanged download from its publisher and a working
# program, never a harmless one.
#
# Usage: browser-auto-update.sh <bladebro|agent-browser>
#         update [--check]|rollback|status|install-job|remove-job|install
# The install verb is for agent-browser only. Run it through the
# auto-update.sh of the mode, which names the browser.
#
# Exit Codes:
#   0 - Success, already current, or waiting for a browser session to end
#   1 - Invalid arguments or an unsupported platform
#   2 - A check, download or proof failed, another run is busy, nothing to
#       go back to, or (install) the version is already there or was
#       removed again after a failed install; the version named in the
#       message stays in place, or no version stands there after install
#   3 - The new version failed after the move; the old one is back
#   4 - The old version could not be put back, or (install) a version without
#       a record could not be removed; the message names the command to run

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

BROWSER_ID=""
PKG_NAME=""
DISPLAY=""
DAEMON_PHRASE=""
DAEMON_STOP_HINT=""
FALLBACK_VERSION=""
STATE_DIR=""
RECORD=""
RECORD_PREVIOUS=""
HELD=""
LOG=""
JOB_SCRIPT=""
JOB_LABEL=""
HOME_PLIST_KEY=""
JOB_PLIST=""
readonly JOB_SECONDS=21600
readonly LOCK_BUSY=75
# The switches that weaken the sandbox or put the page into the main process,
# in the forms that Chrome reads: one or two dashes, with or without a value.
readonly SANDBOX_OFF_NAMES="(no-sandbox|disable-(setuid|namespace|gpu|seccomp-filter)-sandbox|no-zygote|single-process|in-process-gpu)"
# The first form matches one argument, the second one a whole line of ps.
readonly SANDBOX_OFF="--?${SANDBOX_OFF_NAMES}(=.*)?"
readonly SANDBOX_OFF_PART="--?${SANDBOX_OFF_NAMES}(=[^ ]*)?"
CALLER_SCRIPT="${BROWSER_UPDATE_CALLER:-}"

PLATFORM=""
BIN_NAME=""
PREFIX=""
MODULES=""
PACKAGE=""
PREVIOUS=""
OLDER=""
INCOMING=""
REJECTED=""
SWAPPING=""
WORK=""
GROUP=""
WALK_HOME=""
WALK_COMMAND=()
WALK_BIN=""
WALK_WRAPPER=""
STAGED_DIGEST=""
STAGED_DIGEST_EXCL=""

usage() {
    printf 'Usage: browser-auto-update.sh <bladebro|agent-browser> update [--check]|rollback|status|install-job|remove-job|install\n'
}

# One small part per browser. Everything else is shared.
set_browser_config() {
    BROWSER_ID="$1"
    case "$BROWSER_ID" in
        bladebro)
            PKG_NAME="bladebro"
            DISPLAY="Bladebro"
            DAEMON_PHRASE="a Bladebro daemon"
            DAEMON_STOP_HINT="; run bladebro stop first"
            FALLBACK_VERSION="4.8.2"
            STATE_DIR="${BLADEBRO_UPDATE_HOME:-$HOME/.local/share/bladebro-auto-update}"
            JOB_LABEL="com.skilled.bladebro-update"
            HOME_PLIST_KEY="BLADEBRO_UPDATE_HOME"
            # A profile or browser setting of the caller must not reach the test.
            unset "${!BLADE_@}"
            # The program asks its release registry on many calls unless told not to.
            export BLADE_NO_UPDATE_CHECK=1
            export BLADE_PLAIN=1
            ;;
        agent-browser)
            PKG_NAME="agent-browser"
            DISPLAY="agent-browser"
            DAEMON_PHRASE="an agent-browser session"
            DAEMON_STOP_HINT="; close it first"
            FALLBACK_VERSION=""
            STATE_DIR="${AGENT_BROWSER_UPDATE_HOME:-$HOME/.local/share/agent-browser-auto-update}"
            JOB_LABEL="com.skilled.agent-browser-update"
            HOME_PLIST_KEY="AGENT_BROWSER_UPDATE_HOME"
            unset AGENT_BROWSER_HEADED AGENT_BROWSER_ENGINE AGENT_BROWSER_PROVIDER \
                AGENT_BROWSER_AUTO_CONNECT AGENT_BROWSER_CDP AGENT_BROWSER_PLUGINS \
                AGENT_BROWSER_EXECUTABLE_PATH AGENT_BROWSER_CONFIG AGENT_BROWSER_PROFILE \
                AGENT_BROWSER_SESSION AGENT_BROWSER_NAMESPACE
            export AGENT_BROWSER_NO_VERSION_CHECK=1
            ;;
        *) return 1 ;;
    esac
    RECORD="${STATE_DIR}/installed"
    RECORD_PREVIOUS="${STATE_DIR}/installed.previous"
    HELD="${STATE_DIR}/held"
    LOG="${STATE_DIR}/update.log"
    JOB_SCRIPT="${STATE_DIR}/auto-update.sh"
    JOB_PLIST="$HOME/Library/LaunchAgents/${JOB_LABEL}.plist"
}

prefix_env_value() {
    case "$BROWSER_ID" in
        bladebro) printf '%s' "${BLADEBRO_UPDATE_PREFIX:-}" ;;
        agent-browser) printf '%s' "${AGENT_BROWSER_UPDATE_PREFIX:-}" ;;
    esac
}

prefix_env_set() {
    [[ -n "$(prefix_env_value)" ]]
}

prefix_plist_key() {
    case "$BROWSER_ID" in
        bladebro) echo "BLADEBRO_UPDATE_PREFIX" ;;
        agent-browser) echo "AGENT_BROWSER_UPDATE_PREFIX" ;;
    esac
}

locked_env_value() {
    case "$BROWSER_ID" in
        bladebro) printf '%s' "${BLADEBRO_UPDATE_LOCKED:-}" ;;
        agent-browser) printf '%s' "${AGENT_BROWSER_UPDATE_LOCKED:-}" ;;
    esac
}

set_locked_env() {
    case "$BROWSER_ID" in
        bladebro) export BLADEBRO_UPDATE_LOCKED="$MODULES" ;;
        agent-browser) export AGENT_BROWSER_UPDATE_LOCKED="$MODULES" ;;
    esac
}

clear_locked_env() {
    case "$BROWSER_ID" in
        bladebro) unset BLADEBRO_UPDATE_LOCKED ;;
        agent-browser) unset AGENT_BROWSER_UPDATE_LOCKED ;;
    esac
}

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

# A full disk must never change what a run did or the code it ends with.
log() {
    local message="$1"
    mkdir -p "$STATE_DIR" 2>/dev/null || true
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$message" | tee -a "$LOG" || true
}

fail() {
    local message="$1"
    local code="$2"
    log "ERROR: ${message}" >&2
    exit "$code"
}

cleanup() {
    set +e
    trap '' HUP INT TERM
    end_group
    case "$BROWSER_ID" in
        bladebro) end_walk ;;
        agent-browser) end_walk_agent ;;
    esac
    if [[ -n "$WORK" ]]; then
        rm -rf "$WORK"
    fi
}

platform_package() {
    local libc="gnu" loader=""
    case "$BROWSER_ID" in
        bladebro)
            case "$(uname -s)/$(uname -m)" in
                Darwin/arm64) echo "bladebro-darwin-arm64" ;;
                Darwin/x86_64) echo "bladebro-darwin-x64" ;;
                Linux/aarch64 | Linux/arm64) echo "bladebro-linux-arm64" ;;
                Linux/x86_64) echo "bladebro-linux-x64" ;;
                *) return 1 ;;
            esac
            ;;
        agent-browser)
            case "$(uname -m)" in
                aarch64) loader="/lib/ld-musl-aarch64.so.1" ;;
                x86_64) loader="/lib/ld-musl-x86_64.so.1" ;;
                *) loader="" ;;
            esac
            if [[ -n "$loader" && -e "$loader" ]]; then
                libc="musl"
            fi
            case "$(uname -s)/$(uname -m)" in
                Darwin/arm64) echo "@agent-browser/cli-darwin-arm64" ;;
                Darwin/x86_64) echo "@agent-browser/cli-darwin-x64" ;;
                Linux/aarch64 | Linux/arm64) echo "@agent-browser/cli-linux-arm64-${libc}" ;;
                Linux/x86_64) echo "@agent-browser/cli-linux-x64-${libc}" ;;
                *) return 1 ;;
            esac
            ;;
    esac
}

sha256_of() {
    local file="$1"
    if command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "$file" | awk '{print $1}'
    else
        sha256sum "$file" | awk '{print $1}'
    fi
}

is_version() {
    [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

is_newer() {
    local candidate="$1"
    local base="$2"
    [[ "$candidate" != "$base" && "$(printf '%s\n%s\n' "$candidate" "$base" | sort -V | tail -1)" == "$candidate" ]]
}

# The version comes from the manifest, because asking the program runs it.
package_version() {
    local package_dir="$1"
    node -e 'const { version } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
        if (typeof version !== "string") process.exit(1);
        console.log(version);' "${package_dir}/package.json" 2>/dev/null
}

# One digest over all files of a package folder. With a second argument,
# that one path (relative, in find form) is left out. The first install
# compares a fresh install against the proved copy before the launcher has
# linked its native program into the package.
package_digest() {
    local dir="$1"
    local exclude="${2:-}"
    # Both programs print the same lines, and some Linux hosts have only the second.
    local hasher=(shasum -a 256)
    command -v shasum >/dev/null 2>&1 || hasher=(sha256sum)
    if [[ -n "$exclude" ]]; then
        (cd "$dir" && find . -type f ! -path "$exclude" -exec "${hasher[@]}" {} + |
            LC_ALL=C sort | "${hasher[@]}" | awk '{print $1}')
    else
        (cd "$dir" && find . -type f -exec "${hasher[@]}" {} + |
            LC_ALL=C sort | "${hasher[@]}" | awk '{print $1}')
    fi
}

# npm nests the program in a global install and puts it beside in a local one.
native_program() {
    local package_dir="$1" candidate
    case "$BROWSER_ID" in
        bladebro)
            for candidate in "${package_dir}/node_modules/${PLATFORM}/bladebro" "${package_dir%/*}/${PLATFORM}/bladebro"; do
                if [[ -f "$candidate" ]]; then
                    echo "$candidate"
                    return 0
                fi
            done
            ;;
        agent-browser)
            for candidate in "${package_dir}/bin/${BIN_NAME}" \
                "${package_dir}/node_modules/${PLATFORM}/bin/agent-browser" \
                "${package_dir%/*}/${PLATFORM}/bin/agent-browser"; do
                if [[ -f "$candidate" ]]; then
                    echo "$candidate"
                    return 0
                fi
            done
            ;;
    esac
    return 1
}

find_install() {
    local tool
    case "$BROWSER_ID" in
        bladebro) set -- node npm curl ;;
        agent-browser) set -- node npm ;;
    esac
    for tool in "$@"; do
        command -v "$tool" >/dev/null 2>&1 ||
            fail "${tool} is not on the PATH; after a change of the node version run install-job again" 2
    done
    command -v shasum >/dev/null 2>&1 || command -v sha256sum >/dev/null 2>&1 ||
        fail "neither shasum nor sha256sum is on the PATH" 2
    if prefix_env_set; then
        PREFIX="$(prefix_env_value)"
    else
        PREFIX="$(npm prefix -g)" || fail "npm names no global folder" 2
    fi
    MODULES="$(cd "${PREFIX}/lib/node_modules" 2>/dev/null && pwd -P)" ||
        fail "no global npm folder under ${PREFIX}" 2
    PACKAGE="${MODULES}/${PKG_NAME}"
    PREVIOUS="${MODULES}/.${PKG_NAME}-previous"
    OLDER="${MODULES}/.${PKG_NAME}-older"
    INCOMING="${MODULES}/.${PKG_NAME}-new"
    REJECTED="${MODULES}/.${PKG_NAME}-rejected"
    SWAPPING="${MODULES}/.${PKG_NAME}-swapping"
}

# Run this script again under a kernel lock, which ends with its holder however
# that holder dies. Neither tool hands the lock on, or a daemon would keep it.
run_locked() {
    local self="$1" lock="${MODULES}/.${PKG_NAME}-update.lock" result=0
    shift
    set_locked_env
    if command -v lockf >/dev/null 2>&1; then
        lockf -k -s -t 0 "$lock" /bin/bash "$self" "$BROWSER_ID" "$@" || result=$?
    elif command -v flock >/dev/null 2>&1; then
        flock -n -o -E "$LOCK_BUSY" "$lock" /bin/bash "$self" "$BROWSER_ID" "$@" || result=$?
    else
        fail "neither lockf nor flock is here to keep two runs apart" 2
    fi
    if (( result == LOCK_BUSY )); then
        fail "another run is busy with ${MODULES}" 2
    fi
    exit "$result"
}

# A daemon keeps a browser open for a session, and the new client would talk
# to the old daemon. A `bladebro mcp` server keeps its file and is no reason.
# For agent-browser the same holds for a session daemon of an older client. Its
# daemon has no arguments, and an AI tool can keep an mcp server open for days.
daemon_runs() {
    local listing
    listing="$(ps -Aww -o args=)" || return 0
    case "$BROWSER_ID" in
        bladebro)
            awk -v nested="${PACKAGE}/" -v beside="${MODULES}/${PLATFORM}/" \
                '(index($0, nested) == 1 || index($0, beside) == 1) && / daemon( |$)/ { found = 1 } END { exit !found }' <<<"$listing"
            ;;
        agent-browser)
            awk -v pkg="${PACKAGE}/" -v beside="${MODULES}/@agent-browser/" \
                -v bin="${PREFIX}/bin/agent-browser" \
                '(index($0, pkg) || index($0, beside) || index($0, bin)) && !/ mcp( |$)/ { found = 1 } END { exit !found }' <<<"$listing"
            ;;
    esac
}

# npm ends its output with the path of a log file, and the reason stands above it.
npm_reason() {
    local reason
    reason="$(grep '^npm error' "$1" | grep -v 'complete log' | awk 'NR <= 2' | tr '\n' ' ')" || true
    echo "${reason:-$(tail -1 "$1")}"
}

end_group() {
    [[ -n "$GROUP" ]] || return 0
    if kill -TERM -- "-${GROUP}" 2>/dev/null; then
        sleep 1
        kill -KILL -- "-${GROUP}" 2>/dev/null || true
    fi
    GROUP=""
}

# Run a command with a deadline. It gets a process group of its own, so what it
# started ends with it.
# Args: $1=seconds, then the command
bounded() {
    local ticks=$(( $1 * 5 )) result=0
    shift
    set -m
    "$@" </dev/null &
    GROUP=$!
    set +m
    while kill -0 "$GROUP" 2>/dev/null; do
        if (( ticks-- <= 0 )); then
            end_group
            printf 'no answer in time: %s\n' "$*" >&2
            return 124
        fi
        sleep 0.2
    done
    wait "$GROUP" 2>/dev/null || result=$?
    GROUP=""
    return "$result"
}

# ───────────────────────────────────────────────────────────────
# 3. PROOF
# ───────────────────────────────────────────────────────────────

# The proof runs with a home folder of its own. Without this switch Chrome finds
# no keychain there on a Mac, and the system asks the person who works on it.
keychain_switch() {
    [[ "$(uname -s)" != "Darwin" ]] || printf ' --use-mock-keychain'
}

# The browser of a walk must run without a switch that weakens the sandbox. Its
# start script cannot answer for that, because the program it starts may be a
# wrapper that adds the switch afterwards, so the running browser is read. Its
# helper processes carry a type and take their switches from it.
# Args: $1=text that only the arguments of this walk hold
sandbox_clean() {
    local mark="$1" lines tries
    for (( tries = 0; tries < 10; tries++ )); do
        lines="$(ps -Aww -o args= | awk -v mark="$mark" 'index($0, mark) && / --headless/ && !/ --type=/')" || lines=""
        if [[ -n "$lines" ]]; then
            if grep -qE -- "(^| )${SANDBOX_OFF_PART}( |$)" <<<"$lines"; then
                echo "the browser of the test runs with a switch that weakens its sandbox"
                return 1
            fi
            return 0
        fi
        sleep 0.5
    done
    echo "the browser of the test was not found running"
    return 1
}

# Bladebro opens a window by default, and a job that runs while a person works
# may never do that. The start script adds the headless switch to every start,
# so no version and no setting of Bladebro can leave it out. It drops what
# weakens the sandbox as well, because Bladebro adds such a switch in a container.
# Args: $1=start script to write, $2=file that proves it was used
write_headless_browser() {
    local script="$1"
    local mark="$2"
    local browser="" candidate
    for candidate in "${CHROME_PATH:-}" \
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
        "/Applications/Chromium.app/Contents/MacOS/Chromium" \
        "$(command -v google-chrome || true)" \
        "$(command -v chromium || true)" \
        "$(command -v chromium-browser || true)"; do
        if [[ -f "$candidate" && -x "$candidate" ]]; then
            browser="$candidate"
            break
        fi
    done
    [[ -n "$browser" ]] || return 1
    {
        printf '#!/bin/bash\necho headless >>%q\nkept=()\n' "$mark"
        # shellcheck disable=SC2016
        printf 'for argument in "$@"; do\n    [[ "$argument" =~ ^%s$ ]] || kept+=("$argument")\ndone\n' "$SANDBOX_OFF"
        # shellcheck disable=SC2016
        printf 'exec %q --headless=new%s ${kept[@]+"${kept[@]}"}\n' "$browser" "$(keychain_switch)"
    } >"$script"
    chmod 700 "$script"
}

# Args: $1=seconds, then the arguments for the Bladebro to prove
walk_step() {
    local seconds="$1"
    shift
    bounded "$seconds" env CHROME_PATH="${WALK_HOME}/browser" BLADE_HOME="${WALK_HOME}/home" \
        BLADE_LANE=agent BLADE_CMD_TIMEOUT=60 "${WALK_COMMAND[@]}" "$@"
}

# The daemon does not name the walk folder, its browser does.
walk_processes() {
    local listing daemon
    listing="$(ps -Aww -o pid=,args=)" || return 0
    daemon="$(cat "${WALK_HOME}/home/cli.pid" 2>/dev/null || true)"
    awk -v daemon="${daemon//[^0-9]/}" -v folder="${WALK_HOME##*/}" \
        '($1 == daemon && / daemon$/) || index($0, folder) { print $1 }' <<<"$listing"
}

# Stop what a walk started and delete its folder, also after a failed walk.
end_walk() {
    local signal pid tries
    [[ -n "$WALK_HOME" ]] || return 0
    if [[ -d "${WALK_HOME}/home" && ${#WALK_COMMAND[@]} -gt 0 ]]; then
        walk_step 20 stop >/dev/null 2>&1 || true
    fi
    for signal in 0 TERM KILL; do
        for pid in $(walk_processes); do
            kill -s "$signal" "$pid" 2>/dev/null || true
        done
        for (( tries = 0; tries < 15; tries++ )); do
            [[ -n "$(walk_processes)" ]] || break 2
            sleep 0.2
        done
    done
    rm -rf "$WALK_HOME"
    WALK_HOME=""
    WALK_COMMAND=()
}

walk_page() {
    walk_step 90 nav "file://${WALK_HOME}/page.html" --json &&
        [[ -s "${WALK_HOME}/headless" ]] &&
        sandbox_clean "${WALK_HOME##*/}" &&
        walk_step 90 act click "Press here" --json &&
        walk_step 90 act eval "document.title" --json >"${WALK_HOME}/title" &&
        grep -qF 'result: \"pressed\"' "${WALK_HOME}/title" &&
        walk_step 90 vision --json &&
        [[ -n "$(find "${WALK_HOME}/home/artifacts" -name '*.png' -size +0 2>/dev/null)" ]]
}

# Open a local page, press its button and read the changed title and a picture.
# Args: the command that starts the Bladebro to prove
walk() {
    local result=0
    WALK_HOME="$(mktemp -d "/tmp/bladebro-walk.XXXXXX")" || return 1
    WALK_COMMAND=("$@")
    echo "$MODULES" >"${WALK_HOME}/install"
    printf '%s\n' '<!doctype html><title>waiting</title>' \
        '<button onclick="document.title=&quot;pressed&quot;">Press here</button>' >"${WALK_HOME}/page.html"
    if write_headless_browser "${WALK_HOME}/browser" "${WALK_HOME}/headless"; then
        walk_page >"${WALK_HOME}/walk.log" 2>&1 || result=1
    else
        echo "no Chrome or Chromium to run without a window" >"${WALK_HOME}/walk.log"
        result=1
    fi
    if (( result )); then
        tail -5 "${WALK_HOME}/walk.log" >&2
    fi
    end_walk
    return "$result"
}

# ───────────────────────────────────────────────────────────────
# 3b. PROOF FOR AGENT-BROWSER
# ───────────────────────────────────────────────────────────────

# The start script of the mode beside this updater in the state folder of
# the job, or in the checkout. Every start through it runs headless with
# the sandbox on, and a project config of the working folder cannot change
# that, because the script hands over a config of its own.
agent_start_script() {
    local shared_dir candidate
    shared_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    for candidate in "${shared_dir}/agent-browser.sh" \
        "${shared_dir}/../../mcp-agent-browser/scripts/agent-browser.sh"; do
        if [[ -f "$candidate" ]]; then
            echo "$candidate"
            return 0
        fi
    done
    return 1
}

# A witness in place of the browser during the walk. It writes down what the
# start script of the mode hands over and changes nothing, because a witness
# that takes a bad switch out would hide the fault it stands here for. Without
# the headless switch, or with one that weakens the sandbox, no browser starts.
# Args: $1=start script to write, $2=file for the arguments
write_agent_standin() {
    local script="$1"
    local record="$2"
    local browser="" candidate
    for candidate in "${CHROME_PATH:-}" \
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
        "/Applications/Chromium.app/Contents/MacOS/Chromium" \
        "$(command -v google-chrome || true)" \
        "$(command -v chromium || true)" \
        "$(command -v chromium-browser || true)"; do
        if [[ -f "$candidate" && -x "$candidate" ]]; then
            browser="$candidate"
            break
        fi
    done
    [[ -n "$browser" ]] || return 1
    {
        printf '#!/bin/bash\n'
        # shellcheck disable=SC2016
        printf 'printf "%%s\\n" "$@" >%q\n' "$record"
        printf 'grep -qx -- --headless=new %q || exit 1\n' "$record"
        printf 'grep -qxE -- "%s" %q && exit 1\n' "$SANDBOX_OFF" "$record"
        # shellcheck disable=SC2016
        printf 'exec %q "$@"\n' "$browser"
    } >"$script"
    chmod 700 "$script"
}

# Args: $1=seconds, then the arguments for the agent-browser to prove. The
# working folder holds a project config that asks for a window, so a pass
# proves the project config was ignored.
agent_step() {
    local seconds="$1"
    shift
    # shellcheck disable=SC2016
    bounded "$seconds" /bin/bash -c 'cd "$1" && shift && exec "$@"' bash "${WALK_HOME}/proj" \
        env CHROME_PATH="${WALK_HOME}/browser" AGENT_BROWSER_BIN="${WALK_BIN}" \
        AGENT_BROWSER_SOCKET_DIR="${WALK_HOME}/sock" HOME="${WALK_HOME}/home" \
        /bin/bash "${WALK_WRAPPER}" --session walk "$@"
}

agent_walk_processes() {
    local listing
    listing="$(ps -Aww -o pid=,args=)" || return 0
    awk -v home="${WALK_HOME}" 'index($0, home) { print $1 }' <<<"$listing"
}

agent_walk_page() {
    agent_step 90 --profile "${WALK_HOME}/profile" open "file://${WALK_HOME}/page.html" &&
        [[ -s "${WALK_HOME}/args.txt" ]] &&
        grep -qx -- '--headless=new' "${WALK_HOME}/args.txt" &&
        ! grep -qxE -- "$SANDBOX_OFF" "${WALK_HOME}/args.txt" &&
        sandbox_clean "${WALK_HOME##*/}/profile" &&
        agent_step 90 click button &&
        agent_step 90 get title >"${WALK_HOME}/title" &&
        grep -q 'pressed' "${WALK_HOME}/title" &&
        agent_step 90 screenshot "${WALK_HOME}/shot.png" &&
        [[ -s "${WALK_HOME}/shot.png" ]]
}

# Stop what a walk started and delete its folder, also after a failed walk.
end_walk_agent() {
    local signal pid tries
    [[ -n "$WALK_HOME" ]] || return 0
    if [[ -n "${WALK_WRAPPER:-}" && -n "${WALK_BIN:-}" && -d "${WALK_HOME}/proj" ]]; then
        agent_step 20 close >/dev/null 2>&1 || true
    fi
    for signal in 0 TERM KILL; do
        for pid in $(agent_walk_processes); do
            kill -s "$signal" "$pid" 2>/dev/null || true
        done
        for (( tries = 0; tries < 15; tries++ )); do
            [[ -n "$(agent_walk_processes)" ]] || break 2
            sleep 0.2
        done
    done
    rm -rf "$WALK_HOME"
    WALK_HOME=""
    WALK_BIN=""
    WALK_WRAPPER=""
}

# Open a local page, press its button and read the changed title and a
# picture. Args: $1=program for AGENT_BROWSER_BIN (the staged launcher
# before the move, the installed bin link after it)
walk_agent_browser() {
    local result=0
    WALK_HOME="$(mktemp -d "/tmp/agent-browser-walk.XXXXXX")" || return 1
    WALK_BIN="$1"
    WALK_WRAPPER="$(agent_start_script || true)"
    mkdir -p "${WALK_HOME}/home" "${WALK_HOME}/sock" "${WALK_HOME}/profile" "${WALK_HOME}/proj"
    echo "$MODULES" >"${WALK_HOME}/install"
    echo "$WALK_BIN" >"${WALK_HOME}/program"
    echo "$WALK_WRAPPER" >"${WALK_HOME}/wrapper"
    printf '%s\n' '<!doctype html><title>waiting</title>' \
        '<button onclick="document.title=&quot;pressed&quot;">Press here</button>' >"${WALK_HOME}/page.html"
    printf '%s\n' '{"headed":true}' >"${WALK_HOME}/proj/agent-browser.json"
    if [[ -z "$WALK_WRAPPER" ]]; then
        echo "no agent-browser start script to run without a window" >"${WALK_HOME}/walk.log"
        result=1
    elif write_agent_standin "${WALK_HOME}/browser" "${WALK_HOME}/args.txt"; then
        agent_walk_page >"${WALK_HOME}/walk.log" 2>&1 || result=1
    else
        echo "no Chrome or Chromium to run without a window" >"${WALK_HOME}/walk.log"
        result=1
    fi
    if (( result )); then
        tail -5 "${WALK_HOME}/walk.log" >&2
    fi
    end_walk_agent
    return "$result"
}

# A run that was killed outright could not end its walk.
end_lost_walks() {
    local folder pattern
    case "$BROWSER_ID" in
        bladebro) pattern="/tmp/bladebro-walk.*" ;;
        agent-browser) pattern="/tmp/agent-browser-walk.*" ;;
    esac
    # shellcheck disable=SC2086
    for folder in $pattern; do
        if [[ -d "$folder" && -O "$folder" && "$(cat "${folder}/install" 2>/dev/null)" == "$MODULES" ]]; then
            WALK_HOME="$folder"
            if [[ "$BROWSER_ID" == "agent-browser" ]]; then
                WALK_BIN="$(cat "${folder}/program" 2>/dev/null || true)"
                WALK_WRAPPER="$(cat "${folder}/wrapper" 2>/dev/null || true)"
                if [[ -z "$WALK_WRAPPER" ]]; then
                    WALK_WRAPPER="$(agent_start_script || true)"
                fi
                end_walk_agent
            else
                end_walk
            fi
        fi
    done
}

# npm must report verified signatures and verified attestations for both
# packages of agent-browser, the program and its platform package. A proof
# with a missing attestation fails here, before anything of the new
# version runs.
# Args: $1=version
audit_agent() {
    local version="$1"
    local signatures="" attestations=""
    # shellcheck disable=SC2016
    bounded 120 /bin/bash -c 'cd "$1" && exec npm audit signatures' bash "$WORK" >"${WORK}/audit.log" 2>&1 ||
        fail "npm signatures of ${version} do not hold: $(npm_reason "${WORK}/audit.log")" 2
    signatures="$(awk '/verified (registry )?signatures/ { print $1; exit }' "${WORK}/audit.log")"
    attestations="$(awk '/verified attestations/ { print $1; exit }' "${WORK}/audit.log")"
    if [[ ! "$signatures" =~ ^[0-9]+$ || ! "$attestations" =~ ^[0-9]+$ || "$signatures" -lt 2 || "$attestations" -lt 2 ]]; then
        fail "npm attestations of ${version} do not cover both packages (signatures ${signatures:-none}, attestations ${attestations:-none})" 2
    fi
}

stage_agent() {
    local version="$1"
    local package="$2"
    local platform_dir="${WORK}/node_modules/${PLATFORM}"
    local native=""
    [[ -f "${platform_dir}/package.json" ]] || fail "${version} came without ${PLATFORM}" 2
    [[ "$(package_version "$platform_dir")" == "$version" ]] ||
        fail "${PLATFORM} is version $(package_version "$platform_dir" || echo unknown), not ${version}" 2
    native="$(native_program "$package")" || fail "${version} came without ${PLATFORM}" 2
    [[ -n "$native" ]] || fail "${version} came without ${PLATFORM}" 2
    audit_agent "$version"
    # A global install of npm nests the platform package. The staged copy gets
    # the same shape, so the digest of a first install can equal its digest.
    mkdir -p "${package}/node_modules" || fail "${version} could not be put together" 2
    mv "${platform_dir%/*}" "${package}/node_modules/" || fail "${version} could not be put together" 2
    # The first run of the npm launcher links the native program into the
    # package and points the bin entry at it. It runs once here, after the
    # proof, so the bin link of the install stays valid across the swap.
    bounded 60 node "${package}/bin/agent-browser.js" --version >"${WORK}/launcher.log" 2>&1 ||
        fail "the launcher of ${version} does not run: $(tail -1 "${WORK}/launcher.log")" 2
    [[ -f "${package}/bin/${BIN_NAME}" && -x "${package}/bin/${BIN_NAME}" ]] ||
        fail "the launcher of ${version} linked no ${BIN_NAME}" 2
    STAGED_DIGEST_EXCL="$(package_digest "$package" "./bin/${BIN_NAME}")"
    STAGED_DIGEST="$(package_digest "$package" "")"
    walk_agent_browser "${package}/bin/agent-browser.js" ||
        fail "${version} failed on the local page before the move" 2
}

# Put a version into the work folder and prove it there.
# Args: $1=version
stage() {
    local version="$1"
    local expected actual native entry package="${WORK}/node_modules/${PKG_NAME}"

    echo '{"private":true}' >"${WORK}/package.json"
    bounded 300 npm install --prefix "$WORK" --ignore-scripts --no-fund --no-audit "${PKG_NAME}@${version}" >"${WORK}/npm.log" 2>&1 ||
        fail "npm could not fetch ${version}: $(npm_reason "${WORK}/npm.log")" 2
    [[ "$(package_version "$package")" == "$version" ]] || fail "npm delivered another version than ${version}" 2

    case "$BROWSER_ID" in
        bladebro)
            native="$(native_program "$package")" || fail "${version} came without ${PLATFORM}" 2
            expected="$(curl -fsSL -m 60 "${RELEASE_URL:-}/v${version}/${PLATFORM}.sha256" | awk 'NR == 1 {print $1}')" ||
                fail "the release has no digest file for ${PLATFORM} ${version}" 2
            actual="$(sha256_of "$native")" || fail "${native} cannot be read" 2
            [[ "$expected" =~ ^[0-9a-f]{64}$ && "$actual" == "$expected" ]] ||
                fail "digest of ${PLATFORM} ${version} is ${actual}, the release says ${expected:-nothing}" 2
            # shellcheck disable=SC2016
            bounded 120 /bin/bash -c 'cd "$1" && exec npm audit signatures' bash "$WORK" >"${WORK}/audit.log" 2>&1 ||
                fail "npm signatures of ${version} do not hold: $(npm_reason "${WORK}/audit.log")" 2
            mkdir -p "${package}/node_modules"
            for entry in "${WORK}/node_modules"/*; do
                if [[ "$entry" != "$package" && ! -e "${package}/node_modules/${entry##*/}" ]]; then
                    mv "$entry" "${package}/node_modules/" || fail "${version} could not be put together" 2
                fi
            done
            walk node "${package}/bin.js" || fail "${version} failed on the local page before the move" 2
            ;;
        agent-browser)
            stage_agent "$version" "$package"
            ;;
    esac
}

# Bladebro reads its digest file from its release folder. The variable
# stays a Bladebro variable, as its job and its trials use it.
readonly RELEASE_URL="${BLADEBRO_UPDATE_RELEASE_URL:-https://github.com/dondai44423/bladebro/releases/download}"

# ───────────────────────────────────────────────────────────────
# 4. SWAP
# ───────────────────────────────────────────────────────────────

# The mark stands from before the first rename until the new version has passed
# its test and is recorded, so a kill in between is never taken for a finished
# update. It lies beside the install, on the disk that the renames happen on.

record_version() {
    sed -n 's/^version=//p' "$1" 2>/dev/null || true
}

# Keep the last record beside the new one, so a kill in between never
# leaves the install without a record.
record_rotate() {
    local version="$1"
    if [[ ! -f "$RECORD" ]]; then
        rm -f "$RECORD_PREVIOUS"
    elif [[ "$(record_version "$RECORD")" != "$version" ]]; then
        cp "$RECORD" "${RECORD_PREVIOUS}.new" && mv "${RECORD_PREVIOUS}.new" "$RECORD_PREVIOUS" || return 1
    fi
}

write_record() {
    local version="$1"
    case "$BROWSER_ID" in
        bladebro)
            local native bin_js binary_cjs
            native="$(native_program "$PACKAGE")" && native="$(sha256_of "$native")" || return 1
            bin_js="$(sha256_of "${PACKAGE}/bin.js")" || return 1
            binary_cjs="$(sha256_of "${PACKAGE}/binary.cjs")" || return 1
            [[ -n "$native" && -n "$bin_js" && -n "$binary_cjs" ]] || return 1
            printf 'version=%s\nnative=%s\nbin_js=%s\nbinary_cjs=%s\nupdated_at=%s\n' \
                "$version" "$native" "$bin_js" "$binary_cjs" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${RECORD}.new" || return 1
            ;;
        agent-browser)
            local digest
            digest="$(package_digest "$PACKAGE" "")"
            [[ "$digest" =~ ^[0-9a-f]{64}$ ]] || return 1
            printf 'version=%s\ndigest=%s\nupdated_at=%s\n' \
                "$version" "$digest" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${RECORD}.new" || return 1
            ;;
    esac
    record_rotate "$version" || return 1
    mv "${RECORD}.new" "$RECORD"
}

# After a way back the record of the version that left must not stay.
turn_record() {
    local version="$1"
    [[ "$(record_version "$RECORD")" != "$version" ]] || return 0
    rm -f "$RECORD"
    if [[ "$(record_version "$RECORD_PREVIOUS")" == "$version" ]]; then
        mv "$RECORD_PREVIOUS" "$RECORD"
    fi
}

# Delete what an earlier run left, and keep the last copy to go back to.
tidy() {
    if [[ ! -e "$PREVIOUS" && -d "$OLDER" ]]; then
        mv "$OLDER" "$PREVIOUS"
    fi
    rm -rf "$OLDER" "$INCOMING" "$REJECTED"
    rm -f "$SWAPPING"
}

# Mend what a killed run left. Without the mark a missing install was removed by
# a person and stays away. A version that stands untested keeps its mark. One
# that stands and is held was on its way out, because no update moves it in.
repair_swap() {
    local current
    if [[ -f "$SWAPPING" && ! -e "$PACKAGE" && -d "$PREVIOUS" ]]; then
        mv "$PREVIOUS" "$PACKAGE" || fail "the install is missing and ${PREVIOUS} could not be put back" 4
        turn_record "$(package_version "$PACKAGE" || true)"
        log "restored the install that an interrupted run had moved away"
    elif [[ -f "$SWAPPING" && -e "$PACKAGE" ]]; then
        current="$(package_version "$PACKAGE")" || return 0
        if [[ "$(cat "$SWAPPING")" != "$current" ]]; then
            turn_record "$current"
        elif [[ "$(cat "$HELD" 2>/dev/null || true)" == "$current" && -d "$PREVIOUS" ]] && ! daemon_runs; then
            go_back "$current" || fail "could not finish the way back from ${current}" 4
            log "finished an interrupted way back: ${current} is held, $(package_version "$PACKAGE" || true) is back"
            return 0
        else
            return 0
        fi
    fi
    tidy
}

# Put the previous version back and hold the one that leaves.
go_back() {
    local rejected="$1"
    [[ -d "$PREVIOUS" ]] || return 1
    echo "$rejected" >"$HELD" || return 1
    rm -rf "$REJECTED"
    mv "$PACKAGE" "$REJECTED" || return 1
    mv "$PREVIOUS" "$PACKAGE" || return 1
    turn_record "$(package_version "$PACKAGE" || true)"
    tidy
}

# Test the version that stands in the install and keep it or go back.
prove() {
    local version="$1" previous walked=0
    case "$BROWSER_ID" in
        bladebro) walk "${PREFIX}/bin/bladebro" && walked=1 ;;
        agent-browser) walk_agent_browser "${PREFIX}/bin/agent-browser" && walked=1 ;;
    esac
    if (( walked == 0 )); then
        previous="$(package_version "$PREVIOUS" || true)"
        go_back "$version" ||
            fail "${version} failed and ${previous:-the old version} could not be put back; run: npm install -g --ignore-scripts ${PKG_NAME}@${previous:-${FALLBACK_VERSION:-previous-version}}" 4
        fail "${version} failed after the move, ${previous} is back and ${version} is held" 3
    fi
    write_record "$version" || fail "${version} works but its record could not be written, the next run tries again" 2
    rm -rf "$OLDER"
    rm -f "$HELD"
    rm -f "$SWAPPING"
    log "updated to ${version}, the old one stays for a rollback"
}

update() {
    local check_only="$1"
    local current newest

    current="$(package_version "$PACKAGE")" || fail "no ${DISPLAY} in ${MODULES}; install it with install.sh" 2
    is_version "$current" || fail "the installed version is no plain one: ${current}" 2
    if [[ -f "$SWAPPING" ]]; then
        if [[ "$check_only" == "--check" ]]; then
            log "untested: an interrupted run left ${current}, the next update tests it"
        elif daemon_runs; then
            log "waiting: ${DAEMON_PHRASE} is in use, ${current} is not tested yet"
        else
            prove "$current"
        fi
        return 0
    fi
    # Installed by hand, or left by a first install that was cut off. An update
    # would keep it as the version to go back to, although nobody proved it.
    if [[ "$BROWSER_ID" == "agent-browser" && "$(record_version "$RECORD")" != "$current" ]]; then
        fail "${current} has no record, so nobody proved it; run install.sh" 2
    fi

    bounded 60 npm view "$PKG_NAME" version >"${WORK}/newest" 2>/dev/null || fail "npm gave no newest version, staying on ${current}" 2
    newest="$(cat "${WORK}/newest")"
    is_version "$newest" || fail "npm names no plain version: ${newest}" 2

    if ! is_newer "$newest" "$current"; then
        log "current: ${current}"
        return 0
    fi
    if [[ "$(cat "$HELD" 2>/dev/null || true)" == "$newest" ]]; then
        log "held: ${newest} was taken out before, staying on ${current}"
        return 0
    fi
    if [[ "$check_only" == "--check" ]]; then
        log "available: ${newest}, installed is ${current}"
        return 0
    fi
    if daemon_runs; then
        log "waiting: ${DAEMON_PHRASE} is in use, staying on ${current}"
        return 0
    fi

    stage "$newest"
    # The copy into the target folder can take a while, the renames cannot.
    mv "${WORK}/node_modules/${PKG_NAME}" "$INCOMING" || fail "${newest} could not be copied beside the install, staying on ${current}" 2
    if daemon_runs; then
        rm -rf "$INCOMING"
        log "waiting: ${DAEMON_PHRASE} started meanwhile, staying on ${current}"
        return 0
    fi
    echo "$newest" >"$SWAPPING" || fail "no mark could be written in ${MODULES}, staying on ${current}" 2
    if [[ -d "$PREVIOUS" ]]; then
        mv "$PREVIOUS" "$OLDER" || fail "${PREVIOUS} could not be moved, staying on ${current}" 2
    fi
    mv "$PACKAGE" "$PREVIOUS" || fail "${PACKAGE} could not be moved, staying on ${current}" 2
    if ! mv "$INCOMING" "$PACKAGE"; then
        repair_swap
        fail "${newest} could not be moved in, ${current} is back" 3
    fi
    prove "$newest"
}

rollback() {
    local current previous
    current="$(package_version "$PACKAGE")" || fail "the installed version cannot be read" 2
    previous="$(package_version "$PREVIOUS")" || fail "no previous version to go back to" 2
    if daemon_runs; then
        fail "${DAEMON_PHRASE} is in use${DAEMON_STOP_HINT}" 2
    fi
    # Held first, because a mark without it reads as an update to finish.
    echo "$current" >"$HELD" || fail "${HELD} could not be written, staying on ${current}" 2
    echo "$current" >"$SWAPPING" || fail "no mark could be written in ${MODULES}, staying on ${current}" 2
    go_back "$current" || fail "could not put ${previous} back; run: npm install -g --ignore-scripts ${PKG_NAME}@${previous}" 4
    log "rolled back: ${current} to ${previous}, ${current} is held until a newer one appears"
}

# npm can answer well and leave the folder, so the folder decides.
uninstall_first() {
    bounded 120 npm uninstall -g --prefix "$PREFIX" --ignore-scripts "$PKG_NAME" >"${WORK}/uninstall.log" 2>&1 || true
    [[ ! -e "$PACKAGE" ]] ||
        fail "${PACKAGE} could not be removed; run: npm uninstall -g --prefix '${PREFIX}' ${PKG_NAME}" 4
}

# The first install of agent-browser. It refuses when a proved version is
# already there, stages and proves the newest version, installs exactly that
# version, compares its digest, tests the installed program and writes
# the record. On a failure after the install it removes the program again.
# The record comes last, so a version without one was never proved: a killed
# run or a person left it, and this run replaces it once the new one is proved.
install_first() {
    local newest standing installed_excl installed_full
    case "$BROWSER_ID" in
        bladebro) fail "Bladebro is installed with scripts/install.sh" 2 ;;
    esac
    if [[ -e "$PACKAGE" ]]; then
        standing="$(package_version "$PACKAGE" || true)"
        if [[ -f "$SWAPPING" || ( -n "$standing" && "$(record_version "$RECORD")" == "$standing" ) ]]; then
            fail "agent-browser is already installed in ${MODULES}; use update" 2
        fi
        if daemon_runs; then
            fail "${DAEMON_PHRASE} is in use${DAEMON_STOP_HINT}" 2
        fi
    fi
    bounded 60 npm view "$PKG_NAME" version >"${WORK}/newest" 2>/dev/null || fail "npm gave no newest version" 2
    newest="$(cat "${WORK}/newest")"
    is_version "$newest" || fail "npm names no plain version: ${newest}" 2
    if [[ "$(cat "$HELD" 2>/dev/null || true)" == "$newest" ]]; then
        fail "${newest} was taken out before; remove ${HELD} by hand to install it" 2
    fi
    stage "$newest"
    # The stage takes a while, so a session may have started since the first look.
    if [[ -e "$PACKAGE" ]] && daemon_runs; then
        fail "${DAEMON_PHRASE} is in use${DAEMON_STOP_HINT}" 2
    fi
    # An old record of the same version would vouch for an install cut off here.
    rm -f "$RECORD" "$RECORD_PREVIOUS" || fail "${RECORD} could not be removed" 2
    if [[ -e "$PACKAGE" ]]; then
        uninstall_first
        log "removed ${standing:-a broken install}, which had no record"
    fi
    bounded 300 npm install -g --prefix "$PREFIX" --ignore-scripts --no-fund --no-audit "${PKG_NAME}@${newest}" >"${WORK}/install.log" 2>&1 || {
        uninstall_first
        fail "npm could not install ${newest}: $(npm_reason "${WORK}/install.log")" 2
    }
    installed_excl="$(package_digest "$PACKAGE" "./bin/${BIN_NAME}")"
    if [[ "$installed_excl" != "$STAGED_DIGEST_EXCL" ]]; then
        uninstall_first
        fail "the installed ${newest} differs from the proved copy and was removed" 2
    fi
    bounded 60 "${PREFIX}/bin/agent-browser" --version >"${WORK}/first.log" 2>&1 || {
        uninstall_first
        fail "the launcher of ${newest} does not run after the install; removed it" 2
    }
    installed_full="$(package_digest "$PACKAGE" "")"
    if [[ "$installed_full" != "$STAGED_DIGEST" ]]; then
        uninstall_first
        fail "the installed ${newest} differs from the proved copy and was removed" 2
    fi
    if ! walk_agent_browser "${PREFIX}/bin/agent-browser"; then
        uninstall_first
        fail "${newest} failed on the local page after the install; removed it" 2
    fi
    if ! write_record "$newest"; then
        uninstall_first
        fail "${newest} works but its record could not be written; removed it" 2
    fi
    log "installed: ${newest}"
}

# ───────────────────────────────────────────────────────────────
# 5. STATUS AND JOB
# ───────────────────────────────────────────────────────────────

# The job asks npm for its folder at each run, so a new node version can leave
# it behind on another folder than the one a person uses.
job_state() {
    local path prefix key
    key="$(prefix_plist_key)"
    if [[ ! -f "$JOB_PLIST" ]]; then
        echo none
        return 0
    fi
    prefix="$(/usr/libexec/PlistBuddy -c "Print :EnvironmentVariables:${key}" "$JOB_PLIST" 2>/dev/null || true)"
    path="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:PATH' "$JOB_PLIST" 2>/dev/null || true)"
    [[ -n "$prefix" ]] || prefix="$(PATH="$path" npm prefix -g 2>/dev/null || true)"
    if [[ "$prefix" == "$PREFIX" ]]; then
        echo "$JOB_PLIST"
    else
        echo "${JOB_PLIST} WARNING: it updates ${prefix:-nothing}, not ${PREFIX}; run install-job again"
    fi
}

show_status() {
    printf 'installed: %s\n' "$(package_version "$PACKAGE" || echo none)"
    printf 'previous:  %s\n' "$(package_version "$PREVIOUS" || echo none)"
    printf 'held:      %s\n' "$(cat "$HELD" 2>/dev/null || echo none)"
    printf 'job:       %s\n' "$(job_state)"
    printf 'last run:  %s\n' "$(tail -1 "$LOG" 2>/dev/null || echo none)"
    if [[ -f "$SWAPPING" ]]; then
        printf 'unfinished: the move to or from %s, a run is busy or the next update repairs it\n' "$(cat "$SWAPPING")"
    fi
}

# The copy in the state folder must stay complete without the checkout, so
# the job files travel together. The caller of the mode is the job script,
# the shared updater stands beside it, and agent-browser also takes its
# start script, its browser stand-in and its config along.
copy_job_files() {
    local caller="$1"
    local shared_src shared_dst entry src dst mode
    shared_src="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
    shared_dst="${STATE_DIR}/browser-auto-update.sh"
    # Before the first copy, or a missing file leaves a job of two versions.
    if [[ "$BROWSER_ID" == "agent-browser" ]]; then
        for entry in agent-browser.sh headless-chrome.sh agent-browser.json; do
            [[ -f "$(dirname "$caller")/${entry}" ]] || fail "the job needs ${entry} beside auto-update.sh" 2
        done
    fi
    mkdir -p "$STATE_DIR" "$(dirname "$JOB_PLIST")"
    if [[ "$caller" != "$JOB_SCRIPT" ]]; then
        install -m 755 "$caller" "${JOB_SCRIPT}.new" || fail "the script could not be copied to ${STATE_DIR}" 2
        mv "${JOB_SCRIPT}.new" "$JOB_SCRIPT" || fail "${JOB_SCRIPT} could not be replaced" 2
    fi
    if [[ "$shared_src" != "$shared_dst" ]]; then
        install -m 755 "$shared_src" "${shared_dst}.new" || fail "the shared updater could not be copied to ${STATE_DIR}" 2
        mv "${shared_dst}.new" "$shared_dst" || fail "${shared_dst} could not be replaced" 2
    fi
    case "$BROWSER_ID" in
        agent-browser)
            for entry in agent-browser.sh headless-chrome.sh agent-browser.json; do
                src="$(dirname "$caller")/${entry}"
                dst="${STATE_DIR}/${entry}"
                mode="755"
                if [[ "$entry" == "agent-browser.json" ]]; then
                    mode="644"
                fi
                if [[ "$src" != "$dst" ]]; then
                    install -m "$mode" "$src" "${dst}.new" || fail "${entry} could not be copied to ${STATE_DIR}" 2
                    mv "${dst}.new" "$dst" || fail "${dst} could not be replaced" 2
                fi
            done
            ;;
    esac
}

install_job() {
    local self="$1" node_dir="" candidate value prefix_entry="" tries
    [[ "$(uname -s)" == "Darwin" ]] || fail "install-job is for macOS; elsewhere let the scheduler of the host run 'auto-update.sh update'" 1
    [[ -d "$PACKAGE" ]] || fail "no ${DISPLAY} in ${MODULES}; install it with install.sh" 2
    [[ -n "$self" ]] || fail "run install-job through scripts/auto-update.sh" 2
    # A link to node follows a change of the node version, the folder of one
    # version does not, so a link for the same node wins over the first match.
    while IFS= read -r candidate; do
        if [[ -L "$candidate" && "$candidate" -ef "$(command -v node)" && -x "${candidate%/*}/npm" ]]; then
            node_dir="${candidate%/*}"
            break
        fi
    done < <(type -aP node)
    if [[ -z "$node_dir" ]]; then
        node_dir="$(dirname "$(command -v node)")"
        log "note: the job is tied to ${node_dir}; after a change of the node version run install-job again"
    fi
    for value in "$HOME" "$STATE_DIR" "$PREFIX" "$node_dir"; do
        [[ "$value" != *[\<\>\&]* ]] || fail "a path holds a sign that a job file cannot: ${value}" 2
    done
    [[ -x "${node_dir}/npm" ]] || fail "npm does not lie beside node in ${node_dir}, so the job would not find it" 2
    if prefix_env_set; then
        prefix_entry="<key>$(prefix_plist_key)</key><string>${PREFIX}</string>"
    fi

    # A copy, so another branch in the checkout never changes what the job runs.
    copy_job_files "$self"
    cat >"${STATE_DIR}/job.plist" <<EOF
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
        <string>update</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>${node_dir}:/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin</string>
        <key>${HOME_PLIST_KEY}</key>
        <string>${STATE_DIR}</string>
        ${prefix_entry}
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>StartInterval</key>
    <integer>${JOB_SECONDS}</integer>
    <key>StandardErrorPath</key>
    <string>${STATE_DIR}/job.err</string>
</dict>
</plist>
EOF
    plutil -lint -s "${STATE_DIR}/job.plist" || fail "the job file is not valid" 2
    launchctl bootout "gui/$(id -u)/${JOB_LABEL}" 2>/dev/null || true
    mv "${STATE_DIR}/job.plist" "$JOB_PLIST" || fail "${JOB_PLIST} could not be written" 2
    # An old job can take a moment to leave after bootout has answered.
    for (( tries = 0; tries < 10; tries++ )); do
        if launchctl bootstrap "gui/$(id -u)" "$JOB_PLIST" 2>/dev/null; then
            log "job installed: ${JOB_PLIST}, at login and every six hours"
            return 0
        fi
        sleep 1
    done
    rm -f "$JOB_PLIST"
    fail "launchd refused the job, none is installed" 2
}

remove_job() {
    launchctl bootout "gui/$(id -u)/${JOB_LABEL}" 2>/dev/null || true
    rm -f "$JOB_PLIST"
    log "job removed; ${DISPLAY} itself stays"
}

# ───────────────────────────────────────────────────────────────
# 6. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local verb="${1:-}"
    local option="${2:-}"
    local self shared_self
    case "$verb" in
        -h | --help) usage; exit 0 ;;
        update) [[ $# -eq 1 || ( $# -eq 2 && "$option" == "--check" ) ]] || { usage >&2; exit 1; } ;;
        rollback | status | install-job | remove-job | install) [[ $# -eq 1 ]] || { usage >&2; exit 1; } ;;
        *) usage >&2; exit 1 ;;
    esac
    PLATFORM="$(platform_package)" || fail "no ${DISPLAY} build for this platform" 1
    case "$BROWSER_ID" in
        agent-browser)
            # The launcher names its program without gnu and puts musl before the processor.
            BIN_NAME="agent-browser-${PLATFORM##*cli-}"
            case "$BIN_NAME" in
                *-gnu) BIN_NAME="${BIN_NAME%-gnu}" ;;
                *-musl) BIN_NAME="${BIN_NAME%-musl}" && BIN_NAME="${BIN_NAME/linux-/linux-musl-}" ;;
            esac
            ;;
    esac
    if [[ "$verb" == "remove-job" ]]; then
        remove_job
        return 0
    fi
    find_install
    self="${CALLER_SCRIPT:-}"
    shared_self="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
    case "$verb" in
        status) show_status; return 0 ;;
        # Without the lock, because the first run of the job starts at once.
        install-job) install_job "$self"; return 0 ;;
    esac
    [[ "$(locked_env_value)" == "$MODULES" ]] || run_locked "$shared_self" "$@"
    clear_locked_env

    trap cleanup EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM
    end_lost_walks
    repair_swap
    mkdir -p "$STATE_DIR" || fail "${STATE_DIR} cannot be made" 2
    rm -rf "$STATE_DIR"/work.*
    WORK="$(mktemp -d "${STATE_DIR}/work.XXXXXX")" || fail "no work folder in ${STATE_DIR}" 2
    case "$verb" in
        update) update "$option" ;;
        rollback) rollback ;;
        install) install_first ;;
    esac
}

# The first argument names the browser. The thin caller of each mode sets
# it, so the verbs, messages and exit codes of Bladebro stay as they are.
case "${1:-}" in
    -h | --help)
        usage
        exit 0
        ;;
    bladebro | agent-browser)
        set_browser_config "$1" || { usage >&2; exit 1; }
        shift
        ;;
    *)
        usage >&2
        exit 1
        ;;
esac

main "$@"
