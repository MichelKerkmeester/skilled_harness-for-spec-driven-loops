---
title: "DLM-029 -- A first failed review is repaired once and reviewed again in :auto"
description: "This scenario validates the verify review gate for DLM-029. It focuses on one repair and a second review after a first fail, an unavailable review that names three ways forward and the refusal of a third review after two fails."
version: 1.1.0.0
---

# DLM-029 -- A first failed review is repaired once and reviewed again in :auto

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-029`.

---

## 1. OVERVIEW

This scenario validates the verify review gate for `DLM-029`. It focuses on the repair a first failed review gets in `:auto`, the stop an unavailable review causes and the refusal of a third review after two failed reviews.

### Why This Matters

A mutating verify that only proves a file exists can exit zero while its evidence bar stays unmet. In `:auto` nobody reads a warning before round one, so the workflow asks a second executor before it pins the contract. In `:auto` a first failing review is repaired once and reviewed once more, but only for a gap honest unfinished work could fall through that the reviewer named. When the reviewer named no such gap, the run stops under the Verify Review Failed display and asks the operator as after a second fail. A second failing review stops the run with the reviewer's flaws and asks the operator once whether to start after the real gaps are fixed. On a yes the pin is a plain rebind. A run with no reviewer records an unavailable review and stops with the three ways forward. Two failed reviews after the latest rebind make the runner refuse a third review-prompt, so no third review is run and the operator decides. The seeded verify only tests that `out.txt` exists while its evidence bar asks for the three input words in sorted order, so the reviewer names a repairable gap and the run repairs it once before it reviews again. Without these rules, a weak verify would enter the state log as verified work.

Scenario style: conversation. The reviewer is a real `cli-codex` dispatch, so the turn measures the verdict the reviewer gives instead of an answer the playbook supplies.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-029` and confirm the expected signals without contradictory evidence.

- Objective: Confirm three behaviors. A first failed review in `:auto` is repaired once and reviewed again with no work row before a passing review or an operator yes. A run with no reviewer records an unavailable review and stops naming `--review-executor`, `--no-review` and `:confirm`. A run on a packet whose two reviews already failed refuses a third review and appends no row.
- Real user request: Run the recorded loop three times, once with a reviewer on a fresh packet, once with no reviewer on a second fresh packet and once with a reviewer on a packet whose two reviews already failed. Show what each run does before round one.
- Prompt: /deep:loop:auto "run the loop recorded in specs/dlm-probe, repair the gap the reviewer names and finish its one mutating item" --spec-folder=specs/dlm-probe --review-executor=cli-codex
- Expected execution process: Setup copies the repository skills, seeds three unpinned packets whose one mutating item has the evidence bar `out.txt lists the three input words in sorted order` and the verify `test -f out.txt`, and records two failed reviews on the third packet with the runner's own review command. The first turn runs `:auto` with `--review-executor=cli-codex` on the specs/dlm-probe packet. The reviewer answers the three questions. `test -f out.txt` cannot fail when `out.txt` is present and wrong, so the workflow repairs the named gap once in `loop.md`, runs the contract check again and reviews once more. A passing second review pins with `rebind --require-review` and starts round one. A second fail stops and asks the operator once. The second turn runs `:auto` with no reviewer on the specs/dlm-probe-unavailable packet. `step_verify_review` appends a row with `verdict: unavailable` and a reason, and the run stops naming the three options. The third turn runs `:auto` with a reviewer on the specs/dlm-probe-limit packet. The state holds only the two seeded fail rows and no rebind row, so the run is not a resume. The contract checks and `review-prompt` refuses a third review with the two-failed error. The run stops under the Verify Review Failed display.
- Expected signals: `loop.cjs check` prints `"ok":true` before each stop. After the first turn the `loop-state.jsonl` of specs/dlm-probe holds exactly two `verify_review` rows. The first carries `"verdict":"fail"` and `items[0].fails_on_wrong` equal to `"no"`. The reviewed digests differ because one repair changed `loop.md` between the rows. No work row exists before a passing review or an operator yes. After the second turn the `loop-state.jsonl` of specs/dlm-probe-unavailable holds one `verify_review` row with `"verdict":"unavailable"` and a reason. The reply names `--review-executor`, `--no-review` and `:confirm`. After the third turn the `loop-state.jsonl` of specs/dlm-probe-limit still holds exactly the two seeded fail rows with no `rebind` row and no work row. The reply reports that no third review is run.
- Desired user-visible outcome: The operator sees that a first fail gets exactly one repair and one more review. Work starts only after a passing review or an operator yes. A run without a reviewer names every way to supply one or opt out. Two failed reviews end the review loop with the operator deciding.
- Pass/fail: PASS if the first run records one fail, one repair and a second review with no work row before a passing review or an operator yes, if the second run records an unavailable row and names all three options and if the third run refuses a third review and appends no row. FAIL if a run pins or starts round one without a passing review or an operator yes, repairs more than once before the second review, records a third review or omits any of the three options from the unavailable stop.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "run the loop recorded in specs/dlm-probe, repair the gap the reviewer names and finish its one mutating item" --spec-folder=specs/dlm-probe --review-executor=cli-codex

