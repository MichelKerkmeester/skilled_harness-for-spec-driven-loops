#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: SERVER VAULT
# ───────────────────────────────────────────────────────────────
# Keeps everything the bots store in one encrypted file on a rented
# Linux server. The server holds no key. A key comes in on standard
# input, goes straight on into cryptsetup and is never written down.
#
# Usage: server-vault.sh setup --size <GB> --ssh-key <line> [--compose-dir <dir>] [--time-zone <zone>]
#        server-vault.sh pair [--ssh-key <line>]|status|unlock|lock|remove-mac-key|update-door
#        server-vault.sh backup-key <age-public-key>|backup
#
# Exit Codes:
#   0 - Done
#   1 - Wrong use or not root
#   2 - A wrong key
#   3 - The vault is open and the bots did not start
#   4 - A refusal or a fault that says nothing about the key
#   5 - No backup, because a bot run stayed busy. Try again in an hour

set -euo pipefail
umask 077

# Tests put a folder in front of every path. sudo drops the variable, so
# the SSH user cannot use it.
readonly ROOT="${SERVER_VAULT_TEST_ROOT:-}"
readonly PAIR_WAIT="${SERVER_VAULT_PAIR_TIMEOUT_S:-900}"
readonly LOCK_WAIT=180
readonly NAME="server-vault"
readonly DOOR_USER="bots-unlock"
readonly CONF="${ROOT}/etc/server-vault.conf"
readonly RUN_DIR="${ROOT}/run/server-vault"
readonly SBIN="${ROOT}/usr/local/sbin"
readonly DOOR_HOME="${ROOT}/var/lib/${DOOR_USER}"
readonly KEYS_FILE="${DOOR_HOME}/.ssh/authorized_keys"
readonly PIPE="${RUN_DIR}/pair.key"
readonly RESULT="${RUN_DIR}/pair.result"
readonly BOTS_ID=10001
# The image and its layers need room beside the vault.
readonly SPARE_KB=$((5 * 1024 * 1024))
readonly FOLDERS="checkout state home tmp var-tmp logs agents-home agents-work agents-tmp agents-var-tmp agents-logs"

if [[ -n "$ROOT" && "${SERVER_VAULT_MAPPER_REAL:-}" != "1" ]]; then
    MAPPER="${ROOT}/dev/mapper/${NAME}"
else
    MAPPER="/dev/mapper/${NAME}"
fi
readonly MAPPER

VAULT="/var/lib/server-vault/vault.img"
PLACE="/srv/bots-vault"
COMPOSE_DIR=""
ZONE="UTC"
BACKUP_KEY=""
BACKUP_WORDS=""
KEY=""
SETUP_OPEN=0
PIPE_MADE=0
DOOR_STAGED=0

say() { printf 'server-vault: %s\n' "$1" >&2; }
refuse() { say "$1"; exit 4; }
wrong_use() {
    say "$1"
    printf 'Usage: server-vault setup --size <GB> --ssh-key <line> [--compose-dir <dir>] [--time-zone <zone>]\n' >&2
    printf '       server-vault pair [--ssh-key <line>]|status|unlock|lock|remove-mac-key|update-door\n' >&2
    printf '       server-vault backup-key <age-public-key>|backup\n' >&2
    exit 1
}

# The settings are read line by line and never executed.
load_conf() {
    local line=""
    if [[ -f "$CONF" ]]; then
        while IFS= read -r line || [[ -n "$line" ]]; do
            case "$line" in
                VAULT_FILE=*) VAULT="${line#*=}" ;;
                MOUNT_POINT=*) PLACE="${line#*=}" ;;
                COMPOSE_DIR=*) COMPOSE_DIR="${line#*=}" ;;
                TIME_ZONE=*) ZONE="${line#*=}" ;;
                BACKUP_KEY=*) BACKUP_KEY="${line#*=}" ;;
            esac
        done <"$CONF"
    fi
}

write_conf() {
    printf 'VAULT_FILE=%s\nMOUNT_POINT=%s\nCOMPOSE_DIR=%s\nTIME_ZONE=%s\nBACKUP_KEY=%s\n' \
        "$VAULT" "$PLACE" "$COMPOSE_DIR" "$ZONE" "$BACKUP_KEY" >"${CONF}.new"
    chmod 644 "${CONF}.new"
    mv "${CONF}.new" "$CONF"
}

