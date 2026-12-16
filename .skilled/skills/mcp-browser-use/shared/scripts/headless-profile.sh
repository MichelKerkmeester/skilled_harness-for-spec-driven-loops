#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: HEADLESS SIGNED-IN BROWSER
# ───────────────────────────────────────────────────────────────
# Runs a signed-in browser with no window, so agent browsing never
# touches a screen the user is looking at. It launches the browser with
# --headless=new and a loopback debug port, and prints the address a CDP
# client (chrome-devtools-mcp --browserUrl, bdg --chrome-ws-url) uses.
#
# Two profile models, chosen by browser:
#   aside   clone   Copies the user's real Aside profile, so every login
#                   the user has in Aside works at once. The real profile
#                   is only read. `refresh` takes a new copy.
#   chrome  agent   A dedicated agent profile that persists in the state
#                   folder. Branded Chrome encrypts cookies in a copied
#                   data folder with a different key, so a clone arrives
#                   signed out. The user signs in once with `login`.
#
# Both folders hold live session cookies, so the state root is 0700
# and `wipe` deletes the folder for that browser.
#
# Usage: headless-profile.sh <start|status|stop|refresh|login|wipe> [options]
#   --browser <aside|chrome>   Browser to run (default: aside)
#   --profile <dir>            Aside profile folder to clone (default: Default)
#   --source-dir <path>        Override the Aside user data dir to clone
#   --binary <path>            Override the browser executable
#   --port <n>                 Loopback debug port (default: 9333)
#   --url <url>                Page that `login` opens (default: about:blank)
#   --json                     Print one JSON object instead of text
#
# `login` is the one command that shows a window: the user runs it once to
# sign the chrome agent profile in, then closes the window.
#
# Exit codes: 0 ok, 1 runtime failure, 2 usage error, 3 not running

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. DEFAULTS
# ───────────────────────────────────────────────────────────────
readonly DEFAULT_PORT=9333
readonly STARTUP_WAIT_SECONDS=30
readonly STATE_ROOT="${SKILLED_HEADLESS_STATE:-${XDG_STATE_HOME:-$HOME/.local/state}/skilled/headless-browser}"

COMMAND=""
BROWSER="aside"
PROFILE="Default"
SOURCE_DIR=""
BINARY=""
PORT="$DEFAULT_PORT"
LOGIN_URL="about:blank"
JSON_MODE=false
RUNNING_PORT=""
PROFILE_MODEL=""
DATA_DIR=""
PID_FILE=""
LOG_FILE=""

# ───────────────────────────────────────────────────────────────
# 2. OUTPUT HELPERS
# ───────────────────────────────────────────────────────────────
# Paths come from the environment and may hold any byte, so every control
# character is escaped, not only the quote and the backslash.
json_escape() {
    local str="$1" out="" char code i
    for (( i = 0; i < ${#str}; i++ )); do
        char="${str:i:1}"
        case "$char" in
            "\\") out+="\\\\" ;;
            '"') out+='\"' ;;
            $'\n') out+='\n' ;;
            $'\r') out+='\r' ;;
            $'\t') out+='\t' ;;
            *)
                printf -v code '%d' "'$char"
                if (( code >= 0 && code < 32 )); then
                    printf -v char '\\u%04x' "$code"
                fi
                out+="$char"
                ;;
        esac
    done
    printf '%s' "$out"
}

# Prints the result as text or as one JSON object. Arguments: state, message.
report() {
    local state="$1" message="$2"
    if [[ "$JSON_MODE" == true ]]; then
        printf '{"state":"%s","browser":"%s","profileModel":"%s","port":%s,"browserUrl":"http://127.0.0.1:%s","dataDir":"%s","message":"%s"}\n' \
            "$state" "$BROWSER" "$PROFILE_MODEL" "$PORT" "$PORT" "$(json_escape "$DATA_DIR")" "$(json_escape "$message")"
    else
        printf '%s: %s\n' "$state" "$message"
        if [[ "$state" == "running" ]]; then
            printf 'browserUrl=http://127.0.0.1:%s\n' "$PORT"
        fi
    fi
}

die() {
    printf 'ERROR: %s\n' "$1" >&2
    exit "${2:-1}"
}

usage() {
    sed -n '2,34p' "$0" | sed 's/^# \{0,1\}//'
}

# ───────────────────────────────────────────────────────────────
# 3. ARGUMENTS
# ───────────────────────────────────────────────────────────────
# A missing option value is a usage error, so it exits 2 like every other
# one. Arguments: the option, the number of words left including it.
need_value() {
    [[ "$2" -ge 2 ]] || die "$1 needs a value" 2
}

