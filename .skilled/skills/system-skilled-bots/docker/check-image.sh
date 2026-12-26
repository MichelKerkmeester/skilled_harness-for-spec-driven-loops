#!/usr/bin/env bash
# Builds the image, starts it on throwaway volumes and tries the ways it can fail.
# It uses its own compose project and never touches a real install.
# A failed part prints its reason and ends the script with exit 1.
# With KEEP_IMAGES=1 the two built images stay behind as
# skilled-bots:check-old and skilled-bots:check-new.

set -uo pipefail

DOCKER_DIR=$(cd "$(dirname "$0")" && pwd -P)
SKILL_DIR=$(cd "$DOCKER_DIR/.." && pwd -P)
REPO_ROOT=$(cd "$SKILL_DIR/../../.." && pwd -P)
STUB_DIR="$SKILL_DIR/runtime/tests/fixtures/stub-executor"
CLI=/srv/bots/checkout/.skilled/bin/bots.cjs
PROJECT="${BOTS_CHECK_PROJECT:-sw-image-bots-check}"
KEEP_IMAGES="${KEEP_IMAGES:-0}"
export TZ="${TZ:-UTC}"

case "$PROJECT" in
    ''|*[!a-zA-Z0-9_-]*) printf 'check-image: fail: the project name %s is not usable\n' "$PROJECT" >&2; exit 1 ;;
esac

if ! command -v docker >/dev/null 2>&1; then
    printf 'check-image: fail: docker is not on PATH\n' >&2
    exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
    printf 'check-image: fail: python3 is not on PATH\n' >&2
    exit 1
fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/sw-image-bots-check.XXXXXX") || {
    printf 'check-image: fail: no temp folder could be made\n' >&2
    exit 1
}
GENERATED="$DOCKER_DIR/.check-image.compose.yaml"
COMPOSE_FILE="$DOCKER_DIR/compose.yaml"
OVERRIDE="$WORK/override.yaml"
VERSIONS_NEW="$WORK/versions-new.env"
SEED_SCRIPT="$WORK/seed.sh"

cat > "$OVERRIDE" <<EOF
services:
  bots:
    image: skilled-bots:check-build
    volumes:
      - "$STUB_DIR:/opt/bots-stub:ro"
    environment:
      PATH: /opt/bots-stub:/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin
EOF

if [ ! -f "$DOCKER_DIR/seccomp.json" ]; then
    printf 'check-image: note: seccomp.json is not present yet, testing without the shipped call filter\n' >&2
    grep -v 'seccomp=' "$DOCKER_DIR/compose.yaml" > "$GENERATED"
    COMPOSE_FILE="$GENERATED"
fi

cleanup() {
    trap - EXIT
    docker rm -f "${PROJECT}-seed" >/dev/null 2>&1 || true
    docker compose -p "$PROJECT" -f "$COMPOSE_FILE" -f "$OVERRIDE" down -v --remove-orphans >/dev/null 2>&1 || true
    docker volume rm "${PROJECT}_checkout" "${PROJECT}_state" "${PROJECT}_home" >/dev/null 2>&1 || true
    rm -f "$GENERATED"
    rm -rf "$WORK"
    docker rmi skilled-bots:check-build >/dev/null 2>&1 || true
    if [ "$KEEP_IMAGES" != "1" ]; then
        docker rmi skilled-bots:check-old skilled-bots:check-new >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

fail() {
    printf 'check-image: fail: %s\n' "$1" >&2
    exit 1
}

compose_old() {
    docker compose -p "$PROJECT" --env-file "$DOCKER_DIR/versions.env" -f "$COMPOSE_FILE" -f "$OVERRIDE" "$@"
}

compose_new() {
    docker compose -p "$PROJECT" --env-file "$VERSIONS_NEW" -f "$COMPOSE_FILE" -f "$OVERRIDE" "$@"
}

exec_old() {
    compose_old exec -T bots "$@"
}

read_version() {
    grep -E "^$1=" "$DOCKER_DIR/versions.env" | tail -n 1 | cut -d= -f2-
}

container_id() {
    compose_old ps -q bots 2>/dev/null | head -n 1
}

show_logs() {
    compose_old logs --tail 40 bots 2>&1 | tail -n 40 >&2 || true
}

wait_healthy() {
    deadline=$((SECONDS + 480))
    while [ "$SECONDS" -lt "$deadline" ]; do
        cid=$(container_id)
        if [ -n "$cid" ]; then
            state=$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$cid" 2>/dev/null || true)
            case "$state" in
                "running healthy") return 0 ;;
                exited*|dead*) printf 'check-image: container stopped early: %s\n' "$state" >&2; show_logs; return 1 ;;
            esac
        fi
        sleep 5
    done
    printf 'check-image: container did not turn healthy in time\n' >&2
    show_logs
    return 1
}

