#!/usr/bin/env bash
# Trial in a throwaway container. Run it as the container command
# with this folder mounted at /in, with --user node, a SYS_ADMIN cap, an
# unconfined seccomp profile and 1g of shm, so Chromium, bubblewrap and
# the Codex sandbox can start user spaces in the trial container. That
# container setting was used in the first run only. The second run used the
# shipped setting: every capability dropped, no-new-privileges and the call
# filter of the bots image with chroot. The script installs the five tools of the bots image
# at the versions of versions.env and agent-browser 0.45.1, then configures
# agent-browser mcp for each tool and asks the tool own list command, with
# no model call, to start it. A wrapper in front of the server writes down
# who started it, so the parent chain and the namespaces of the server
# stand in the log. No login file of this Mac is read. HOME is a throwaway
# folder and no tool gets a credential of any kind. A result that needs a
# model call or a login is left open in way-in.txt instead of being faked.
set -uo pipefail

export HOME=/tmp/w
export PATH="/tmp/n/bin:/tmp/tools/claude:/tmp/tools/codex/bin:/tmp/tools/opencode:/tmp/tools/pi/pi:/tmp/vibe-venv/bin:$PATH"
export npm_config_prefix=/tmp/n
export AGENT_BROWSER_NO_VERSION_CHECK=1
export DISABLE_AUTOUPDATER=1
export OPENCODE_DISABLE_AUTOUPDATE=1
mkdir -p /tmp/w/proj /tmp/tools
cd /tmp/w/proj || exit 2

run() {
  local label="$1"; shift
  local out code
  out=$(timeout 45 "$@" 2>&1); code=$?
  out=$(printf '%s' "$out" | tr '\n' ' ' | cut -c1-800)
  echo "$label | exit $code | $out"
}
spawnlog() {
  local label="$1"
  if [ -s /tmp/w/mcp-spawn.log ]; then
    echo "$label spawn-log | $(tr '\n' ' ' </tmp/w/mcp-spawn.log | cut -c1-800)"
  else
    echo "$label spawn-log | empty"
  fi
  : > /tmp/w/mcp-spawn.log
}
kill_oc_daemons() {
  local pids pid
  pids=$(pgrep -f 'opencode serve --service' || true)
  for pid in $pids; do
    kill "$pid" 2>/dev/null || true
    echo "killed opencode serve daemon pid $pid"
  done
  sleep 1
}

echo "container user | $(id -u) | $(id -un) | arch $(uname -m) | node $(node --version)"
echo "main shell ns | net $(readlink /proc/self/ns/net) | user $(readlink /proc/self/ns/user) | pid $(readlink /proc/self/ns/pid)"

case "$(uname -m)" in
  aarch64 | arm64) ARCH=arm64 ;;
  x86_64 | amd64) ARCH=amd64 ;;
  *) echo "unknown arch $(uname -m)" ;;
esac