parse_args() {
    [[ $# -gt 0 ]] || { usage; exit 2; }
    case "$1" in -h|--help) usage; exit 0 ;; esac
    COMMAND="$1"
    shift
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --browser) need_value "$1" "$#"; BROWSER="$2"; shift 2 ;;
            --profile) need_value "$1" "$#"; PROFILE="$2"; shift 2 ;;
            --source-dir) need_value "$1" "$#"; SOURCE_DIR="$2"; shift 2 ;;
            --binary) need_value "$1" "$#"; BINARY="$2"; shift 2 ;;
            --port) need_value "$1" "$#"; PORT="$2"; shift 2 ;;
            --url) need_value "$1" "$#"; LOGIN_URL="$2"; shift 2 ;;
            --json) JSON_MODE=true; shift ;;
            -h|--help) usage; exit 0 ;;
            *) die "unknown option: $1" 2 ;;
        esac
    done
    if [[ ! "$PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( PORT > 65535 )); then
        die "--port must be a port number from 1 to 65535" 2
    fi
    case "$COMMAND" in
        start|status|stop|refresh|login|wipe) ;;
        *) die "unknown command: $COMMAND" 2 ;;
    esac
}

# Fills in the profile model, folders and binary for the chosen browser.
resolve_browser() {
    case "$BROWSER" in
        aside)
            PROFILE_MODEL="clone"
            [[ -n "$SOURCE_DIR" ]] || SOURCE_DIR="$HOME/Library/Application Support/Aside"
            [[ -n "$BINARY" ]] || BINARY="/Applications/Aside.app/Contents/MacOS/Aside"
            ;;
        chrome)
            PROFILE_MODEL="agent"
            PROFILE="Default"
            if [[ -z "$BINARY" ]]; then
                if [[ "$(uname -s)" == "Darwin" ]]; then
                    BINARY="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
                else
                    BINARY="$(command -v google-chrome || command -v google-chrome-stable || true)"
                fi
            fi
            ;;
        *) die "--browser must be aside or chrome" 2 ;;
    esac
    DATA_DIR="$STATE_ROOT/$BROWSER"
    PID_FILE="$STATE_ROOT/$BROWSER.pid"
    LOG_FILE="$STATE_ROOT/$BROWSER.log"
}

