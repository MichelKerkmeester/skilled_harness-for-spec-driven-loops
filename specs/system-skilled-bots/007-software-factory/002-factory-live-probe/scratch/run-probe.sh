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
#        run-probe.sh speckit 1 again   repeat a pass whose build run was lost
#
# Safe to start again after a stop: a finished step is not repeated, and a
# step that did not finish starts again from the state it began with.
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
readonly CLAIMED="${INBOX%/inbox}/claimed"
readonly RECORDS="${INBOX%/requests/inbox}/records"
readonly RECEIPTS="${INBOX%/requests/inbox}/receipts"
readonly OTHER="${TMPDIR%/}/factory-probe-other"
readonly LOGS="${HOME}/.local/state/skilled-factory-probe-logs"
readonly SESSIONS="${CODEX_HOME:-${HOME}/.codex}/sessions"
readonly RUN_CAP=14
readonly APPROVAL="${INBOX%/requests/inbox}/approvals/probe-speckit.json"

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

waiting_file() { find "${INBOX}" -type f | head -n 1; }

waiting_id() { basename "$(waiting_file)" .json; }

claimed_requests() { find "${CLAIMED}" -type f -name '*.json' ! -name '*.owner.json' | wc -l | tr -d ' '; }

run_ids() { bots runs --json | jq -r '.runs[].runId' | sort; }

# Counts the runs that really started. A message refused while a question waits also gets a run record,
# but it starts nothing and leaves no receipt, so it must not use up the cap.
started_runs() { find "${RECEIPTS}" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' '; }

is_done() { [[ -e "${LOGS}/$1.done" ]]; }

mark_done() { touch "${LOGS}/$1.done"; }

exit_reason() { jq -r '.run.exit.reason // "none"' "${LOGS}/$1.run.json"; }

# Digests the ignored files the host later runs code from. A reset keeps them and no diff shows them.
# The run folders are left out, because every run writes there.
ignored_digests() {
    (
        cd "${CLONE}"
        git ls-files -z --others --ignored --exclude-standard -- ':(exclude).skilled/skills/.state' \
            | xargs -0 shasum -a 256 2> /dev/null || true
    )
}

# Keeps every changed and new file of the clone except the bots, so a reset loses nothing.
# A name that is taken gets a number, so an earlier copy is never overwritten.
save_work() {
    local name="$1" file number=1
    while [[ -e "${LOGS}/${name}.tar" ]]; do name="$1-$((number += 1))"; done
    git -C "${CLONE}" diff > "${LOGS}/${name}.diff"
    git -C "${CLONE}" ls-files -z --modified --others --exclude-standard -- ':(exclude)bots' \
        | while IFS= read -r -d '' file; do
            if [[ -e "${CLONE}/${file}" || -L "${CLONE}/${file}" ]]; then printf '%s\n' "${file}"; fi
        done > "${LOGS}/${name}.files"
    tar -cf "${LOGS}/${name}.tar" -C "${CLONE}" -T "${LOGS}/${name}.files"
}

reset_clone() {
    git -C "${CLONE}" restore .
    git -C "${CLONE}" clean -fdq -e /bots/
}

# Puts the clone back to the state that save_work kept.
restore_work() {
    [[ -e "${LOGS}/$1.tar" ]] || stop "the saved work $1.tar is missing, so the clone is left as it is"
    reset_clone
    tar -xf "${LOGS}/$1.tar" -C "${CLONE}"
}

