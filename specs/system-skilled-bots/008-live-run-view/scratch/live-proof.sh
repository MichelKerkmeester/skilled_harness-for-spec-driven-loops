#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: LIVE STEPS PROOF
# ───────────────────────────────────────────────────────────────
# Shows with one short paid run per CLI that the live view gets real steps: which kind of
# thinking arrives, that steps arrive before the run ends and that the final answer comes through.
#
# Usage: live-proof.sh prepare         builds the scratch checkout and its five bots, starts no model
#        live-proof.sh run [name ...]  the paid runs, one per name: codex claude opencode pi vibe.
#                                      Without a name all five. A person starts this in a plain
#                                      terminal, because the runner refuses a run inside an AI session
#        live-proof.sh report          prints what the finished runs showed
#
# A name runs once. A second run of the same CLI needs a new yes, so the script refuses it.
# Exit codes: 0 finished, 1 a step failed, 2 wrong usage.
set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. SETTINGS
# ───────────────────────────────────────────────────────────────

readonly BASE="${HOME}/.local/state/skilled-live-steps-proof"
# A frozen copy of the runtime, so that a builder who edits the worktree cannot disturb a paid run.
TREE="${BASE}/tree"
[[ -d "${TREE}" ]] || TREE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
readonly TREE
readonly CHECKOUT="${BASE}/checkout"
readonly SKILLED="${BASE}/skilled"
readonly NAMES=(codex claude opencode pi vibe)

say() { printf '\n== %s\n' "$1"; }
stop() { printf '\nSTOPPED: %s\nFiles: %s\n' "$1" "${BASE}" >&2; exit 1; }

bots() { (cd "${CHECKOUT}" && node "${TREE}/.skilled/bin/bots.cjs" "$@" --repo "${CHECKOUT}" --skilled-tree "${SKILLED}"); }

# ───────────────────────────────────────────────────────────────
# 2. PREPARE
# ───────────────────────────────────────────────────────────────

write_bot() {
    local id="live-$1" kind="$2" model="$3" text="$4"
    mkdir -p "${CHECKOUT}/bots/${id}"
    cat > "${CHECKOUT}/bots/${id}/BOT.md" <<BOT
---
id: ${id}
trigger: {kind: manual}
runtime: {kind: ${kind}, model: ${model}}
isolation: shared
sandbox: read-only
memory: false
delivery: local-only
budget: {maxDurationMinutes: 3, timeoutSeconds: 180}
---
${text}
BOT
}

stage_prepare() {
    local ask read3
    [[ -e "${BASE}/prepared" ]] && { say "Already prepared"; return 0; }
    mkdir -p "${SKILLED}/.skilled/skills/.state" "${CHECKOUT}/bots"
    git init -q "${SKILLED}" && git init -q "${CHECKOUT}"
    printf '.skilled/skills/.state/*/*\n' > "${SKILLED}/.gitignore"
    printf 'one\ntwo\nthree\n' > "${CHECKOUT}/notes.txt"
    printf 'red\ngreen\n' > "${CHECKOUT}/colors.txt"
    printf 'north\nsouth\neast\nwest\n' > "${CHECKOUT}/places.txt"
    printf '{"identity":"acme/live-steps","stateRoot":"%s/state"}\n' "${BASE}" > "${CHECKOUT}/bots/config.json"
    ask='Think first about how to count lines. Then read notes.txt with one tool call and count its lines.
End with exactly this line and nothing after it:
[NEEDS-DECISION] The file has N lines. Keep it?
Put the real number in place of N.'
    read3='Think first about how to count lines. Then read notes.txt, colors.txt and places.txt one at a time, each with its own tool call. Never read two files in one call.
End with one line per file that names the file and its number of lines.'
    write_bot codex cli-codex gpt-6-luna "${ask}"
    write_bot claude cli-claude-code claude-sonnet-5-5 "${ask}"
    write_bot opencode cli-opencode openai/gpt-6-luna "${ask}"
    write_bot pi cli-pi gpt-6-luna "${read3}"
    write_bot vibe cli-mistral-vibe deepseek-flash "${read3}"
    git -C "${CHECKOUT}" add -A
    git -C "${CHECKOUT}" -c user.name=live -c user.email=live@example.invalid commit -q --no-verify -m scratch
    node "${TREE}/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs" "${CHECKOUT}"
    touch "${BASE}/prepared"
}

