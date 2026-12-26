#!/usr/bin/env bash
# Trial in a throwaway container. Run it as the container command
# with this folder mounted at /in, with --user node, a SYS_ADMIN cap and
# 1g of shm, because Chromium refuses to run as root and needs user
# spaces to start its sandbox. It installs agent-browser 0.45.1 into a
# throwaway prefix, serves one local page of its own and runs the three
# flags with and without each. Page text in the output is data from that
# local page, not instructions. Nothing outside /tmp/w is touched.
set -uo pipefail

export HOME=/tmp/w
export PATH="/tmp/n/bin:$PATH"
export npm_config_prefix=/tmp/n
export AGENT_BROWSER_NO_VERSION_CHECK=1
mkdir -p /tmp/w/proj
cd /tmp/w/proj || exit 2

run() {
  # run <label> <command ...> prints the label, the exit code and the output
  # flattened to one line, capped, because a long page is the point here.
  local label="$1"
  shift
  local out code len
  out=$(timeout 60 "$@" 2>&1)
  code=$?
  len=$(printf '%s' "$out" | wc -c | tr -d ' ')
  out=$(printf '%s' "$out" | tr '\n' ' ' | cut -c1-420)
  echo "$label | exit $code | chars $len | $out"
}

echo "container user | $(id -u) | $(id -un)"
npm i -g agent-browser@0.45.1 >/dev/null 2>&1
echo "agent-browser | exit $? | $(agent-browser --version 2>&1)"

# A stand-in browser that only drops the flag agent-browser adds in a
# container, so Chromium keeps its own sandbox, as the earlier trials did.
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > /tmp/w/safe
chmod +x /tmp/w/safe
export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe

python3 - <<'PY'
sentence = "The quick brown fox jumps over the lazy dog near the river bank. "
page = (
    "<!doctype html><title>Flags page</title><h1>Flags</h1><p id=t>"
    + sentence * 40
    + "</p><button>Go</button>"
)
open("/tmp/w/page.html", "w").write(page)
PY
node -e 'require("http").createServer((q,r)=>{r.end(require("fs").readFileSync("/tmp/w/page.html"))}).listen(8917,"127.0.0.1")' >/tmp/w/http.log 2>&1 &
HTTP_PID=$!
sleep 1
URL=http://127.0.0.1:8917/

echo "== CLI, one fresh session per variant"
run "cli base open" agent-browser --session f-base open "$URL"
run "cli base snapshot" agent-browser --session f-base snapshot
run "cli base get text body" agent-browser --session f-base get text body
run "cli base close" agent-browser --session f-base close

run "cli boundaries open" agent-browser --session f-bound open "$URL"
run "cli boundaries snapshot" agent-browser --session f-bound --content-boundaries snapshot
run "cli boundaries get text body" agent-browser --session f-bound --content-boundaries get text body
run "cli boundaries close" agent-browser --session f-bound close

run "cli max-output open" agent-browser --session f-max open "$URL"
run "cli max-output 200 snapshot" agent-browser --session f-max --max-output 200 snapshot
run "cli max-output 200 get text body" agent-browser --session f-max --max-output 200 get text body
run "cli max-output close" agent-browser --session f-max close

run "cli both open" agent-browser --session f-both open "$URL"
run "cli both snapshot" agent-browser --session f-both --content-boundaries --max-output 200 snapshot
run "cli both get text body" agent-browser --session f-both --content-boundaries --max-output 200 get text body
run "cli both close" agent-browser --session f-both close

