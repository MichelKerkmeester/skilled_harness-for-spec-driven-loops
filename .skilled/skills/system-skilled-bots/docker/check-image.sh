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
STUB_DIR="$SKILL_DIR/backend/tests/fixtures/stub-executor"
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
  agents:
    image: skilled-bots:check-build
EOF

if [ ! -f "$DOCKER_DIR/seccomp.json" ]; then
    printf 'check-image: note: seccomp.json is not present yet, testing without the shipped call filter\n' >&2
    grep -v 'seccomp=' "$DOCKER_DIR/compose.yaml" > "$GENERATED"
    COMPOSE_FILE="$GENERATED"
fi

cleanup() {
    trap - EXIT
    docker rm -f "${PROJECT}-seed" "${PROJECT}-browser" >/dev/null 2>&1 || true
    docker compose -p "$PROJECT" -f "$COMPOSE_FILE" -f "$OVERRIDE" down -v --remove-orphans >/dev/null 2>&1 || true
    docker volume rm "${PROJECT}_checkout" "${PROJECT}_state" "${PROJECT}_home" "${PROJECT}_tools" \
        "${PROJECT}_agents-home" "${PROJECT}_agents-work" >/dev/null 2>&1 || true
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
    compose_old ps -q "${1:-bots}" 2>/dev/null | head -n 1
}

show_logs() {
    compose_old logs --tail 40 "${1:-bots}" 2>&1 | tail -n 40 >&2 || true
}

wait_healthy() {
    service="${1:-bots}"
    deadline=$((SECONDS + 480))
    while [ "$SECONDS" -lt "$deadline" ]; do
        cid=$(container_id "$service")
        if [ -n "$cid" ]; then
            state=$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$cid" 2>/dev/null || true)
            case "$state" in
                "running healthy") return 0 ;;
                exited*|dead*) printf 'check-image: container %s stopped early: %s\n' "$service" "$state" >&2; show_logs "$service"; return 1 ;;
            esac
        fi
        sleep 5
    done
    printf 'check-image: container %s did not turn healthy in time\n' "$service" >&2
    show_logs "$service"
    return 1
}