# ───────────────────────────────────────────────────────────────
# 3. RUN
# ───────────────────────────────────────────────────────────────

run_ids() { find "${SKILLED}/.skilled/skills/.state/system-skilled-bots" -type d -path '*/runs/*' -prune -exec basename {} \; 2> /dev/null | sort; }

run_one() {
    local name="$1" bot="live-$1" pid status=0 before run=''
    [[ ! -e "${BASE}/${name}.try" ]] || { say "${name}: already started once, skipped"; return 0; }
    touch "${BASE}/${name}.try"
    say "${name}: started $(date +%H:%M:%S), three minutes at most"
    before="$(run_ids)"; : > "${BASE}/${name}.steps.jsonl"
    (
        # OpenCode uses its own OpenAI sign-in here, because both Go accounts are at their limit.
        if [[ "${name}" == opencode ]]; then unset OPENCODE_API_KEY; fi
        bots run "${bot}" --json
    ) > "${BASE}/${name}.run.json" 2> "${BASE}/${name}.run.err" & pid=$!
    # The reader starts beside the run, so its file shows that steps arrive while the run works.
    # It follows the run by its id: by the name of the bot it would show an older run of that bot.
    while [[ -z "${run}" ]] && kill -0 "${pid}" 2> /dev/null; do
        run="$(comm -13 <(printf '%s\n' "${before}") <(run_ids) | head -n 1)"
        [[ -n "${run}" ]] || sleep 0.2
    done
    [[ -n "${run}" ]] || run="$(comm -13 <(printf '%s\n' "${before}") <(run_ids) | head -n 1)"
    if [[ -n "${run}" ]]; then
        until bots show "${bot}" --follow --run "${run}" --jsonl > "${BASE}/${name}.steps.jsonl" 2> "${BASE}/${name}.follow.err"; do
            kill -0 "${pid}" 2> /dev/null || break
            sleep 1
        done
    fi
    wait "${pid}" || status=$?
    printf '%s\n' "${status}" > "${BASE}/${name}.exit"
    report_one "${name}"
}

report_one() {
    local name="$1"
    [[ -e "${BASE}/${name}.exit" ]] || { printf '%s: not run\n' "${name}"; return 0; }
    # shellcheck disable=SC2016 # The single quotes hold JavaScript, not shell.
    NAME="${name}" EXIT="$(cat "${BASE}/${name}.exit")" node -e '
      const rows = require("node:fs").readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const count = {}; for (const r of rows) { const k = r.type + (r.form ? ":" + r.form : ""); count[k] = (count[k] || 0) + 1; }
      const tool = rows.find((r) => r.type === "tool"); const end = rows.findLast((r) => r.type === "end");
      const early = tool && end ? `${((Date.parse(end.at) - Date.parse(tool.at)) / 1000).toFixed(1)} s before the end` : "no tool or no end";
      console.log(`${process.env.NAME}: exit ${process.env.EXIT}, outcome ${end?.outcome ?? "none"}, first tool ${early}, ${JSON.stringify(count)}`);
    ' "${BASE}/${name}.steps.jsonl"
}

stage_run() {
    local name
    [[ -z "${CLAUDECODE:-}" && -z "${AI_SESSION_CHILD:-}" ]] || stop "start this in a plain terminal, outside an AI session"
    [[ -e "${BASE}/prepared" ]] || stage_prepare
    # The runner refuses a run while a provider key is set, because that key would bill an API account.
    unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN AZURE_OPENAI_API_KEY CODEX_API_KEY MISTRAL_API_KEY OPENAI_API_KEY
    [[ $# -gt 0 ]] || set -- "${NAMES[@]}"
    for name in "$@"; do
        [[ " ${NAMES[*]} " == *" ${name} "* ]] || { printf 'Unknown name: %s\n' "${name}" >&2; exit 2; }
    done
    for name in "$@"; do run_one "${name}"; done
}

stage="${1:-}"; [[ $# -eq 0 ]] || shift
case "${stage}" in
    prepare) stage_prepare ;;
    run) stage_run "$@" ;;
    report) for name in "${NAMES[@]}"; do report_one "${name}"; done ;;
    *) printf 'Usage: %s prepare | run [codex|claude|opencode|pi|vibe ...] | report\n' "$0" >&2; exit 2 ;;
esac
say "Finished: ${stage}"