echo "== installs, versions from the bots image versions.env"
npm i -g agent-browser@0.45.1 >/dev/null 2>&1
echo "agent-browser install | exit $? | $(agent-browser --version 2>&1)"
(
  curl -fsSL -o /tmp/tool.tar.gz "https://github.com/anthropics/claude-code/releases/download/v2.1.358/claude-linux-${ARCH}.tar.gz" \
    && mkdir -p /tmp/tools/claude && tar -xzf /tmp/tool.tar.gz -C /tmp/tools/claude \
    && chmod 755 /tmp/tools/claude/claude && ln -sf /tmp/tools/claude/claude /tmp/n/bin/claude
) >/tmp/w/install-claude.log 2>&1
echo "claude install | exit $? | $(claude --version 2>&1 | head -1)"
(
  if [ "$ARCH" = arm64 ]; then asset=codex-package-aarch64-unknown-linux-musl.tar.gz; else asset=codex-package-x86_64-unknown-linux-musl.tar.gz; fi
  curl -fsSL -o /tmp/tool.tar.gz "https://github.com/openai/codex/releases/download/rust-v0.180.0/${asset}" \
    && mkdir -p /tmp/tools/codex && tar -xzf /tmp/tool.tar.gz -C /tmp/tools/codex \
    && chmod 755 /tmp/tools/codex/bin/codex /tmp/tools/codex/codex-resources/bwrap \
    && ln -sf /tmp/tools/codex/bin/codex /tmp/n/bin/codex
) >/tmp/w/install-codex.log 2>&1
echo "codex install | exit $? | $(codex --version 2>&1 | grep -v WARNING | head -1)"
(
  curl -fsSL -o /tmp/tool.tar.gz "https://github.com/anomalyco/opencode/releases/download/v2.6.7/opencode-linux-${ARCH}.tar.gz" \
    && mkdir -p /tmp/tools/opencode && tar -xzf /tmp/tool.tar.gz -C /tmp/tools/opencode \
    && chmod 755 /tmp/tools/opencode/opencode && ln -sf /tmp/tools/opencode/opencode /tmp/n/bin/opencode
) >/tmp/w/install-opencode.log 2>&1
echo "opencode install | exit $? | $(opencode --version 2>&1 | head -1)"
(
  curl -fsSL -o /tmp/tool.tar.gz "https://github.com/earendil-works/pi/releases/download/v1.12.0/pi-linux-${ARCH}.tar.gz" \
    && mkdir -p /tmp/tools/pi && tar -xzf /tmp/tool.tar.gz -C /tmp/tools/pi \
    && chmod 755 /tmp/tools/pi/pi/pi && ln -sf /tmp/tools/pi/pi/pi /tmp/n/bin/pi
) >/tmp/w/install-pi.log 2>&1
echo "pi install | exit $? | $(pi --version 2>&1 | head -1)"
(
  curl -LsSf https://astral.sh/uv/install.sh | sh >/tmp/w/install-uv.log 2>&1
  export PATH="/tmp/w/.local/bin:$PATH"
  uv venv --python 3.12 /tmp/vibe-venv >/tmp/w/install-vibe.log 2>&1 \
    && uv pip install --python /tmp/vibe-venv/bin/python \
       "https://files.pythonhosted.org/packages/83/77/5dffa76b44e28e2ccd9ba6ffc08963a42c375e16a41b8c6ca43a7564b52d/mistral_vibe-3.2.9-cp312-abi3-manylinux_2_28_aarch64.whl" >>/tmp/w/install-vibe.log 2>&1 \
    && ln -sf /tmp/vibe-venv/bin/vibe /tmp/n/bin/vibe
) >/dev/null 2>&1
echo "vibe install | exit $? | $(vibe --version 2>&1 | head -1) | python $(/tmp/vibe-venv/bin/python --version 2>&1)"

printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > /tmp/w/safe
chmod +x /tmp/w/safe
export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe

# The wrapper receives the full agent-browser arguments, so it execs them
# as they stand. It only adds the spawn log and the version check switch.
cat > /tmp/w/wrap.sh <<'EOS'
#!/bin/bash
{
  echo "spawn argv=$* pid=$$ ppid=$PPID"
  echo "chain pid=$$ ppid=$PPID cmd=$(tr '\0' ' ' </proc/$$/cmdline 2>/dev/null | cut -c1-150)"
  echo "chain pid=$PPID ppid=$(awk '/^PPid:/{print $2}' /proc/$PPID/status 2>/dev/null) cmd=$(tr '\0' ' ' </proc/$PPID/cmdline 2>/dev/null | cut -c1-150)"
  echo "ns net=$(readlink /proc/self/ns/net) user=$(readlink /proc/self/ns/user) pidns=$(readlink /proc/self/ns/pid) mnt=$(readlink /proc/self/ns/mnt) seccomp=$(awk '/^Seccomp_filters:/{print $2}' /proc/self/status)"
} >>/tmp/w/mcp-spawn.log 2>/dev/null
export AGENT_BROWSER_NO_VERSION_CHECK="${AGENT_BROWSER_NO_VERSION_CHECK:-1}"
exec agent-browser "$@"
EOS
chmod +x /tmp/w/wrap.sh
: > /tmp/w/mcp-spawn.log

node -e 'require("http").createServer((q,r)=>{require("fs").appendFileSync("/tmp/w/lo.log",q.url+"\n");r.end("loopback-ok")}).listen(8899,"127.0.0.1")' >/tmp/w/http.log 2>&1 &
HTTP_PID=$!
sleep 1

echo "== bare agent-browser mcp over stdio, no AI tool"
run "bare direct" node /in/mcp-stdio-probe.mjs agent-browser mcp
run "bare flags before mcp" node /in/mcp-stdio-probe.mjs agent-browser --content-boundaries --max-output 200 mcp
run "bare flags after mcp" node /in/mcp-stdio-probe.mjs agent-browser mcp --content-boundaries
run "bare through wrapper" node /in/mcp-stdio-probe.mjs /tmp/w/wrap.sh mcp
spawnlog "bare through wrapper"

