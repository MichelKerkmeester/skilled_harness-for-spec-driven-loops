#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: HEADLESS SIGNED-IN BROWSER TESTS
# ───────────────────────────────────────────────────────────────
# Exercises headless-profile.sh against a fake browser, so no test needs
# Aside or Chrome installed. The fake answers the two DevTools endpoints the
# script polls on the port it is given, and can instead exit at once, hang
# without listening, or exit with a chosen status when it opens a login
# window. Every run uses its own state folder under a temporary directory.
#
# Usage: bash .skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh
#
# Exit Codes:
#   0 - Every test passed
#   1 - At least one test failed

# check() evaluates its condition after the run, so the single quotes are intended.
# shellcheck disable=SC2016
set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. HARNESS
# ───────────────────────────────────────────────────────────────

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT="$TEST_DIR/../headless-profile.sh"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/headless-profile-test.XXXXXX")"
STRAY_PID=""

cleanup() {
    local pid_file pid
    for pid_file in "$WORK"/state*/*.pid; do
        [[ -f "$pid_file" ]] || continue
        read -r pid _ <"$pid_file" || true
        [[ "$pid" =~ ^[0-9]+$ ]] && kill -9 "$pid" 2>/dev/null || true
    done
    [[ -n "$STRAY_PID" ]] && kill -9 "$STRAY_PID" 2>/dev/null || true
    rm -rf "$WORK"
}
trap cleanup EXIT

for tool in python3 curl; do
    if ! command -v "$tool" >/dev/null 2>&1; then
        echo "FAIL: $tool is required by this test"
        echo "Results: 0 passed, 1 failed"
        exit 1
    fi
done

PASS=0
FAIL=0
OUT=""
ERR=""
RC=0
STATE=""

pass() { printf 'PASS: %s\n' "$1"; PASS=$((PASS + 1)); }
fail() { printf 'FAIL: %s\n' "$1"; FAIL=$((FAIL + 1)); }

# Run the script; extra env assignments come before "--"
run_script() {
    local -a env_args=()
    while [[ $# -gt 0 && "$1" != "--" ]]; do
        env_args+=("$1")
        shift
    done
    [[ "${1:-}" == "--" ]] && shift
    RC=0
    OUT="$(env SKILLED_HEADLESS_STATE="$STATE" ${env_args[@]+"${env_args[@]}"} bash "$SCRIPT" "$@" 2>"$WORK/stderr")" || RC=$?
    ERR="$(cat "$WORK/stderr")"
}

check() {
    local name="$1" condition="$2"
    if eval "$condition"; then
        pass "$name"
    else
        fail "$name"
        printf '    | exit=%s\n    | stdout: %s\n    | stderr: %s\n' "$RC" "$OUT" "$ERR" | head -20
    fi
}

# Print one field of the JSON object on stdout (empty when stdout is not JSON)
json_field() {
    python3 -c 'import json,sys
try:
    print(json.loads(sys.argv[1])[sys.argv[2]])
except Exception:
    print("")' "$OUT" "$1"
}

free_port() {
    python3 -c 'import socket
s = socket.socket()
s.bind(("127.0.0.1", 0))
print(s.getsockname()[1])
s.close()'
}

new_state() {
    STATE="$(mktemp -d "$WORK/state.XXXXXX")"
    rmdir "$STATE"
}

recorded_pid() {
    local pid
    read -r pid _ <"$STATE/$1.pid"
    printf '%s' "$pid"
}

# ───────────────────────────────────────────────────────────────
# 2. FIXTURES
# ───────────────────────────────────────────────────────────────

FAKE="$WORK/fake-browser"
cat >"$FAKE" <<'PY'
#!/usr/bin/env python3
import http.server, os, sys, time

mode = os.environ.get("FAKE_MODE", "serve")
port = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--remote-debugging-port=")), None)

if port is None:
    sys.exit(int(os.environ.get("FAKE_LOGIN_EXIT", "0")))
if mode == "exit":
    sys.exit(1)
if mode == "hang":
    while True:
        time.sleep(1)

class Handler(http.server.BaseHTTPRequestHandler):
    def reply(self, body):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body.encode())

    def do_GET(self):
        if self.path == "/json/version":
            self.reply('{"Browser": "Fake/1.0"}')
        elif self.path == "/json/list":
            self.reply('[{"type": "page", "url": "about:blank"}]')
        else:
            self.send_response(404)
            self.end_headers()

    do_PUT = do_GET

    def log_message(self, *args):
        pass

http.server.HTTPServer(("127.0.0.1", int(port)), Handler).serve_forever()
PY
chmod +x "$FAKE"

SOURCE="$WORK/aside-source"
mkdir -p "$SOURCE/Default"
printf 'cookie-fixture\n' >"$SOURCE/Default/Cookies"
touch "$SOURCE/SingletonLock"

# ───────────────────────────────────────────────────────────────
# 3. USAGE ERRORS
# ───────────────────────────────────────────────────────────────

new_state
run_script --
check "no command exits 2" '[[ "$RC" -eq 2 ]]'

run_script -- start --port
check "a missing option value exits 2, not the runtime code" '[[ "$RC" -eq 2 && "$ERR" == *"--port needs a value"* ]]'

run_script -- start --browser
check "a missing --browser value exits 2" '[[ "$RC" -eq 2 && "$ERR" == *"--browser needs a value"* ]]'

run_script -- status --port 99999
check "a port above 65535 exits 2" '[[ "$RC" -eq 2 && "$ERR" == *"1 to 65535"* ]]'

run_script -- status --port 0
check "port 0 exits 2" '[[ "$RC" -eq 2 ]]'

run_script -- status --port 9x
check "a non-numeric port exits 2" '[[ "$RC" -eq 2 ]]'

run_script -- launch
check "an unknown command exits 2" '[[ "$RC" -eq 2 && "$ERR" == *"unknown command"* ]]'

run_script -- status --bogus
check "an unknown option exits 2" '[[ "$RC" -eq 2 && "$ERR" == *"unknown option"* ]]'

run_script -- status --browser firefox
check "an unsupported browser exits 2" '[[ "$RC" -eq 2 ]]'

run_script -- --help
check "--help exits 0 and documents the exit codes" '[[ "$RC" -eq 0 && "$OUT" == *"Exit codes"* ]]'

# ───────────────────────────────────────────────────────────────
# 4. STATUS AND JSON OUTPUT
# ───────────────────────────────────────────────────────────────

new_state
run_script -- status --json
check "status with nothing running exits 3" '[[ "$RC" -eq 3 && "$(json_field state)" == stopped ]]'

STATE="$WORK/state-odd"$'\n'"line"$'\t'"tab"
run_script -- status --json
check "a state path with a newline and a tab still prints valid JSON" '[[ "$RC" -eq 3 && "$(json_field dataDir)" == "$STATE/aside" ]]'

# ───────────────────────────────────────────────────────────────
# 5. CHROME AGENT PROFILE LIFECYCLE
# ───────────────────────────────────────────────────────────────

new_state
PORT="$(free_port)"
run_script -- start --browser chrome --binary "$FAKE" --port "$PORT" --json
check "chrome start reports running with the agent profile model" '[[ "$RC" -eq 0 && "$(json_field state)" == running && "$(json_field profileModel)" == agent ]]'
check "start reports the loopback browserUrl" '[[ "$(json_field browserUrl)" == "http://127.0.0.1:$PORT" ]]'
check "the state root is private to the user" '[[ "$(stat -f %Lp "$STATE" 2>/dev/null || stat -c %a "$STATE")" == 700 ]]'
# check() reads CHROME_PID inside its eval'd conditions.
# shellcheck disable=SC2034
CHROME_PID="$(recorded_pid chrome)"

run_script -- start --browser chrome --binary "$FAKE" --port "$PORT"
check "a second start reuses the running browser" '[[ "$RC" -eq 0 && "$OUT" == *"already running as pid $CHROME_PID"* ]]'

OTHER_PORT="$(free_port)"
run_script -- start --browser chrome --binary "$FAKE" --port "$OTHER_PORT"
check "start on another port while running exits 1 and names the running port" '[[ "$RC" -eq 1 && "$ERR" == *"port $PORT"* ]]'

run_script -- status --browser chrome --json
check "status reports the running browser" '[[ "$RC" -eq 0 && "$(json_field state)" == running ]]'

run_script -- stop --browser chrome
check "stop exits 0 and removes the pid file" '[[ "$RC" -eq 0 && ! -f "$STATE/chrome.pid" ]]'
check "stop ends the browser process" '! kill -0 "$CHROME_PID" 2>/dev/null'
check "stop keeps the profile folder" '[[ -d "$STATE/chrome" ]]'

run_script -- wipe --browser chrome
check "wipe deletes the profile folder" '[[ "$RC" -eq 0 && ! -d "$STATE/chrome" ]]'

# ───────────────────────────────────────────────────────────────
# 6. ASIDE CLONE PROFILE
# ───────────────────────────────────────────────────────────────

new_state
PORT="$(free_port)"
run_script -- start --source-dir "$SOURCE" --binary "$FAKE" --port "$PORT" --json
check "aside start clones the profile and runs it" '[[ "$RC" -eq 0 && "$(json_field profileModel)" == clone && -f "$STATE/aside/Default/Cookies" ]]'
check "the clone drops the source singleton lock" '[[ ! -e "$STATE/aside/SingletonLock" && -e "$SOURCE/SingletonLock" ]]'

run_script -- login --source-dir "$SOURCE" --binary "$FAKE"
check "login on the clone model exits 2" '[[ "$RC" -eq 2 && "$ERR" == *"needs no login"* ]]'

run_script -- stop --source-dir "$SOURCE"
check "aside stop exits 0" '[[ "$RC" -eq 0 && ! -f "$STATE/aside.pid" ]]'

run_script -- start --source-dir "$WORK/missing" --binary "$FAKE" --port "$PORT"
check "a missing source profile is not cloned over the existing copy" '[[ "$RC" -eq 0 && -f "$STATE/aside/Default/Cookies" ]]'
run_script -- stop

# ───────────────────────────────────────────────────────────────
# 7. FAILURE PATHS
# ───────────────────────────────────────────────────────────────

new_state
PORT="$(free_port)"
run_script FAKE_MODE=exit -- start --browser chrome --binary "$FAKE" --port "$PORT"
check "a browser that exits during startup exits 1 and leaves no pid file" '[[ "$RC" -eq 1 && "$ERR" == *"exited during startup"* && ! -f "$STATE/chrome.pid" ]]'

run_script -- start --browser chrome --binary "$WORK/no-such-browser" --port "$PORT"
check "a missing browser binary exits 1" '[[ "$RC" -eq 1 && "$ERR" == *"binary not found"* ]]'

new_state
sleep 300 &
STRAY_PID=$!
mkdir -p "$STATE"
printf '%s %s\n' "$STRAY_PID" "$PORT" >"$STATE/chrome.pid"
run_script -- status --browser chrome
check "a pid file naming an unrelated process reads as stopped" '[[ "$RC" -eq 3 ]]'
run_script -- stop --browser chrome
check "stop never signals an unrelated process named in a stale pid file" '[[ "$RC" -eq 0 && ! -f "$STATE/chrome.pid" ]] && kill -0 "$STRAY_PID" 2>/dev/null'
kill -9 "$STRAY_PID" 2>/dev/null || true
wait "$STRAY_PID" 2>/dev/null || true
STRAY_PID=""

new_state
run_script FAKE_LOGIN_EXIT=7 -- login --browser chrome --binary "$FAKE"
check "a login browser that fails exits 1 and names its status" '[[ "$RC" -eq 1 && "$ERR" == *"status 7"* ]]'

run_script -- login --browser chrome --binary "$FAKE"
check "a login window that closes cleanly exits 0" '[[ "$RC" -eq 0 && "$OUT" == *"login window closed"* ]]'

# The startup wait is 30 seconds, so this case is the slow one.
new_state
PORT="$(free_port)"
run_script FAKE_MODE=hang -- start --browser chrome --binary "$FAKE" --port "$PORT"
check "a browser that never answers exits 1 after the startup wait" '[[ "$RC" -eq 1 && "$ERR" == *"did not answer"* ]]'
check "the startup timeout leaves no pid file behind" '[[ ! -f "$STATE/chrome.pid" ]]'
check "the startup timeout stops the browser it launched" '! pgrep -f -- "--user-data-dir=$STATE/chrome" >/dev/null'

# ───────────────────────────────────────────────────────────────
# 8. SUMMARY
# ───────────────────────────────────────────────────────────────

printf 'Results: %d passed, %d failed\n' "$PASS" "$FAIL"
[[ "$FAIL" -eq 0 ]]