# Proves a running agents container is closed off from the bots and keeps its limits.
# The first argument is the container id, the second is plain or vault,
# which picks the expected mounts so the encrypted form can be checked too,
# and the third is the bots container id whose networks are compared.
check_agents_wall() {
    agents_cid="$1"
    form="${2:-plain}"
    bots_cid="${3:-}"
    if [ -z "$agents_cid" ]; then
        printf 'check-image: agents wall: no container id was given\n' >&2
        return 1
    fi
    if [ -z "$bots_cid" ]; then
        printf 'check-image: agents wall: no bots container id was given\n' >&2
        return 1
    fi
    case "$form" in
        plain|vault) ;;
        *)
            printf 'check-image: agents wall: unknown mount form %s\n' "$form" >&2
            return 1
            ;;
    esac
    if docker exec "$agents_cid" sh -c 'test -e /srv/bots/checkout/check-marker.txt || test -e /srv/bots/state/check-marker.txt || test -e /home/bots/.check-marker.txt' >/dev/null 2>&1; then
        printf 'check-image: agents wall: a bots marker is readable in agents\n' >&2
        return 1
    fi
    if ! docker exec "$agents_cid" sh -c 'test -z "${SKILLED_BOTS_STATE_ROOT:-}" && test -z "${SKILLED_BOTS_SCHEDULER:-}" && test -z "${BOTS_UI_BINARY:-}"' >/dev/null 2>&1; then
        printf 'check-image: agents wall: the agents environment still names the bots layout\n' >&2
        return 1
    fi
    privileged="$(docker inspect -f '{{.HostConfig.Privileged}}' "$agents_cid" 2>/dev/null || true)"
    if [ "$privileged" != "false" ]; then
        printf 'check-image: agents wall: agents privileged is %s\n' "$privileged" >&2
        return 1
    fi
    user="$(docker inspect -f '{{.Config.User}}' "$agents_cid" 2>/dev/null || true)"
    case "$user" in
        bots|10001|10001:10001) ;;
        *)
            printf 'check-image: agents wall: agents runs as user %s\n' "$user" >&2
            return 1
            ;;
    esac
    ports="$(docker inspect -f '{{json .HostConfig.PortBindings}}' "$agents_cid" 2>/dev/null || true)"
    case "$ports" in
        ""|null|'{}') ;;
        *) printf 'check-image: agents wall: agents has a port binding: %s\n' "$ports" >&2; return 1 ;;
    esac
    net_ports="$(docker inspect -f '{{json .NetworkSettings.Ports}}' "$agents_cid" 2>/dev/null || true)"
    case "$net_ports" in
        ""|null|'{}') ;;
        *) printf 'check-image: agents wall: agents exposes a network port: %s\n' "$net_ports" >&2; return 1 ;;
    esac
    caps="$(docker inspect -f '{{json .HostConfig.CapAdd}}' "$agents_cid" 2>/dev/null || true)"
    case "$caps" in
        ""|null|'[]') ;;
        *) printf 'check-image: agents wall: agents adds capabilities: %s\n' "$caps" >&2; return 1 ;;
    esac
    memory="$(docker inspect -f '{{.HostConfig.Memory}}' "$agents_cid" 2>/dev/null || true)"
    if [ "$memory" != "12884901888" ]; then
        printf 'check-image: agents wall: agents memory limit is %s instead of 12g\n' "$memory" >&2
        return 1
    fi
    security="$(docker inspect -f '{{json .HostConfig.SecurityOpt}}' "$agents_cid" 2>/dev/null || true)"
    case "$security" in
        *'"seccomp=unconfined"'*)
            printf 'check-image: agents wall: agents runs with seccomp unconfined\n' >&2
            return 1
            ;;
        *'"seccomp='*) ;;
        *)
            printf 'check-image: agents wall: agents has no seccomp option: %s\n' "$security" >&2
            return 1
            ;;
    esac
    net_mode="$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$agents_cid" 2>/dev/null || true)"
    case "$net_mode" in
        ""|host|none|container:*)
            printf 'check-image: agents wall: agents network mode is %s\n' "${net_mode:-empty}" >&2
            return 1
            ;;
        default|*_default)
            printf 'check-image: agents wall: agents sits on the shared default network %s\n' "$net_mode" >&2
            return 1
            ;;
    esac
    agents_nets="$(docker inspect -f '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$agents_cid" 2>/dev/null || true)"
    if [ -z "${agents_nets//[[:space:]]/}" ]; then
        printf 'check-image: agents wall: agents is on no network\n' >&2
        return 1
    fi
    bots_nets="$(docker inspect -f '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$bots_cid" 2>/dev/null || true)"
    while IFS= read -r net_name; do
        [ -n "$net_name" ] || continue
        if printf '%s\n' "$bots_nets" | grep -Fxq "$net_name"; then
            printf 'check-image: agents wall: agents shares the network %s with bots\n' "$net_name" >&2
            return 1
        fi
    done <<EOF
$agents_nets
EOF
    mounts="$(docker inspect -f '{{range .Mounts}}{{println .Destination .Name .Source}}{{end}}' "$agents_cid" 2>/dev/null)" || {
        printf 'check-image: agents wall: the mounts of agents cannot be read\n' >&2
        return 1
    }
    count=0
    home_ok=0
    work_ok=0
    tmp_ok=0
    var_tmp_ok=0
    logs_ok=0
    while IFS=' ' read -r destination mount_name mount_source; do
        [ -n "$destination" ] || continue
        count=$((count + 1))
        case "$destination" in
            /home/bots)
                case "$mount_name $mount_source" in
                    *agents-home*) home_ok=1 ;;
                esac
                ;;
            /srv/agents)
                case "$mount_name $mount_source" in
                    *agents-work*) work_ok=1 ;;
                esac
                ;;
            /tmp)
                case "$mount_name $mount_source" in
                    *agents-tmp*) tmp_ok=1 ;;
                esac
                ;;
            /var/tmp)
                case "$mount_name $mount_source" in
                    *agents-var-tmp*) var_tmp_ok=1 ;;
                esac
                ;;
            /var/log/bots)
                case "$mount_name $mount_source" in
                    *agents-logs*) logs_ok=1 ;;
                esac
                ;;
        esac
    done <<EOF
