#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: SERVER UPDATE
# ───────────────────────────────────────────────────────────────
# Puts a server update on a Docker host to the proof. apply prints the
# exact commands and waits for one typed yes, and nothing changes before
# it. The record, the report and the pause file stand in
# /var/lib/server-update (root, mode 0700), never in the state root, so
# nothing a bot writes there can steer the check. Units and timer first,
# then the record, then the first container change, all under one lock.
# No commit is read from the host checkout: in the container the script
# fetches, takes the upstream branch commit, writes it into the record
# and merges --ff-only to exactly that commit. The two npm ci run after
# the merge, and on the way back after the checkout, only when a
# package-lock.json differs between the two commits. The timer checks
# three proofs over a window of 600 seconds of watch: the new version
# runs, the host status is healthy and the heartbeat moves. Each check
# adds the time since the last one, clamped to two check intervals at
# most, and adds nothing while a pause holds, so a clock jump or a
# reboot needs no case of its own. A failed step stays current, is
# tried at most five times and then ends as rollback-failed with the
# way by hand. State data is never put back by itself. The way back and
# its order stand in the comment above rollback.
# Usage: server-update.sh apply [--state-root <dir>] [--compose-dir <dir>] [--window <seconds>]
#        server-update.sh check
#        server-update.sh status --json
# Exit Codes: 0 done, waiting, paused or no update pending. 1 wrong use,
# not root, a failed step or the window rollback. 2 a corrupt record,
# so nothing was rolled back. 4 a refusal: not confirmed, a missing
# program, an unsafe start.
set -euo pipefail
umask 077
# Tests put a folder in front of every fixed path.
readonly ROOT="${SERVER_UPDATE_TEST_ROOT:-}" NAME="server-update"
readonly CONF="${ROOT}/etc/server-update.conf" SBIN="${ROOT}/usr/local/sbin" SBIN_PLAIN="/usr/local/sbin"
readonly UNITS="${ROOT}/etc/systemd/system" RUN_DIR="${ROOT}/run/server-update"
readonly LOCK_FILE="${RUN_DIR}/lock"
readonly STATE_DIR="${ROOT}/var/lib/server-update"
readonly RECORD_NAME="host-update.lock" PAUSE_NAME="host-update-pause.lock" REPORT_NAME="host-update-report.json"
readonly OLD_TAG="skilled-bots:before-upgrade" UNIT_SERVICE="bots-update-check.service" UNIT_TIMER="bots-update-check.timer"
readonly DEFAULT_WINDOW=600 CHECK_EVERY=30 LOCK_WAIT=60
# All pauses together may hold the countdown for 24 hours at most.
readonly PAUSE_CAP=86400
# A failed rollback step is tried at most this many times.
readonly MAX_TRIES=5
# systemd ends a hung check after this, so the lock frees and the next check goes on. Two slow npm ci fit in 900 seconds.
readonly TIMEOUT_START=900
readonly CONTAINER_CHECKOUT="/srv/bots/checkout"
readonly CONTAINER_CLI="${CONTAINER_CHECKOUT}/.skilled/bin/bots.cjs" CONTAINER_SERVE_STATE="/home/bots/.config/skilled-bots/serve-state.json"
readonly DEEP_PREFIX="${CONTAINER_CHECKOUT}/.skilled/skills/system-deep-loop/runtime" DEEP_LOCK=".skilled/skills/system-deep-loop/runtime/package-lock.json"
readonly BACKEND_PREFIX="${CONTAINER_CHECKOUT}/.skilled/skills/system-skilled-bots/backend" BACKEND_LOCK=".skilled/skills/system-skilled-bots/backend/package-lock.json"
# Values read from the record or the settings stay data. These patterns are the whole alphabet a value may use, so nothing read back can become code.
readonly RE_HEX40='^[0-9a-f]{40}$' RE_IMAGE_ID='^sha256:[0-9a-f]{64}$'
readonly RE_IMAGE_NAME='^[A-Za-z0-9][A-Za-z0-9_.:-]*$' RE_EPOCH='^[0-9]{1,12}$'
readonly RE_ISO='^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?Z$'
readonly RE_PROOFS='^(none|version|health|heartbeat)(,(version|health|heartbeat))*$' RE_RESULT='^[A-Za-z0-9 .,_:=/+()-]{0,200}$'
readonly RE_HOLD_NAME='^host-backup\.[0-9a-f]{12}\.lock$' RE_STAGING_NAME='^\..+\.restore-[A-Za-z0-9]{6}$'
STATE_ROOT="" COMPOSE_DIR="" VAULT_FORM=0 WINDOW="$DEFAULT_WINDOW" delta=0
RECORD="" REPORT="" PAUSE_FILE="" C_ID="" C_STATE="" C_IMAGE="" C_HEALTH=""
# Record fields, all read back as data and never run as code.
R_VERSION="" R_COMPOSE_DIR="" R_VAULT_FORM="" R_WINDOW="" R_OLD_IMAGE_ID="" R_NEW_IMAGE_ID=""
R_OLD_COMMIT="" R_NEW_COMMIT="" R_HEARTBEAT_BEFORE="" R_WATCHED_S="" R_PAUSED_S="" R_LAST_AT=""
R_STEP="" R_TRIES="" R_NPM_NEEDED="" R_FAILED_PROOFS="" R_RESULT=""
say() { printf '%s: %s\n' "$NAME" "$1" >&2; }
refuse() { say "$1"; exit 4; }
wrong_use() {
    say "$1"
    exit 1
}
now() { printf '%s' "${SERVER_UPDATE_NOW:-$(date +%s)}"; }
plain_path() {
    case "$1" in
        /*) ;; *) return 1 ;;
    esac
    case "$1" in
        *[!A-Za-z0-9./_-]*|*..*) return 1 ;;
    esac
    return 0
}
load_conf() {
    local line=""
    STATE_ROOT=""
    [[ -f "$CONF" ]] || return 1
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            STATE_ROOT=*) STATE_ROOT="${line#*=}" ;;
        esac
    done <"$CONF"
    [[ -n "$STATE_ROOT" ]]
}
write_conf() {
    local tmp="${CONF}.new.$$"
    mkdir -p "$(dirname "$CONF")"
    printf 'STATE_ROOT=%s\n' "$STATE_ROOT" >"$tmp"
    chmod 600 "$tmp"
    mv "$tmp" "$CONF"
}
# Kernel locks end with their holder, however that holder dies. Returns 0 held, 1 busy, 2 no lock tool.
take_lock() {
    command -v flock >/dev/null 2>&1 || return 2
    mkdir -p "$RUN_DIR" && chmod 700 "$RUN_DIR"
    exec 9>>"$LOCK_FILE"
    flock -w "$LOCK_WAIT" 9 && return 0
    return 1
}
compose() {
    if [[ "$VAULT_FORM" == "1" ]]; then
        (cd "$COMPOSE_DIR" && docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml "$@")
    else
        (cd "$COMPOSE_DIR" && docker compose --env-file versions.env "$@")
    fi
}
cg() { compose exec -T bots git -C "$CONTAINER_CHECKOUT" "$@"; }
load_record() {
    local line=""
    R_VERSION="" R_COMPOSE_DIR="" R_VAULT_FORM="" R_WINDOW="" R_OLD_IMAGE_ID="" R_NEW_IMAGE_ID="" R_OLD_COMMIT="" R_NEW_COMMIT=""
    R_HEARTBEAT_BEFORE="" R_WATCHED_S="" R_PAUSED_S="" R_LAST_AT="" R_STEP="" R_TRIES="" R_NPM_NEEDED="" R_FAILED_PROOFS="" R_RESULT=""
    while IFS= read -r line || [[ -n "$line" ]]; do
        case "$line" in
            VERSION=*) R_VERSION="${line#*=}" ;;
            COMPOSE_DIR=*) R_COMPOSE_DIR="${line#*=}" ;;
            VAULT_FORM=*) R_VAULT_FORM="${line#*=}" ;;
            WINDOW=*) R_WINDOW="${line#*=}" ;;
            OLD_IMAGE_ID=*) R_OLD_IMAGE_ID="${line#*=}" ;;
            NEW_IMAGE_ID=*) R_NEW_IMAGE_ID="${line#*=}" ;;
            OLD_CHECKOUT_COMMIT=*) R_OLD_COMMIT="${line#*=}" ;;
            NEW_CHECKOUT_COMMIT=*) R_NEW_COMMIT="${line#*=}" ;;
            HEARTBEAT_BEFORE=*) R_HEARTBEAT_BEFORE="${line#*=}" ;;
            WATCHED_S=*) R_WATCHED_S="${line#*=}" ;;
            PAUSED_S=*) R_PAUSED_S="${line#*=}" ;;
            LAST_AT=*) R_LAST_AT="${line#*=}" ;;
            STEP=*) R_STEP="${line#*=}" ;;
            TRIES=*) R_TRIES="${line#*=}" ;;
            NPM_NEEDED=*) R_NPM_NEEDED="${line#*=}" ;;
            FAILED_PROOFS=*) R_FAILED_PROOFS="${line#*=}" ;;
            RESULT=*) R_RESULT="${line#*=}" ;;
        esac
    done <"$RECORD"
}
# A corrupt record rolls nothing back: every field must read in its whole alphabet before one value is used.
validate_record() {
    [[ "$R_VERSION" == "1" ]] || return 1
    plain_path "$R_COMPOSE_DIR" || return 1
    [[ "$R_VAULT_FORM" =~ ^[01]$ && "$R_NPM_NEEDED" =~ ^[01]$ && "$R_WINDOW" =~ $RE_EPOCH && "$R_TRIES" =~ $RE_EPOCH ]] || return 1
    [[ "$R_OLD_IMAGE_ID" =~ $RE_IMAGE_ID && "$R_NEW_IMAGE_ID" =~ $RE_IMAGE_ID && "$R_OLD_COMMIT" =~ $RE_HEX40 && "$R_NEW_COMMIT" =~ $RE_HEX40 ]] || return 1
    [[ "$R_HEARTBEAT_BEFORE" == "none" || "$R_HEARTBEAT_BEFORE" =~ $RE_ISO ]] || return 1
    [[ "$R_WATCHED_S" =~ $RE_EPOCH && "$R_PAUSED_S" =~ $RE_EPOCH && "$R_LAST_AT" =~ $RE_EPOCH ]] || return 1
    case "$R_STEP" in
        armed | retag | checkout | npm | up | restart | done) ;;
        *) return 1 ;;
    esac
    [[ "$R_FAILED_PROOFS" =~ $RE_PROOFS && "$R_RESULT" =~ $RE_RESULT ]] || return 1
    return 0
}
write_record() {
    local tmp="${RECORD}.new.$$"
    {
        printf 'VERSION=1\nCOMPOSE_DIR=%s\nVAULT_FORM=%s\nWINDOW=%s\n' "$R_COMPOSE_DIR" "$R_VAULT_FORM" "$R_WINDOW"
        printf 'OLD_IMAGE_ID=%s\nNEW_IMAGE_ID=%s\nOLD_CHECKOUT_COMMIT=%s\nNEW_CHECKOUT_COMMIT=%s\n' "$R_OLD_IMAGE_ID" "$R_NEW_IMAGE_ID" "$R_OLD_COMMIT" "$R_NEW_COMMIT"
        printf 'HEARTBEAT_BEFORE=%s\nWATCHED_S=%s\nPAUSED_S=%s\nLAST_AT=%s\n' "$R_HEARTBEAT_BEFORE" "$R_WATCHED_S" "$R_PAUSED_S" "$R_LAST_AT"
        printf 'STEP=%s\nTRIES=%s\nNPM_NEEDED=%s\nFAILED_PROOFS=%s\nRESULT=%s\n' "$R_STEP" "$R_TRIES" "$R_NPM_NEEDED" "$R_FAILED_PROOFS" "$R_RESULT"
    } >"$tmp"
    chmod 600 "$tmp"
    mv "$tmp" "$RECORD"
}
restore_json() {
    local passed=" " s="" res="" json=""
    case "$R_STEP" in
        checkout) passed=" retag " ;; npm) passed=" retag checkout " ;;
        up) passed=" retag checkout npm " ;; restart) passed=" retag checkout npm up " ;;
        done) passed=" retag checkout npm up restart " ;;
    esac
    for s in retag checkout npm up restart; do
        case "$passed" in
            *" $s "*) res="ok" ;;
            *) [[ "$s" == "$R_STEP" ]] && res="${R_RESULT:-not-run}" || res="not-run" ;;
        esac
        [[ "$s" == "npm" && "$res" == "ok" && "$R_NPM_NEEDED" != "1" ]] && res="not-needed"
        json="${json:+$json, }\"$s\": \"$res\""
    done
    printf '{%s}' "$json"
}
write_report() {
    local result="$1" tmp="${REPORT}.new.$$" failed_json="[]"
    if [[ -n "$R_FAILED_PROOFS" && "$R_FAILED_PROOFS" != "none" ]]; then
        failed_json="[\"$(printf '%s' "$R_FAILED_PROOFS" | sed 's/,/\",\"/g')\"]"
    fi
    {
        printf '{\n  "version": 1,\n  "result": "%s",\n  "at": %s,\n' "$result" "$(now)"
        if [[ "$result" == "update-record-invalid" ]]; then
            printf '  "detail": "the pending record could not be read; it was moved aside to %s.corrupt and nothing was rolled back"\n' "${RECORD##*/}"
        else
            printf '  "failedProofs": %s,\n' "$failed_json"
            printf '  "oldImageId": "%s",\n  "newImageId": "%s",\n  "oldCheckoutCommit": "%s",\n  "newCheckoutCommit": "%s",\n' "$R_OLD_IMAGE_ID" "$R_NEW_IMAGE_ID" "$R_OLD_COMMIT" "$R_NEW_COMMIT"
            printf '  "restore": %s,\n' "$(restore_json)"
            printf '  "stateData": "left in place; state files written in a newer format stay, and older code may refuse them by name",\n'
            printf '  "manualWayBack": "INSTALL-GUIDE.md section 6 names the way by hand: git checkout <old commit> in the checkout and the two npm ci commands, then docker tag the old image back to the image name and docker compose up -d --no-build; a pre-update state copy goes back only by hand with cp -a"\n'
        fi
        printf '}\n'
    } >"$tmp"
    chmod 600 "$tmp"
    mv "$tmp" "$REPORT"
}
finish() { write_report "$1"; stop_timer; rm -f "$RECORD"; say "$2"; exit "$3"; }
write_units() {
    mkdir -p "$UNITS"
    printf '[Unit]\nDescription=Bots self-undoing update check\n\n[Service]\nType=oneshot\nTimeoutStartSec=%s\nExecStart=%s/server-update check\n' \
        "$TIMEOUT_START" "$SBIN_PLAIN" >"${UNITS}/${UNIT_SERVICE}.new"
    printf '[Unit]\nDescription=Bots self-undoing update check timer\n\n[Timer]\nOnBootSec=%s\nOnUnitActiveSec=%s\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n' \
        "$CHECK_EVERY" "$CHECK_EVERY" >"${UNITS}/${UNIT_TIMER}.new"
    chmod 644 "${UNITS}/${UNIT_SERVICE}.new" "${UNITS}/${UNIT_TIMER}.new"
    mv "${UNITS}/${UNIT_SERVICE}.new" "${UNITS}/${UNIT_SERVICE}"
    mv "${UNITS}/${UNIT_TIMER}.new" "${UNITS}/${UNIT_TIMER}"
}
install_self() {
    mkdir -p "$SBIN"
    [[ "${BASH_SOURCE[0]}" -ef "${SBIN}/server-update" ]] && return 0
    install -m 755 "${BASH_SOURCE[0]}" "${SBIN}/server-update.new" && mv "${SBIN}/server-update.new" "${SBIN}/server-update"
}
stop_timer() {
    systemctl disable --now "$UNIT_TIMER" >/dev/null 2>&1 || true
    rm -f "${UNITS:?}/${UNIT_SERVICE}" "${UNITS:?}/${UNIT_TIMER}"
    systemctl daemon-reload >/dev/null 2>&1 || true
}
# Prints the name of the first pause that holds, or nothing. A pause never rolls back: a live host-backup mark, a restore staging folder, a standby role, a locked vault, the planned stop pause file or a bots container in state exited. What is read from the state root stays data, and only a plain file that is no link is read. A restarting container is no pause.
pause_holding() {
    local base=""
    for base in "$STATE_ROOT"/* "$STATE_ROOT"/.[!.]*; do
        [[ -e "$base" && ! -L "$base" ]] || continue
        base="${base##*/}"
        [[ "$base" =~ $RE_HOLD_NAME ]] && { printf 'backup\n'; return 0; }
        [[ "$base" =~ $RE_STAGING_NAME && "$base" != *%2[fF]* ]] && { printf 'restore\n'; return 0; }
    done
    [[ -f "$STATE_ROOT/host.json" && ! -L "$STATE_ROOT/host.json" ]] && grep -q '"role"[ :]*"standby"' "$STATE_ROOT/host.json" 2>/dev/null && { printf 'standby\n'; return 0; }
    [[ -x "${SBIN}/server-vault" && "$("${SBIN}/server-vault" status 2>/dev/null)" == "locked" ]] && { printf 'locked\n'; return 0; }
    [[ -f "$PAUSE_FILE" ]] && { printf 'pause-file\n'; return 0; }
    [[ "$C_STATE" == "exited" ]] && { printf 'exited\n'; return 0; }
    return 1
}
proof_version() {
    local commit=""
    [[ -n "$C_ID" && "$C_IMAGE" == "$R_NEW_IMAGE_ID" ]] || return 1
    commit="$(cg rev-parse HEAD 2>/dev/null)" || return 1
    [[ "$commit" =~ $RE_HEX40 && "$commit" == "$R_NEW_COMMIT" ]]
}
proof_health() {
    local out="" role=""
    [[ "$C_HEALTH" == "healthy" ]] || return 1
    out="$(compose exec -T bots node "$CONTAINER_CLI" host status --json 2>/dev/null)" || return 1
    role="$(printf '%s' "$out" | sed -n 's/.*"role"[ :]*"\([^"]*\)".*/\1/p' | head -n 1)"
    [[ "$role" == "active" ]]
}
proof_heartbeat() {
    local out="" current="" previous="$R_HEARTBEAT_BEFORE"
    out="$(compose exec -T bots cat "$CONTAINER_SERVE_STATE" 2>/dev/null)" || return 1
    current="$(printf '%s' "$out" | sed -n 's/.*"updatedAt"[ :]*"\([^"]*\)".*/\1/p' | head -n 1)"
    [[ "$current" =~ $RE_ISO ]] || return 1
    R_HEARTBEAT_BEFORE="$current"
    [[ "$previous" != "none" && "$current" > "$previous" ]]
}
clamp_delta() {
    delta=$((10#$1 - 10#$R_LAST_AT))
    if (( delta < 0 )); then delta=0; fi
    if (( delta > 2 * CHECK_EVERY )); then delta=$((2 * CHECK_EVERY)); fi
}
# The way back: retag the recorded old image id to the name the compose file reads, check out the old commit, run the two npm ci when a package-lock.json differs between the two commits, then up -d --no-build and restart. The git and npm steps run in a one-shot container of the old image, because the new container may be crashing and takes no exec. The try count is written before the step runs, so a killed check still counts the try, and a failed step stays current for the next check.
rollback() {
    local step="" next="" out="" name="" ok=0
    if [[ "$R_STEP" == "armed" ]]; then
        # The daemon can die between the first probe and this look, so ask it again before the image is called gone.
        if ! docker image inspect "$R_OLD_IMAGE_ID" >/dev/null 2>&1; then
            docker info >/dev/null 2>&1 || { say "the docker daemon does not answer; nothing was done and no try was counted"; return 0; }
            finish "old-image-missing" "old-image-missing: the recorded old image is gone, so the running version was left alone" 1
        fi
        R_STEP="retag"
        write_record
    fi
    while [[ "$R_STEP" != "done" ]]; do
        step="$R_STEP"
        R_TRIES=$((10#$R_TRIES + 1))
        write_record
        ok=0 out=""
        case "$step" in
            retag)
                name="$(grep -m1 'image: skilled-bots:' "$COMPOSE_DIR/compose.yaml" 2>/dev/null | awk '{print $2}')" || name=""
                if [[ "$name" =~ $RE_IMAGE_NAME ]]; then out="$(docker tag "$R_OLD_IMAGE_ID" "$name" 2>&1)" && ok=1
                else out="no image name in compose.yaml"; fi
                next="checkout" ;;
            checkout)
                out="$(compose run --rm -T --no-deps --entrypoint git bots -C "$CONTAINER_CHECKOUT" checkout "$R_OLD_COMMIT" 2>&1)" && ok=1
                next="npm" ;;
            npm)
                if [[ "$R_NPM_NEEDED" == "1" ]]; then
                    out="$( { compose run --rm -T --no-deps --entrypoint npm bots ci --prefix "$DEEP_PREFIX" && compose run --rm -T --no-deps --entrypoint npm bots ci --prefix "$BACKEND_PREFIX"; } 2>&1)" && ok=1
                else ok=1; fi
                next="up" ;;
            up)
                out="$(compose up -d --no-build 2>&1)" && ok=1
                next="restart" ;;
            restart)
                out="$(compose restart bots 2>&1)" && ok=1
                next="done" ;;
        esac
        if (( ok == 1 )); then R_STEP="$next" R_TRIES=0 R_RESULT=""; write_record; continue; fi
        R_RESULT="failed $(printf '%s' "$out" | head -n 1 | tr -cd 'A-Za-z0-9 .,_:=/+()-' | cut -c 1-120)" || R_RESULT="failed"
        (( 10#$R_TRIES >= MAX_TRIES )) && finish "rollback-failed" "rollback-failed: the step $step failed $R_TRIES times, and the way by hand stands in the report" 1
        write_record
        say "the step $step failed and stays current, and the next check tries it again"
        return 1
    done
    finish "rolled-back" "rolled back: the window passed without the proofs $R_FAILED_PROOFS. The old version is back and state data was left in place" 1
}
do_check() {
    local lock_rc=0 now_s=0 paused="" v=0 h=0 b=0 id="" out=""
    load_conf || return 0
    plain_path "$STATE_ROOT" || refuse "the state root in $CONF is not a plain absolute path; nothing was done"
    take_lock || lock_rc=$?
    (( lock_rc == 1 )) && return 0
    (( lock_rc == 0 )) || refuse "the program flock is missing"
    RECORD="${STATE_DIR}/${RECORD_NAME}" REPORT="${STATE_DIR}/${REPORT_NAME}" PAUSE_FILE="${STATE_DIR}/${PAUSE_NAME}"
    # A timer without a record comes down, so a killed apply between the enable and the record leaves nothing behind.
    [[ -f "$RECORD" ]] || { stop_timer; return 0; }
    load_record
    if ! validate_record; then
        mv -f "$RECORD" "${RECORD}.corrupt"
        finish "update-record-invalid" "update-record-invalid: the pending record was moved aside to ${RECORD_NAME}.corrupt and nothing was rolled back" 2
    fi
    COMPOSE_DIR="$R_COMPOSE_DIR" VAULT_FORM="$R_VAULT_FORM" WINDOW="$R_WINDOW"
    docker info >/dev/null 2>&1 || { say "the docker daemon does not answer; nothing was done and no try was counted"; return 0; }
    # A rollback already under way finishes first. Pauses and proofs belong to the countdown.
    if [[ "$R_STEP" != "armed" ]]; then
        rollback
        return $?
    fi
    now_s="$(now)"
    # The container the proofs read, gathered once per check. ps -a lists an exited container too, so a planned stop reads as exited and not absent.
    C_ID="" C_STATE="" C_IMAGE="" C_HEALTH=""
    id="$(compose ps -a -q bots 2>/dev/null | head -n 1)" || id=""
    if [[ -n "$id" ]]; then
        C_ID="$id"
        out="$(docker inspect --format '{{.State.Status}} {{.Image}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$id" 2>/dev/null)" || out=""
        read -r C_STATE C_IMAGE C_HEALTH <<<"$out"
        C_STATE="${C_STATE//[!A-Za-z0-9-]/}"
        C_IMAGE="${C_IMAGE//[!A-Za-z0-9:-]/}"
        C_HEALTH="${C_HEALTH//[!A-Za-z0-9-]/}"
    fi
    paused="$(pause_holding)" || paused=""
    if [[ -n "$paused" ]]; then
        clamp_delta "$now_s"
        R_PAUSED_S=$((10#$R_PAUSED_S + delta)) R_LAST_AT="$now_s"
        (( 10#$R_PAUSED_S > PAUSE_CAP )) && finish "never-proved" "never proved: all pauses together passed 24 hours, the timer stopped and nothing was changed" 0
        write_record
        return 0
    fi
    proof_version && v=1
    proof_health && h=1
    proof_heartbeat && b=1
    clamp_delta "$now_s"
    R_WATCHED_S=$((10#$R_WATCHED_S + delta)) R_LAST_AT="$now_s"
    (( v == 1 && h == 1 && b == 1 )) && finish "confirmed" "confirmed: the new version runs, the host status is healthy and the heartbeat moves" 0
    (( 10#$R_WATCHED_S < 10#$WINDOW )) && { write_record; return 0; }
    R_FAILED_PROOFS=""
    (( v == 1 )) || R_FAILED_PROOFS="version"
    (( h == 1 )) || R_FAILED_PROOFS="${R_FAILED_PROOFS:+$R_FAILED_PROOFS,}health"
    (( b == 1 )) || R_FAILED_PROOFS="${R_FAILED_PROOFS:+$R_FAILED_PROOFS,}heartbeat"
    rollback
    return $?
}
do_apply() {
    local opt_state="" opt_compose="" opt_window="" tool="" volume="" mp="" flags=""
    local image_name="" old_id="" new_id="" cid="" cstate="" dirty="" out=""
    local old_commit="" new_commit="" role="" hb="" answer="" n="" diff=""
    while (( $# > 0 )); do
        case "$1" in
            --state-root) [[ -n "${2:-}" ]] || wrong_use "$1 needs a value"; opt_state="$2" ;;
            --compose-dir) [[ -n "${2:-}" ]] || wrong_use "$1 needs a value"; opt_compose="$2" ;;
            --window) [[ -n "${2:-}" ]] || wrong_use "$1 needs a value"; opt_window="$2" ;;
            *) wrong_use "unknown option $1" ;;
        esac
        shift 2
    done
    [[ -n "$ROOT" || "$(id -u)" == "0" ]] || { say "run this with sudo"; exit 1; }
    for tool in docker systemctl flock; do command -v "$tool" >/dev/null 2>&1 || refuse "the program ${tool} is missing"; done
    if [[ -z "$opt_compose" ]]; then
        opt_compose="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../docker" 2>/dev/null && pwd)" || wrong_use "no compose folder stands beside the script, pass --compose-dir"
    fi
    COMPOSE_DIR="${opt_compose%/}"
    [[ "$COMPOSE_DIR" == /* ]] || COMPOSE_DIR="${PWD}/${COMPOSE_DIR}"
    plain_path "$COMPOSE_DIR" || wrong_use "--compose-dir takes a plain absolute path"
    [[ -f "$COMPOSE_DIR/compose.yaml" ]] || refuse "no compose.yaml stands in $COMPOSE_DIR"
    [[ -f "$COMPOSE_DIR/versions.env" ]] || refuse "no versions.env stands in $COMPOSE_DIR"
    if [[ -f "${ROOT}/etc/server-vault.conf" ]]; then
        VAULT_FORM=1 flags=" -f compose.yaml -f compose.vault.yaml"
        [[ -f "$COMPOSE_DIR/compose.vault.yaml" ]] || refuse "the vault form needs compose.vault.yaml in $COMPOSE_DIR"
    fi
    if [[ -n "$opt_state" ]]; then
        STATE_ROOT="${opt_state%/}"
    elif ! load_conf; then
        for volume in skilled-bots_state skilled-bots_state-vault; do
            mp="$(docker volume inspect --format '{{.Mountpoint}}' "$volume" 2>/dev/null)" && [[ -n "$mp" ]] && { STATE_ROOT="$mp"; break; }
        done
    fi
    [[ -n "$STATE_ROOT" ]] || refuse "no state root was found; pass --state-root <dir>"
    plain_path "$STATE_ROOT" && [[ -d "$STATE_ROOT" ]] || refuse "the state root is not a plain folder at $STATE_ROOT"
    if [[ -n "$opt_window" ]]; then
        [[ "$opt_window" =~ ^[0-9]{1,6}$ ]] && (( 10#$opt_window >= 30 )) || wrong_use "--window takes whole seconds, at least 30"
        WINDOW="$opt_window"
    fi
    RECORD="${STATE_DIR}/${RECORD_NAME}" REPORT="${STATE_DIR}/${REPORT_NAME}" PAUSE_FILE="${STATE_DIR}/${PAUSE_NAME}"
    [[ ! -e "$RECORD" ]] || refuse "an update is already pending; read ${SBIN_PLAIN}/server-update status --json"
    image_name="$(grep -m1 'image: skilled-bots:' "$COMPOSE_DIR/compose.yaml" 2>/dev/null | awk '{print $2}')" || image_name=""
    [[ "$image_name" =~ $RE_IMAGE_NAME ]] || refuse "the compose file names no bots image"
    cid="$(compose ps -a -q bots 2>/dev/null | head -n 1)" || cid=""
    [[ -n "$cid" ]] || refuse "the bots container is not running, so there is no running version to update"
    read -r cstate old_id <<<"$(docker inspect --format '{{.State.Status}} {{.Image}}' "$cid" 2>/dev/null)"
    [[ "$cstate" == "running" && "$old_id" =~ $RE_IMAGE_ID ]] || refuse "the bots container is not running or its image cannot be read"
    # The checkout is read in the container, never on the host, and every exec carries -T because no terminal reads these calls.
    dirty="$(cg status --porcelain 2>/dev/null)" || refuse "the checkout in the container cannot be read"
    [[ -z "$dirty" ]] || refuse "the checkout holds uncommitted work; commit or stash it first, or the way back could not keep it"
    cg symbolic-ref -q HEAD >/dev/null 2>&1 || refuse "the checkout in the container is detached; run git -C $CONTAINER_CHECKOUT checkout <branch> in the container first"
    cg rev-parse --abbrev-ref '@{upstream}' >/dev/null 2>&1 || refuse "the checkout in the container has no upstream branch; set one with git -C $CONTAINER_CHECKOUT branch --set-upstream-to=<remote>/<branch> first"
    n="$(cg rev-list --count '@{upstream}..HEAD' 2>/dev/null)" && [[ "$n" =~ ^[0-9]+$ ]] || refuse "the checkout in the container cannot be read"
    (( 10#$n == 0 )) || refuse "the checkout holds $n commits that are not pushed; run git -C $CONTAINER_CHECKOUT push in the container first"
    cg merge-base --is-ancestor HEAD '@{upstream}' >/dev/null 2>&1 || refuse "the checkout cannot go forward to its upstream branch; run git -C $CONTAINER_CHECKOUT merge '@{upstream}' in the container first"
    old_commit="$(cg rev-parse HEAD 2>/dev/null)" && [[ "$old_commit" =~ $RE_HEX40 ]] || refuse "the checkout commit cannot be read"
    role="$( [[ -f "$STATE_ROOT/host.json" && ! -L "$STATE_ROOT/host.json" ]] && sed -n 's/.*"role"[ :]*"\([^"]*\)".*/\1/p' "$STATE_ROOT/host.json" | head -n 1 )" || role=""
    [[ "$role" == "active" ]] || refuse "the host is ${role:-unreadable}; run the update on the active host"
    out="$(compose exec -T bots cat "$CONTAINER_SERVE_STATE" 2>/dev/null)" || out=""
    hb="$(printf '%s' "$out" | sed -n 's/.*"updatedAt"[ :]*"\([^"]*\)".*/\1/p' | head -n 1)" || hb=""; [[ "$hb" =~ $RE_ISO ]] || hb="none"
    printf 'This update runs in %s:\n  docker tag %s %s\n  docker compose --env-file versions.env%s build\n  systemctl enable --now %s\n' "$COMPOSE_DIR" "$old_id" "$OLD_TAG" "$flags" "$UNIT_TIMER"
    printf '  docker compose --env-file versions.env%s exec -T bots git -C %s fetch\n  docker compose --env-file versions.env%s exec -T bots git -C %s merge --ff-only @{upstream}\n' "$flags" "$CONTAINER_CHECKOUT" "$flags" "$CONTAINER_CHECKOUT"
    printf '  docker compose --env-file versions.env%s exec -T bots npm ci --prefix %s\n  docker compose --env-file versions.env%s exec -T bots npm ci --prefix %s\n' "$flags" "$DEEP_PREFIX" "$flags" "$BACKEND_PREFIX"
    printf '  docker compose --env-file versions.env%s up -d\n  docker compose --env-file versions.env%s restart bots\n' "$flags" "$flags"
    printf 'The merge goes to exactly the commit that the fetch brings. The two npm ci run only when a package-lock.json differs between the old and the new commit.\n'
    [[ -t 0 || "${SERVER_UPDATE_ASK_STDIN:-}" == "1" ]] || { say "update-not-confirmed: no terminal reads the yes, and nothing was written"; exit 4; }
    printf 'Type yes to run them: '
    IFS= read -r answer || answer=""
    answer="$(printf '%s' "$answer" | tr -d '\r' | sed 's/^[ ]*//; s/[ ]*$//')"
    [[ "$answer" == "yes" ]] || { say "update-not-confirmed: nothing was written and nothing changed"; exit 4; }
    take_lock || refuse "another update or check is still busy"
    mkdir -p "$STATE_DIR" && chmod 700 "$STATE_DIR"
    docker tag "$old_id" "$OLD_TAG" || refuse "the old image cannot be tagged; nothing else changed"
    compose build || refuse "the build failed; the old version still runs and no timer was armed"
    new_id="$(docker image inspect --format '{{.Id}}' "$image_name" 2>/dev/null)" && [[ "$new_id" =~ $RE_IMAGE_ID ]] || refuse "the new image cannot be read; no timer was armed"
    write_conf
    install_self || refuse "the script cannot be installed beside the units; no timer was armed"
    write_units
    systemctl daemon-reload >/dev/null 2>&1 && systemctl enable --now "$UNIT_TIMER" >/dev/null 2>&1 || { rm -f "${UNITS:?}/${UNIT_SERVICE}" "${UNITS:?}/${UNIT_TIMER}"; refuse "the timer could not be enabled; no record was written and no container was touched"; }
    # The fetch, the commit and the merge run in the container. The record stands before the merge and before the first container change.
    cg fetch >/dev/null 2>&1 || { stop_timer; say "the fetch failed; the timer and its units were removed and no container was touched"; exit 1; }
    new_commit="$(cg rev-parse '@{upstream}' 2>/dev/null)" && [[ "$new_commit" =~ $RE_HEX40 ]] || { stop_timer; say "the upstream commit cannot be read; the timer and its units were removed and no container was touched"; exit 1; }
    cg merge-base --is-ancestor HEAD "$new_commit" >/dev/null 2>&1 || { stop_timer; say "the checkout cannot go forward to $new_commit; run git -C $CONTAINER_CHECKOUT merge $new_commit in the container first, then apply again"; exit 1; }
    diff="$(cg diff --name-only "$old_commit" "$new_commit" -- "$DEEP_LOCK" "$BACKEND_LOCK" 2>/dev/null)" || diff=""
    R_COMPOSE_DIR="$COMPOSE_DIR" R_VAULT_FORM="$VAULT_FORM" R_WINDOW="$WINDOW"
    R_OLD_IMAGE_ID="$old_id" R_NEW_IMAGE_ID="$new_id" R_OLD_COMMIT="$old_commit" R_NEW_COMMIT="$new_commit"
    R_HEARTBEAT_BEFORE="$hb" R_WATCHED_S=0 R_PAUSED_S=0 R_LAST_AT="$(now)"
    R_STEP="armed" R_TRIES=0 R_NPM_NEEDED=0 R_FAILED_PROOFS="none" R_RESULT=""
    [[ -n "$diff" ]] && R_NPM_NEEDED=1
    write_record
    rm -f "$REPORT"
    cg merge --ff-only "$new_commit" >/dev/null 2>&1 || { say "the merge failed; the timer stays armed and puts the old version back when the window ends"; exit 1; }
    if [[ "$R_NPM_NEEDED" == "1" ]]; then
        { compose exec -T bots npm ci --prefix "$DEEP_PREFIX" && compose exec -T bots npm ci --prefix "$BACKEND_PREFIX"; } >/dev/null 2>&1 || { say "the npm ci failed; the timer stays armed and puts the old version back when the window ends"; exit 1; }
    fi
    compose up -d || { say "the up command failed; the timer stays armed and puts the old version back when the window ends"; exit 1; }
    compose restart bots || { say "the restart failed; the timer stays armed and puts the old version back when the window ends"; exit 1; }
    printf 'Update started. The timer checks every %s seconds and the window is %s seconds of watch.\n' "$CHECK_EVERY" "$WINDOW"
    printf 'Read the outcome with: sudo %s/server-update status --json\n' "$SBIN_PLAIN"
    return 0
}
do_status() {
    [[ "${1:-}" == "--json" && $# -le 1 ]] || wrong_use "status takes --json only"
    load_conf || { printf '{"version":1,"state":"none"}\n'; return 0; }
    plain_path "$STATE_ROOT" || refuse "the state root in $CONF is not a plain absolute path"
    RECORD="${STATE_DIR}/${RECORD_NAME}" REPORT="${STATE_DIR}/${REPORT_NAME}"
    if [[ -f "$RECORD" ]]; then
        load_record
        if validate_record; then
            printf '{"version":1,"state":"pending","step":"%s","watchedSeconds":%s,"window":%s,"failedProofs":"%s"}\n' "$R_STEP" "$R_WATCHED_S" "$R_WINDOW" "$R_FAILED_PROOFS"
        else
            printf '{"version":1,"state":"invalid"}\n'
        fi
        return 0
    fi
    [[ -f "$REPORT" ]] && { cat "$REPORT"; return 0; }
    printf '{"version":1,"state":"none"}\n'
    return 0
}
main() {
    local verb="${1:-}"
    (( $# > 0 )) || wrong_use "a verb is missing"
    shift
    case "$verb" in
        apply) do_apply "$@" ;;
        check) (( $# == 0 )) || wrong_use "check takes nothing else"; do_check ;;
        status) do_status "$@" ;;
        *) wrong_use "unknown verb ${verb}" ;;
    esac
}
main "$@"
