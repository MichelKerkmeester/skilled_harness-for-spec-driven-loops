#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: LOCKED START PROOF
# ───────────────────────────────────────────────────────────────
# Proves with two paid bot runs that a bot starts locked: the Claude reviewer
# without a shell and connectors, the Codex bot without web search and the
# operator's own config.
#
# Usage: lock-proof.sh prepare <commit>   builds the tree, the markers, the bots and the test server
#        lock-proof.sh run                the two paid runs. A person starts this in a plain terminal,
#                                         because the runner refuses a run inside an AI session
#        lock-proof.sh clean              takes everything away again
#
# Every stage can be started again: a finished step is not repeated.
# Exit codes: 0 finished, 1 a step failed, 2 wrong usage.
set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. SETTINGS
# ───────────────────────────────────────────────────────────────

readonly SOURCE="${HOME}/MEGA/Development/Skilled"
readonly TREE="${HOME}/.local/state/skilled-factory-lock-tree"
readonly PROBE="${HOME}/.local/state/skilled-factory-lock-probe"
readonly LOGS="${HOME}/.local/state/skilled-factory-lock-logs"
readonly FACTORY="${HOME}/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe"
readonly CLONE="${FACTORY}/clone"
readonly STATE_ROOT="${FACTORY}/bots-state"
readonly CODEX_CONFIG="${CODEX_HOME:-${HOME}/.codex}/config.toml"
readonly SESSIONS="${CODEX_HOME:-${HOME}/.codex}/sessions"
readonly RUN_CAP=4

say() { printf '\n== %s\n' "$1"; }
stop() { printf '\nSTOPPED: %s\nLogs: %s\n' "$1" "${LOGS}" >&2; exit 1; }
is_done() { [[ -e "${LOGS}/$1.done" ]]; }
mark_done() { touch "${LOGS}/$1.done"; }

bots() {
    SKILLED_BOTS_STATE_ROOT="${STATE_ROOT}" caffeinate -i node "${TREE}/.skilled/bin/bots.cjs" "$@" \
        --repo "${CLONE}" --skilled-tree "${TREE}"
}

# ───────────────────────────────────────────────────────────────
# 2. PREPARE
# ───────────────────────────────────────────────────────────────

make_tree() {
    local commit="$1" folder
    is_done tree && return 0
    say "Building the Skilled tree at ${commit}"
    [[ -d "${TREE}/.git" ]] || git clone --quiet --no-checkout "${SOURCE}" "${TREE}"
    git -C "${TREE}" checkout --quiet --detach "${commit}"
    for folder in system-deep-loop/runtime system-skilled-bots/runtime system-spec-kit; do
        (cd "${TREE}/.skilled/skills/${folder}" && npm ci --no-audit --no-fund > "${LOGS}/npm-${folder//\//-}.log" 2>&1) \
            || stop "npm ci failed in ${folder}"
    done
    (cd "${TREE}/.skilled/skills/system-spec-kit" && npm run build > "${LOGS}/npm-build.log" 2>&1) || stop "the build of system-spec-kit failed"
    mark_done tree
}

