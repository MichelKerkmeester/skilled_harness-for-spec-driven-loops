#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: MAC UNLOCK
# ───────────────────────────────────────────────────────────────
# Keeps the keys of the Mac and asks the server every minute whether
# its encrypted folder is locked. A started copy of the server disk
# answers with the same host key and the same Tailscale address, so a
# pass also compares the public address that Tailscale reports for a
# direct way to the server. The key goes only over one open SSH
# connection, after the address check and a second status question
# through that same connection. Once a day, while the vault is noted
# open, it also asks that connection whether the server disk is low.
#
# Usage: mac-unlock.sh init|pair <host>|add-address <address>|unlock|status|install-job|remove-job
#
# Exit Codes:
#   0 - Done or nothing to do
#   1 - Wrong use
#   2 - A refusal or a server out of reach

set -euo pipefail
umask 077

readonly JOB_LABEL="com.skilled.bots-unlock"
# Seconds the disk question may take, far below the wait of the next pass.
readonly SPACE_WAIT=20
readonly JOB_SECONDS=60
readonly LOG_LIMIT=1048576
readonly WRONG_KEY_WAIT=600
readonly LOCK_WAIT=90
readonly LOCK_BUSY=75
readonly TAILSCALE_APP="/Applications/Tailscale.app/Contents/MacOS/Tailscale"

HOME_DIR="${HOME:-}"
STATE_DIR="${BOTS_UNLOCK_HOME:-${HOME_DIR}/.local/share/bots-unlock}"
VAULT_KEY="${STATE_DIR}/vault.key"
SSH_KEY="${STATE_DIR}/ssh_key"
KNOWN_HOSTS="${STATE_DIR}/known_hosts"
SERVER_CONF="${STATE_DIR}/server.conf"
LOG_FILE="${STATE_DIR}/unlock.log"
STATE_FILE="${STATE_DIR}/unlock.state"
CONTROL_SOCK="${STATE_DIR}/control"
JOB_SCRIPT="${STATE_DIR}/mac-unlock.sh"
JOB_PLIST="${HOME_DIR}/Library/LaunchAgents/${JOB_LABEL}.plist"
# A server that stops answering must end the pass, because launchd starts
# no second one beside it.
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
PUBLIC_ADDR=""
LAST_SITUATION=""
LAST_WRONG_KEY_AT="0"
LAST_SPACE_AT="0"
SPACE_OUT=""
# 1 while an open vault is known whose bots were not seen to start. The server
# says unlocked then, and only another unlock starts them.
BOTS_DOWN="0"
TAILSCALE_BIN=""
TAILSCALE_APP_MODE=0
PARSED_PUBLIC=""
PARSED_NAME=""
PARSED_DIRECT=0
STATUS_OUT=""
STATUS_RC=0
UNLOCK_OUT=""
UNLOCK_RC=0
MASTER_ERR=""
CONTROL_OPEN=0

usage() {
    printf 'Usage: mac-unlock.sh init|pair <host>|add-address <address>|unlock|status|install-job|remove-job\n'
}

# Leading and trailing spaces carry no meaning in the plain files this
# script reads, and trimming keeps a stray space from becoming a refusal.
trim_spaces() {
    local value="$1"
    while [[ "$value" == ' '* ]]; do
        value="${value# }"
    done
    while [[ "$value" == *' ' ]]; do
        value="${value% }"
    done
    printf '%s' "$value"
}

first_token() {
    local text="$1"
    printf '%s' "$text" | awk 'NR == 1 { print $1; exit }'
}

file_size() {
    local size=""
    size="$(wc -c < "$1" 2>/dev/null)" || return 1
    trim_spaces "$size"
}

is_hex64_file() {
    local file="$1"
    local size=""
    size="$(file_size "$file")" || return 1
    [[ "$size" == "64" ]] || return 1
    grep -Eq '^[0-9a-fA-F]{64}$' "$file" >/dev/null 2>&1
}