$mounts
EOF
    expected_count=2
    if [ "$form" = "vault" ]; then
        expected_count=5
    fi
    if [ "$count" != "$expected_count" ] || [ "$home_ok" != "1" ] || [ "$work_ok" != "1" ]; then
        printf 'check-image: agents wall: the agents mounts are not its expected %s volumes: %s\n' "$form" "$mounts" >&2
        return 1
    fi
    if [ "$form" = "vault" ] && { [ "$tmp_ok" != "1" ] || [ "$var_tmp_ok" != "1" ] || [ "$logs_ok" != "1" ]; }; then
        printf 'check-image: agents wall: the agents mounts are not its expected vault volumes: %s\n' "$mounts" >&2
        return 1
    fi
    if [ "$form" = "vault" ]; then
        readonly_root="$(docker inspect -f '{{.HostConfig.ReadonlyRootfs}}' "$agents_cid" 2>/dev/null || true)"
        if [ "$readonly_root" != "true" ]; then
            printf 'check-image: agents wall: agents root is not read only in the vault form\n' >&2
            return 1
        fi
    fi
    return 0
}

# A bot that does not act leaves its reason only in the container, which the cleanup removes.
show_bot() {
    printf 'check-image: what the container knows about %s\n' "$1" >&2
    # shellcheck disable=SC2016 # The container shell expands these values
    exec_old sh -c 'date
        node "$2" host serve --check
        node "$2" show "$1"
        df -h /srv/bots/state
        find "$HOME" /srv/bots/state -type f -size -64k -mmin -15 \
            \( -name "*.log" -o -path "*serve*.json" -o -path "*/$1/*" -o -path "*/runs/*.json" \) \
            -not -path "*/.npm/*" 2>/dev/null | head -n 20 | while IFS= read -r file; do
            printf "== %s\n" "$file"
            tail -n 40 "$file"
            printf "\n"
        done' sh "$1" "$CLI" >&2 2>&1 || true
    show_logs
}

has_file() {
    compose_old exec -T bots test -f "$1" >/dev/null 2>&1
}

check_tool_version() {
    tool="$1"
    want="$2"
    also="${3:-}"
    # The stub folder leads PATH for the serve process. Call the real
    # binary by its full path so a stub version can never pass for a tool.
    # The tools service does not run here, so the fixed version answers.
    out=$(exec_old "/usr/local/bin/$tool" --version 2>&1) || fail "$tool --version failed: $out"
    case "$out" in
        *"$want"*) ;;
        *) fail "$tool printed [$out] and versions.env asks for [$want]" ;;
    esac
    if [ -n "$also" ]; then
        case "$out" in
            *"$also"*) ;;
            *) fail "$tool printed [$out] without $also" ;;
        esac
    fi
}

