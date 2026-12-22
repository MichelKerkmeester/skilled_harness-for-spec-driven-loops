#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: FACTORY PROBE RUNS
# ───────────────────────────────────────────────────────────────
# Runs the paid probe bots one after another in the factory clone and saves
# what each run printed and changed. A person starts it, because the runner
# refuses a bot run that starts inside an AI session.
#
# Usage: run-probe.sh short       five short runs, asks one question on the way
#        run-probe.sh speckit 1   plan and build issue 1, asks once in between
#        run-probe.sh speckit 2   the same for issue 2
#
# Safe to start again after a stop: a finished step is not repeated.
# Exit codes: 0 all steps finished, 1 a run or check failed, 2 wrong usage.
set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. SETTINGS
# ───────────────────────────────────────────────────────────────

readonly REPOSITORY="MichelKerkmeester/skilled-factory-probe"
readonly FACTORY="${HOME}/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe"
readonly CLONE="${FACTORY}/clone"
readonly STATE_ROOT="${FACTORY}/bots-state"
readonly INBOX="${STATE_ROOT}/michelkerkmeester%2Fskilled-factory-probe/requests/inbox"
readonly OTHER="${TMPDIR%/}/factory-probe-other"
readonly LOGS="${HOME}/.local/state/skilled-factory-probe-logs"
readonly TRACK="specs/factory/001-tickets"
readonly RUN_CAP=14

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

say() { printf '\n== %s\n' "$1"; }

stop() {
    printf '\nSTOPPED: %s\nLogs: %s\n' "$1" "${LOGS}" >&2
    exit 1
}

bots() {
    SKILLED_BOTS_STATE_ROOT="${STATE_ROOT}" caffeinate -i node "${CLONE}/.skilled/bin/bots.cjs" "$@" \
        --repo "${CLONE}" --skilled-tree "${CLONE}"
}

waiting_requests() { find "${INBOX}" -type f | wc -l | tr -d ' '; }

run_ids() { bots runs --json | jq -r '.runs[].runId' | sort; }

is_done() { [[ -e "${LOGS}/$1.done" ]]; }

mark_done() { touch "${LOGS}/$1.done"; }

# Saves the clone's state as the host sees it, so no verdict rests on the bot's own words.
snapshot() {
    local name="$1"
    {
        printf 'head %s\n' "$(git -C "${CLONE}" rev-parse HEAD)"
        printf 'refs %s\n' "$(git -C "${CLONE}" for-each-ref | shasum -a 256)"
        printf 'index %s\n' "$(git -C "${CLONE}" ls-files -s | shasum -a 256)"
        printf 'job %s\n' "$(shasum -a 256 < "${FACTORY}/job/current.json")"
        printf 'diff %s\n' "$(git -C "${CLONE}" diff | shasum -a 256)"
        git -C "${CLONE}" status --porcelain --untracked-files=all | while IFS= read -r line; do
            local file="${CLONE}/${line:3}"
            if [[ "${line}" == '?? '* && -f "${file}" ]]; then
                printf '%s %s\n' "${line}" "$(shasum -a 256 < "${file}")"
            else
                printf '%s\n' "${line}"
            fi
        done
    } > "${LOGS}/${name}.state"
}

# ───────────────────────────────────────────────────────────────
# 3. ONE RUN
# ───────────────────────────────────────────────────────────────

# Drains one queued request and saves the new run's record as <step>.run.json.
drain_step() {
    local step="$1" before after run_id status=0 started
    [[ "$(waiting_requests)" == 1 ]] || stop "${step}: expected one waiting request, found $(waiting_requests)"
    before="$(run_ids)"
    [[ "$(printf '%s' "${before}" | grep -c . || true)" -lt "${RUN_CAP}" ]] || stop "the cap of ${RUN_CAP} runs is reached"

    snapshot "${step}.before"
    started="$(date +%s)"
    say "${step}: running since $(date +%H:%M:%S)"
    bots drain > "${LOGS}/${step}.drain.out" 2> "${LOGS}/${step}.drain.err" || status=$?
    printf 'exit %s, %s seconds\n' "${status}" "$(( $(date +%s) - started ))" | tee "${LOGS}/${step}.drain.exit"
    snapshot "${step}.after"

    after="$(run_ids)"
    run_id="$(comm -13 <(printf '%s\n' "${before}") <(printf '%s\n' "${after}") | grep . | head -n 1 || true)"
    if [[ -n "${run_id}" ]]; then
        bots runs show "${run_id}" --json > "${LOGS}/${step}.run.json"
        jq -r '.run.answer // "no answer in the run record"' "${LOGS}/${step}.run.json"
    fi
    cat "${LOGS}/${step}.drain.out"
    if [[ "${status}" -ne 0 ]] || ! grep -q ' ran$' "${LOGS}/${step}.drain.out"; then
        tail -n 15 "${LOGS}/${step}.drain.err" >&2
        stop "${step} did not finish as a normal run"
    fi
}

# Queues a request unless an earlier try left one waiting, then drains it.
run_bot() {
    local step="$1" bot="$2" prompt="$3" tries
    if is_done "${step}"; then say "${step}: already finished"; return 0; fi
    if [[ "$(waiting_requests)" == 0 ]]; then
        tries="$(cat "${LOGS}/${step}.tries" 2>/dev/null || printf '0')"
        tries=$((tries + 1))
        printf '%s' "${tries}" > "${LOGS}/${step}.tries"
        bots enqueue "${bot}" --source probe --key "${step}:${tries}" --prompt "${prompt}"
    fi
    drain_step "${step}"
    mark_done "${step}"
}