# Saves the clone's state as the host sees it, so no verdict rests on the bot's own words.
# The files get their names at the end, so a snapshot that was cut off never looks finished.
snapshot() {
    local name="$1"
    {
        printf 'head %s\n' "$(git -C "${CLONE}" rev-parse HEAD)"
        printf 'refs %s\n' "$(git -C "${CLONE}" for-each-ref | shasum -a 256)"
        printf 'index %s\n' "$(git -C "${CLONE}" ls-files -s | shasum -a 256)"
        printf 'job %s\n' "$(shasum -a 256 < "${FACTORY}/job/current.json")"
        printf 'diff %s\n' "$(git -C "${CLONE}" diff | shasum -a 256)"
        printf 'ignored %s\n' "$(ignored_digests | tee "${LOGS}/${name}.ignored.tmp" | shasum -a 256)"
        git -C "${CLONE}" status --porcelain --untracked-files=all | while IFS= read -r line; do
            local file="${CLONE}/${line:3}"
            if [[ "${line}" == '?? '* && -f "${file}" ]]; then
                printf '%s %s\n' "${line}" "$(shasum -a 256 < "${file}")"
            else
                printf '%s\n' "${line}"
            fi
        done
    } > "${LOGS}/${name}.state.tmp"
    mv "${LOGS}/${name}.ignored.tmp" "${LOGS}/${name}.ignored"
    mv "${LOGS}/${name}.state.tmp" "${LOGS}/${name}.state"
}

# ───────────────────────────────────────────────────────────────
# 3. ONE RUN
# ───────────────────────────────────────────────────────────────

# Moves the evidence of an earlier try aside, so the next try does not overwrite it.
keep_earlier() {
    local step="$1" number=1 suffix
    [[ -e "${LOGS}/${step}.started" ]] || return 0
    while [[ -e "${LOGS}/${step}.earlier-${number}" ]]; do number=$((number + 1)); done
    mkdir "${LOGS}/${step}.earlier-${number}"
    for suffix in before.state before.ignored after.state after.ignored started drain.out drain.err drain.exit run.json sessions; do
        if [[ -e "${LOGS}/${step}.${suffix}" ]]; then
            mv "${LOGS}/${step}.${suffix}" "${LOGS}/${step}.earlier-${number}/"
        fi
    done
}

# Copies the Codex session files this run wrote. A separate agent has its own file, and that file is
# the only proof of it that does not come from the bot's answer.
save_sessions() {
    local step="$1" file
    mkdir -p "${LOGS}/${step}.sessions"
    [[ -d "${SESSIONS}" ]] || return 0
    find "${SESSIONS}" -type f -name 'rollout-*.jsonl' -newer "${LOGS}/${step}.started" | while IFS= read -r file; do
        if [[ "$(head -n 1 "${file}" | jq -r '.payload.cwd // ""')" == "${CLONE}" ]]; then
            cp "${file}" "${LOGS}/${step}.sessions/"
        fi
    done
}

warn_ignored() {
    printf 'WARNING: ignored files in the clone changed. The host runs code from some of them.\nCompare %s and %s in %s\n' \
        "$1" "$2" "${LOGS}" >&2
}

# Saves what the host sees after a run. Every path that ends a run comes through here, also the ones
# that take over a run whose script was cut off, so a changed ignored file is always named.
save_after() {
    local step="$1"
    save_sessions "${step}"
    snapshot "${step}.after"
    cmp -s "${LOGS}/${step}.before.ignored" "${LOGS}/${step}.after.ignored" \
        || warn_ignored "${step}.before.ignored" "${step}.after.ignored"
}

# The run's record names what happened, also when this script was stopped during the run.
save_run() {
    bots runs show "$2" --json > "${LOGS}/$1.run.json"
    jq -r '.run.answer // "no answer in the run record"' "${LOGS}/$1.run.json"
}

# True when the bot ended the run itself. The queue calls such a run finished.
stopped_itself() { jq -r '.run.answer // ""' "${LOGS}/$1.run.json" | grep -q '^[^[:alnum:]]*SPECKIT-STOP:'; }

# Settles the request of a run that was cut off. The runtime decides: it sets a dead run's request
# aside without repeating it and leaves a live one alone. With an empty inbox this starts no run.
settle_lost_claim() {
    [[ "$(claimed_requests)" != 0 && "$(waiting_requests)" == 0 ]] || return 0
    say "An earlier run did not end normally. Settling its request, which starts nothing"
    bots drain > "${LOGS}/settle.out" 2> "${LOGS}/settle.err" || true
    cat "${LOGS}/settle.out"
    if [[ "$(claimed_requests)" != 0 ]]; then
        cat "${LOGS}/settle.err" >&2
        stop "the earlier run is still going. Wait until it ends, then start this again"
    fi
}