has_file() {
    compose_old exec -T bots test -f "$1" >/dev/null 2>&1
}

check_tool_version() {
    tool="$1"
    want="$2"
    # The stub folder leads PATH for the serve process. Call the real
    # binary by its full path so a stub version can never pass for a tool.
    out=$(exec_old "/usr/local/bin/$tool" --version 2>&1) || fail "$tool --version failed: $out"
    case "$out" in
        *"$want"*) ;;
        *) fail "$tool printed [$out] and versions.env asks for [$want]" ;;
    esac
}

# A schedule may not fire more often than every 15 minutes, so each test bot gets one start of its own
# about two minutes ahead, in the time zone of the container.
schedule_soon() {
    out=$(exec_old sh -c 'set -eu
        slot=$(date -d "@$(($(date +%s) + 150))" "+%-M %-H * * *")
        sed -i "s/expression: \"[^\"]*\"/expression: \"$slot\"/" "bots/$1/BOT.md"
        git -c user.email=check@example.invalid -c user.name=check commit -q --no-verify -m "schedule $1" -- "bots/$1/BOT.md"' sh "$1" 2>&1) \
        || fail "setting the start time of $1 failed: $out"
}

cat > "$SEED_SCRIPT" <<'SEED'
set -eu
copy_tree() {
    src="$1"
    dst="$2"
    mkdir -p "$dst"
    (cd "$src" && tar -cf - --exclude=.git --exclude=node_modules --exclude=target .) | (cd "$dst" && tar -xf -)
}
copy_tree /host-repo/.skilled/bin /srv/bots/checkout/.skilled/bin
copy_tree /host-repo/.skilled/skills/system-skilled-bots /srv/bots/checkout/.skilled/skills/system-skilled-bots
copy_tree /host-repo/.skilled/skills/system-deep-loop /srv/bots/checkout/.skilled/skills/system-deep-loop
copy_tree /host-repo/.skilled/skills/sk-code /srv/bots/checkout/.skilled/skills/sk-code
copy_tree /host-repo/.skilled/skills/system-spec-kit/shared /srv/bots/checkout/.skilled/skills/system-spec-kit/shared
# A clone carries the ignore rules, and a run refuses a checkout that would track its run folders.
cp /host-repo/.gitignore /srv/bots/checkout/.gitignore
mkdir -p /srv/bots/checkout/bots/checkbot /srv/bots/checkout/bots/sleepbot
printf '{"identity":"local/bots-check","stateRoot":"/srv/bots/state","defaultIsolation":"shared"}\n' > /srv/bots/checkout/bots/config.json
cat > /srv/bots/checkout/bots/checkbot/BOT.md <<'BOT'
---
id: checkbot
trigger: {kind: cron, expression: "0 9 * * *"}
runtime: {kind: cli-codex}
isolation: shared
delivery: local-only
---
Draft the parked note.
STUB:park-edit=parked-note.txt
BOT
cat > /srv/bots/checkout/bots/sleepbot/BOT.md <<'BOT'
---
id: sleepbot
trigger: {kind: cron, expression: "0 9 * * *"}
runtime: {kind: cli-codex}
isolation: shared
delivery: local-only
budget: {timeoutSeconds: 600}
---
Take a long rest.
STUB:sleep=120
BOT
printf 'check-marker\n' > /srv/bots/checkout/check-marker.txt
printf 'check-marker\n' > /srv/bots/state/check-marker.txt
printf 'check-marker\n' > /home/bots/.check-marker.txt
git -C /srv/bots/checkout init -q
git -C /srv/bots/checkout -c user.email=check@example.invalid -c user.name=check add -A
git -C /srv/bots/checkout -c user.email=check@example.invalid -c user.name=check commit -q --no-verify -m "check world"
SEED

# Build the image from versions.env and keep a named copy of it.
compose_old build || fail "docker compose build failed"
docker tag skilled-bots:check-build skilled-bots:check-old || fail "the built image cannot be tagged as skilled-bots:check-old"
printf 'ok: build\n'

# Seed the three volumes with a throwaway checkout, a state marker and a home marker.
docker rm -f "${PROJECT}-seed" >/dev/null 2>&1 || true
docker run --rm -i --name "${PROJECT}-seed" \
    -v "${PROJECT}_checkout:/srv/bots/checkout" \
    -v "${PROJECT}_state:/srv/bots/state" \
    -v "${PROJECT}_home:/home/bots" \
    -v "$REPO_ROOT:/host-repo:ro" \
    --entrypoint sh skilled-bots:check-old -s < "$SEED_SCRIPT" >/dev/null 2>&1 \
    || fail "seeding the checkout volume failed"

compose_old up -d >/dev/null 2>&1 || fail "docker compose up failed"
wait_healthy || fail "the container did not turn healthy"
printf 'ok: start\n'

# Compare what the image prints with versions.env.
check_tool_version claude "$(read_version CLAUDE_VERSION)"
check_tool_version codex "$(read_version CODEX_VERSION)"
check_tool_version opencode "$(read_version OPENCODE_VERSION)"
check_tool_version pi "$(read_version PI_VERSION)"
check_tool_version vibe "$(read_version VIBE_VERSION)"
check_tool_version node "v$(read_version NODE_VERSION)"
check_tool_version age "$(read_version AGE_VERSION)"
check_tool_version cloudflared "$(read_version CLOUDFLARED_VERSION)"
exec_old ps --version >/dev/null 2>&1 || fail "ps --version failed in the image"
ui_out=$(exec_old bots-ui --version 2>&1) || fail "bots-ui --version failed: $ui_out"
case "$ui_out" in
    *contract*) ;;
    *) fail "bots-ui printed [$ui_out] without its contract" ;;