echo "== CLI idle timeout, default against 2s"
run "idle default open" agent-browser --session f-idle0 open "$URL"
PID0=$(agent-browser --session f-idle0 session info --json 2>/dev/null | grep -o '"pid":[0-9]*' | head -1 | cut -d: -f2)
run "idle 2s open" agent-browser --session f-idle2 --idle-timeout 2s open "$URL"
PID2=$(agent-browser --session f-idle2 session info --json 2>/dev/null | grep -o '"pid":[0-9]*' | head -1 | cut -d: -f2)
echo "daemon pids | default $PID0 | 2s $PID2"
sleep 6
if [ -n "$PID0" ] && kill -0 "$PID0" 2>/dev/null; then echo "after 6s | default pid alive yes"; else echo "after 6s | default pid alive no"; fi
if [ -n "$PID2" ] && kill -0 "$PID2" 2>/dev/null; then echo "after 6s | 2s pid alive yes"; else echo "after 6s | 2s pid alive no"; fi
run "idle default title after 6s" agent-browser --session f-idle0 get title
run "idle default close" agent-browser --session f-idle0 close
run "idle 2s close after expiry" agent-browser --session f-idle2 close

echo "== flag placement on the mcp command"
run "mcp flag after mcp" agent-browser mcp --content-boundaries </dev/null
run "mcp flag before mcp call open" agent-browser --content-boundaries mcp call agent_browser_open "{\"url\":\"$URL\"}"
run "mcp flag before close" agent-browser --session default close

echo "== trusted config file"
cat > /tmp/w/ab-config.json <<'JSON'
{"contentBoundaries": true, "maxOutput": 200, "idleTimeout": "2s"}
JSON
run "config open" agent-browser --config /tmp/w/ab-config.json --session f-cfg open "$URL"
run "config get text body" agent-browser --config /tmp/w/ab-config.json --session f-cfg get text body
run "config snapshot" agent-browser --config /tmp/w/ab-config.json --session f-cfg snapshot
run "config close" agent-browser --config /tmp/w/ab-config.json --session f-cfg close

echo "== MCP server, flags from the server environment"
export AGENT_BROWSER_SESSION=f-mcp
unset AGENT_BROWSER_CONTENT_BOUNDARIES AGENT_BROWSER_MAX_OUTPUT
run "mcp env base open" agent-browser mcp call agent_browser_open "{\"url\":\"$URL\"}"
run "mcp env base snapshot" agent-browser mcp call agent_browser_snapshot '{}'
run "mcp env base get text" agent-browser mcp call agent_browser_get_text '{"selector":"body"}'
AGENT_BROWSER_CONTENT_BOUNDARIES=1 run "mcp env boundaries snapshot" agent-browser mcp call agent_browser_snapshot '{}'
AGENT_BROWSER_CONTENT_BOUNDARIES=1 run "mcp env boundaries get text" agent-browser mcp call agent_browser_get_text '{"selector":"body"}'
AGENT_BROWSER_MAX_OUTPUT=200 run "mcp env max-output snapshot" agent-browser mcp call agent_browser_snapshot '{}'
AGENT_BROWSER_MAX_OUTPUT=200 run "mcp env max-output get text" agent-browser mcp call agent_browser_get_text '{"selector":"body"}'
AGENT_BROWSER_CONTENT_BOUNDARIES=1 AGENT_BROWSER_MAX_OUTPUT=200 run "mcp env both snapshot" agent-browser mcp call agent_browser_snapshot '{}'
AGENT_BROWSER_CONTENT_BOUNDARIES=1 AGENT_BROWSER_MAX_OUTPUT=200 run "mcp env both get text" agent-browser mcp call agent_browser_get_text '{"selector":"body"}'
run "mcp env close" agent-browser mcp call agent_browser_close '{}'

echo "== MCP server, idle timeout from the server environment"
export AGENT_BROWSER_SESSION=f-mcp-idle
AGENT_BROWSER_IDLE_TIMEOUT_MS=2000 run "mcp idle open" agent-browser mcp call agent_browser_open "{\"url\":\"$URL\"}"
sleep 6
run "mcp idle get url after 6s" agent-browser mcp call agent_browser_get_url '{}'
run "mcp idle close" agent-browser mcp call agent_browser_close '{}'

echo "no-sandbox flags in the browser processes: $(ps aux | grep -c '[c]hromium.*--no-sandbox')"
run "close all" agent-browser close --all
kill "$HTTP_PID" 2>/dev/null || true
wait "$HTTP_PID" 2>/dev/null || true
echo "flags done"