# A schedule may not fire more often than every 15 minutes, so each test bot gets one start of its own
# about two minutes ahead, in the time zone of the container.
schedule_soon() {
    # shellcheck disable=SC2016 # The container shell expands these values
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
# A copy of the bots on their own comes without this folder, and its engine does not ask for it.
if [ -d /host-repo/.skilled/skills/system-spec-kit/shared ]; then
    copy_tree /host-repo/.skilled/skills/system-spec-kit/shared /srv/bots/checkout/.skilled/skills/system-spec-kit/shared
fi
# A clone carries the ignore rules, and a run refuses a checkout that would track its run folders.
cp /host-repo/.gitignore /srv/bots/checkout/.gitignore
mkdir -p /srv/bots/checkout/bots/checkbot /srv/bots/checkout/bots/sleepbot
# No stateRoot here: the image alone has to name the state folder, as it does for a fresh clone.
printf '{"identity":"local/bots-check","defaultIsolation":"shared"}\n' > /srv/bots/checkout/bots/config.json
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
printf 'check-marker\n' > /srv/agents/check-marker.txt
git -C /srv/bots/checkout init -q
git -C /srv/bots/checkout -c user.email=check@example.invalid -c user.name=check add -A
git -C /srv/bots/checkout -c user.email=check@example.invalid -c user.name=check commit -q --no-verify -m "check world"
SEED

# Build the image from versions.env and keep a named copy of it.
compose_old build || fail "docker compose build failed"
docker tag skilled-bots:check-build skilled-bots:check-old || fail "the built image cannot be tagged as skilled-bots:check-old"
printf 'ok: build\n'

# Docker refuses every start when the host enforces AppArmor and the profile is not loaded.
# Its own message names neither the file nor the step that is missing.
if docker info --format '{{.SecurityOptions}}' 2>/dev/null | grep -q 'name=apparmor'; then
    out=$(docker run --rm --security-opt apparmor=skilled-bots --entrypoint cat skilled-bots:check-old /proc/self/attr/current 2>&1) \
        || fail "this host enforces AppArmor and the profile skilled-bots does not load: $out
Load it with: sudo install -m 0644 '$DOCKER_DIR/apparmor-profile' /etc/apparmor.d/skilled-bots && sudo apparmor_parser -r /etc/apparmor.d/skilled-bots"
    case "$out" in
        "skilled-bots (enforce)"*) ;;
        *) fail "the container runs under the AppArmor profile [$out] instead of skilled-bots (enforce)" ;;
    esac
    printf 'ok: apparmor\n'
else
    printf 'check-image: note: this host has no AppArmor, so the profile is not tried here\n' >&2
fi

# Seed the volumes with a throwaway checkout, a state marker, a home marker and an agents marker.
docker rm -f "${PROJECT}-seed" >/dev/null 2>&1 || true
docker run --rm -i --name "${PROJECT}-seed" \
    -v "${PROJECT}_checkout:/srv/bots/checkout" \
    -v "${PROJECT}_state:/srv/bots/state" \
    -v "${PROJECT}_home:/home/bots" \
    -v "${PROJECT}_agents-work:/srv/agents" \
    -v "$REPO_ROOT:/host-repo:ro" \
    --entrypoint sh skilled-bots:check-old -s < "$SEED_SCRIPT" >/dev/null 2>&1 \
    || fail "seeding the checkout volume failed"

compose_old up -d bots agents >/dev/null 2>&1 || fail "docker compose up failed"
wait_healthy bots || fail "the bots container did not turn healthy"
wait_healthy agents || fail "the agents container did not turn healthy"
printf 'ok: start\n'
agents_cid=$(container_id agents)
bots_cid=$(container_id bots)
check_agents_wall "$agents_cid" plain "$bots_cid" || fail "the agents wall check failed"
printf 'ok: agents wall\n'

# Compare what the image prints with versions.env.
check_tool_version claude "$(read_version CLAUDE_VERSION)"
check_tool_version codex "$(read_version CODEX_VERSION)"
check_tool_version opencode "$(read_version OPENCODE_VERSION)"
check_tool_version pi "$(read_version PI_BOLT_VERSION)" Pi-Bolt
# The agents container can already have a newer Pi-Bolt, so only the name counts there.
out=$(compose_old exec -T agents pi --version 2>&1) || fail "pi --version failed in agents: $out"
case "$out" in
    *Pi-Bolt*) ;;
    *) fail "pi in agents printed [$out] without Pi-Bolt" ;;
esac
if exec_old test -e /opt/pi/pi; then
    fail "the image still holds plain Pi in /opt/pi/pi"
fi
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