# ───────────────────────────────────────────────────────────────
# 4. PROCESS HELPERS
# ───────────────────────────────────────────────────────────────
# The pid file holds "<pid> <port>", so a browser on another port is never
# mistaken for this one. Sets RUNNING_PORT when the recorded pid is alive.
# After a crash or a reboot the recorded pid can belong to an unrelated
# process, so a pid only counts when its command line names this data folder.
running_pid() {
    local pid recorded_port command_line
    [[ -f "$PID_FILE" ]] || return 1
    read -r pid recorded_port <"$PID_FILE" || true
    [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null || return 1
    command_line="$(ps -ww -p "$pid" -o command= 2>/dev/null || true)"
    [[ "$command_line" == *"--user-data-dir=$DATA_DIR"* ]] || return 1
    RUNNING_PORT="${recorded_port:-$PORT}"
    printf '%s' "$pid"
}

port_answers() {
    curl -fsS --max-time 2 "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1
}

# Some Chromium builds start headless with only internal UI targets, and
# CDP clients that list pages then find nothing to drive. One blank page
# gives them a target.
ensure_page_target() {
    if ! curl -fsS --max-time 2 "http://127.0.0.1:$PORT/json/list" | grep -q '"type": *"page"'; then
        curl -fsS --max-time 5 -X PUT "http://127.0.0.1:$PORT/json/new?about:blank" >/dev/null
    fi
}

stop_browser() {
    local pid waited=0
    pid="$(running_pid)" || { rm -f "$PID_FILE"; return 0; }
    kill "$pid" 2>/dev/null || true
    while kill -0 "$pid" 2>/dev/null && [[ $waited -lt 10 ]]; do
        sleep 1
        waited=$((waited + 1))
    done
    if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
}

clear_locks() {
    rm -f "$DATA_DIR"/SingletonLock "$DATA_DIR"/SingletonSocket "$DATA_DIR"/SingletonCookie "$DATA_DIR"/DevToolsActivePort
}

prepare_state_root() {
    mkdir -p "$STATE_ROOT"
    chmod 700 "$STATE_ROOT"
}

# ───────────────────────────────────────────────────────────────
# 5. PROFILE FOLDERS
# ───────────────────────────────────────────────────────────────
# Copies the Aside user data dir. On APFS `cp -c` makes a copy-on-write
# clone, which is instant and takes no extra disk until either side changes.
clone_profile() {
    [[ -d "$SOURCE_DIR/$PROFILE" ]] || die "profile not found: $SOURCE_DIR/$PROFILE"
    prepare_state_root
    rm -rf "$DATA_DIR"
    if [[ "$(uname -s)" == "Darwin" ]]; then
        cp -cR "$SOURCE_DIR" "$DATA_DIR" 2>/dev/null || cp -R "$SOURCE_DIR" "$DATA_DIR"
    else
        cp -a --reflink=auto "$SOURCE_DIR" "$DATA_DIR"
    fi
    clear_locks
}

ensure_data_dir() {
    if [[ "$PROFILE_MODEL" == "clone" ]]; then
        [[ -d "$DATA_DIR/$PROFILE" ]] || clone_profile
    else
        prepare_state_root
        mkdir -p "$DATA_DIR"
    fi
    clear_locks
}

# ───────────────────────────────────────────────────────────────
# 6. COMMANDS
# ───────────────────────────────────────────────────────────────
cmd_start() {
    local pid waited=0
    if pid="$(running_pid)"; then
        running_pid >/dev/null
        if [[ "$RUNNING_PORT" != "$PORT" ]]; then
            die "headless $BROWSER already runs on port $RUNNING_PORT as pid $pid; stop it first or pass --port $RUNNING_PORT"
        fi
        if port_answers; then
            ensure_page_target
            report running "already running as pid $pid"
            return 0
        fi
        stop_browser
    fi
    [[ -x "$BINARY" ]] || die "browser binary not found: $BINARY"
    port_answers && die "port $PORT is already in use by another process; pass --port"
    ensure_data_dir
    nohup "$BINARY" \
        --headless=new \
        --user-data-dir="$DATA_DIR" \
        --profile-directory="$PROFILE" \
        --remote-debugging-address=127.0.0.1 \
        --remote-debugging-port="$PORT" \
        --no-first-run \
        --no-default-browser-check \
        about:blank >"$LOG_FILE" 2>&1 &
    printf '%s %s\n' "$!" "$PORT" >"$PID_FILE"
    while ! port_answers; do
        if ! running_pid >/dev/null; then
            rm -f "$PID_FILE"
            die "browser exited during startup; see $LOG_FILE"
        fi
        # A browser that never answers would otherwise keep running unseen.
        if [[ $waited -ge $STARTUP_WAIT_SECONDS ]]; then
            stop_browser
            die "debug port $PORT did not answer within ${STARTUP_WAIT_SECONDS}s; see $LOG_FILE"
        fi
        sleep 1
        waited=$((waited + 1))
    done
    ensure_page_target
    report running "started as pid $(running_pid)"
}

cmd_status() {
    local pid=""
    if pid="$(running_pid)"; then
        running_pid >/dev/null
        PORT="$RUNNING_PORT"
    fi
    if [[ -n "$pid" ]] && port_answers; then
        report running "pid $pid"
    else
        report stopped "no headless $BROWSER is running"
        exit 3
    fi
}

# Opens the agent profile with a window so the user can sign in. The user
# starts this, never the agent, because it is the one visible step.
cmd_login() {
    [[ "$PROFILE_MODEL" == "agent" ]] || die "$BROWSER clones the real profile and needs no login; sign in to the site in $BROWSER itself, then run refresh" 2
    [[ -x "$BINARY" ]] || die "browser binary not found: $BINARY"
    stop_browser
    ensure_data_dir
    local status=0
    "$BINARY" --user-data-dir="$DATA_DIR" --no-first-run --no-default-browser-check "$LOGIN_URL" >"$LOG_FILE" 2>&1 || status=$?
    [[ "$status" -eq 0 ]] || die "login browser exited with status $status; see $LOG_FILE"
    report stopped "login window closed; start runs this profile headless"
}

cmd_refresh() {
    [[ "$PROFILE_MODEL" == "clone" ]] || die "$BROWSER uses a persistent agent profile; use login to add a site" 2
    stop_browser
    clone_profile
    cmd_start
}

main() {
    parse_args "$@"
    resolve_browser
    case "$COMMAND" in
        start) cmd_start ;;
        status) cmd_status ;;
        stop) stop_browser; report stopped "stopped; the profile folder is kept" ;;
        refresh) cmd_refresh ;;
        login) cmd_login ;;
        wipe) stop_browser; rm -rf "$DATA_DIR" "$LOG_FILE"; report wiped "profile folder deleted" ;;
    esac
}

main "$@"