esac
printf 'ok: versions\n'

# Start one sandbox the way the tools start theirs.
exec_old bwrap --ro-bind / / --proc /proc --dev-bind /dev /dev -- /bin/true >/dev/null 2>&1 \
    || fail "bubblewrap cannot start a sandbox in this container"
exec_old /opt/codex/codex-resources/bwrap --ro-bind / / --proc /proc --dev-bind /dev /dev -- /bin/true >/dev/null 2>&1 \
    || fail "the bubblewrap bundled with the codex tool cannot start a sandbox"
printf 'ok: sandbox\n'

# Run a scheduled stub bot, answer its question and watch it finish.
schedule_soon checkbot
out=$(exec_old node "$CLI" schedule install checkbot 2>&1) || fail "installing the checkbot schedule failed: $out"
out=$(exec_old node "$CLI" enable checkbot 2>&1) || fail "enabling checkbot failed: $out"
item=""
deadline=$((SECONDS + 300))
while [ "$SECONDS" -lt "$deadline" ]; do
    item_path=$(exec_old sh -c 'find /srv/bots/state -path "*/needs-you/*.json" -print -quit' 2>/dev/null || true)
    if [ -n "$item_path" ] && has_file /srv/bots/checkout/parked-note.txt; then
        item=$(basename "$item_path" .json)
        break
    fi
    sleep 5
done
[ -n "$item" ] || fail "the stub bot never parked a question"
out=$(exec_old node "$CLI" answer "$item" "keep it" 2>&1) || fail "answering the stub bot question failed: $out"
resumed=0
deadline=$((SECONDS + 180))
drained=0
while [ "$SECONDS" -lt "$deadline" ]; do
    if has_file /srv/bots/checkout/parked-note.txt.resumed; then
        resumed=1
        break
    fi
    if [ "$drained" = "0" ] && [ "$SECONDS" -gt $((deadline - 90)) ]; then
        exec_old node "$CLI" drain >/dev/null 2>&1 || true
        drained=1
    fi
    sleep 5