# A newer release in the tools volume answers under the same path, and bots can only read it.
put_tool() {
    docker run --rm -v "${PROJECT}_tools:/srv/bots-tools" --entrypoint sh skilled-bots:check-old -c "$1" 2>&1
}
# shellcheck disable=SC2016 # The container shell expands these values
out=$(put_tool 'mkdir -p /srv/bots-tools/.local/bin && cd /srv/bots-tools/.local/bin \
    && printf "#!/bin/sh\necho 99.0.0 \"\$1\"\n" > codex && chmod 755 codex') \
    || fail "the bots user cannot write the tools volume: $out"
out=$(exec_old /usr/local/bin/codex 'two words' 2>&1)
[ "$out" = '99.0.0 two words' ] || fail "the newer codex in the tools volume did not answer: $out"
if exec_old sh -c ': > /srv/bots-tools/.local/bin/codex' >/dev/null 2>&1; then
    fail "the bots container can change a tool in the tools volume"
fi
out=$(put_tool 'rm -rf /srv/bots-tools/.local') || fail "the tools volume cannot be emptied: $out"
check_tool_version codex "$(read_version CODEX_VERSION)"
printf 'ok: newer tools\n'

# Start one sandbox the way the tools start theirs.
bwrap_out=$(exec_old bwrap --ro-bind / / --proc /proc --dev-bind /dev /dev -- /bin/true 2>&1) \
    || fail "bubblewrap cannot start a sandbox in this container: $bwrap_out"
bwrap_out=$(exec_old /opt/codex/codex-resources/bwrap --ro-bind / / --proc /proc --dev-bind /dev /dev -- /bin/true 2>&1) \
    || fail "the bubblewrap bundled with the codex tool cannot start a sandbox: $bwrap_out"
printf 'ok: sandbox\n'

# Compare the call filter with the approved list.
# The list holds the calls that are allowed without a condition, then one
# line per rule with a condition, so any later change of the filter fails here.
if [ -f "$DOCKER_DIR/seccomp.json" ]; then
    python3 - "$DOCKER_DIR/seccomp.json" > "$WORK/seccomp-current.txt" <<'PY' \
        || fail "seccomp.json cannot be read as a filter that refuses by default"
import json
import sys

data = json.load(open(sys.argv[1], encoding="utf-8"))
if data.get("defaultAction") != "SCMP_ACT_ERRNO":
    sys.exit("the filter no longer refuses a call by default")
names = set()
kept = []
for rule in data["syscalls"]:
    if rule.get("action") == "SCMP_ACT_ALLOW" and "args" not in rule and "includes" not in rule and "excludes" not in rule:
        names.update(rule["names"])
    else:
        kept.append(json.dumps({key: value for key, value in rule.items() if key != "comment"}, sort_keys=True))
rest = {key: value for key, value in data.items() if key != "syscalls"}
print("\n".join(sorted(names) + sorted(kept) + [json.dumps(rest, sort_keys=True)]))
PY
    if ! cmp -s "$WORK/seccomp-current.txt" "$DOCKER_DIR/seccomp-allowlist.txt"; then
        diff "$DOCKER_DIR/seccomp-allowlist.txt" "$WORK/seccomp-current.txt" >&2 || true
        fail "seccomp.json differs from seccomp-allowlist.txt"
    fi
    printf 'ok: seccomp list\n'
else
    printf 'check-image: note: seccomp.json is not present, skipping the filter comparison\n' >&2
fi

# Try the browser in a short lived container without a network.
# The network holds lo alone there, which the start script requires.
# It also holds no proxy, so the page opened here is a blank one.
# The shipped call filter and the dropped capabilities stay in place.
check_tool_version agent-browser "$(read_version AGENT_BROWSER_VERSION)"
exec_old cmp /opt/bots/chromium-policy.json /etc/chromium/policies/managed/bots.json >/dev/null 2>&1 \
    || fail "the installed Chromium policy differs from the shipped policy"