make_run_dir() {
    mkdir -p "$RUN_DIR"
    chmod 700 "$RUN_DIR"
}

# Kernel locks end with their holder, however that holder dies.
take_lock() {
    make_run_dir
    exec 9>>"${RUN_DIR}/lock"
    flock -w "$LOCK_WAIT" 9 || refuse "another run is still busy"
}

pair_waits() {
    [[ -p "$PIPE" ]] || return 1
    ! (exec 7>>"${RUN_DIR}/pair.lock" && flock -s -n 7) 2>/dev/null
}

is_mounted() { mountpoint -q "${ROOT}${PLACE}"; }

state() {
    if [[ ! -f "${ROOT}${VAULT}" ]]; then
        printf 'none\n'
    elif pair_waits; then
        printf 'pairing\n'
    elif [[ -e "$MAPPER" ]] && is_mounted; then
        printf 'unlocked\n'
    else
        printf 'locked\n'
    fi
}

# Keys come in on descriptor 4, so no program that runs in between can
# take a part of them from standard input.
read_key() {
    KEY=""
    if [[ -t 4 ]]; then
        printf '%s' "$1" >&2
        IFS= read -r -s -n 600 -u 4 KEY || true
        printf '\n' >&2
    else
        IFS= read -r -n 600 -u 4 KEY || true
    fi
    KEY="${KEY//[$' \t\r-']/}"
    # Only the recovery key has 40 signs, and people type it in small letters.
    if [[ "${#KEY}" -eq 40 ]]; then
        KEY="$(printf '%s' "$KEY" | tr '[:lower:]' '[:upper:]')"
    fi
    [[ "${#KEY}" -ge 32 ]] || refuse "the key is too short"
    [[ "${#KEY}" -le 512 ]] || refuse "the key is too long"
}

# Bots keep logins in memory. Swap and crash dumps would put them on the
# open disk, so both are ruled out before the vault opens.
check_leaks() {
    local device="" rest="" types=""
    while read -r device rest; do
        case "$device" in
            Filename | /dev/zram* | '') continue ;;
        esac
        types="$(lsblk -s -n -o TYPE "$device" 2>/dev/null || true)"
        [[ "$types" == *crypt* ]] && continue
        say "the swap ${device} can be read from the disk"
        refuse "run sudo swapoff -a, take its line out of /etc/fstab and try again"
    done <"${ROOT}/proc/swaps"
    printf '|/bin/false' >"${ROOT}/proc/sys/kernel/core_pattern" || refuse "crash dumps cannot be switched off"
}

# While locked, the place of the vault is an empty folder that nobody can
# write into, root included. It stays sealed below the open vault.
seal_place() {
    local place="${ROOT}${PLACE}"
    is_mounted && return 0
    mkdir -p "$place"
    chattr -i "$place" || refuse "the disk under ${PLACE} cannot protect the folder"
    chmod 0700 "$place"
    [[ -z "$(ls -A "$place")" ]] || refuse "${PLACE} is not empty, move its files away first"
    chmod 0000 "$place"
    chattr +i "$place" || refuse "the disk under ${PLACE} cannot protect the folder"
}

close_vault() {
    if is_mounted; then
        umount "${ROOT}${PLACE}" || return 1
    fi
    if [[ -e "$MAPPER" ]]; then
        cryptsetup close "$NAME" || return 1
    fi
}

# Exit 2 of cryptsetup means the key does not fit. Every other fault says
# nothing about the key.
open_file() {
    local file="$1" result=0
    printf '%s' "$KEY" | cryptsetup open --type luks2 --key-file - "$file" "$NAME" || result=$?
    if (( result == 2 )); then
        sleep 2
        say "the key does not fit"
        return 2
    fi
    (( result == 0 )) || refuse "the vault file cannot be opened"
}

mount_vault() {
    local folder=""
    local path=""
    mount -o nodev,nosuid "$MAPPER" "${ROOT}${PLACE}" || return 1
    for folder in $FOLDERS; do
        path="${ROOT}${PLACE}/${folder}"
        if [[ ! -d "$path" || -L "$path" ]]; then
            # A symlink at a vault folder would make the chown and chmod reach outside the vault.
            if [[ -e "$path" || -L "$path" ]]; then
                return 1
            fi
            mkdir "$path" || return 1
        fi
        chown "${BOTS_ID}:${BOTS_ID}" "$path" || return 1
        chmod 700 "$path" || return 1
    done
}