is_tailscale_addr() {
    local addr="$1"
    local first=""
    local second=""
    local third=""
    local fourth=""
    [[ "$addr" =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]] || return 1
    first="${BASH_REMATCH[1]}"
    second="${BASH_REMATCH[2]}"
    third="${BASH_REMATCH[3]}"
    fourth="${BASH_REMATCH[4]}"
    (( 10#$first == 100 )) || return 1
    (( 10#$second >= 64 && 10#$second <= 127 )) || return 1
    (( 10#$third <= 255 && 10#$fourth <= 255 ))
}

ensure_state_dir() {
    mkdir -p "$STATE_DIR" 2>/dev/null || return 1
    chmod 700 "$STATE_DIR" 2>/dev/null || return 1
}

# The settings file is read line by line and never executed, so a value
# with quotes in it stays data.
load_config() {
    SERVER_ADDR=""
    SERVER_NAME=""
    PUBLIC_ADDR=""
    [[ -f "$SERVER_CONF" ]] || return 1
    local line=""
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            SERVER_ADDR=*) SERVER_ADDR="$(trim_spaces "${line#SERVER_ADDR=}")" ;;
            SERVER_NAME=*) SERVER_NAME="$(trim_spaces "${line#SERVER_NAME=}")" ;;
            PUBLIC_ADDR=*) PUBLIC_ADDR="$(trim_spaces "${line#PUBLIC_ADDR=}")" ;;
        esac
    done < "$SERVER_CONF"
}

load_state() {
    LAST_SITUATION=""
    LAST_WRONG_KEY_AT="0"
    LAST_SPACE_AT="0"
    BOTS_DOWN="0"
    [[ -f "$STATE_FILE" ]] || return 0
    local line=""
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            LAST_SITUATION=*) LAST_SITUATION="${line#LAST_SITUATION=}" ;;
            LAST_WRONG_KEY_AT=*) LAST_WRONG_KEY_AT="$(trim_spaces "${line#LAST_WRONG_KEY_AT=}")" ;;
            LAST_SPACE_AT=*) LAST_SPACE_AT="$(trim_spaces "${line#LAST_SPACE_AT=}")" ;;
            BOTS_DOWN=1) BOTS_DOWN="1" ;;
        esac
    done < "$STATE_FILE"
    [[ "$LAST_WRONG_KEY_AT" =~ ^[0-9]+$ ]] || LAST_WRONG_KEY_AT="0"
    [[ "$LAST_SPACE_AT" =~ ^[0-9]+$ ]] || LAST_SPACE_AT="0"
}

write_state() {
    local tmp="${STATE_FILE}.new.$$"
    printf 'LAST_SITUATION=%s\nLAST_WRONG_KEY_AT=%s\nBOTS_DOWN=%s\nLAST_SPACE_AT=%s\n' "$LAST_SITUATION" "$LAST_WRONG_KEY_AT" "$BOTS_DOWN" "$LAST_SPACE_AT" >"$tmp" || return 1
    chmod 600 "$tmp" 2>/dev/null || true
    mv "$tmp" "$STATE_FILE" 2>/dev/null || return 1
}

set_situation_quiet() {
    LAST_SITUATION="$1"
    write_state || true
}

rotate_log() {
    local size="$1"
    local start=$((size / 2 + 1))
    local tmp="${LOG_FILE}.new.$$"
    local trimmed="${LOG_FILE}.trim.$$"
    tail -c "+$start" "$LOG_FILE" >"$tmp" 2>/dev/null || return 1
    # The cut can land inside a line, so the first partial line goes too.
    tail -n +2 "$tmp" >"$trimmed" 2>/dev/null || return 1
    chmod 600 "$trimmed" 2>/dev/null || true
    mv "$trimmed" "$LOG_FILE" 2>/dev/null || return 1
    rm -f "$tmp"
}

# A full disk must never change what a pass did or the code it ends with.
write_log() {
    local message="$1"
    local line=""
    local size=""
    mkdir -p "$STATE_DIR" 2>/dev/null || true
    line="$(date -u +%Y-%m-%dT%H:%M:%SZ) ${message}"
    printf '%s\n' "$line" >>"$LOG_FILE" 2>/dev/null || true
    [[ -f "$LOG_FILE" ]] || return 0
    size="$(file_size "$LOG_FILE")" || return 0
    [[ "$size" =~ ^[0-9]+$ ]] || return 0
    if (( size > LOG_LIMIT )); then
        rotate_log "$size" || true
    fi
    return 0
}

# One line and one notice for each change of the situation, and nothing
# for each quiet minute that follows it.
note_situation() {
    local key="$1"
    local message="$2"
    [[ "$LAST_SITUATION" == "$key" ]] && return 1
    write_log "$message"
    LAST_SITUATION="$key"
    write_state || true
    return 0
}

# The text travels as an argument, after the script, so a name with
# quotes in it is data for the notice and never part of its source.
notify() {
    local title="$1"
    local message="$2"
    command -v osascript >/dev/null 2>&1 || return 0
    osascript -e 'on run argv' \
        -e 'display notification (item 2 of argv) with title (item 1 of argv)' \
        -e 'end run' -- "$title" "$message" >/dev/null 2>&1 || true
    return 0
}

display_name() {
    if [[ -n "$SERVER_NAME" ]]; then
        printf '%s' "$SERVER_NAME"
    else
        printf '%s' "$SERVER_ADDR"
    fi
}

resolve_tailscale() {
    local found=""
    found="$(command -v tailscale 2>/dev/null || true)"
    if [[ -n "$found" ]]; then
        TAILSCALE_BIN="$found"
        TAILSCALE_APP_MODE=0
        return 0
    fi
    if [[ -x "$TAILSCALE_APP" ]]; then
        TAILSCALE_BIN="$TAILSCALE_APP"
        TAILSCALE_APP_MODE=1
        return 0
    fi
    return 1
}

run_tailscale() {
    if [[ "$TAILSCALE_APP_MODE" == "1" ]]; then
        TAILSCALE_BE_CLI=1 "$TAILSCALE_BIN" "$@"
    else
        "$TAILSCALE_BIN" "$@"
    fi
}

# A pong line reads "pong from <name> (<address>) via <public>:<port> in
# <time>", with a bracketed address for a public IPv6 endpoint. A relay
# pong or a timeout leaves the direct flag down.
parse_ping() {
    local text="$1"
    local line=""
    local rest=""
    local via=""
    local addrport=""
    local inside=""
    PARSED_PUBLIC=""
    PARSED_NAME=""
    PARSED_DIRECT=0
    while IFS= read -r line; do
        case "$line" in
            "pong from "*)
                rest="${line#pong from }"
                PARSED_NAME="${rest%% *}"
                # The last answer counts, so a relay after a direct one is no direct way.
                PARSED_PUBLIC=""
                PARSED_DIRECT=0
                if [[ "$line" == *" via "* ]]; then
                    via="${line#* via }"
                    addrport="${via%% *}"
                    if [[ "$addrport" == DERP\(* ]]; then
                        :
                    elif [[ "$addrport" == \[*\]* ]]; then
                        inside="${addrport#\[}"
                        inside="${inside%%\]*}"
                        PARSED_PUBLIC="$inside"
                        PARSED_DIRECT=1
                    elif [[ "$addrport" == *:* ]]; then
                        PARSED_PUBLIC="${addrport%:*}"
                        PARSED_DIRECT=1
                    fi
                fi
                ;;
        esac
    done <<<"$text"
}

ssh_master_start() {
    local rc=0
    local tries=0
    rm -f "$CONTROL_SOCK"
    MASTER_ERR="$(mktemp "${STATE_DIR}/.master.XXXXXX")" || return 1
    # A -M beside ControlMaster=yes makes ssh ask a person about each session.
    ssh "${SSH_OPTIONS[@]}" \
        -o ControlMaster=yes \
        -o ControlPath="$CONTROL_SOCK" \
        -f -N "bots-unlock@${SERVER_ADDR}" \
        </dev/null >/dev/null 2>"$MASTER_ERR" || rc=$?
    (( rc == 0 )) || return "$rc"
    while [[ ! -e "$CONTROL_SOCK" ]] && (( tries < 20 )); do
        sleep 0.1 || true
        tries=$((tries + 1))
    done
    [[ -e "$CONTROL_SOCK" ]] || return 255
    CONTROL_OPEN=1
    return 0
}

close_control() {
    # Another verb can end while a pass is at work, so only the owner clears it.
    if [[ "$CONTROL_OPEN" == "1" ]]; then
        ssh -F /dev/null -S "$CONTROL_SOCK" -O exit "bots-unlock@${SERVER_ADDR}" >/dev/null 2>&1 || true
        rm -f "$CONTROL_SOCK"
    fi
    if [[ -n "$MASTER_ERR" ]]; then
        rm -f "$MASTER_ERR"
    fi
    MASTER_ERR=""
    CONTROL_OPEN=0
    return 0
}

# The address was checked for this one connection. ssh would open a new one
# without a word when the shared one is gone, and a machine that took over
# would get the key, so the way to a new connection is closed.
ssh_shared() {
    ssh "${SSH_OPTIONS[@]}" -o ProxyCommand=/usr/bin/false \
        -T -S "$CONTROL_SOCK" "bots-unlock@${SERVER_ADDR}" "$1" 2>/dev/null
}

ssh_control_status() {
    STATUS_OUT=""
    STATUS_RC=0
    STATUS_OUT="$(ssh_shared status </dev/null)" || STATUS_RC=$?
    STATUS_OUT="$(first_token "$STATUS_OUT")"
}

ssh_control_unlock() {
    UNLOCK_OUT=""
    UNLOCK_RC=0
    UNLOCK_OUT="$(ssh_shared unlock <"$VAULT_KEY")" || UNLOCK_RC=$?
    UNLOCK_OUT="$(first_token "$UNLOCK_OUT")"
}

# This pass holds the lock that the next unlock waits for, so the question
# has an end of its own, whatever the server or its disk does.
ssh_control_space() {
    local out="${STATE_DIR}/space-answer" pid="" ends_at=0
    SPACE_OUT=""
    ( exec ssh "${SSH_OPTIONS[@]}" -o ProxyCommand=/usr/bin/false \
        -T -S "$CONTROL_SOCK" "bots-unlock@${SERVER_ADDR}" space ) </dev/null >"$out" 2>/dev/null &
    pid=$!
    # The clock decides and not a count of naps, because a busy Mac stretches each nap.
    ends_at=$((SECONDS + SPACE_WAIT))
    while (( SECONDS < ends_at )) && kill -0 "$pid" 2>/dev/null; do
        sleep 0.1 || true
    done
    kill -9 "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    SPACE_OUT="$(awk 'NR == 1 { print $0 }' "$out" 2>/dev/null)" || SPACE_OUT=""
    rm -f "$out"
}

# The question goes out only while the shared connection stands open, and
# its time is stored before it is asked so a hanging server is asked once
# a day at most. An answer that is not exactly the short form carries no
# numbers worth showing, so it stays unlogged and silent.
ask_about_space() {
    local now="" line="" pattern='' word="" server_free="" server_limit=""
    local bots_free="" bots_limit="" message=""
    now="$(date +%s)" || return 0
    [[ "$now" =~ ^[0-9]+$ ]] || return 0
    [[ "$LAST_SPACE_AT" =~ ^[0-9]+$ ]] || LAST_SPACE_AT="0"
    if (( now - LAST_SPACE_AT < 86400 )); then
        return 0
    fi
    LAST_SPACE_AT="$now"
    write_state || true
    ssh_control_space
    line="$SPACE_OUT"
    pattern='^(ok|low) server ([0-9]{1,6}) ([0-9]{1,6})( bots ([0-9]{1,6}) ([0-9]{1,6}))?$'
    if [[ ! "$line" =~ $pattern ]]; then
        return 0
    fi
    word="${BASH_REMATCH[1]:-}"
    server_free="${BASH_REMATCH[2]:-}"
    server_limit="${BASH_REMATCH[3]:-}"
    bots_free="${BASH_REMATCH[5]:-}"
    bots_limit="${BASH_REMATCH[6]:-}"
    if [[ "$word" != "low" ]]; then
        return 0
    fi
    message="$(display_name): server ${server_free} GB free, limit ${server_limit}"
    if [[ -n "$bots_free" ]]; then
        message="${message}, bots ${bots_free} GB free, limit ${bots_limit}"
    fi
    write_log "server disk low: ${message}"
    notify "Bots server disk low" "$message"
    return 0
}

# Run this script again under a kernel lock, which ends with its holder however
# that holder dies. Neither tool hands the lock on to the ssh in the background.
run_locked() {
    local self="" lock="${STATE_DIR}/unlock.lock" result=0
    self="$(self_path)" || return 2
    ensure_state_dir || {
        printf 'The folder %s cannot be made.\n' "$STATE_DIR" >&2
        return 2
    }
    if command -v lockf >/dev/null 2>&1; then
        BOTS_UNLOCK_LOCK_HELD=1 lockf -k -s -t "$LOCK_WAIT" "$lock" /bin/bash "$self" locked "$@" || result=$?
    elif command -v flock >/dev/null 2>&1; then
        BOTS_UNLOCK_LOCK_HELD=1 flock -o -w "$LOCK_WAIT" -E "$LOCK_BUSY" "$lock" /bin/bash "$self" locked "$@" || result=$?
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

# shellcheck disable=SC2329
cleanup() {
    finish_unlock
}

finish_unlock() {
    close_control || true
}

write_server_conf() {
    local tmp="${SERVER_CONF}.new.$$"
    printf 'SERVER_ADDR=%s\nSERVER_NAME=%s\nPUBLIC_ADDR=%s\n' \
        "$SERVER_ADDR" "$SERVER_NAME" "$PUBLIC_ADDR" >"$tmp" || return 1
    chmod 600 "$tmp" 2>/dev/null || true
    mv "$tmp" "$SERVER_CONF" 2>/dev/null || return 1
}

do_init() {
    local existed=0
    local made=0
    local tmp=""
    local pub_line=""
    ensure_state_dir || {
        printf 'The folder %s cannot be made.\n' "$STATE_DIR" >&2
        return 2
    }
    if [[ -e "$VAULT_KEY" ]]; then
        existed=1
    else
        tmp="$(mktemp "${STATE_DIR}/.vault.XXXXXX")" || return 2
        if ! od -An -N32 -tx1 /dev/urandom 2>/dev/null | tr -d ' \n' >"$tmp"; then
            rm -f "$tmp"
            printf 'The vault key could not be made.\n' >&2
            return 2
        fi
        if ! is_hex64_file "$tmp"; then
            rm -f "$tmp"
            printf 'The vault key could not be made.\n' >&2
            return 2
        fi
        chmod 600 "$tmp" 2>/dev/null || true
        if [[ -e "$VAULT_KEY" ]]; then
            rm -f "$tmp"
            existed=1
        else
            mv "$tmp" "$VAULT_KEY" || return 2
            made=1
        fi
    fi
    if [[ -e "$SSH_KEY" ]]; then
        existed=1
    else
        if ! ssh-keygen -q -t ed25519 -N "" -f "$SSH_KEY" </dev/null; then
            printf 'The SSH key could not be made.\n' >&2
            return 2
        fi
        chmod 600 "$SSH_KEY" 2>/dev/null || true
        made=1
    fi
    if [[ ! -f "${SSH_KEY}.pub" ]]; then
        tmp="${SSH_KEY}.pub.new.$$"
        if ! ssh-keygen -y -f "$SSH_KEY" </dev/null >"$tmp"; then
            rm -f "$tmp"
            printf 'The public SSH key could not be read.\n' >&2
            return 2
        fi
        chmod 644 "$tmp" 2>/dev/null || true
        mv "$tmp" "${SSH_KEY}.pub" || return 2
    fi
    IFS= read -r pub_line <"${SSH_KEY}.pub" || true
    pub_line="$(trim_spaces "$pub_line")"
    if [[ -z "$pub_line" ]]; then
        printf 'The public SSH key is missing in %s.\n' "${SSH_KEY}.pub" >&2
        return 2
    fi
    if (( existed == 1 && made == 0 )); then
        printf 'The keys already stand in %s and were not overwritten.\n' "$STATE_DIR"
    fi
    printf 'Next, on the server, run:\n'
    printf "  sudo server-vault.sh setup --size <GB> --ssh-key '%s'\n" "$pub_line"
    return 0
}

do_pair() {
    local host="$1"
    local rc=0
    local ts_raw=""
    local ts_addr=""
    local known_tmp=""
    local first_line=""
    local ping_out=""
    local fingerprint=""
    local name=""
    ensure_state_dir || {
        printf 'The folder %s cannot be made.\n' "$STATE_DIR" >&2
        return 2
    }
    load_state
    if [[ ! -f "$VAULT_KEY" || ! -f "$SSH_KEY" ]]; then
        printf 'Run init first, so that both keys stand in %s.\n' "$STATE_DIR" >&2
        return 2
    fi
    if ! is_hex64_file "$VAULT_KEY"; then
        printf 'The vault key in %s has the wrong length.\n' "$VAULT_KEY" >&2
        return 2
    fi
    resolve_tailscale || {
        printf 'tailscale is not on the PATH and no app program stands at %s.\n' "$TAILSCALE_APP" >&2
        return 2
    }
    ts_raw=""
    rc=0
    ts_raw="$(run_tailscale ip -4 "$host" </dev/null)" || rc=$?
    if (( rc != 0 )); then
        printf 'tailscale gave no address for %s.\n' "$host" >&2
        return 2
    fi
    ts_addr="$(first_token "$ts_raw")"
    if ! is_tailscale_addr "$ts_addr"; then
        printf 'Refusing %s, it is not a Tailscale address in 100.64.0.0/10.\n' "${ts_addr:-nothing}" >&2
        write_log "pair refused, ${ts_addr:-no address} is not a Tailscale address, nothing stored"
        return 2
    fi
    SERVER_ADDR="$ts_addr"
    known_tmp="$(mktemp "${STATE_DIR}/.known.XXXXXX")" || return 2
    rc=0
    ssh-keyscan -4 -T 10 -t ed25519 "$ts_addr" </dev/null 2>/dev/null | grep -v '^#' >"$known_tmp" || rc=$?
    first_line=""
    if [[ -s "$known_tmp" ]]; then
        IFS= read -r first_line <"$known_tmp" || true
    fi
    if (( rc != 0 )) || [[ "$first_line" != "${ts_addr} "* ]]; then
        rm -f "$known_tmp"
        printf 'No host key could be read from %s.\n' "$ts_addr" >&2
        return 2
    fi
    ping_out=""
    rc=0
    ping_out="$(run_tailscale ping --until-direct -c 8 --timeout 3s "$ts_addr" </dev/null 2>&1)" || rc=$?
    parse_ping "$ping_out"
    if [[ "$PARSED_DIRECT" != "1" ]]; then
        rm -f "$known_tmp"
        printf 'No direct way to %s, so no public address can be stored.\n' "$ts_addr" >&2
        return 2
    fi
    fingerprint=""
    rc=0
    fingerprint="$(ssh-keygen -lf "$known_tmp" </dev/null)" || rc=$?
    if (( rc != 0 )) || [[ -z "$(trim_spaces "$fingerprint")" ]]; then
        rm -f "$known_tmp"
        printf 'The fingerprint of the host key could not be read.\n' >&2
        return 2
    fi
    printf 'Server: %s\n' "$ts_addr"
    printf 'Host key fingerprint: %s\n' "$fingerprint"
    printf 'Public address: %s\n' "$PARSED_PUBLIC"
    printf 'Type yes to pair with this server: '
    local answer=""
    IFS= read -r answer || true
    if [[ "$answer" != "yes" ]]; then
        rm -f "$known_tmp"
        printf 'Pairing cancelled, nothing stored and no key sent.\n'
        return 2
    fi
    chmod 600 "$known_tmp" 2>/dev/null || true
    mv "$known_tmp" "$KNOWN_HOSTS" || return 2
    name="$PARSED_NAME"
    if [[ -z "$name" ]]; then
        name="$host"
    fi
    SERVER_NAME="$name"
    PUBLIC_ADDR="$PARSED_PUBLIC"
    write_server_conf || {
        printf 'The settings could not be stored in %s.\n' "$SERVER_CONF" >&2
        return 2
    }
    # The copy of a disk could answer after the question, so the key goes over
    # one connection whose address is read again while it is open.
    if ! ssh_master_start; then
        finish_unlock
        printf 'The server refused the connection, no key sent.\n' >&2
        return 2
    fi
    ssh_control_status
    ping_out="$(run_tailscale ping --until-direct -c 8 --timeout 3s "$SERVER_ADDR" </dev/null 2>&1)" || true
    parse_ping "$ping_out"
    if (( STATUS_RC != 0 )) || [[ "$STATUS_OUT" != "pairing" ]]; then
        finish_unlock
        printf 'The server does not wait for a Mac, no key sent. Run there: sudo server-vault pair\n' >&2
        return 2
    fi
    if [[ "$PARSED_DIRECT" != "1" ]] || ! is_known_public "$PARSED_PUBLIC"; then
        finish_unlock
        printf 'The public address changed during the pairing, no key sent.\n' >&2
        return 2
    fi
    ssh_control_unlock
    finish_unlock
    if (( UNLOCK_RC == 0 )) && [[ "$UNLOCK_OUT" == "paired" ]]; then
        printf 'Paired with %s.\n' "$SERVER_NAME"
        write_log "paired ${SERVER_NAME}"
        LAST_SITUATION="paired"
        LAST_WRONG_KEY_AT="0"
        BOTS_DOWN="0"
        write_state || true
        return 0
    fi
    printf 'Pairing did not complete, the server did not answer paired.\n' >&2
    return 2
}

# A server with an IPv4 and an IPv6 address can answer from either one, and
# which one depends on the network the Mac is in.
is_known_public() {
    [[ -n "$1" && ",${PUBLIC_ADDR}," == *",$1,"* ]]
}

is_public_shape() {
    local part="" rest="$1" count=0
    if [[ "$1" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
        for part in ${1//./ }; do
            (( 10#$part <= 255 )) || return 1
        done
        return 0
    fi
    # At most one pair of colons stands for the missing groups of eight.
    [[ "$1" =~ ^[0-9a-f:]+$ && "$1" != *:::* && "$1" != *::*::* && "$1" == *[0-9a-f]* ]] || return 1
    [[ "$1" != :[!:]* && "$1" != *[!:]: ]] || return 1
    for part in ${rest//:/ }; do
        (( ${#part} <= 4 )) || return 1
        count=$((count + 1))
    done
    if [[ "$1" == *::* ]]; then (( count <= 7 )); else (( count == 8 )); fi
}

do_add_address() {
    local address="$1"
    address="$(printf '%s' "$address" | tr 'A-F' 'a-f')"
    if ! is_public_shape "$address"; then
        printf 'This is no internet address: %s\n' "$1" >&2
        return 1
    fi
    if ! load_config || [[ -z "$PUBLIC_ADDR" ]]; then
        printf 'No server is paired yet. Run pair first.\n' >&2
        return 2
    fi
    if ! is_known_public "$address"; then
        PUBLIC_ADDR="${PUBLIC_ADDR},${address}"
        write_server_conf || return 2
        write_log "public address ${address} added by hand"
    fi
    printf 'Public addresses of %s: %s\n' "$(display_name)" "$PUBLIC_ADDR"
}

do_unlock() {
    local name=""
    local now=""
    local hostkey=0
    ensure_state_dir || return 2
    load_state
    if ! load_config; then
        note_situation "not-configured" "server is not paired, no key sent" || true
        finish_unlock
        return 2
    fi
    name="$(display_name)"
    if [[ -z "$SERVER_ADDR" || -z "$PUBLIC_ADDR" || ! -f "$VAULT_KEY" || ! -f "$SSH_KEY" || ! -f "$KNOWN_HOSTS" ]]; then
        note_situation "not-configured" "server is not paired, no key sent" || true
        finish_unlock
        return 2
    fi
    if ! is_hex64_file "$VAULT_KEY"; then
        note_situation "vault-key" "the vault key has the wrong length, no key sent" || true
        finish_unlock
        return 2
    fi
    if ! is_tailscale_addr "$SERVER_ADDR"; then
        note_situation "outside-tailscale" "stored server address ${SERVER_ADDR} is not a Tailscale address, no key sent" || true
        finish_unlock
        return 2
    fi
    if [[ "$LAST_WRONG_KEY_AT" =~ ^[0-9]+$ ]]; then
        now="$(date +%s)"
        if (( now - LAST_WRONG_KEY_AT < WRONG_KEY_WAIT )); then
            finish_unlock
            return 0
        fi
    fi
    if ! resolve_tailscale; then
        note_situation "no-tailscale" "tailscale is not found, no key sent" || true
        finish_unlock
        return 2
    fi
    if ! ssh_master_start; then
        hostkey=0
        if [[ -n "$MASTER_ERR" && -f "$MASTER_ERR" ]]; then
            if grep -Eq 'REMOTE HOST IDENTIFICATION HAS CHANGED|Host key verification failed' "$MASTER_ERR" 2>/dev/null; then
                hostkey=1
            fi
        fi
        if (( hostkey == 1 )); then
            if note_situation "host-key" "host key does not match the stored one, no key sent"; then
                notify "Bots unlock refused" "Another host key for ${name}, no key sent"
            fi
        else
            note_situation "unreachable" "server out of reach, no key sent" || true
        fi
        finish_unlock
        return 2
    fi
    ssh_control_status
    if (( STATUS_RC != 0 )); then
        note_situation "unreachable" "server out of reach, no key sent" || true
        finish_unlock
        return 2
    fi
    if [[ "$STATUS_OUT" == "unlocked" && "$BOTS_DOWN" == "0" ]]; then
        set_situation_quiet "unlocked"
        ask_about_space
        finish_unlock
        return 0
    fi
    if [[ "$STATUS_OUT" != "locked" && "$STATUS_OUT" != "unlocked" ]]; then
        note_situation "status-${STATUS_OUT:-empty}" "server reports ${STATUS_OUT:-nothing}, no key sent" || true
        finish_unlock
        return 2
    fi
    local ping_out=""
    ping_out="$(run_tailscale ping --until-direct -c 8 --timeout 3s "$SERVER_ADDR" </dev/null 2>&1)" || true
    parse_ping "$ping_out"
    if [[ "$PARSED_DIRECT" != "1" ]]; then
        local noted=0
        note_situation "no-direct" "no direct way to the server, no key sent" && noted=1
        finish_unlock
        if (( noted == 1 )); then
            notify "Bots unlock refused" "No direct way to ${name}, no key sent"
        fi
        return 2
    fi
    if ! is_known_public "$PARSED_PUBLIC"; then
        local noted=0
        note_situation "wrong-address:${PARSED_PUBLIC}" "public address ${PARSED_PUBLIC} differs from the stored ${PUBLIC_ADDR}, no key sent" && noted=1
        finish_unlock
        if (( noted == 1 )); then
            notify "Bots unlock refused" "Public address changed for ${name}, no key sent"
        fi
        return 2
    fi
    ssh_control_status
    if (( STATUS_RC != 0 )); then
        note_situation "unreachable" "server out of reach, no key sent" || true
        finish_unlock
        return 2
    fi
    if [[ "$STATUS_OUT" == "unlocked" && "$BOTS_DOWN" == "0" ]]; then
        set_situation_quiet "unlocked"
        ask_about_space
        finish_unlock
        return 0
    fi
    if [[ "$STATUS_OUT" != "locked" && "$STATUS_OUT" != "unlocked" ]]; then
        note_situation "status-${STATUS_OUT:-empty}" "server reports ${STATUS_OUT:-nothing}, no key sent" || true
        finish_unlock
        return 2
    fi
    ssh_control_unlock
    local unlock_rc="$UNLOCK_RC"
    local unlock_word="$UNLOCK_OUT"
    finish_unlock
    if (( unlock_rc == 0 )) && [[ "$unlock_word" == "unlocked" ]]; then
        write_log "unlocked ${name}"
        notify "Bots unlock" "Unlocked ${name}"
        LAST_SITUATION="unlocked"
        LAST_WRONG_KEY_AT="0"
        BOTS_DOWN="0"
        write_state || true
        return 0
    fi
    if (( unlock_rc == 2 )); then
        now="$(date +%s)"
        LAST_WRONG_KEY_AT="$now"
        write_log "wrong key for ${name}, waiting 10 minutes"
        notify "Bots unlock failed" "Wrong key for ${name}, waiting 10 minutes"
        LAST_SITUATION="wrong-key"
        write_state || true
        return 2
    fi
    if (( unlock_rc != 4 )); then
        BOTS_DOWN="1"
        write_state || true
    fi
    case "$unlock_rc" in
        3)
            if note_situation "container-down" "unlocked ${name}, but the bots did not start"; then
                notify "Bots unlock" "Unlocked ${name}, but the bots did not start"
            fi
            ;;
        4)
            if note_situation "server-refused" "${name} could not open its vault and the key is not the cause, sudo server-vault unlock there names it"; then
                notify "Bots unlock refused" "${name} could not open its vault, the key is not the cause"
            fi
            ;;
        *)
            if note_situation "unlock-failed-${unlock_rc}" "key sent to ${name}, but the unlock was not confirmed"; then
                notify "Bots unlock failed" "Key sent to ${name}, but the unlock was not confirmed"
            fi
            ;;
    esac
    return 2
}

do_status() {
    local server_line="none"
    load_config || true
    if [[ -f "$JOB_PLIST" ]]; then
        printf 'job: %s\n' "$JOB_PLIST"
    else
        printf 'job: none\n'
    fi
    if [[ -n "$SERVER_ADDR" ]]; then
        if [[ -n "$SERVER_NAME" ]]; then
            server_line="${SERVER_NAME} (${SERVER_ADDR})"
        else
            server_line="$SERVER_ADDR"
        fi
    fi
    printf 'server: %s\n' "$server_line"
    printf 'public address: %s\n' "${PUBLIC_ADDR:-none}"
    printf 'last log lines:\n'
    if [[ -s "$LOG_FILE" ]]; then
        tail -n 5 "$LOG_FILE" || true
    else
        printf 'none\n'
    fi
    return 0
}

self_path() {
    local dir=""
    dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || return 1
    printf '%s/%s\n' "$dir" "$(basename "${BASH_SOURCE[0]}")"
}

do_install_job() {
    local self=""
    local uid=""
    local path_value=""
    local ts_dir=""
    local tries=0
    local value=""
    ensure_state_dir || {
        printf 'The folder %s cannot be made.\n' "$STATE_DIR" >&2
        return 2
    }
    command -v plutil >/dev/null 2>&1 || {
        printf 'plutil is not on the PATH, so no job can be installed here.\n' >&2
        return 2
    }
    command -v launchctl >/dev/null 2>&1 || {
        printf 'launchctl is not on the PATH, so no job can be installed here.\n' >&2
        return 2
    }
    for value in "$HOME_DIR" "$STATE_DIR"; do
        if [[ "$value" == *[\<\>\&]* ]]; then
            printf 'A path holds a sign that a job file cannot hold: %s\n' "$value" >&2
            return 2
        fi
    done
    path_value="/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin"
    if resolve_tailscale && [[ "$TAILSCALE_APP_MODE" == "0" ]]; then
        ts_dir="$(dirname "$TAILSCALE_BIN")"
        if [[ "$ts_dir" == *[\<\>\&]* ]]; then
            printf 'A path holds a sign that a job file cannot hold: %s\n' "$ts_dir" >&2
            return 2
        fi
        path_value="${ts_dir}:${path_value}"
    fi
    self="$(self_path)" || return 2
    mkdir -p "$(dirname "$JOB_PLIST")" 2>/dev/null || return 2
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
        <string>unlock</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>${path_value}</string>
        <key>BOTS_UNLOCK_HOME</key>
        <string>${STATE_DIR}</string>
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
    tries=0
    while (( tries < 10 )); do
        if launchctl bootstrap "gui/${uid}" "$JOB_PLIST" >/dev/null 2>&1; then
            printf 'job installed: %s, at login and every 60 seconds\n' "$JOB_PLIST"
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
    local uid=""
    uid="$(id -u)"
    launchctl bootout "gui/${uid}/${JOB_LABEL}" >/dev/null 2>&1 || true
    rm -f "$JOB_PLIST"
    # A pass that is still at work could open the vault after this verb ended.
    if ! run_locked drain; then
        printf 'The job is removed, but its last pass did not end yet.\n' >&2
        return 2
    fi
    printf 'job removed\n'
    return 0
}

main() {
    local verb="${1:-}"
    local code=0
    case "$verb" in
        -h | --help)
            usage
            return 0
            ;;
        init)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            run_locked "$@" || code=$?
            ;;
        pair)
            [[ $# -eq 2 ]] || { usage >&2; return 1; }
            run_locked "$@" || code=$?
            ;;
        add-address)
            [[ $# -eq 2 ]] || { usage >&2; return 1; }
            run_locked "$@" || code=$?
            ;;
        # Only run_locked calls this one, with the lock held.
        locked)
            [[ "${BOTS_UNLOCK_LOCK_HELD:-}" == "1" ]] || { usage >&2; return 1; }
            case "${2:-}" in
                init) do_init || code=$? ;;
                pair) do_pair "${3:-}" || code=$? ;;
                add-address) do_add_address "${3:-}" || code=$? ;;
                drain) ;;
                unlock) do_unlock || code=$? ;;
                *) usage >&2; return 1 ;;
            esac
            ;;
        unlock)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            run_locked "$@" || code=$?
            ;;
        status)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            do_status || code=$?
            ;;
        install-job)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            do_install_job || code=$?
            ;;
        remove-job)
            [[ $# -eq 1 ]] || { usage >&2; return 1; }
            do_remove_job || code=$?
            ;;
        *)
            usage >&2
            return 1
            ;;
    esac
    return "$code"
}

trap cleanup EXIT
code=0
main "$@" || code=$?
exit "$code"