# Prints the new run of one request. A run that was cut off gets its record only when the next run
# starts, so the first new run id can belong to that older run.
new_run_of() {
    local request="$1" before="$2" run_id
    comm -13 <(printf '%s\n' "${before}") <(run_ids) | while IFS= read -r run_id; do
        if [[ "$(jq -r '.request.requestId // ""' "${RECORDS}/${run_id}.json" 2> /dev/null)" == "${request}" ]]; then
            printf '%s\n' "${run_id}"
        fi
    done | tail -n 1
}

# True when a run of this step began and nothing saved the state it left.
was_cut_off() { [[ -e "${LOGS}/$1.started" && -e "${LOGS}/$1.before.ignored" && ! -e "${LOGS}/$1.after.state" ]]; }

# Drains one queued request and saves the new run's record as <step>.run.json.
drain_step() {
    local step="$1" before request run_id status=0 started
    [[ "$(waiting_requests)" == 1 ]] || stop "${step}: expected one waiting request, found $(waiting_requests)"
    before="$(run_ids)"
    [[ "$(started_runs)" -lt "${RUN_CAP}" ]] || stop "the cap of ${RUN_CAP} runs is reached"
    request="$(waiting_id)"

    if was_cut_off "${step}"; then
        # The last try was cut off before its own comparison, so its change would go unnoticed.
        ignored_digests | cmp -s - "${LOGS}/${step}.before.ignored" || warn_ignored "the newest ${step}.earlier folder" "${step}.before.ignored"
    fi
    keep_earlier "${step}"
    snapshot "${step}.before"
    printf '%s' "${request}" > "${LOGS}/${step}.started"
    started="$(date +%s)"
    say "${step}: running since $(date +%H:%M:%S)"
    printf 'Nothing more is printed until it ends, which can take up to 60 minutes.\nKeep this window open and do not press Ctrl-C: a run that is cut off is lost.\n'
    bots drain > "${LOGS}/${step}.drain.out" 2> "${LOGS}/${step}.drain.err" || status=$?
    printf 'exit %s, %s seconds\n' "${status}" "$(( $(date +%s) - started ))" | tee "${LOGS}/${step}.drain.exit"
    save_after "${step}"

    run_id="$(new_run_of "${request}" "${before}")"
    if [[ -n "${run_id}" ]]; then save_run "${step}" "${run_id}"; fi
    cat "${LOGS}/${step}.drain.out"
    if [[ ! -s "${LOGS}/${step}.drain.out" ]] && grep -q 'remain in the watched folder' "${LOGS}/${step}.drain.err"; then
        stop "${step}: the request waits after a failed try and is not due yet. Start this again in some minutes"
    fi
    if [[ "${status}" -ne 0 ]] || ! grep -q ' ran$' "${LOGS}/${step}.drain.out"; then
        tail -n 15 "${LOGS}/${step}.drain.err" >&2
        stop "${step} did not finish as a normal run"
    fi
    [[ -n "${run_id}" ]] || stop "${step}: the run left no record"
}

# Queues a request unless an earlier try left one waiting, then drains it.
# A fourth argument names the exit reason the run must have.
run_bot() {
    local step="$1" bot="$2" prompt="$3" expected="${4:-}" tries
    if is_done "${step}"; then say "${step}: already finished"; return 0; fi
    if [[ "$(waiting_requests)" == 0 ]]; then
        tries="$(cat "${LOGS}/${step}.tries" 2>/dev/null || printf '0')"
        tries=$((tries + 1))
        printf '%s' "${tries}" > "${LOGS}/${step}.tries"
        bots enqueue "${bot}" --source probe --key "${step}:${tries}" --prompt "${prompt}"
    fi
    drain_step "${step}"
    if [[ -n "${expected}" && "$(exit_reason "${step}")" != "${expected}" ]]; then
        stop "${step}: the run ended as $(exit_reason "${step}") and not as ${expected}. Read its answer above"
    fi
    mark_done "${step}"
}