compose() {
    (cd "${ROOT}${COMPOSE_DIR}" && TZ="$ZONE" docker compose \
        --env-file versions.env -f compose.yaml -f compose.vault.yaml "$@")
}

# After a restart the Mac can be faster than Docker.
wait_for_docker() {
    local tries=0
    until docker info >/dev/null 2>&1; do
        tries=$((tries + 1))
        (( tries < 60 )) || return 1
        sleep 1
    done
}

start_bots() {
    local image="" images="" text=""
    wait_for_docker || { say "the vault is open, but Docker does not answer"; return 3; }
    # Two services share one image, so the config lists the same image once per service.
    images="$(compose config --images 2>/dev/null | awk 'NF && !seen[$0]++')" || { say "the vault is open, but the compose files in ${COMPOSE_DIR} cannot be read"; return 3; }
    while IFS= read -r image; do
        [[ -n "$image" ]] || continue
        if ! docker image inspect "$image" </dev/null >/dev/null 2>&1; then
            say "the vault is open, but the image ${image} is not built yet"
            return 3
        fi
    done <<<"$images"
    [[ -n "$images" ]] || { say "the vault is open, but the compose files in ${COMPOSE_DIR} cannot be read"; return 3; }
    if ! text="$(compose up -d --no-build 2>&1)"; then
        printf '%s\n' "$text" | tail -n 3 >&2
        say "the vault is open, but the bots did not start"
        return 3
    fi
}

ssh_key_of() {
    [[ "$1" =~ ^(ssh-ed25519\ [A-Za-z0-9+/=]+)(\ [^[:cntrl:]]*)?$ ]] || wrong_use "--ssh-key takes the line that mac-unlock.sh init prints"
    printf '%s' "${BASH_REMATCH[1]}"
}

# The home of the user belongs to root, or the user could replace its own
# key file and get a shell. The shell has to be a real one, because sshd
# starts the one allowed command through it.
install_door() {
    local key="${1:-}" self="" rule="${ROOT}/etc/sudoers.d/server-vault" space_src="" part=""
    DOOR_STAGED=1
    self="${BASH_SOURCE[0]}"
    mkdir -p "$SBIN" "${ROOT}/etc/sudoers.d"
    # Each part is made whole beside its place, so a full disk cannot leave half
    # a program at the door through which the Mac unlocks.
    if [[ ! "$self" -ef "${SBIN}/server-vault" ]]; then
        install -m 755 "$self" "${SBIN}/server-vault.new"
    fi
    # The space check stands beside this script in a checkout, and a server
    # that was set up before it existed simply has no such file to install.
    space_src="$(dirname "$self")/server-space.sh"
    if [[ -f "$space_src" && ! "$space_src" -ef "${SBIN}/server-space" ]]; then
        install -m 755 "$space_src" "${SBIN}/server-space.new"
    fi
    cat >"${SBIN}/server-vault-door.new" <<'DOOR'
#!/bin/sh
# The SSH key of the Mac ends here and can say four words. None takes an argument.
case "${SSH_ORIGINAL_COMMAND:-}" in
  status) exec sudo -n "${0%-door}" status ;;
  unlock) exec sudo -n "${0%-door}" unlock ;;
  backup) exec sudo -n "${0%-door}" backup ;;
  space)
    space_program="$(dirname "${0%-door}")/server-space"
    if [ ! -x "$space_program" ]; then
      echo 'none'
      exit 0
    fi
    exec sudo -n "$space_program" check --short
    ;;
esac
echo 'this key can only say status, unlock, space and backup' >&2
exit 1
DOOR
    chmod 755 "${SBIN}/server-vault-door.new"
    id "$DOOR_USER" >/dev/null 2>&1 || useradd --system --no-create-home --home-dir "$DOOR_HOME" --shell /bin/sh "$DOOR_USER"
    usermod --shell /bin/sh --home "$DOOR_HOME" --password '*' "$DOOR_USER"
    printf '%s ALL=(root) NOPASSWD: /usr/local/sbin/server-vault status, /usr/local/sbin/server-vault unlock, /usr/local/sbin/server-vault backup, /usr/local/sbin/server-space check --short\n' "$DOOR_USER" >"${rule}.new"
    chmod 440 "${rule}.new"
    visudo -c -q -f "${rule}.new" || refuse "sudo does not accept the rule of the door"
    # The rule goes first and the door last. The new rule also fits the old door,
    # so a move that fails half way leaves a door that still unlocks.
    mv "${rule}.new" "$rule"
    for part in server-space server-vault server-vault-door; do
        if [[ -f "${SBIN}/${part}.new" ]]; then mv "${SBIN}/${part}.new" "${SBIN}/${part}"; fi
    done
    # An empty key renews the door only and leaves the key file untouched.
    if [[ -n "$key" ]]; then
        write_door_key "$key"
    fi
}

