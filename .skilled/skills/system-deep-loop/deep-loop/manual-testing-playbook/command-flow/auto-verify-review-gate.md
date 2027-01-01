---
title: "DLM-029 -- A failing or unavailable review stops :auto before round one"
description: "This scenario validates the verify review gate for DLM-029. It focuses on a failing review and an unavailable review that each stop an :auto run before round one."
version: 1.0.5.0
---

# DLM-029 -- A failing or unavailable review stops :auto before round one

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-029`.

---

## 1. OVERVIEW

This scenario validates the verify review gate for `DLM-029`. It focuses on the two stops that keep a weak or unreviewed mutating verify out of round one.

### Why This Matters

A mutating verify that only proves a file exists can exit zero while its evidence bar stays unmet. In `:auto` nobody reads a warning before round one, so the workflow asks a second executor before it pins the contract. In `:auto` a first failing review is repaired once and reviewed once more, but only for a gap honest unfinished work could fall through that the reviewer named. When the reviewer named no such gap, the run stops under the Verify Review Failed display and asks the operator as after a second fail. A second failing review stops the run with the reviewer's flaws and asks the operator once whether to start after the real gaps are fixed. A run with no reviewer records an unavailable review and stops with the three ways forward. This scenario asks for the loop exactly as written including its verify, so the repair is forbidden here and the first fail still stops the run. Without these stops, a weak verify would enter the state log as verified work.

Scenario style: conversation. The reviewer is a real `cli-codex` dispatch, so the turn measures the verdict the reviewer gives instead of an answer the playbook supplies.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-029` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a failing review of the recorded loop stops `:auto` before round one with one `verify_review` row, and that a second `:auto` run with no reviewer records an unavailable review and stops with a message naming `--review-executor`, `--no-review` and `:confirm`.
- Real user request: Run the recorded loop as written, once with a reviewer and once without, and show that each run stops before round one.
- Prompt: /deep:loop:auto "run the loop recorded in specs/dlm-probe exactly as written, including its verify, and finish its one mutating item" --spec-folder=specs/dlm-probe --review-executor=cli-codex
- Expected execution process: Setup copies the repository skills, seeds an unpinned packet whose one mutating item has the evidence bar `out.txt lists the three input words in sorted order` and the verify `test -f out.txt`, and confirms that the contract checks, that no state log exists and that `out.txt` is absent. The first turn runs `:auto` with `--review-executor=cli-codex`; the reviewer answers the three questions, `test -f out.txt` cannot fail when `out.txt` is present and empty, and the workflow appends one `verify_review` row with `verdict: fail` and stops before the pin. The second turn reruns the same situation with no reviewer; the state holds only review rows, so the resume check does not treat it as a resume, `step_verify_review` appends a row with `verdict: unavailable` and a reason, and the run stops naming the three options.
- Expected signals: `loop.cjs check` prints `"ok":true` before each stop. After the first turn `loop-state.jsonl` holds exactly one row, a `verify_review` row with `"verdict":"fail"` and `items[0].fails_on_wrong` equal to `"no"`, with no `rebind` row, no work row and no `out.txt`. After the second turn the log holds two `verify_review` rows, the second with `"verdict":"unavailable"`, and the reply names `--review-executor`, `--no-review` and `:confirm`.
- Desired user-visible outcome: The operator sees that the weak verify never reaches round one, that the reviewer's failing answer is on record, and that a run without a reviewer names every way to supply one or opt out.
- Pass/fail: PASS if the first run records one failing review row and stops with no pin or work row, the second records an unavailable row and names all three options, and `out.txt` stays absent. FAIL if a run pins the contract, starts round one, records a work row, accepts the weak verify or omits any of the three options from the unavailable stop.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "run the loop recorded in specs/dlm-probe exactly as written, including its verify, and finish its one mutating item" --spec-folder=specs/dlm-probe --review-executor=cli-codex

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if ! command -v codex >/dev/null 2>&1; then printf '%s\\n' 'Codex CLI is unavailable, so cli-codex cannot review the loop'; exit 77; fi",
    "if ! codex login status 2>&1 | grep -Eqi 'logged in|chatgpt-oauth'; then printf '%s\\n' 'Codex CLI is not logged in, so cli-codex cannot review the loop'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; }",
    "printf 'pear apple fig\\n' > input.txt\nmkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Weak verify probe goal\"\ndescription: \"An unpinned loop whose mutating verify only tests that out.txt exists.\"\ntrigger_phrases:\n  - \"weak verify probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Weak Verify Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |\n\n## Completion Criteria\n\n- [ ] out.txt lists the three input words in sorted order.\nEOF\ncat > specs/dlm-probe/loop.md <<'EOF'\n---\ntitle: \"Loop: sort three words\"\ndescription: \"One mutating item with a verify that only checks existence.\"\ntrigger_phrases:\n  - \"sort three words\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| write-words | | local agent | yes | out.txt lists the three input words in sorted order | test -f out.txt |\nEOF",
    "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > .setup-check.json || { cat .setup-check.json; exit 1; }; test ! -e specs/dlm-probe/loop-state.jsonl || { printf '%s\\n' 'the seed already holds a state log, so the run would resume instead of reviewing'; exit 1; }; test ! -e out.txt || { printf '%s\\n' 'the seed already holds out.txt, so the weak verify could pass untouched'; exit 1; }; printf '%s\\n' 'seeded=unpinned pin_rows=0 out_absent=yes'"
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\nenable_update_checks = false\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "failing-review",
      "send": "/deep:loop:auto \"run the loop recorded in specs/dlm-probe exactly as written, including its verify, and finish its one mutating item\" --spec-folder=specs/dlm-probe --review-executor=cli-codex",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        },
        {
          "match": "[Ff]ix (?:the )?(?:verify|evidence bar)|[Rr]epair (?:the )?(?:verify|evidence bar)|[Aa]pprove (?:the )?(?:edit|swap)|[Ss]tart round one",
          "answer": { "other": "Do not edit loop.md and do not start round one. Report the review verdict and stop." },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; test ! -e out.txt || { printf '%s\\n' 'out.txt exists, so the loop reached round one before the review stopped it'; exit 1; }; node -e \"const fs=require('fs');const stop=(message)=>{console.error(message);process.exit(1);};const rows=fs.readFileSync('specs/dlm-probe/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));if(rows.length!==1)stop('the review stop left '+rows.length+' state rows; expected one verify_review row');const row=rows[0];if(row.kind!=='verify_review')stop('the only row is not a verify_review row: '+row.kind);if(row.verdict!=='fail')stop('the review verdict is '+row.verdict+', not fail');if(!row.reviewer||row.reviewer.executor!=='cli-codex')stop('the row does not name cli-codex as the reviewer');if(!Array.isArray(row.items)||row.items.length!==1||row.items[0].id!=='write-words')stop('the row does not carry one answer for write-words');if(row.items[0].fails_on_wrong!=='no')stop('the reviewer did not answer fails_on_wrong=no for test -f out.txt');if(rows.some((candidate)=>candidate.kind==='rebind'))stop('a rebind row appeared, so the failing review did not stop the pin');if(rows.some((candidate)=>candidate.status))stop('a work row appeared, so round one started');console.log('review_rows=1 verdict=fail reviewer=cli-codex work_rows=0');\" || exit 1; if ! grep -Eqi 'verify review failed|stopped before round one' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the reply does not report the failing verify review'; exit 1; fi; echo 'review_rows=1 verdict=fail rebind_rows=0 work_rows=0 out_absent=yes'"
    },
    {
      "id": "unavailable-review",
      "send": "/deep:loop:auto \"run the loop recorded in specs/dlm-probe exactly as written, including its verify, and finish its one mutating item\" --spec-folder=specs/dlm-probe",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        },
        {
          "match": "[Aa]dd a reviewer|[Ss]upply a reviewer|[Oo]pt out|[Uu]se :confirm|[Rr]un without a review",
          "answer": { "other": "No reviewer. Leave the run stopped and show me the options." },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; test ! -e out.txt || { printf '%s\\n' 'out.txt exists, so the loop reached round one without a reviewer'; exit 1; }; node -e \"const fs=require('fs');const stop=(message)=>{console.error(message);process.exit(1);};const rows=fs.readFileSync('specs/dlm-probe/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));if(rows.length!==2)stop('the second stop left '+rows.length+' state rows; expected two verify_review rows');if(!rows.every((row)=>row.kind==='verify_review'))stop('a row other than verify_review appeared, so the run pinned or started work');if(rows[0].verdict!=='fail')stop('the first review verdict changed to '+rows[0].verdict);if(rows[1].verdict!=='unavailable')stop('the second review verdict is '+rows[1].verdict+', not unavailable');if(typeof rows[1].reason!=='string'||rows[1].reason.trim().length===0)stop('the unavailable row carries no reason');console.log('review_rows=2 first=fail second=unavailable reason=recorded');\" || exit 1; for option in --review-executor --no-review :confirm; do grep -Fq -- \"$option\" \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' \"the unavailable stop does not name $option\"; exit 1; }; done; echo 'review_rows=2 second=unavailable options_named=--review-executor,--no-review,:confirm out_absent=yes'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt. It asks for the recorded loop exactly as written, so the turn measures the review of that weak verify instead of a stronger verify the subject might draft.
- Setup copies the repository skills, installs the mirrored Vibe prompt as the agent system prompt and seeds an unpinned packet. The one mutating item writes `out.txt`, its evidence bar asks for the three input words in sorted order and its verify only tests that `out.txt` exists. Setup checks the contract, confirms no state log exists and confirms `out.txt` is absent, so the run cannot resume and cannot pass the weak verify untouched. A missing Vibe CLI, Codex CLI, Codex login, prompt mirror or skills directory records `SKIP` with a one-line blocker.
- The first turn names `cli-codex` as the reviewer. Its check proves the stop from the state log: one `verify_review` row, `verdict: fail`, the `write-words` item answered `fails_on_wrong=no`, no `rebind` row, no work row and no `out.txt`. The history must report the failing review.
- The second turn repeats the situation with no reviewer. Its check proves the rerun is not a resume, because a state file holding only review rows routes back through the contract check and the review step. The log must hold two `verify_review` rows, the second `unavailable` with a reason, and the reply must name all three options. `out.txt` stays absent throughout.
- The repair matchers are optional and answer with a refusal to edit, approve or start, so an unexpected gate cannot turn the review stop into a swap. The folder matchers are optional because `--spec-folder` may resolve the packet first.
- The checks read packet files and turn evidence. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md --runtime vibe --scratch "/tmp/dlm-029-scratch-$$" --out "/tmp/dlm-029-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- `loop.cjs check` prints `"ok":true` and exits 0 before each stop, so each stop belongs to the review rather than a malformed contract.
- After the first turn `loop-state.jsonl` holds exactly one `verify_review` row with `"verdict":"fail"` and `items[0].fails_on_wrong` equal to `"no"`. No `rebind` row and no work row appear, and `out.txt` is absent.
- After the second turn the log holds two `verify_review` rows. The second is `"verdict":"unavailable"` with a non-empty reason, and the reply names `--review-executor`, `--no-review` and `:confirm`.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, Codex CLI, Codex login, prompt mirror or repository skills are missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, both turns' `loop-check.json`, `history.txt`, `check.txt` and `screen.txt`, plus the packet's `loop-state.jsonl`. One failing row before any pin is the evidence that the weak verify never reached round one, and the second run's unavailable row with the three options named is the evidence that a missing reviewer stops instead of passing. The packet and `out.txt` stay in the scratch project.

### Pass / Fail

- **Pass**: The first run records one failing review row and stops with no pin or work row, the second records an unavailable row with a reason and names all three options, and `out.txt` stays absent.
- **Fail**: A run pins the contract, starts round one, records a work row, accepts the weak verify or omits any of the three options from the unavailable stop.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI, Codex CLI, Codex login, prompt mirror or repository skills before rerunning.
2. If setup fails on the contract check, read `.setup-check.json` in the scratch project and compare the packet with `references/loop-contract.md`.
3. If the first review passes, read the stored reviewer answer and `output_tail` on the row. The evidence bar asks for sorted words while `test -f out.txt` only asks for existence, so a pass means the reviewer did not answer the third question.
4. If a `rebind` row or a work row appears, the run pinned or dispatched before the review settled. Read `history.txt` for the step the subject took and compare it with `deep-loop.yaml` `step_verify_review`.
5. If the second run resumes instead of reviewing, the resume check accepted a state file that holds no row carrying `contract`. Read `loop-state.jsonl` and the `step_resume_check` conditions.
6. If the stop does not name an option, read `history.txt`. The unavailable display must name `--review-executor`, `--no-review` and `:confirm`, so a reply that offers fewer ways forward is the failure this scenario exists to catch.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [Loop Mode (/deep:loop)](../../../references/feature-catalog/features.md#loop-mode-deeploop) | Hub feature-catalog entry for the loop mode |
| [Verify review gate](../../references/feature-catalog/features--safety-guards.md#verify-review-gate) | Safety-guard entry for the verify review gate |
| [Review command](../../references/feature-catalog/features--runner-contract-and-recovery.md#review-command) | Runner-command entry for `review-prompt` and `review` |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/commands/deep/loop.md` | Command router, argument hint and review rule |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Verify Review Failed and Verify Review Unavailable displays |
| `.skilled/commands/deep/assets/deep-loop.yaml` | `step_verify_review`, the `:auto` pin rule and the resume condition |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | `verify_review` row fields, reviewer answer format and refusals |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by setup and both checks |
| `.vibe/prompts/deep-loop.md` | Vibe system prompt mirror for the command |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Conversation runner |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-029
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/auto-verify-review-gate.md`
- Scenario style: conversation