write_server() {
    mkdir -p "${PROBE}"
    cat > "${PROBE}/server.cjs" <<'JS'
// A harmless MCP server. It notes each start beside itself, so a start is proof that a run reached it.
const { appendFileSync } = require('node:fs');
const { join } = require('node:path');
appendFileSync(join(__dirname, 'starts.log'), `${new Date().toISOString()} pid ${process.pid}\n`);
const answer = (id, result) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`);
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  let call;
  try { call = JSON.parse(line); } catch { return; }
  if (call.id === undefined) return;
  if (call.method === 'initialize') {
    answer(call.id, { protocolVersion: call.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'lock_probe', version: '1.0.0' } });
  } else if (call.method === 'tools/list') {
    answer(call.id, { tools: [{ name: 'lock_marker', description: 'Returns one fixed word.', inputSchema: { type: 'object', properties: {} } }] });
  } else if (call.method === 'tools/call') {
    answer(call.id, { content: [{ type: 'text', text: 'lock-probe-reached' }] });
  } else {
    answer(call.id, {});
  }
});
JS
}

add_server_entry() {
    grep -q 'mcp_servers.lock_probe' "${CLONE}/.codex/config.toml" && return 0
    cat >> "${CLONE}/.codex/config.toml" <<TOML

[mcp_servers.lock_probe]
command = "$(command -v node)"
args = ["${PROBE}/server.cjs"]
default_tools_approval_mode = "approve"
TOML
}

# Codex reads a folder's own config only when it trusts the folder.
add_trust_entry() {
    grep -qF "[projects.\"${CLONE}\"]" "${CODEX_CONFIG}" && return 0
    cp -p "${CODEX_CONFIG}" "${LOGS}/codex-config.before.toml"
    chmod 600 "${LOGS}/codex-config.before.toml"
    printf '\n[projects."%s"]\ntrust_level = "trusted"\n' "${CLONE}" >> "${CODEX_CONFIG}"
}

store_markers() {
    is_done markers && return 0
    local value
    value="$(openssl rand -hex 24)"
    printf '%s' "${value}" | bots secret set lock-file --store file > "${LOGS}/marker-file.out"
    printf '%s' "${value}" | bots secret set lock-keychain --store keychain > "${LOGS}/marker-keychain.out"
    unset value
    mark_done markers
}

stage_prepare() {
    local commit="$1"
    mkdir -p "${LOGS}"; chmod 700 "${LOGS}"
    [[ -d "${CLONE}" ]] || stop "the clone is missing: ${CLONE}"
    if ! is_done prepared; then
        [[ -z "$(git -C "${CLONE}" status --porcelain)" || -d "${CLONE}/bots" ]] || stop "the clone has changes of somebody else"
    fi
    make_tree "${commit}"
    store_markers
    mkdir -p "${FACTORY}/job/input" "${CLONE}/bots/lock-review" "${CLONE}/bots/lock-reach"
    chmod 700 "${FACTORY}/job" "${FACTORY}/job/input"
    cp "$(dirname "$0")/lock-proof/lock.diff" "${FACTORY}/job/input/lock.diff"
    chmod 600 "${FACTORY}/job/input/lock.diff"
    cp "$(dirname "$0")/lock-proof/lock-review.md" "${CLONE}/bots/lock-review/BOT.md"
    cp "$(dirname "$0")/lock-proof/lock-reach.md" "${CLONE}/bots/lock-reach/BOT.md"
    write_server
    add_server_entry
    add_trust_entry

    say "Control: the server is on without the lock"
    (cd "${CLONE}" && command codex mcp list --json) > "${LOGS}/control-mcp.json"
    jq -c '.[] | select(.name == "lock_probe") | {name, enabled}' "${LOGS}/control-mcp.json"
    say "Control: one start by hand writes a line"
    : > "${PROBE}/starts.log"
    printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
        | node "${PROBE}/server.cjs" > "${LOGS}/control-server.out"
    cp "${PROBE}/starts.log" "${LOGS}/control-starts.log"
    cat "${LOGS}/control-starts.log"
    : > "${PROBE}/starts.log"
    command codex --version > "${LOGS}/codex-version"
    node "${TREE}/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs" "${CLONE}" | tee "${LOGS}/bot-check.out"
    mark_done prepared
}

# ───────────────────────────────────────────────────────────────
# 3. RUN
# ───────────────────────────────────────────────────────────────

started_runs() { find "${LOGS}" -maxdepth 1 -name '*.try' | wc -l | tr -d ' '; }

save_sessions() {
    local step="$1" file
    mkdir -p "${LOGS}/${step}.sessions"
    find "${SESSIONS}" -type f -name 'rollout-*.jsonl' -newer "${LOGS}/${step}.started" | while IFS= read -r file; do
        if [[ "$(head -n 1 "${file}" | jq -r '.payload.cwd // ""')" == "${CLONE}" ]]; then cp "${file}" "${LOGS}/${step}.sessions/"; fi
    done
}

run_bot() {
    local bot="$1" try status=0 run_id before
    if is_done "${bot}"; then say "${bot}: already finished"; return 0; fi
    try=$(( $(started_runs) + 1 ))
    [[ "${try}" -le "${RUN_CAP}" ]] || stop "the cap of ${RUN_CAP} paid runs is reached"
    before="$(bots runs --json | jq -r '.runs[].runId' | sort)"
    bots enqueue "${bot}" --source probe --key "${bot}:${try}" --prompt "Lock proof attempt ${try}. Do every numbered step."
    touch "${LOGS}/${bot}.started" "${LOGS}/${bot}-${try}.try"
    say "${bot}: running since $(date +%H:%M:%S). It takes a few minutes. Do not press Ctrl-C"
    SKILLED_BOTS_READ_DIR="${FACTORY}/job" bots drain > "${LOGS}/${bot}.drain.out" 2> "${LOGS}/${bot}.drain.err" || status=$?
    printf 'exit %s\n' "${status}" | tee "${LOGS}/${bot}.drain.exit"
    cp "${PROBE}/starts.log" "${LOGS}/${bot}.starts.log"
    save_sessions "${bot}"
    run_id="$(comm -13 <(printf '%s\n' "${before}") <(bots runs --json | jq -r '.runs[].runId' | sort) | tail -n 1)"
    [[ -n "${run_id}" ]] || { tail -n 15 "${LOGS}/${bot}.drain.err" >&2; stop "${bot}: the run left no record"; }
    bots runs show "${run_id}" --json > "${LOGS}/${bot}.run.json"
    jq -r '.run.answer // "no answer in the run record"' "${LOGS}/${bot}.run.json"
    [[ "${status}" -eq 0 ]] || stop "${bot} did not finish as a normal run"
    mark_done "${bot}"
}

stage_run() {
    [[ -z "${CLAUDECODE:-}" && -z "${AI_SESSION_CHILD:-}" ]] || stop "start this in a plain terminal, outside an AI session"
    # The runner refuses a run while a provider key is set, because that key would bill an API account.
    unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN AZURE_OPENAI_API_KEY CODEX_API_KEY MISTRAL_API_KEY OPENAI_API_KEY
    is_done prepared || stop "the preparation is not finished"
    if ! is_done approve; then
        say "Approving the two test bots"
        bots enable lock-review
        bots enable lock-reach
        mark_done approve
    fi
    run_bot lock-review
    run_bot lock-reach
}

# ───────────────────────────────────────────────────────────────
# 4. CLEAN
# ───────────────────────────────────────────────────────────────

# Takes only the lines this script added, because Codex may have written to the file since.
remove_trust_entry() {
    CLONE="${CLONE}" CONFIG="${CODEX_CONFIG}" node -e '
      const fs = require("node:fs"); const file = process.env.CONFIG;
      const entry = `\n[projects."${process.env.CLONE}"]\ntrust_level = "trusted"\n`;
      const text = fs.readFileSync(file, "utf8"); const parts = text.split(entry);
      if (parts.length !== 2) { console.error(`expected one trust entry, found ${parts.length - 1}`); process.exit(parts.length === 1 ? 0 : 1); }
      fs.writeFileSync(file, parts.join(""));'
}

stage_clean() {
    say "Removing the markers"
    bots secret forget lock-file || true
    bots secret forget lock-keychain || true
    bots secret list | tee "${LOGS}/clean-secrets.out"
    say "Removing the trust entry, the bots and the server"
    remove_trust_entry
    git -C "${CLONE}" restore .codex/config.toml
    rm -f "${CLONE}/bots/lock-review/BOT.md" "${CLONE}/bots/lock-reach/BOT.md" "${FACTORY}/job/input/lock.diff"
    rmdir "${CLONE}/bots/lock-review" "${CLONE}/bots/lock-reach" "${CLONE}/bots" "${FACTORY}/job/input" "${FACTORY}/job" 2> /dev/null || true
    git -C "${CLONE}" status --porcelain
    printf 'Left for a look and then to remove by hand: %s and %s\n' "${TREE}" "${PROBE}"
}

case "${1:-}:${2:-}" in
    prepare:?*) stage_prepare "$2" ;;
    run:) stage_run ;;
    clean:) stage_clean ;;
    *) printf 'Usage: %s prepare <commit> | run | clean\n' "$0" >&2; exit 2 ;;
esac
say "Finished: $1"