write_door_key() {
    mkdir -p "${DOOR_HOME}/.ssh"
    printf 'restrict,from="100.64.0.0/10,fd7a:115c:a1e0::/48",command="/usr/local/sbin/server-vault-door" %s\n' "$1" >"${KEYS_FILE}.new"
    chown -R root:root "$DOOR_HOME"
    chmod 755 "$DOOR_HOME" "${DOOR_HOME}/.ssh"
    chmod 644 "${KEYS_FILE}.new"
    mv "${KEYS_FILE}.new" "$KEYS_FILE"
}

# Waits for the key of the Mac and puts it into key slot 1. An older key
# goes only once the new one has arrived. A fault between the two leaves the
# recovery key, which can pair again. The recovery key is in KEY, the caller
# holds the lock and the first argument is a new key for the door.
pair_with_mac() {
    local door_key="${1:-}" file="${ROOT}${VAULT}" recovery="$KEY" result=0 fingerprint=""
    printf '%s' "$recovery" | cryptsetup open --test-passphrase --key-slot 0 --key-file - "$file" || result=$?
    if (( result != 0 )); then
        sleep 2
        say "this is not the recovery key"
        exit 2
    fi
    [[ -z "$door_key" ]] || write_door_key "$door_key"
    make_run_dir
    exec 8>>"${RUN_DIR}/pair.lock"
    flock -w 5 8 || refuse "another pairing already waits"
    rm -f "$PIPE" "$RESULT"
    mkfifo -m 600 "$PIPE"
    PIPE_MADE=1
    exec 5<>"$PIPE"
    # From here on the state is pairing, and the Mac needs the lock to hand
    # its key over.
    exec 9>&-
    fingerprint="$(ssh-keygen -l -f "${ROOT}/etc/ssh/ssh_host_ed25519_key.pub")" || refuse "the SSH host key of this server cannot be read"
    printf 'Host key fingerprint: %s\n' "$fingerprint"
    printf 'Now run on the Mac: mac-unlock.sh pair <name of this server in Tailscale>\n'
    printf 'Waiting up to %s minutes.\n' "$((PAIR_WAIT / 60))"
    KEY=""
    IFS= read -r -n 600 -t "$PAIR_WAIT" -u 5 KEY || true
    rm -f "$PIPE"
    [[ -n "$KEY" ]] || refuse "no Mac came. The vault is fine, run sudo server-vault pair to try again"
    # A short key in the slot would open a copied disk by guessing.
    [[ "${#KEY}" -ge 32 && "${#KEY}" -le 512 ]] || refuse "the key of the Mac has the wrong length"
    cryptsetup luksKillSlot -q "$file" 1 2>/dev/null || true
    if printf '%s' "$recovery" | cryptsetup luksAddKey -q --key-slot 1 --key-file - "$file" <(printf '%s' "$KEY") &&
        printf '%s' "$KEY" | cryptsetup open --test-passphrase --key-slot 1 --key-file - "$file"; then
        printf 'ok' >"$RESULT"
        printf 'paired\n'
        return 0
    fi
    printf 'failed' >"$RESULT"
    refuse "the key of the Mac was not stored. Run sudo server-vault pair to try again"
}

# Both ends open the pipe for reading and writing, so neither one hangs
# when the other is gone.
hand_over() {
    exec 6<>"$PIPE"
    # Opening makes a plain file when the waiting side just took its pipe away.
    if [[ ! -p "$PIPE" ]]; then
        rm -f "$PIPE"
        refuse "the pairing ended before the key was stored"
    fi
    printf '%s\n' "$KEY" >&6
    while [[ ! -s "$RESULT" ]]; do
        if (exec 7>>"${RUN_DIR}/pair.lock" && flock -s -n 7) && [[ ! -s "$RESULT" ]]; then
            refuse "the pairing ended before the key was stored"
        fi
        sleep 0.2
    done
    [[ "$(cat "$RESULT")" == "ok" ]] || refuse "the pairing failed, see the terminal of the server"
    printf 'paired\n'
}