echo "== claude code 2.1.358"
run "claude help mcp lines" sh -c 'claude --help 2>&1 | grep -i -A3 -B1 mcp'
cat > /tmp/w/claude-mcp.json <<'JSON'
{"mcpServers":{"agent-browser":{"command":"/tmp/w/wrap.sh","args":["mcp"],"env":{"AGENT_BROWSER_SESSION":"wayin-claude"}}}}
JSON
cp /tmp/w/claude-mcp.json /tmp/w/proj/.mcp.json
run "claude mcp list, project file" sh -c 'cd /tmp/w/proj && timeout 40 claude mcp list'
spawnlog "claude project"
run "claude mcp list, flag after subcommand" claude mcp list --mcp-config /tmp/w/claude-mcp.json
spawnlog "claude flag-after"
rm -f /tmp/w/proj/.mcp.json
run "claude mcp list, flag before strict, no project file" claude --mcp-config /tmp/w/claude-mcp.json --strict-mcp-config mcp list
spawnlog "claude flag-before"
run "claude mcp add-json user scope" claude mcp add-json --scope user agent-browser '{"command":"/tmp/w/wrap.sh","args":["mcp"],"env":{"AGENT_BROWSER_SESSION":"wayin-claude"}}'
run "claude mcp list, user scope, folder not trusted" claude mcp list
spawnlog "claude user-untrusted"
python3 - <<'PY'
import json, pathlib
p = pathlib.Path("/tmp/w/.claude.json")
d = json.loads(p.read_text())
entry = d.setdefault("projects", {}).setdefault("/tmp/w/proj", {})
entry["hasTrustDialogAccepted"] = True
p.write_text(json.dumps(d))
print("throwaway config trust flag set for /tmp/w/proj |", entry["hasTrustDialogAccepted"])
PY
run "claude mcp list, user scope, trust flag set" sh -c 'cd /tmp/w/proj && timeout 40 claude mcp list'
spawnlog "claude user-trusted"

echo "== codex 0.180.0"
run "codex mcp help" codex mcp --help
mkdir -p /tmp/w/codexhome /tmp/w/codexhome-empty
cat > /tmp/w/codexhome/config.toml <<'TOML'
[mcp_servers.agent_browser]
command = "/tmp/w/wrap.sh"
args = ["mcp"]
TOML
run "codex mcp list, config file" sh -c 'CODEX_HOME=/tmp/w/codexhome timeout 40 codex mcp list'
spawnlog "codex config-file list"
run "codex mcp get, config file" sh -c 'CODEX_HOME=/tmp/w/codexhome timeout 40 codex mcp get agent_browser'
spawnlog "codex config-file get"
run "codex mcp list, dash c overrides" sh -c 'CODEX_HOME=/tmp/w/codexhome-empty timeout 40 codex -c '\''mcp_servers.agent_browser.command="/tmp/w/wrap.sh"'\'' -c '\''mcp_servers.agent_browser.args=["mcp"]'\'' mcp list'
spawnlog "codex dash-c list"
run "codex mcp login, config file" sh -c 'CODEX_HOME=/tmp/w/codexhome timeout 40 codex mcp login agent_browser'
spawnlog "codex login"
run "codex mcp list, ignore-user-config flag" sh -c 'CODEX_HOME=/tmp/w/codexhome timeout 40 codex --ignore-user-config mcp list'
spawnlog "codex ignored list"

echo "== codex shell sandbox probe, codex sandbox subcommand"
for mode in read-only workspace-write danger-full-access; do
  rm -f "/tmp/w/sbx-${mode}.txt" /tmp/w/proj/inside.txt
  run "codex sandbox $mode" sh -c "cd /tmp/w/proj && timeout 40 codex sandbox -c 'sandbox_mode=\"$mode\"' -- sh -c 'echo nsnet=\$(readlink /proc/self/ns/net); echo nsuser=\$(readlink /proc/self/ns/user); curl -sS -m3 http://127.0.0.1:8899/one >/dev/null; echo curl_loopback_exit:\$?; echo in > inside.txt; echo out > /tmp/w/sbx-$mode.txt; echo done'"
  echo "codex sandbox $mode files | inside $(test -f /tmp/w/proj/inside.txt && echo yes || echo no) | outside $(test -f /tmp/w/sbx-${mode}.txt && echo yes || echo no)"
done
run "codex sandbox workspace-write network on" sh -c "cd /tmp/w/proj && timeout 40 codex sandbox -c 'sandbox_mode=\"workspace-write\"' -c 'sandbox_workspace_write.network_access=true' -- sh -c 'echo nsnet=\$(readlink /proc/self/ns/net); curl -sS -m3 http://127.0.0.1:8899/two; echo curl_loopback_exit:\$?'"
echo "loopback hits | $(tr '\n' ' ' </tmp/w/lo.log 2>/dev/null)"