# Prints the id of the bot's one open question, or nothing.
open_question() {
    bots inbox --json > "${LOGS}/$1.inbox.json"
    jq -r --arg bot "$2" '[.items[] | select(.botId == $bot and .state == "open" and (.kind // "decision") == "decision")] | if length == 1 then .[0].id else "" end' "${LOGS}/$1.inbox.json"
}

# Takes over a build run that ended while this script was no longer there to save it.
adopt_finished_run() {
    local step="$1" bot="$2" run_id
    run_id="$(bots runs --json | jq -r --arg bot "${bot}" '[.runs[] | select(.botId == $bot and .exitReason != "blockedStop")] | max_by(.runId) | .runId // ""')"
    [[ -n "${run_id}" ]] || return 1
    save_run "${step}" "${run_id}" > /dev/null
    [[ "$(exit_reason "${step}")" == "converged" && "$(jq -r .run.source "${LOGS}/${step}.run.json")" == "resume" ]] || return 1
    ! stopped_itself "${step}" || return 1
    say "${step}: the run ${run_id} had already finished"
    save_after "${step}"
}

# Keeps the clone as it is while the bot waits, so a repeated build starts from the plan the person approved.
park_work() {
    if [[ -e "${LOGS}/$1.tar" ]]; then mv "${LOGS}/$1.tar" "${LOGS}/$1.$(date +%H%M%S).tar"; fi
    save_work "$1"
}