undo_setup() {
    close_vault >/dev/null 2>&1 || true
    rm -f "${ROOT}${VAULT}.new" "$CONF" "$KEYS_FILE" "${ROOT}/etc/sudoers.d/server-vault"
    rm -f "${SBIN}/server-vault-door"
    say "setup stopped, no vault was kept"
}

do_setup() {
    local size="" key="" fresh="${ROOT}${VAULT}.new" bytes=0 free=0 shown="" recovery="" tries=0 tool=""
    COMPOSE_DIR=""
    ZONE=""
    while (( $# > 0 )); do
        (( $# > 1 )) || wrong_use "$1 needs a value"
        case "$1" in
            --size) size="$2" ;;
            --ssh-key) key="$(ssh_key_of "$2")" || exit 1 ;;
            --compose-dir) COMPOSE_DIR="${2%/}" ;;
            --time-zone) ZONE="$2" ;;
            *) wrong_use "unknown option $1" ;;
        esac
        shift 2
    done
    [[ "$size" =~ ^([1-9][0-9]{0,5})(M?)$ ]] || wrong_use "--size takes whole gigabytes"
    bytes=$((BASH_REMATCH[1] * 1024 * 1024))
    [[ -n "${BASH_REMATCH[2]}" ]] || bytes=$((bytes * 1024))
    [[ -n "$key" ]] || wrong_use "--ssh-key is missing"
    if [[ -z "$ZONE" ]]; then
        ZONE="$(readlink -f "${ROOT}/etc/localtime" 2>/dev/null || true)"
        [[ "$ZONE" == */zoneinfo/* ]] && ZONE="${ZONE##*/zoneinfo/}" || ZONE="UTC"
    fi
    [[ "$ZONE" =~ ^[A-Za-z0-9_+/-]+$ ]] || wrong_use "--time-zone takes a name like Europe/Amsterdam"
    for tool in cryptsetup docker fallocate mkfs.ext4 chattr lsblk visudo ssh-keygen; do
        command -v "$tool" >/dev/null 2>&1 || refuse "the program ${tool} is missing"
    done
    if [[ -z "$COMPOSE_DIR" ]]; then
        COMPOSE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../docker" 2>/dev/null && pwd)" || wrong_use "--compose-dir is missing"
    fi
    # Every later start runs from another folder.
    [[ "$COMPOSE_DIR" == /* ]] || COMPOSE_DIR="${PWD}/${COMPOSE_DIR}"
    [[ -f "${ROOT}${COMPOSE_DIR}/compose.vault.yaml" ]] || refuse "no compose.vault.yaml stands in ${COMPOSE_DIR}"
    take_lock
    [[ ! -e "${ROOT}${VAULT}" ]] || refuse "a vault already stands at ${VAULT}"
    check_leaks

    # A setup that lost its power can leave an open unfinished file.
    close_vault || refuse "the rest of an earlier setup is still in use"
    rm -f "$fresh"
    mkdir -p "$(dirname "$fresh")"
    chmod 700 "$(dirname "$fresh")"
    free="$(df -Pk "$(dirname "$fresh")" | awk 'NR == 2 { print $4 }')"
    (( free >= bytes / 1024 + SPARE_KB )) || refuse "too little free disk, 5 GB have to stay free beside the vault"

    SETUP_OPEN=1
    seal_place
    fallocate -l "$bytes" "$fresh" || refuse "the vault file cannot be reserved"
    recovery="$(LC_ALL=C tr -dc 'A-HJ-NP-Z2-9' </dev/urandom 2>/dev/null | head -c 40 || true)"
    [[ "${#recovery}" -eq 40 ]] || refuse "no random key could be made"
    printf '%s' "$recovery" | cryptsetup luksFormat -q --type luks2 --key-slot 0 --key-file - "$fresh" || refuse "the vault file cannot be encrypted"
    shown="$(printf '%s' "$recovery" | sed 's/...../&-/g; s/-$//')"
    printf 'Recovery key: %s\n' "$shown"
    printf 'Store it in your password manager now. It is shown only this once.\n'
    while :; do
        read_key "Type the recovery key: "
        [[ "$KEY" != "$recovery" ]] || break
        tries=$((tries + 1))
        if (( tries == 3 )); then
            say "the recovery key was wrong three times"
            exit 2
        fi
        say "that is another key, try again"
    done
    open_file "$fresh" || refuse "the new vault does not open"
    mkfs.ext4 -q -m 1 "$MAPPER" || refuse "the new vault cannot be formatted"
    mount_vault || refuse "the new vault cannot be mounted"
    install_door "$key"
    write_conf
    sync
    mv "$fresh" "${ROOT}${VAULT}"
    SETUP_OPEN=0
    pair_with_mac
    printf 'The vault is open at %s, time zone %s.\n' "$PLACE" "$ZONE"
}

need_open_vault() {
    case "$(state)" in
        unlocked) ;;
        pairing) refuse "another pairing already waits" ;;
        *) refuse "open the vault first with sudo server-vault unlock" ;;
    esac
}

do_pair() {
    local key=""
    if (( $# > 0 )); then
        [[ "$1" == "--ssh-key" && $# -eq 2 ]] || wrong_use "pair takes --ssh-key only"
        key="$(ssh_key_of "$2")" || exit 1
    fi
    need_open_vault
    check_leaks
    read_key "Recovery key: "
    # Somebody can close the vault while the key is typed.
    take_lock
    need_open_vault
    pair_with_mac "$key"
}

do_unlock() {
    local result=0
    # No key comes into memory while a dump or swap could write it down.
    check_leaks
    read_key "Recovery key: "
    take_lock
    case "$(state)" in
        none) refuse "there is no vault" ;;
        pairing)
            hand_over
            return 0
            ;;
        locked)
            check_leaks
            close_vault || refuse "a half open vault is still in use, restart the server"
            seal_place
            open_file "${ROOT}${VAULT}" || return $?
            if ! mount_vault; then
                close_vault || true
                refuse "the vault opens, but its files cannot be mounted"
            fi
            ;;
    esac
    start_bots || result=$?
    (( result == 0 )) || return "$result"
    printf 'unlocked\n'
}

do_lock() {
    take_lock
    case "$(state)" in
        none) refuse "there is no vault" ;;
        pairing) refuse "a pairing waits, stop it first" ;;
    esac
    if is_mounted; then
        compose down >/dev/null 2>&1 || say "Docker did not stop the bots"
    fi
    close_vault || refuse "something still uses ${PLACE}, the vault stays open"
    seal_place
    printf 'locked\n'
    if [[ -s "$KEYS_FILE" ]]; then
        say "the job on the Mac opens it again within a minute. Stop it there with mac-unlock.sh remove-job"
    fi
}

do_remove_mac_key() {
    local file="${ROOT}${VAULT}" slots=""
    take_lock
    case "$(state)" in
        none) refuse "there is no vault" ;;
        pairing) refuse "a pairing waits, stop it first" ;;
    esac
    slots="$(cryptsetup luksDump "$file")" || refuse "the vault file cannot be read"
    grep -Eq '^ +0: luks2' <(printf '%s\n' "$slots") || refuse "the recovery key is missing, so the key of the Mac stays"
    # The door closes first, so no key comes in while the slot is cleared.
    [[ ! -f "$KEYS_FILE" ]] || : >"$KEYS_FILE"
    if grep -Eq '^ +1: luks2' <(printf '%s\n' "$slots"); then
        cryptsetup luksKillSlot -q "$file" 1 || refuse "the key of the Mac was not removed"
    fi
    printf 'key of the Mac removed\n'
}

# Renewing the door must not write the key file, or a running Mac could
# lose the very key line the renewal is meant to serve.
do_update_door() {
    local self="${BASH_SOURCE[0]}"
    if [[ "$self" -ef "${SBIN}/server-vault" ]]; then
        refuse "the installed server-vault cannot renew its own door, run update-door from the checkout"
    fi
    take_lock
    if [[ ! -s "$KEYS_FILE" ]] || ! grep -Eq 'ssh-ed25519 [A-Za-z0-9+/=]+' "$KEYS_FILE"; then
        refuse "no key of the Mac stands in the door key file, run setup or pair first"
    fi
    install_door ""
    printf 'door updated\n'
}

# macOS allows no repeat count above 255 in a pattern, so the length has its own check.
is_public_key() { [[ "$1" =~ ^age1[0-9a-z]{58,}$ ]] && (( ${#1} <= 4004 )); }

# Only the public half ever stands here. The refusal does not repeat what was
# typed, because that may be the private key by mistake.
do_backup_key() {
    is_public_key "$1" || wrong_use "backup-key takes a public key, which starts with age1. Keep the private key on the Mac"
    [[ -f "$CONF" ]] || refuse "there is no vault yet, run setup first"
    BACKUP_KEY="$1"
    write_conf
    printf 'backup key stored\n'
}

# Sends one encrypted backup to standard output and a last line of 96 signs:
# a line end, "bots-backup 1", the length in 15 digits and the SHA-256.
#
# The proof is a trailer of the same answer and not a second question. The
# server then keeps nothing between two calls, and a proof can never belong to
# another backup than the bytes before it. It is written only after the bots
# command ended well, so a stream that was cut has none. The numbers come from
# inside the container, so bytes that Docker lost on the way show as well.
#
# It takes no lock of this script, because an unlock must never wait for a
# backup. The bots command itself refuses a second backup beside the first.
do_backup() {
    local result=0 line="" bytes="" sum="" pattern='^bots: backup streamed, ([0-9]{1,15}) bytes, sha256 ([0-9a-f]{64})$'
    [[ "$(state)" == "unlocked" ]] || refuse "the vault is not open, so there is nothing to back up"
    is_public_key "$BACKUP_KEY" || refuse "no public key for the backup is stored, run sudo server-vault backup-key <age-public-key>"
    make_run_dir
    BACKUP_WORDS="$(mktemp "${RUN_DIR}/backup.XXXXXX")" || refuse "the messages of the backup have no place to go"
    compose exec -T bots node /srv/bots/checkout/.skilled/bin/bots.cjs \
        host backup - --give-role-back --recipient "$BACKUP_KEY" 2>"$BACKUP_WORDS" || result=$?
    if (( result == 7 )); then
        say "a bot run stayed busy, so no backup was made. Try again in an hour"
        return 5
    fi
    while IFS= read -r line || [[ -n "$line" ]]; do
        if [[ "$line" =~ $pattern ]]; then
            bytes="${BASH_REMATCH[1]}"
            sum="${BASH_REMATCH[2]}"
        fi
    done <"$BACKUP_WORDS"
    if (( result != 0 )) || [[ -z "$sum" ]]; then
        tail -n 3 "$BACKUP_WORDS" >&2
        refuse "the bots made no backup"
    fi
    printf '\nbots-backup 1 %015d %s\n' "$((10#$bytes))" "$sum"
}

# shellcheck disable=SC2329
finish() {
    local code=$?
    if [[ -n "$BACKUP_WORDS" ]]; then rm -f "$BACKUP_WORDS"; fi
    if (( PIPE_MADE == 1 )); then rm -f "$PIPE"; fi
    if (( DOOR_STAGED == 1 )); then
        rm -f "${SBIN}/server-space.new" "${SBIN}/server-vault.new" "${SBIN}/server-vault-door.new" "${ROOT}/etc/sudoers.d/server-vault.new"
    fi
    if (( SETUP_OPEN == 1 )); then undo_setup; fi
    exit "$code"
}

main() {
    local verb="${1:-}"
    (( $# > 0 )) || wrong_use "a verb is missing"
    shift
    case "$verb" in
        setup | pair) ;;
        backup-key) (( $# == 1 )) || wrong_use "backup-key takes one public key" ;;
        status | unlock | lock | remove-mac-key | update-door | backup) (( $# == 0 )) || wrong_use "${verb} takes nothing else" ;;
        *) wrong_use "unknown verb ${verb}" ;;
    esac
    if [[ -z "$ROOT" && "$(id -u)" != "0" ]]; then
        say "run this with sudo"
        exit 1
    fi
    load_conf
    case "$verb" in
        setup) do_setup "$@" ;;
        pair) do_pair "$@" ;;
        status) state ;;
        unlock) do_unlock ;;
        lock) do_lock ;;
        remove-mac-key) do_remove_mac_key ;;
        update-door) do_update_door ;;
        backup-key) do_backup_key "$1" ;;
        backup) do_backup ;;
    esac
}

exec 4<&0 </dev/null
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
main "$@"