echo "== opencode 2.6.7, fresh HOME per attempt, list repeated against one daemon"
mkdir -p /tmp/w/oc-b-proj /tmp/w/oc-b-home
cat > /tmp/w/oc-b-proj/opencode.json <<'JSON'
{"mcp":{"servers":{"agent-browser":{"type":"local","command":["/tmp/w/wrap.sh","mcp"],"enabled":true,"environment":{"AGENT_BROWSER_SESSION":"wayin-oc-b"}}}}}
JSON
run "opencode B project debug config" sh -c 'cd /tmp/w/oc-b-proj && HOME=/tmp/w/oc-b-home timeout 40 opencode debug config 2>&1 | grep -A10 "\"servers\""'
run "opencode B mcp list try 1" sh -c 'cd /tmp/w/oc-b-proj && HOME=/tmp/w/oc-b-home timeout 40 opencode mcp list'
spawnlog "opencode B try 1"
sleep 2
run "opencode B mcp list try 2" sh -c 'cd /tmp/w/oc-b-proj && HOME=/tmp/w/oc-b-home timeout 40 opencode mcp list'
spawnlog "opencode B try 2"
kill_oc_daemons

mkdir -p /tmp/w/oc-d-conf /tmp/w/oc-d-home /tmp/w/oc-empty
cat > /tmp/w/oc-d-conf/opencode.json <<'JSON'
{"mcp":{"servers":{"agent-browser":{"type":"local","command":["/tmp/w/wrap.sh","mcp"],"enabled":true,"environment":{"AGENT_BROWSER_SESSION":"wayin-oc-d"}}}}}
JSON
run "opencode D config dir debug config" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-d-home OPENCODE_CONFIG_DIR=/tmp/w/oc-d-conf timeout 40 opencode debug config 2>&1 | grep -A10 "\"servers\""'
run "opencode D mcp list try 1" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-d-home OPENCODE_CONFIG_DIR=/tmp/w/oc-d-conf timeout 40 opencode mcp list'
spawnlog "opencode D try 1"
sleep 2
run "opencode D mcp list try 2" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-d-home OPENCODE_CONFIG_DIR=/tmp/w/oc-d-conf timeout 40 opencode mcp list'
spawnlog "opencode D try 2"
kill_oc_daemons

cat > /tmp/w/oc-e.json <<'JSON'
{"mcp":{"servers":{"agent-browser":{"type":"local","command":["/tmp/w/wrap.sh","mcp"],"enabled":true,"environment":{"AGENT_BROWSER_SESSION":"wayin-oc-e"}}}}}
JSON
mkdir -p /tmp/w/oc-e-home
run "opencode E config file debug config" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-e-home OPENCODE_CONFIG=/tmp/w/oc-e.json timeout 40 opencode debug config 2>&1 | grep -A10 "\"servers\""'
run "opencode E mcp list try 1" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-e-home OPENCODE_CONFIG=/tmp/w/oc-e.json timeout 40 opencode mcp list'
spawnlog "opencode E try 1"
sleep 2
run "opencode E mcp list try 2" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-e-home OPENCODE_CONFIG=/tmp/w/oc-e.json timeout 40 opencode mcp list'
spawnlog "opencode E try 2"
kill_oc_daemons

mkdir -p /tmp/w/oc-c1-home
OC_C1=$(python3 - <<'PY'
import json
print(json.dumps({"mcp": {"agent-browser": {"type": "local", "command": ["/tmp/w/wrap.sh", "mcp"], "enabled": True, "environment": {"AGENT_BROWSER_SESSION": "wayin-oc-c1"}}},
                  "permission": {"external_directory": "deny", "question": "deny"}}))
PY
)
run "opencode C1 inline old shape debug config" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c1-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode debug config 2>&1 | grep -A10 "\"servers\""' sh "$OC_C1"
run "opencode C1 mcp list try 1" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c1-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode mcp list' sh "$OC_C1"
spawnlog "opencode C1 try 1"
sleep 2
run "opencode C1 mcp list try 2" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c1-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode mcp list' sh "$OC_C1"
spawnlog "opencode C1 try 2"
kill_oc_daemons