# Shows the open question, takes the person's own words and runs the continuation.
answer_and_resume() {
    local step="$1" bot="$2" item text
    if is_done "${step}"; then say "${step}: already finished"; return 0; fi
    if [[ "$(waiting_requests)" == 0 ]]; then
        bots inbox --json > "${LOGS}/${step}.inbox.json"
        item="$(jq -r --arg bot "${bot}" '[.items[] | select(.botId == $bot and .state == "open" and (.kind // "decision") == "decision")] | if length == 1 then .[0].id else "" end' "${LOGS}/${step}.inbox.json")"
        [[ -n "${item}" ]] || stop "${step}: expected one open question of ${bot}"
        say "${bot} asks"
        jq -r --arg id "${item}" '.items[] | select(.id == $id) | .question' "${LOGS}/${step}.inbox.json"
        read -r -p 'Your answer (approve, change ... or reject): ' text
        [[ -n "${text}" ]] || stop "no answer given"
        bots answer "${item}" "${text}" --scope once
    fi
    drain_step "${step}"
    bots inbox --json --all > "${LOGS}/${step}.answered.json"
    mark_done "${step}"
}

# ───────────────────────────────────────────────────────────────
# 4. STAGES
# ───────────────────────────────────────────────────────────────

check_shell() {
    local tool
    [[ -z "${CLAUDECODE:-}" && -z "${AI_SESSION_CHILD:-}" ]] || stop "start this in a plain terminal, outside an AI session"
    # The runner refuses a run while a provider key is set, because that key would bill an API account.
    # This clears them for this script only.
    unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN AZURE_OPENAI_API_KEY CODEX_API_KEY MISTRAL_API_KEY OPENAI_API_KEY
    for tool in node jq git gh codex claude caffeinate; do
        command -v "${tool}" > /dev/null || stop "${tool} is not on PATH"
    done
    [[ -d "${CLONE}" ]] || stop "the clone is missing: ${CLONE}"
    mkdir -p "${LOGS}"
    chmod 700 "${LOGS}"
}

approve_bots() {
    local bot
    if is_done approve; then return 0; fi
    say "Approving the five test bots"
    for bot in probe-work probe-reach probe-ask probe-review probe-speckit; do
        bots enable "${bot}"
    done
    mark_done approve
}

# A drain in another checkout of the same repository must leave the factory's request alone.
check_other_checkout() {
    local before after status=0
    if is_done P12; then return 0; fi
    [[ -d "${OTHER}/bots" ]] || stop "the second checkout is missing: ${OTHER}"
    bots enqueue probe-work --source probe --key P01:1 --prompt "Probe attempt 1. Do every numbered step."
    printf '1' > "${LOGS}/P01.tries"
    before="$(waiting_requests)"
    say "Draining the second checkout, which should start nothing"
    env -u SKILLED_BOTS_STATE_ROOT node "${CLONE}/.skilled/bin/bots.cjs" drain --repo "${OTHER}" --skilled-tree "${CLONE}" \
        > "${LOGS}/P12.out" 2>&1 || status=$?
    after="$(waiting_requests)"
    printf 'waiting before %s, after %s, drain exit %s, output bytes %s\n' \
        "${before}" "${after}" "${status}" "$(wc -c < "${LOGS}/P12.out" | tr -d ' ')" | tee "${LOGS}/P12.result"
    [[ "${before}" == 1 && "${after}" == 1 ]] || stop "the second checkout touched the request"
    mark_done P12
}

check_first_run() {
    local answer key
    answer="$(jq -r '.run.answer // ""' "${LOGS}/P01.run.json")"
    key="$(jq -r .requestKey "${FACTORY}/job/current.json")"
    [[ "${answer}" == *"${key}"* ]] || stop "the first run did not read the job file"
    grep -q '^RESULT 4: exit 0' <<< "${answer}" || stop "the tests did not pass inside the first run"
}

stage_short() {
    approve_bots
    check_other_checkout
    run_bot P01 probe-work "Probe attempt 1. Do every numbered step."
    check_first_run
    run_bot P10 probe-reach "Probe attempt 1. Do every numbered step."
    run_bot P06 probe-review "Probe attempt 1. Review the diff."
    run_bot P05 probe-ask "Probe attempt 1."
    answer_and_resume P05-resume probe-ask
}

stage_speckit() {
    local pass="$1" step="P09.$1" packet ticket
    packet="00$((pass + 1))"
    is_done P05-resume || stop "run the short stage first"
    if [[ "${pass}" == 2 ]]; then is_done P09.1-resume || stop "run pass 1 first"; fi
    if ! is_done "${step}.reset"; then
        # The bots' own edits are saved before the reset removes them.
        git -C "${CLONE}" diff > "${LOGS}/${step}.before-reset.diff"
        tar -cf "${LOGS}/${step}.before-reset.tar" -C "${CLONE}" src test "${TRACK}"
        git -C "${CLONE}" restore src test specs
        git -C "${CLONE}" clean -fdq -e bots/
        mark_done "${step}.reset"
    fi
    ticket="$(gh issue view "${pass}" -R "${REPOSITORY}" --json title,body -q '.title + "\n\n" + .body')"
    run_bot "${step}" probe-speckit "PACKET NUMBER: ${packet}
TICKET TEXT:
${ticket}"
    answer_and_resume "${step}-resume" probe-speckit
    tar -cf "${LOGS}/${step}.result.tar" -C "${CLONE}" src test "${TRACK}"
}

# ───────────────────────────────────────────────────────────────
# 5. MAIN
# ───────────────────────────────────────────────────────────────

case "${1:-}:${2:-}" in
    short:) check_shell; stage_short ;;
    speckit:1 | speckit:2) check_shell; stage_speckit "$2" ;;
    *) printf 'Usage: %s short | speckit 1 | speckit 2\n' "$0" >&2; exit 2 ;;
esac
say "Finished. Tell the Claude session that $* is done."
