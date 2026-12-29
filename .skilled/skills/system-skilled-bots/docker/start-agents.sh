#!/bin/sh
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENTS START
# ───────────────────────────────────────────────────────────────
# Keeps the agents container up and runs the Claude app bridge while
# its switch file exists. Output lands in one private log on the work
# volume. Every refusal names its folder and the next step.
# Once a day it also brings the AI tools in the home volume to their
# newest release, in the background and beside running sessions.

set -u

AGENTS_ROOT="${AGENTS_ROOT:-/srv/agents}"
HOME_DIR="${HOME:-/home/bots}"
RESTART_DELAY="${AGENTS_RESTART_DELAY:-30}"
APP_ON="$AGENTS_ROOT/app-on"
APP_DIR="$AGENTS_ROOT/jobs/app"
APP_LOG="$AGENTS_ROOT/app.log"
APP_LOG_LIMIT=10485760
LOG_CHECK_ROUNDS=60
CONTAINER_LOG="${AGENTS_CONTAINER_LOG:-}"
TOOLS_UPDATER="${AGENTS_TOOLS_UPDATER:-/opt/bots/update-agent-tools.cjs}"
TOOLS_INTERVAL=86400
TOOLS_RETRY=3600

# A delay that is not a positive number would turn a quick exit into a spin.
if ! awk -v seconds="$RESTART_DELAY" \
    'BEGIN { exit !(seconds ~ /^[0-9]+([.][0-9]+)?$/ && (seconds + 0) > 0) }' 2>/dev/null; then
    RESTART_DELAY=30
fi

fail() {
    printf 'agents-start: %s\n' "$1" >&2
    printf 'agents-start: next step: %s\n' "$2" >&2
    exit 1
}

for folder in "$AGENTS_ROOT" "$HOME_DIR"; do
    if [ ! -d "$folder" ]; then
        fail "the folder $folder does not exist" \
            "recreate the container with docker compose up -d so the named volumes exist"
    fi
    probe="$folder/.agents-start-write-test"
    rm -f "$probe" 2>/dev/null || true
    if ! ( set -C; : > "$probe" ) 2>/dev/null; then
        fail "the folder $folder cannot be written by the bots user" \
            "make it writable by user 10001, then restart with docker compose restart agents"
    fi
    rm -f "$probe"
done

for folder in repos jobs records; do
    if ! mkdir -p "$AGENTS_ROOT/$folder"; then
        fail "the folder $AGENTS_ROOT/$folder cannot be made" \
            "make $AGENTS_ROOT writable by user 10001, then restart with docker compose restart agents"
    fi
    if ! chmod 700 "$AGENTS_ROOT/$folder"; then
        fail "the folder $AGENTS_ROOT/$folder cannot be made private" \
            "make $AGENTS_ROOT/$folder writable by user 10001, then restart with docker compose restart agents"
    fi
done

child_pid=""
sleep_pid=""
log_ticks=0
tools_pid=""
tools_next=0

stop_child() {
    if [ -n "$child_pid" ]; then
        if kill -0 "-$child_pid" 2>/dev/null || kill -0 "$child_pid" 2>/dev/null; then
            kill -TERM "-$child_pid" 2>/dev/null || kill -TERM "$child_pid" 2>/dev/null || true
            n=0
            while kill -0 "-$child_pid" 2>/dev/null || kill -0 "$child_pid" 2>/dev/null; do
                [ "$n" -lt 50 ] || break
                sleep 0.1
                n=$((n + 1))
            done
            kill -KILL "-$child_pid" 2>/dev/null || kill -KILL "$child_pid" 2>/dev/null || true
        fi
        wait "$child_pid" 2>/dev/null || true
        child_pid=""
    fi
}

terminate() {
    trap '' TERM INT HUP
    if [ -n "$sleep_pid" ]; then
        kill "$sleep_pid" 2>/dev/null || true
        wait "$sleep_pid" 2>/dev/null || true
        sleep_pid=""
    fi
    if [ -n "$tools_pid" ]; then
        kill "$tools_pid" 2>/dev/null || true
        wait "$tools_pid" 2>/dev/null || true
    fi
    stop_child
    exit 0
}

trap terminate TERM INT HUP

nap() {
    sleep "$1" &
    sleep_pid=$!
    wait "$sleep_pid" 2>/dev/null || true
    sleep_pid=""
}

app_wanted() {
    [ -f "$APP_ON" ] && [ ! -L "$APP_ON" ] && [ -d "$APP_DIR" ]
}