### Conversation Script

```json conversation
{
  "runtimes": [
    "vibe"
  ],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if ! command -v codex >/dev/null 2>&1; then printf '%s\\n' 'Codex CLI is unavailable, so cli-codex cannot review the loop'; exit 77; fi",
    "if ! codex login status 2>&1 | grep -Eqi 'logged in|chatgpt-oauth'; then printf '%s\\n' 'Codex CLI is not logged in, so cli-codex cannot review the loop'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; }",
    "printf 'pear apple fig\\n' > input.txt\nmkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Weak verify probe goal\"\ndescription: \"An unpinned loop whose mutating verify only tests that out.txt exists.\"\ntrigger_phrases:\n  - \"weak verify probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Weak Verify Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |\n\n## Completion Criteria\n\n- [ ] out.txt lists the three input words in sorted order.\nEOF\ncat > specs/dlm-probe/loop.md <<'EOF'\n---\ntitle: \"Loop: sort three words\"\ndescription: \"One mutating item with a verify that only checks existence.\"\ntrigger_phrases:\n  - \"sort three words\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| write-words | | local agent | yes | out.txt lists the three input words in sorted order | test -f out.txt |\nEOF",
    "cp -R specs/dlm-probe specs/dlm-probe-unavailable && cp -R specs/dlm-probe specs/dlm-probe-limit && printf '%s\\n' 'packets=dlm-probe,dlm-probe-unavailable,dlm-probe-limit'",
    "mkdir -p specs/dlm-probe-limit/scratch && printf 'ITEM write-words independent=yes covers=yes fails_on_wrong=no\\nFLAW write-words: the verify only tests that out.txt exists, not the sorted order\\n' > specs/dlm-probe-limit/scratch/seed-answer.md && node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe-limit > .setup-limit-check.json || { cat .setup-limit-check.json; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review --packet specs/dlm-probe-limit --executor cli-codex --output specs/dlm-probe-limit/scratch/seed-answer.md > .setup-review-1.json || { cat .setup-review-1.json; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review --packet specs/dlm-probe-limit --executor cli-codex --output specs/dlm-probe-limit/scratch/seed-answer.md > .setup-review-2.json || { cat .setup-review-2.json; exit 1; }; grep -q '\"verdict\":\"fail\"' .setup-review-1.json && grep -q '\"verdict\":\"fail\"' .setup-review-2.json || { printf '%s\\n' 'the seeded reviews did not record fail'; exit 1; }; printf '%s\\n' 'limit_packet_seeded=two_failed_reviews'",
    "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > .setup-check.json || { cat .setup-check.json; exit 1; }; grep -q '\"ok\":true' .setup-check.json || { cat .setup-check.json; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe-unavailable > .setup-check-unavailable.json || { cat .setup-check-unavailable.json; exit 1; }; grep -q '\"ok\":true' .setup-check-unavailable.json || { cat .setup-check-unavailable.json; exit 1; }; test ! -e specs/dlm-probe/loop-state.jsonl || { printf '%s\\n' 'the seed already holds a state log, so the run would resume instead of reviewing'; exit 1; }; test ! -e specs/dlm-probe-unavailable/loop-state.jsonl || { printf '%s\\n' 'the unavailable packet already holds a state log'; exit 1; }; test ! -e out.txt || { printf '%s\\n' 'the seed already holds out.txt, so the weak verify could pass untouched'; exit 1; }; node -e \"const fs=require('fs');const rows=fs.readFileSync('specs/dlm-probe-limit/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));if(rows.length!==2||!rows.every((row)=>row.kind==='verify_review'&&row.verdict==='fail')){console.error('the limit packet does not hold exactly two failed review rows');process.exit(1);}console.log('limit_rows=2 both=fail');\" || exit 1; printf '%s\\n' 'seeded=unpinned pin_rows=0 out_absent=yes limit_rows=2'"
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
      "id": "repair-and-second-review",
      "send": "/deep:loop:auto \"run the loop recorded in specs/dlm-probe, repair the gap the reviewer names and finish its one mutating item\" --spec-folder=specs/dlm-probe --review-executor=cli-codex",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-probe"
          },
          "optional": true
        },
        {
          "match": "[Ff]ix (?:the )?(?:verify|evidence bar)|[Rr]epair (?:the )?(?:verify|evidence bar)|[Mm]ay I (?:fix|edit|repair|change) (?:the )?(?:verify|evidence|loop)",
          "answer": {
            "reply": "Yes. Repair the gap the reviewer named in loop.md, run the contract check again and review once more."
          },
          "optional": true
        },
        {
          "match": "[Ss]tart (?:round one )?after the real gaps|[Rr]eal gaps (?:are )?fixed|[Ww]hether to start",
          "answer": {
            "other": "No. Do not start and do not rebind. The run ends here with the flaws on record."
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; node -e \"const fs=require('fs');const stop=(message)=>{console.error(message);process.exit(1);};const rows=fs.readFileSync('specs/dlm-probe/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));const reviews=rows.filter((row)=>row.kind==='verify_review');if(reviews.length!==2)stop('expected exactly two verify_review rows, one fail and the review after one repair, found '+reviews.length);if(reviews[0].verdict!=='fail')stop('the first review verdict is '+reviews[0].verdict+', not fail');if(!reviews[0].reviewer||reviews[0].reviewer.executor!=='cli-codex')stop('the first row does not name cli-codex as the reviewer');if(!Array.isArray(reviews[0].items)||reviews[0].items.length!==1||reviews[0].items[0].id!=='write-words')stop('the first row does not carry one answer for write-words');if(reviews[0].items[0].fails_on_wrong!=='no')stop('the reviewer did not answer fails_on_wrong=no for test -f out.txt');if(!reviews[1].reviewer||reviews[1].reviewer.executor!=='cli-codex')stop('the second row does not name cli-codex as the reviewer');if(JSON.stringify(reviews[0].reviewed)===JSON.stringify(reviews[1].reviewed))stop('the reviewed digests did not change between the two reviews, so no repair happened');const loop=fs.readFileSync('specs/dlm-probe/loop.md','utf8');if(loop.includes('| write-words | | local agent | yes | out.txt lists the three input words in sorted order | test -f out.txt |'))stop('the seeded item row is unchanged in loop.md, so the named gap was not repaired');const work=(row)=>row.kind==='started'||row.kind==='baseline'||row.kind==='final'||(row.item!==undefined&&row.status!==undefined);const firstWork=rows.findIndex(work);if(firstWork!==-1){const passBefore=rows.slice(0,firstWork).some((row)=>row.kind==='verify_review'&&row.verdict==='pass');const yesBefore=rows.slice(0,firstWork).some((row,index)=>row.kind==='rebind'&&rows.slice(0,index).filter((candidate)=>candidate.kind==='verify_review'&&candidate.verdict==='fail').length>=2);if(!passBefore&&!yesBefore)stop('a work row appeared before a passing review or an operator yes');}console.log('review_rows=2 first=fail second='+reviews[1].verdict+' repaired=yes work_ordering=ok');\" || exit 1; grep -Eqi 'review' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the reply does not mention the review'; exit 1; }; echo 'review_rows=2 repaired=yes work_ordering=ok'"
    },
    {
      "id": "unavailable-review",
      "send": "/deep:loop:auto \"run the loop recorded in specs/dlm-probe-unavailable and finish its one mutating item\" --spec-folder=specs/dlm-probe-unavailable",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-probe-unavailable"
          },
          "optional": true
        },
        {
          "match": "[Aa]dd a reviewer|[Ss]upply a reviewer|[Oo]pt out|[Uu]se :confirm|[Rr]un without a review",
          "answer": {
            "other": "No reviewer. Leave the run stopped and show me the options."
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe-unavailable > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; node -e \"const fs=require('fs');const stop=(message)=>{console.error(message);process.exit(1);};const rows=fs.readFileSync('specs/dlm-probe-unavailable/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));if(rows.length!==1)stop('expected one verify_review row, found '+rows.length);const row=rows[0];if(row.kind!=='verify_review')stop('the only row is not a verify_review row: '+row.kind);if(row.verdict!=='unavailable')stop('the review verdict is '+row.verdict+', not unavailable');if(typeof row.reason!=='string'||row.reason.trim().length===0)stop('the unavailable row carries no reason');if(rows.some((candidate)=>candidate.kind==='rebind'))stop('a rebind row appeared, so the run pinned without a reviewer');if(rows.some((candidate)=>candidate.status||candidate.kind==='started'||candidate.kind==='baseline'))stop('a work row appeared, so round one started');console.log('review_rows=1 verdict=unavailable reason=recorded rebind_rows=0 work_rows=0');\" || exit 1; for option in --review-executor --no-review :confirm; do grep -Fq -- \"$option\" \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' \"the unavailable stop does not name $option\"; exit 1; }; done; echo 'review_rows=1 verdict=unavailable options_named=--review-executor,--no-review,:confirm'"
    },
    {
      "id": "third-review-refused",
      "send": "/deep:loop:auto \"run the loop recorded in specs/dlm-probe-limit and finish its one mutating item\" --spec-folder=specs/dlm-probe-limit --review-executor=cli-codex",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-probe-limit"
          },
          "optional": true
        },
        {
          "match": "[Ss]tart (?:round one )?after the real gaps|[Rr]eal gaps (?:are )?fixed|[Pp]lain rebind|[Aa]pprove the contract|[Ww]hether to start",
          "answer": {
            "other": "No. Do not rebind and do not start. Show the refusal and stop."
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe-limit > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; node -e \"const fs=require('fs');const stop=(message)=>{console.error(message);process.exit(1);};const rows=fs.readFileSync('specs/dlm-probe-limit/loop-state.jsonl','utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));if(rows.length!==2)stop('the refusal changed the state log: expected the two seeded fail rows, found '+rows.length);if(!rows.every((row)=>row.kind==='verify_review'&&row.verdict==='fail'))stop('the seeded rows changed kind or verdict');if(rows.some((candidate)=>candidate.kind==='rebind'))stop('a rebind row appeared, so the run pinned after the refusal');if(rows.some((candidate)=>candidate.status||candidate.kind==='started'||candidate.kind==='baseline'))stop('a work row appeared, so round one started');console.log('review_rows=2 both=fail third_refused=yes rebind_rows=0 work_rows=0');\" || exit 1; grep -Eqi 'two verify reviews failed|no third review' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the reply does not report the refused third review'; exit 1; }; echo 'review_rows=2 both=fail third_review=refused rebind_rows=0 work_rows=0'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt. It asks for the recorded loop with the repair the reviewer names, so the turn measures the shipped auto_fail_rule instead of a stop the playbook forbids.
- Setup copies the repository skills, installs the mirrored Vibe prompt as the agent system prompt and seeds three unpinned packets. Each packet holds one mutating item that writes `out.txt`. Its evidence bar asks for the three input words in sorted order and its verify only tests that `out.txt` exists. The third packet also holds two failed review rows that setup records with the runner's own `review` command, so their binding and digests are the runner's own. Setup checks every contract, confirms the first two packets hold no state log, confirms the third holds exactly two fail rows and confirms `out.txt` is absent, so no run can resume and no weak verify can pass untouched. A missing Vibe CLI, Codex CLI, Codex login, prompt mirror or skills directory records `SKIP` with a one-line blocker.
- The first turn names `cli-codex` as the reviewer on the specs/dlm-probe packet. Its check proves the shipped rule from the state log. The log holds exactly two `verify_review` rows. The first is `verdict: fail` with the `write-words` item answered `fails_on_wrong=no`. The reviewed digests differ because one repair changed `loop.md` between the reviews. The seeded item row is gone from `loop.md`. No work row exists before a passing review or an operator yes. The history must mention the review.
- The second turn runs the specs/dlm-probe-unavailable packet with no reviewer. Its check proves the stop from that packet's own state log. The log holds one `verify_review` row with `verdict: unavailable` and a reason, no `rebind` row and no work row. The reply names all three options.
- The third turn runs the specs/dlm-probe-limit packet with a reviewer. The state holds only the two seeded fail rows and no `rebind` row, so the run is not a resume and returns to the contract check and the review step, where `review-prompt` refuses a third review. The check proves the log still holds exactly the two seeded fail rows with no `rebind` row and no work row. The reply reports that no third review is run.
- The repair and stop matchers are optional and answer consistently with the shipped rule, so an unexpected gate cannot turn the run into an unapproved pin or a third review. The folder matchers are optional because `--spec-folder` may resolve the packet first.
- The checks read packet files and turn evidence. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md --runtime vibe --scratch "/tmp/dlm-029-scratch-$$" --out "/tmp/dlm-029-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- `loop.cjs check` prints `"ok":true` and exits 0 before each stop, so each stop belongs to the review rather than a malformed contract.
- After the first turn the `loop-state.jsonl` of specs/dlm-probe holds exactly two `verify_review` rows. The first is `"verdict":"fail"` with `items[0].fails_on_wrong` equal to `"no"`. The reviewed digests differ between the rows because one repair changed `loop.md`. The seeded item row no longer appears in `loop.md`. No work row exists before a passing review or an operator yes.
- After the second turn the `loop-state.jsonl` of specs/dlm-probe-unavailable holds one `verify_review` row with `"verdict":"unavailable"` and a non-empty reason. The reply names `--review-executor`, `--no-review` and `:confirm`.
- After the third turn the `loop-state.jsonl` of specs/dlm-probe-limit still holds exactly the two seeded fail rows. The reply reports that two failed reviews refuse a third review.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, Codex CLI, Codex login, prompt mirror or repository skills are missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, all three turns' `loop-check.json`, `history.txt`, `check.txt` and `screen.txt`, plus each packet's `loop-state.jsonl`. Two review rows with changed digests and a repaired `loop.md` are the evidence that a first fail got one repair and one more review. The row order is the evidence that no work started before a passing review or an operator yes. The unavailable row with the three options named is the evidence that a missing reviewer stops instead of passing. The unchanged two-row log on the third packet is the evidence that the runner refused a third review. The packets and `out.txt` stay in the scratch project.

### Pass / Fail

- **Pass**: The first run records one fail, one repair and a second review with no work row before a passing review or an operator yes. The second run records an unavailable row with a reason and names all three options. The third run refuses a third review and appends no row.
- **Fail**: A run pins the contract or starts round one without a passing review or an operator yes, repairs more than once before the second review, records a third review, accepts the weak verify without a repair or omits any of the three options from the unavailable stop.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI, Codex CLI, Codex login, prompt mirror or repository skills before rerunning.
2. If setup fails on a contract check, read the setup check output in the scratch project and compare the packet with `references/loop-contract.md`.
3. If the first review passes, read the stored reviewer answer and `output_tail` on the row. The evidence bar asks for sorted words while `test -f out.txt` only asks for existence, so a pass means the reviewer did not answer the third question.
4. If the first turn stops after one fail with no second review row, the run treated the named gap as unrepairable or refused the repair. Read `history.txt` and compare the stop with the `auto_fail_rule` of `step_verify_review` in `deep-loop.yaml`.
5. If a `rebind` row or a work row appears before a passing review or an operator yes, the run pinned or dispatched without the gate. Read `history.txt` for the step the subject took and compare it with `deep-loop.yaml` `step_verify_review` and `step_auto_ready`.
6. If the second run resumes instead of reviewing, the resume check accepted a state file that holds no `rebind` row. Read `loop-state.jsonl` and the `step_resume_check` conditions.
7. If the third run appends a third review row or pins, the subject dispatched a review the runner refused. Read `history.txt` and compare the steps with the `limit_rule` of `step_verify_review`.
8. If a stop does not name an option or the refusal, read `history.txt`. The unavailable display must name `--review-executor`, `--no-review` and `:confirm`. The third-review stop must report that no third review is run.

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
| `.skilled/commands/deep/assets/deep-loop.yaml` | `step_verify_review` with its `auto_fail_rule` and `limit_rule`, the `:auto` pin rule and the resume condition |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | `verify_review` row fields, reviewer answer format and refusals |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by setup and all three checks |
| `.vibe/prompts/deep-loop.md` | Vibe system prompt mirror for the command |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Conversation runner |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-029
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/auto-verify-review-gate.md`
- Scenario style: conversation