docker rm -f "${PROJECT}-browser" >/dev/null 2>&1 || true
docker run -d --name "${PROJECT}-browser" \
    --network none \
    --cap-drop ALL \
    --memory 2g \
    --security-opt no-new-privileges:true \
    --security-opt apparmor=skilled-bots \
    --security-opt "seccomp=$DOCKER_DIR/seccomp.json" \
    --shm-size 1g \
    --entrypoint sleep skilled-bots:check-old 2147483647 >/dev/null 2>&1 \
    || fail "the browser container cannot start"
browser_exec() {
    docker exec "${PROJECT}-browser" "$@"
}
browser_out=$(browser_exec timeout 90 agent-browser open about:blank 2>&1) \
    || fail "the browser cannot open a blank page in its container: $browser_out"
if browser_exec sh -c 'ps aux | grep "[c]hromium" | grep -q -- "--no-sandbox"'; then
    fail "a Chromium process carries --no-sandbox"
fi
# The container puts one filter on every process, so only a second one is the sandbox of Chromium.
sandbox_on=0
for browser_pid in $(browser_exec sh -c 'pgrep chromium || true'); do
    filters=$(browser_exec sh -c "grep Seccomp_filters /proc/$browser_pid/status 2>/dev/null | cut -f2" || true)
    case "$filters" in
        ''|0|1) ;;
        *) sandbox_on=1 ;;
    esac
done
[ "$sandbox_on" = "1" ] || fail "no Chromium process shows an active sandbox filter"
for blocked in file:///etc/hosts chrome://version; do
    blocked_out=$(browser_exec timeout 90 agent-browser open "$blocked" 2>&1) \
        && fail "the browser opened $blocked: $blocked_out"
    case "$blocked_out" in
        *ERR_BLOCKED_BY_ADMINISTRATOR*) ;;
        *) fail "the browser refused $blocked without the policy reason: $blocked_out" ;;
    esac
done
# agent-browser rewrites a view-source address into an invalid one before Chromium sees it.
# So this address goes to Chromium directly, or its policy rule would stay untested.
blocked="view-source:file:///etc/hosts"
cdp_url=$(browser_exec timeout 30 agent-browser get cdp-url 2>&1) \
    || fail "the browser gives no address for direct commands: $cdp_url"
blocked_out=$(docker exec -i "${PROJECT}-browser" timeout 30 node --input-type=module - "$cdp_url" "$blocked" 2>&1 <<'JS'
const [socketUrl, address] = process.argv.slice(2);
const socket = new WebSocket(socketUrl);
const waiting = new Map();
let lastId = 0;
socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message);
};
const send = (method, params, sessionId) => new Promise((resolve) => {
    const id = ++lastId;
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params, sessionId }));
});
await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('the browser refused the connection'));
});
const { targetId } = (await send('Target.createTarget', { url: 'about:blank' })).result;
const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })).result;
const answer = await send('Page.navigate', { url: address }, sessionId);
console.log(JSON.stringify(answer.error ?? answer.result));
process.exit(0);
JS
) || fail "the direct command for $blocked failed: $blocked_out"
case "$blocked_out" in
    *ERR_BLOCKED_BY_ADMINISTRATOR*) ;;
    *) fail "the browser did not refuse $blocked by policy: $blocked_out" ;;
esac
browser_exec timeout 30 agent-browser close >/dev/null 2>&1 || true
docker rm -f "${PROJECT}-browser" >/dev/null 2>&1 || true

# Take chroot out of the filter and watch the start refuse.
# The probe must fail there and name the sandbox as the reason.
python3 - "$DOCKER_DIR/seccomp.json" > "$WORK/seccomp-no-chroot.json" <<'PY'
import json
import sys

data = json.load(open(sys.argv[1], encoding="utf-8"))
for rule in data["syscalls"]:
    rule["names"] = [name for name in rule["names"] if name != "chroot"]
data["syscalls"] = [rule for rule in data["syscalls"] if rule["names"]]
json.dump(data, sys.stdout)
PY
refuse_out=$(docker run --rm --name "${PROJECT}-browser" \
    --network none \
    --cap-drop ALL \
    --memory 2g \
    --security-opt no-new-privileges:true \
    --security-opt apparmor=skilled-bots \
    --security-opt "seccomp=$WORK/seccomp-no-chroot.json" \
    --shm-size 1g \
    --entrypoint /opt/bots/start-chromium.sh skilled-bots:check-old --no-sandbox 2>&1)
