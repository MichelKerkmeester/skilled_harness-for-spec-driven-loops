#!/bin/sh
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENTS START
# ───────────────────────────────────────────────────────────────
# Keeps the agents container up and runs the Claude app bridge while
# its switch file exists. Output lands in one private log on the work
# volume. Every refusal names its folder and the next step.

set -u

AGENTS_ROOT="${AGENTS_ROOT:-/srv/agents}"
HOME_DIR="${HOME:-/home/bots}"
RESTART_DELAY="${AGENTS_RESTART_DELAY:-30}"
APP_ON="$AGENTS_ROOT/app-on"
APP_DIR="$AGENTS_ROOT/jobs/app"
APP_LOG="$AGENTS_ROOT/app.log"
APP_LOG_LIMIT=10485760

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

stop_child() {
    if [ -n "$child_pid" ]; then
        if kill -0 "$child_pid" 2>/dev/null; then
            kill -TERM "$child_pid" 2>/dev/null || true
            n=0
            while kill -0 "$child_pid" 2>/dev/null && [ "$n" -lt 25 ]; do
                sleep 0.2
                n=$((n + 1))
            done
            if kill -0 "$child_pid" 2>/dev/null; then
                kill -KILL "$child_pid" 2>/dev/null || true
            fi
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
    [ -e "$APP_ON" ] && [ -d "$APP_DIR" ]
}

rotate_log() {
    if [ -f "$APP_LOG" ]; then
        size=$(wc -c < "$APP_LOG" 2>/dev/null | awk '{print $1}')
        case "$size" in
            ''|*[!0-9]*) size=0 ;;
        esac
        if [ "$size" -gt "$APP_LOG_LIMIT" ]; then
            mv -f "$APP_LOG" "$APP_LOG.1" || true
        fi
    fi
    umask 077
    : >> "$APP_LOG" 2>/dev/null || true
    chmod 600 "$APP_LOG" 2>/dev/null || true
}

wait_refresh() {
    ticks=$(awk -v seconds="$RESTART_DELAY" 'BEGIN { count = int(seconds * 5 + 0.999); if (count < 1) count = 1; print count }' 2>/dev/null || printf '1')
    n=0
    while [ "$n" -lt "$ticks" ] && app_wanted; do
        nap 0.2
        n=$((n + 1))
    done
}

while :; do
    if app_wanted; then
        if [ -z "$child_pid" ]; then
            rotate_log
            (
                cd "$APP_DIR" || exit 1
                exec claude remote-control --name server --spawn session --permission-mode auto
            ) >> "$APP_LOG" 2>&1 < /dev/null &
            child_pid=$!
        fi
        if kill -0 "$child_pid" 2>/dev/null; then
            nap 0.2
        else
            wait "$child_pid" 2>/dev/null || true
            child_pid=""
            if app_wanted; then
                wait_refresh
            fi
        fi
    else
        if [ -n "$child_pid" ]; then
            stop_child
        fi
        nap 0.2
    fi
done