done
[ "$resumed" = "1" ] || fail "the answered stub bot never finished its parked work"
exec_old node "$CLI" disable checkbot >/dev/null 2>&1 || true
printf 'ok: stub bot\n'

# Recreate the container and find the data again.
compose_old down --remove-orphans >/dev/null 2>&1 || fail "stopping the container for the recreate failed"
compose_old up -d >/dev/null 2>&1 || fail "starting the recreated container failed"
wait_healthy || fail "the recreated container did not turn healthy"
has_file /srv/bots/checkout/parked-note.txt.resumed || fail "the resumed work is gone after the recreate"
has_file /srv/bots/checkout/check-marker.txt || fail "the checkout marker is gone after the recreate"
has_file /srv/bots/state/check-marker.txt || fail "the state marker is gone after the recreate"
has_file /home/bots/.check-marker.txt || fail "the home marker is gone after the recreate"
printf 'ok: recreate\n'

# Rebuild with another Node version on the old volumes.
node_cur=$(read_version NODE_VERSION)
case "$node_cur" in
    24.*) node_new=22.24.0 ;;
    *) node_new=24.24.0 ;;
esac
sed "s/^NODE_VERSION=.*/NODE_VERSION=$node_new/" "$DOCKER_DIR/versions.env" > "$VERSIONS_NEW"
compose_new build >/dev/null 2>&1 || fail "the rebuild with NODE_VERSION=$node_new failed"
docker tag skilled-bots:check-build skilled-bots:check-new || fail "the rebuilt image cannot be tagged as skilled-bots:check-new"
compose_new up -d >/dev/null 2>&1 || fail "starting the rebuilt container failed"
wait_healthy || fail "the rebuilt container did not turn healthy"
node_out=$(exec_old node --version 2>&1) || fail "node --version failed after the rebuild"
case "$node_out" in
    *"$node_new"*) ;;
    *) fail "the rebuilt image prints node [$node_out] and the new versions file asks for [$node_new]" ;;
esac
has_file /srv/bots/checkout/parked-note.txt.resumed || fail "the resumed work is gone after the rebuild"
has_file /home/bots/.check-marker.txt || fail "the home marker is gone after the rebuild"
check_tool_version claude "$(read_version CLAUDE_VERSION)"
printf 'ok: rebuild\n'

# Stop the container with a running job and hold the stop time.
schedule_soon sleepbot
out=$(exec_old node "$CLI" schedule install sleepbot 2>&1) || fail "installing the sleepbot schedule failed: $out"
out=$(exec_old node "$CLI" enable sleepbot 2>&1) || fail "enabling sleepbot failed: $out"
running=0
deadline=$((SECONDS + 300))
while [ "$SECONDS" -lt "$deadline" ]; do
    if compose_old exec -T bots sh -c 'grep -l "STUB:sleep=" "$HOME"/stub-receipts/*.json >/dev/null 2>&1' >/dev/null 2>&1; then
        running=1
        break
    fi
    sleep 5
done
[ "$running" = "1" ] || fail "the sleeping stub job never started"
cid=$(container_id)
stop_started=$SECONDS
compose_old stop -t 30 >/dev/null 2>&1 || fail "docker compose stop failed with a running job"
elapsed=$((SECONDS - stop_started))
[ -n "$cid" ] || fail "no container id was found for the stop check"
state=$(docker inspect -f '{{.State.Status}}' "$cid" 2>/dev/null || true)
[ "$state" = "exited" ] || fail "the container did not stop with a running job, its state is [$state]"
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$cid" 2>/dev/null || true)
[ "$exit_code" = "0" ] || fail "the container stopped with a running job at exit code [$exit_code] instead of 0"
[ "$elapsed" -le 30 ] || fail "stopping took ${elapsed}s with a running job"
printf 'ok: stop\n'