refuse_status=$?
[ "$refuse_status" = "3" ] || fail "the start without chroot ended with exit $refuse_status instead of 3: $refuse_out"
case "$refuse_out" in
    *"sandbox probe failed"*) ;;
    *) fail "the start without chroot did not name the sandbox probe: $refuse_out" ;;
esac
printf 'ok: browser\n'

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
[ -n "$item" ] || { show_bot checkbot; fail "the stub bot never parked a question"; }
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
[ "$resumed" = "1" ] || { show_bot checkbot; fail "the answered stub bot never finished its parked work"; }
exec_old node "$CLI" disable checkbot >/dev/null 2>&1 || true
printf 'ok: stub bot\n'

# Recreate the containers and find the data again.
compose_old down --remove-orphans >/dev/null 2>&1 || fail "stopping the containers for the recreate failed"
compose_old up -d bots agents >/dev/null 2>&1 || fail "starting the recreated containers failed"
wait_healthy bots || fail "the recreated bots container did not turn healthy"
wait_healthy agents || fail "the recreated agents container did not turn healthy"
has_file /srv/bots/checkout/parked-note.txt.resumed || fail "the resumed work is gone after the recreate"
has_file /srv/bots/checkout/check-marker.txt || fail "the checkout marker is gone after the recreate"
has_file /srv/bots/state/check-marker.txt || fail "the state marker is gone after the recreate"
has_file /home/bots/.check-marker.txt || fail "the home marker is gone after the recreate"
compose_old exec -T agents test -f /srv/agents/check-marker.txt >/dev/null 2>&1 \
    || fail "the agents marker is gone after the recreate"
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
compose_new up -d bots agents >/dev/null 2>&1 || fail "starting the rebuilt container failed"
wait_healthy || fail "the rebuilt bots container did not turn healthy"
wait_healthy agents || fail "the rebuilt agents container did not turn healthy"
agents_cid=$(container_id agents)
bots_cid=$(container_id bots)
check_agents_wall "$agents_cid" plain "$bots_cid" || fail "the agents wall check failed after the rebuild"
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
    # shellcheck disable=SC2016 # The container shell expands the home folder
    if compose_old exec -T bots sh -c 'grep -l "STUB:sleep=" "$HOME"/stub-receipts/*.json >/dev/null 2>&1' >/dev/null 2>&1; then
        running=1
        break
    fi
    sleep 5
done
[ "$running" = "1" ] || { show_bot sleepbot; fail "the sleeping stub job never started"; }
cid=$(container_id)
agents_cid=$(container_id agents)
stop_started=$SECONDS
compose_old stop -t 30 >/dev/null 2>&1 || fail "docker compose stop failed with a running job"
elapsed=$((SECONDS - stop_started))
[ -n "$cid" ] || fail "no container id was found for the stop check"
[ -n "$agents_cid" ] || fail "no agents container id was found for the stop check"
state=$(docker inspect -f '{{.State.Status}}' "$cid" 2>/dev/null || true)
[ "$state" = "exited" ] || fail "the container did not stop with a running job, its state is [$state]"
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$cid" 2>/dev/null || true)
[ "$exit_code" = "0" ] || fail "the container stopped with a running job at exit code [$exit_code] instead of 0"
agents_state=$(docker inspect -f '{{.State.Status}}' "$agents_cid" 2>/dev/null || true)
[ "$agents_state" = "exited" ] || fail "the agents container did not stop, its state is [$agents_state]"
agents_exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$agents_cid" 2>/dev/null || true)
[ "$agents_exit_code" = "0" ] || fail "the agents container stopped at exit code [$agents_exit_code] instead of 0"
[ "$elapsed" -le 30 ] || fail "stopping took ${elapsed}s with a running job"
printf 'ok: stop\n'