mkdir -p /tmp/w/oc-c2-home
OC_C2=$(python3 - <<'PY'
import json
print(json.dumps({"mcp": {"servers": {"agent-browser": {"type": "local", "command": ["/tmp/w/wrap.sh", "mcp"], "enabled": True, "environment": {"AGENT_BROWSER_SESSION": "wayin-oc-c2"}}}},
                  "permission": {"external_directory": "deny", "question": "deny"}}))
PY
)
run "opencode C2 inline new shape debug config" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c2-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode debug config 2>&1 | grep -A10 "\"servers\""' sh "$OC_C2"
run "opencode C2 mcp list try 1" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c2-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode mcp list' sh "$OC_C2"
spawnlog "opencode C2 try 1"
sleep 2
run "opencode C2 mcp list try 2" sh -c 'cd /tmp/w/oc-empty && HOME=/tmp/w/oc-c2-home OPENCODE_CONFIG_CONTENT='\''"$1"'\'' timeout 40 opencode mcp list' sh "$OC_C2"
spawnlog "opencode C2 try 2"
kill_oc_daemons

echo "== pi 1.12.0"
run "pi mcp help first lines" sh -c 'pi mcp --help 2>&1 | head -8'
run "pi help tools and mcp lines" sh -c 'pi --help 2>&1 | grep -i -A3 -E "no-mcp|--tools|agent-dir"'
mkdir -p /tmp/w/proj/.pi
cat > /tmp/w/proj/.pi/mcp.json <<'JSON'
{"mcpServers":{"agent-browser":{"command":"/tmp/w/wrap.sh","args":["mcp"]}}}
JSON
run "pi mcp list, project file untrusted" sh -c 'cd /tmp/w/proj && timeout 40 pi mcp list --json | grep -E "\"servers\"|\"name\"|\"state\"|\"note\""'
spawnlog "pi project"
rm -rf /tmp/w/proj/.pi
mkdir -p /tmp/w/.pi/agent
cat > /tmp/w/.pi/agent/mcp.json <<'JSON'
{"mcpServers":{"agent-browser":{"command":"/tmp/w/wrap.sh","args":["mcp"],"env":{"AGENT_BROWSER_SESSION":"wayin-pi-user"}}}}
JSON
run "pi mcp list, user file" sh -c 'cd /tmp/w/oc-empty && timeout 40 pi mcp list --json'
spawnlog "pi user"
mkdir -p /tmp/w/piagent-run
cat > /tmp/w/piagent-run/mcp.json <<'JSON'
{"mcpServers":{"agent-browser":{"command":"/tmp/w/wrap.sh","args":["mcp"],"env":{"AGENT_BROWSER_SESSION":"wayin-pi-agentdir"}}}}
JSON
run "pi mcp list, agent-dir per run" sh -c 'cd /tmp/w/oc-empty && timeout 40 pi --agent-dir /tmp/w/piagent-run mcp list --json'
spawnlog "pi agent-dir"
mkdir -p /tmp/w/piagent-env
cat > /tmp/w/piagent-env/mcp.json <<'JSON'
{"mcpServers":{"agent-browser":{"command":"/tmp/w/wrap.sh","args":["mcp"],"env":{"AGENT_BROWSER_SESSION":"wayin-pi-env"}}}}
JSON
run "pi mcp list, agent dir env per run" sh -c 'cd /tmp/w/oc-empty && PI_CODING_AGENT_DIR=/tmp/w/piagent-env timeout 40 pi mcp list --json'
spawnlog "pi agent-env"

echo "== vibe 3.2.9"
run "vibe mcp help" vibe mcp --help
mkdir -p /tmp/w/vibehome1
run "vibe mcp add stdio" sh -c 'VIBE_HOME=/tmp/w/vibehome1 timeout 40 vibe mcp add agent-browser --transport stdio --command /tmp/w/wrap.sh --arg mcp --env AGENT_BROWSER_SESSION=wayin-vibe'
spawnlog "vibe add"
echo "vibehome files | $(find /tmp/w/vibehome1 -type f 2>/dev/null | tr '\n' ' ')"
for f in $(find /tmp/w/vibehome1 -type f 2>/dev/null); do echo "-- $f"; head -c 1500 "$f"; echo ""; done
run "vibe config schema mcp keys" sh -c 'timeout 40 vibe config schema 2>&1 | grep -o "\"[a-z_]*mcp[a-z_]*\"" | sort -u | tr "\n" " "'
run "vibe config schema mcp context" sh -c 'VIBE_HOME=/tmp/w/vibehome1 timeout 40 vibe config schema 2>&1 | grep -i -A6 -B2 mcp_servers | head -40'

echo "loopback hits at end | $(tr '\n' ' ' </tmp/w/lo.log 2>/dev/null)"
kill "$HTTP_PID" 2>/dev/null || true
wait "$HTTP_PID" 2>/dev/null || true
echo "way-in done"
