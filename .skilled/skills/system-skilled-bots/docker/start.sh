#!/usr/bin/env bash
# One start file for the bots image.
# It checks the checkout and the volumes, then hands over to the host process.
# Every refusal names its folder and the next step.

set -uo pipefail

CHECKOUT="${BOTS_CHECKOUT:-/srv/bots/checkout}"
STATE_ROOT="${SKILLED_BOTS_STATE_ROOT:-/srv/bots/state}"
HOME_DIR="${HOME:-/home/bots}"
BOTS_CLI="$CHECKOUT/.skilled/bin/bots.cjs"
DEEP_RUNTIME="$CHECKOUT/.skilled/skills/system-deep-loop/runtime"
BOTS_BACKEND="$CHECKOUT/.skilled/skills/system-skilled-bots/backend"

export SKILLED_BOTS_SCHEDULER="${SKILLED_BOTS_SCHEDULER:-serve}"
export SKILLED_BOTS_STATE_ROOT="$STATE_ROOT"
export TZ="${TZ:-UTC}"

fail() {
    printf 'bots-start: %s\n' "$1" >&2
    printf 'bots-start: next step: %s\n' "$2" >&2
    exit 1
}

case "$CHECKOUT" in
    /Users/*|/host/*|/mnt/host/*)
        fail "the checkout $CHECKOUT sits on a Mac folder and would lose work or permissions" \
            "clone the repository onto the checkout volume instead and restart with docker compose restart bots"
        ;;
esac

case "$STATE_ROOT" in
    /Users/*|/host/*|/mnt/host/*)
        fail "the state root $STATE_ROOT sits on a Mac folder and would lose work or permissions" \
            "use the named state volume from compose.yaml instead and restart with docker compose restart bots"
        ;;
esac

for folder in "$CHECKOUT" "$STATE_ROOT" "$HOME_DIR"; do
    if [ ! -d "$folder" ]; then
        fail "the folder $folder does not exist" \
            "recreate the container with docker compose up -d so the named volumes exist"
    fi
    probe="$folder/.bots-start-write-test"
    rm -f "$probe" 2>/dev/null || true
    if ! ( set -C; : > "$probe" ) 2>/dev/null; then
        fail "the folder $folder cannot be written by the bots user" \
            "make it writable by user 10001, then restart with docker compose restart bots"
    fi
    rm -f "$probe"
done

fs_type=$(stat -f -c %T "$STATE_ROOT" 2>/dev/null || true)
case "$fs_type" in
    overlay|overlayfs|tmpfs)
        fail "the state root $STATE_ROOT sits on $fs_type and its data would vanish with the container" \
            "put the state on the named state volume from compose.yaml instead and restart with docker compose restart bots"
        ;;
esac

free_kb=$(df -kP "$STATE_ROOT" 2>/dev/null | awk 'NR == 2 {print $4}')
case "$free_kb" in
    ''|*[!0-9]*) : ;;
    *)
        if [ "$free_kb" -lt 524288 ]; then
            fail "the disk under $STATE_ROOT has less than 512 MiB free" \
                "free disk space on the host, then restart with docker compose restart bots"
        fi
        ;;
esac

if [ ! -f "$BOTS_CLI" ]; then
    if [ -z "$(ls -A "$CHECKOUT" 2>/dev/null)" ]; then
        printf 'bots-start: no checkout at %s yet\n' "$CHECKOUT" >&2
        printf 'bots-start: next step: clone your repository into it with docker compose exec bots git clone <repository-url> %s\n' "$CHECKOUT" >&2
        printf 'bots-start: then restart with docker compose restart bots\n' >&2
        exec sleep 2147483647
    fi
    fail "the folder $CHECKOUT holds no .skilled/bin/bots.cjs and is not a bots checkout" \
        "see what it holds with docker compose run --rm --entrypoint ls bots -A $CHECKOUT and move each name away with docker compose run --rm --entrypoint mv bots $CHECKOUT/<name> /home/bots/, because git clones only into an empty folder. Then restart with docker compose restart bots. The container then stays up and names the clone command"
fi

if [ ! -f "$BOTS_BACKEND/lib/serve.ts" ]; then
    fail "the checkout in $CHECKOUT has no bots host serve process yet" \
        "update the checkout to a revision that ships bots host serve with git -C $CHECKOUT pull, then restart with docker compose restart bots"
fi

case "$TZ" in
    UTC|UTC0|GMT|GMT0) : ;;
    *)
        if [ ! -f "/usr/share/zoneinfo/$TZ" ]; then
            fail "the time zone $TZ does not exist in this image" \
                "set TZ to an IANA time zone name such as Europe/Amsterdam before the first schedule, then restart with docker compose restart bots"
        fi
        ;;
esac

packages_load() {
    (cd "$BOTS_BACKEND" 2>/dev/null && node --import tsx -e "await import('./lib/definition.ts'); const Database = (await import('better-sqlite3')).default; const db = new Database(':memory:'); db.close()" >/dev/null 2>&1)
}

if [ ! -d "$DEEP_RUNTIME/node_modules" ] || [ ! -d "$BOTS_BACKEND/node_modules" ] || ! packages_load; then
    printf 'bots-start: the npm packages of the checkout do not load with this Node\n' >&2
    printf 'bots-start: next step: run these commands, then restart with docker compose restart bots\n' >&2
    printf '  npm ci --prefix %s\n' "$DEEP_RUNTIME" >&2
    printf '  npm ci --prefix %s\n' "$BOTS_BACKEND" >&2
    if ! npm ci --prefix "$DEEP_RUNTIME" >&2; then
        fail "npm ci failed in $DEEP_RUNTIME" \
            "run npm ci --prefix $DEEP_RUNTIME by hand, read its error, fix it and restart with docker compose restart bots"
    fi
    if ! npm ci --prefix "$BOTS_BACKEND" >&2; then
        fail "npm ci failed in $BOTS_BACKEND" \
            "run npm ci --prefix $BOTS_BACKEND by hand, read its error, fix it and restart with docker compose restart bots"
    fi
    if ! packages_load; then
        fail "the npm packages of the checkout still do not load with this Node" \
            "run npm ci --prefix $DEEP_RUNTIME and npm ci --prefix $BOTS_BACKEND by hand, then restart with docker compose restart bots"
    fi
fi

# A bot that works in its own copy is refused without a folder for the copies.
# The home volume outlives the container and lies in the vault in the vault form.
if [ -e "$CHECKOUT/.git" ] && ! git -C "$CHECKOUT" config --get speckit.worktreeBase >/dev/null 2>&1; then
    if git -C "$CHECKOUT" config speckit.worktreeBase "$HOME_DIR/worktrees"; then
        printf 'bots-start: bot copies go to %s\n' "$HOME_DIR/worktrees"
    else
        printf 'bots-start: the folder for bot copies could not be set, so a bot with isolation: worktree is refused\n' >&2
    fi
fi

# The checkout build of the terminal screen would land in its target folder.
# The image already holds the screen, so link it where the checkout looks.
ui_dir="$CHECKOUT/.skilled/skills/system-skilled-bots/app/target/release"
if [ -x /usr/local/bin/bots-ui ] && mkdir -p "$ui_dir" 2>/dev/null; then
    ln -sfn /usr/local/bin/bots-ui "$ui_dir/bots-ui" 2>/dev/null || true
fi

printf 'bots-start: host serve starting in %s with time zone %s\n' "$CHECKOUT" "$TZ"
cd "$CHECKOUT" || fail "the checkout $CHECKOUT cannot be entered" \
    "make $CHECKOUT readable and writable by the bots user, then restart with docker compose restart bots"
exec node "$BOTS_CLI" host serve