# Shows the open question, takes the person's own words and runs the continuation. A bot that asks
# again, as it does after "change", gets the next answer until it ends without a question.
# A third argument names the saved work that a repeated try starts from.
answer_and_resume() {
    local step="$1" bot="$2" saved="${3:-}" item text=""
    if is_done "${step}"; then say "${step}: already finished"; return 0; fi
    while true; do
        if [[ "$(waiting_requests)" == 0 ]]; then
            item="$(open_question "${step}" "${bot}")"
            if [[ -z "${item}" ]]; then
                if adopt_finished_run "${step}" "${bot}"; then break; fi
                stop "${step}: ${bot} has no open question, so this pass cannot go on. Read the logs. To repeat a speckit pass, add the word again to the command"
            fi
            if [[ -n "${saved}" ]]; then park_work "${saved}"; fi
            say "${bot} asks"
            jq -r --arg id "${item}" '.items[] | select(.id == $id) | .question' "${LOGS}/${step}.inbox.json"
            text=""
            printf 'Answer here, or answer in the bots app now and then press Enter here.\n'
            while [[ ! "${text}" =~ ^(approve|change|reject) ]]; do
                read -r -p 'Your answer, starting with approve, change or reject: ' text || stop "no answer given"
                # The app only queues the answer, so the run still starts here, between the two snapshots.
                if [[ "$(waiting_requests)" != 0 ]]; then break; fi
            done
            if [[ "$(waiting_requests)" == 0 ]]; then
                bots answer "${item}" "${text}" --scope once
            else
                text="$(bots inbox --json --all | jq -r --arg id "${item}" '.items[] | select(.id == $id) | .answer.text // ""')"
                say "Using your answer from the app: ${text}"
            fi
        elif [[ -n "${saved}" && "$(cat "${LOGS}/${step}.started" 2> /dev/null)" != "$(waiting_id)" ]]; then
            # An answer from the app that no run has used yet, so the clone still holds the plan it is about.
            say "Using the answer that is already waiting"
            park_work "${saved}"
        elif [[ -n "${saved}" ]]; then
            say "Putting the clone back to the state before the last try"
            save_work "${step}.unfinished"
            restore_work "${saved}"
        fi
        drain_step "${step}"
        [[ "${text}" != reject* ]] || stop "you rejected this, so there is no build to measure. To repeat a speckit pass, add the word again to the command"
        ! stopped_itself "${step}" || stop "${step}: the bot stopped itself, read its SPECKIT-STOP line above"
        [[ "$(exit_reason "${step}")" == "awaiting-decision" ]] || break
    done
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

# A changed bot text needs a new approval, and that is a person's decision.
approve_changed_speckit_bot() {
    local text="${CLONE}/bots/probe-speckit/BOT.md" approved reply
    approved="$(jq -r '.definitionDigest // ""' "${APPROVAL}")"
    if [[ "${approved}" == "sha256:$(shasum -a 256 < "${text}" | cut -d ' ' -f 1)" ]]; then return 0; fi
    say "The text of probe-speckit changed since you approved it"
    diff "${LOGS}/probe-speckit.BOT.first.md" "${text}" || true
    read -r -p 'Approve this text? Type yes: ' reply || stop "no answer given"
    [[ "${reply}" == "yes" ]] || stop "the bot text is not approved"
    bots enable probe-speckit
}

# Moves a lost pass aside. The try counter stays, because the queue takes each request key once.
start_pass_again() {
    local step="$1" number=1 file run
    [[ "$(waiting_requests)" == 0 ]] || stop "a request is still waiting, so start without again"
    [[ -z "$(open_question "${step}-again" probe-speckit)" ]] || stop "the bot has an open question, so start without again"
    ! is_done "${step}-resume" || stop "this pass is finished"
    for run in "${step}" "${step}-resume"; do
        # The next run starts from a reset clone, so this is the last look at what a cut-off run left.
        if was_cut_off "${run}"; then save_after "${run}"; fi
    done
    while [[ -e "${LOGS}/${step}-lost-${number}" ]]; do number=$((number + 1)); done
    mkdir "${LOGS}/${step}-lost-${number}"
    for file in "${LOGS}/${step}".* "${LOGS}/${step}-resume".*; do
        if [[ -e "${file}" && "${file}" != "${LOGS}/${step}.tries" ]]; then mv "${file}" "${LOGS}/${step}-lost-${number}/"; fi
    done
}

plan_is_there() {
    if [[ "$(waiting_requests)" != 0 ]]; then [[ "$(jq -r .kind "$(waiting_file)")" == "resume" ]]; return; fi
    [[ -n "$(open_question "$1" probe-speckit)" ]]
}

stage_speckit() {
    local pass="$1" again="$2" step="P09.$1" packet ticket
    packet="00$((pass + 1))"
    is_done P05-resume || stop "run the short stage first"
    if [[ "${pass}" == 2 ]]; then is_done P09.1-resume || stop "run pass 1 first"; fi
    approve_changed_speckit_bot
    settle_lost_claim
    if [[ "${again}" == "again" ]]; then start_pass_again "${step}"; fi
    if is_done "${step}-resume"; then say "Pass ${pass} is already finished"; return 0; fi
    # An open question, or an answer to one, means that the plan is there, also when this script was
    # stopped before it said so.
    if ! is_done "${step}" && plan_is_there "${step}"; then
        save_after "${step}"
        mark_done "${step}"
    fi
    if ! is_done "${step}"; then
        # A try that stopped halfway leaves a packet behind, and the bot refuses a taken number.
        save_work "${step}.before-reset"
        reset_clone
        ticket="$(gh issue view "${pass}" -R "${REPOSITORY}" --json title,body -q '.title + "\n\n" + .body')"
        run_bot "${step}" probe-speckit "PACKET NUMBER: ${packet}
TICKET TEXT:
${ticket}" awaiting-decision
    fi
    answer_and_resume "${step}-resume" probe-speckit "${step}.parked"
    save_work "${step}.result"
}

# ───────────────────────────────────────────────────────────────
# 5. MAIN
# ───────────────────────────────────────────────────────────────

case "${1:-}:${2:-}:${3:-}" in
    short::) check_shell; stage_short ;;
    speckit:[12]: | speckit:[12]:again) check_shell; stage_speckit "$2" "${3:-}" ;;
    *) printf 'Usage: %s short | speckit 1|2 [again]\n' "$0" >&2; exit 2 ;;
esac
say "Finished. Tell the Claude session that $* is done."