# A log moves aside in place so the open append handles keep writing to the new empty file.
# A symlink or other odd shape is left for the next start, because the running child
# still writes through the handle it opened.
rotate_file() {
    rot_path="$1"
    if [ -L "$rot_path" ] || { [ -e "$rot_path" ] && [ ! -f "$rot_path" ]; }; then
        return 0
    fi
    if [ -f "$rot_path" ]; then
        rot_size=$(wc -c < "$rot_path" 2>/dev/null | awk '{print $1}')
        case "$rot_size" in
            ''|*[!0-9]*) rot_size=0 ;;
        esac
        if [ "$rot_size" -gt "$APP_LOG_LIMIT" ]; then
            if [ -L "$rot_path.1" ] || { [ -e "$rot_path.1" ] && [ ! -f "$rot_path.1" ]; }; then
                rm -f "$rot_path.1"
            fi
            if [ -e "$rot_path.1" ] && [ ! -f "$rot_path.1" ]; then
                return 0
            fi
            # The truncate runs even when the copy fails, so a full disk cannot keep the log growing.
            if ( umask 077; cp "$rot_path" "$rot_path.1" ) 2>/dev/null; then
                chmod 600 "$rot_path.1" 2>/dev/null || true
            else
                rm -f "$rot_path.1" 2>/dev/null || true
                printf 'agents-start: %s could not be copied, so its old lines are gone\n' "$rot_path" >&2
            fi
            # The path is looked at again, because a session could have put a link there during the copy.
            if [ -f "$rot_path" ] && [ ! -L "$rot_path" ]; then
                : > "$rot_path" 2>/dev/null || true
            fi
        fi
    fi
}

prepare_log() {
    rotate_file "$APP_LOG"
    if [ -L "$APP_LOG" ] || { [ -e "$APP_LOG" ] && [ ! -f "$APP_LOG" ]; }; then
        rm -f "$APP_LOG"
    fi
    umask 077
    : >> "$APP_LOG" 2>/dev/null || true
    chmod 600 "$APP_LOG" 2>/dev/null || true
}

check_logs() {
    log_ticks=$((log_ticks + 1))
    if [ "$log_ticks" -lt "$LOG_CHECK_ROUNDS" ]; then
        return 0
    fi
    log_ticks=0
    rotate_file "$APP_LOG"
    if [ -n "$CONTAINER_LOG" ]; then
        rotate_file "$CONTAINER_LOG"
    fi
}

wait_refresh() {
    below_one=$(awk -v seconds="$RESTART_DELAY" 'BEGIN { print (seconds < 1) ? 1 : 0 }')
    if [ "$below_one" = "1" ]; then
        if app_wanted; then
            nap "$RESTART_DELAY"
        fi
        return 0
    fi
    ticks=$(awk -v seconds="$RESTART_DELAY" 'BEGIN { count = int(seconds + 0.999); if (count < 1) count = 1; print count }')
    n=0
    while [ "$n" -lt "$ticks" ] && app_wanted; do
        nap 1
        n=$((n + 1))
    done
}

# A failed update comes back after an hour, a good one after a day.
check_tools() {
    if [ -n "$tools_pid" ]; then
        kill -0 "$tools_pid" 2>/dev/null && return 0
        tools_wait=$TOOLS_INTERVAL
        wait "$tools_pid" || tools_wait=$TOOLS_RETRY
        tools_pid=""
        tools_next=$(($(date +%s) + tools_wait))
        return 0
    fi
    [ -f "$TOOLS_UPDATER" ] || return 0
    [ "$(date +%s)" -ge "$tools_next" ] || return 0
    node "$TOOLS_UPDATER" < /dev/null &
    tools_pid=$!
}

while :; do
    check_tools
    if app_wanted; then
        if [ -z "$child_pid" ]; then
            prepare_log
            # The child leads its own process group so a stop also ends the sessions it spawned.
            # Python is in the image and on macOS, where setsid is missing and dash has no job control.
            (
                cd "$APP_DIR" || exit 1
                exec python3 -c \
                    'import os, sys; os.setpgrp(); os.execvp(sys.argv[1], sys.argv[1:])' \
                    claude remote-control --name server --spawn session --permission-mode auto
            ) >> "$APP_LOG" 2>&1 < /dev/null &
            child_pid=$!
        fi
        if kill -0 "$child_pid" 2>/dev/null; then
            nap 1
        else
            stop_child
            if app_wanted; then
                wait_refresh
            fi
        fi
    else
        if [ -n "$child_pid" ]; then
            stop_child
        fi
        nap 1
    fi
    check_logs
done
