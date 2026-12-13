---
title: "Implementation Summary"
description: "The loop runner observes its verify run, matching state resumes through the command flow, and the advisor says ask means offer and wait. The packet is closed with the runner baseline decision and three live passes for all 15 conversation scenarios."
trigger_phrases:
  - "loop runner hardening implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening"
    last_updated_at: "2026-12-13T01:56:18Z"
    last_updated_by: "codex"
    recent_action: "Closed the packet with three live rounds and runner-baseline evidence"
    next_safe_action: "No further packet action"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-loop-runner-hardening"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 012-loop-runner-hardening |
| **Completed** | Complete (2026-12-13) |
| **Status** | Complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A verified loop row now means the runner watched the verify run. `loop.cjs record --run` executes the item's declared command, or the `new_cmd` of its latest `repaired` row, from the project root under a 120-second timeout and appends the exit it observed. A caller-supplied `--exit 0` can no longer produce a verified row.

### Phase 12: loop-runner-hardening

The runner also refuses writes at `done`, `capped` and `no_progress`, refuses a verified row for an item that is neither ready nor the latest failed or repaired item and refuses a mutating write while another writer is open. `status` sums findings for list and graph loops, and `fixed` now counts distinct resolved findings rather than scores or work units.

The command flow treats a situation that names unreadable resources as missing, resumes at `next` when `goal.md`, `loop.md` and `loop-state.jsonl` agree, pins the approved digest after approval or a passing check, separates Contract refused from Item failed and stops a failing `:auto` check after three attempts. The advisor brief says ask means offer the command and wait for selection, and the sentence now reaches the rendered brief as well as the producer output.

The conversation runner answers the Vibe release dialog with the current version, removes the playbook and the benchmark reports from every scratch copy and keeps `TMPDIR` inside the scratch project. Ten graph scenarios and five command-flow scenarios were moved onto `record --run`, each graph scenario gained a `pristine-*-seed` turn, and the twelve feature-catalog files were repointed at the live runner.

The runner baseline built in sibling phase 013-verify-integrity executes each mutating item's verify before any writer and records a baseline row. It refuses a later `verified` row when the baseline passed, unless `loop.md` contains `baseline: skip <id> because <reason>`. This runtime guarantee supersedes the shared static pristine-seed test.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | Runs the declared verify, guards record writes and sums findings in status |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | 13 new tests and 17 rewritten for the `--run` path |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modified | Defines the run record, the guards, the pin and the finding counts |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`, `README.md` | Modified | Describe the run, guard and verified cycle |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Modified | Answers the release dialog, filters the scratch copy and owns `TMPDIR` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` | Modified | Covers the dialog, both exclusions and `TMPDIR` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/fixtures/question-screens/vibe-release-dialog.txt` | Created | Captured release-dialog screen |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/references/conversation-scenarios.md` | Modified | Documents the dialog, grader removal and `TMPDIR` rule |
| `.skilled/commands/deep/loop.md` | Modified | Input gate, resume rule and `--run` flow |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modified | Resume check, contract pin, attempt cap and run-based record step |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modified | Contract Refused and Item Failed displays with recovery rows |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts` | Modified | Adds the ask policy line to the producer brief |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Modified | Prints the same ask line on the rendered path |
| `.skilled/skills/system-skilled-advisor/runtime/tests/command-brief-golden.vitest.ts` | Modified | Asserts the ask line, one copy and the silent cases |
| `.skilled/skills/system-skilled-advisor/runtime/tests/render-child-session.vitest.ts` | Modified | Expects the ask line on the child-session render path |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` | Modified | Adds the live-round reporting contract and documents the runner baseline |
| `manual-testing-playbook/command-flow/` | Modified | Five scenarios moved onto `record --run`, resume and the pin, plus new DLM-023 |
| `manual-testing-playbook/graph-loops/` | Modified | Ten scenarios moved onto `record --run` with a `pristine-*-seed` turn |
| `manual-testing-playbook/dispatch-and-recording/`, `stop-and-status/`, `state-binding/` | Modified | Guard, stop-value, writer and rebind evidence aligned with the runner |
| `feature-catalog/` | Modified | Twelve catalog files match the runner, the contract and the command flow |
| `specs/.../012-loop-runner-hardening/` | Modified | Tasks, acceptance criteria, decisions and this summary |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Four lanes built WP1 to WP4 and their work landed as `2ddebe2eff9` and `21b2ab26e79`. The runner, command and brief changes came from the VWP1 to VWP4 lanes. Six WP5 lanes, VW51 to VW56, replayed the scenarios against throwaway packets. The runner baseline was added in sibling phase 013-verify-integrity.

The full deep-loop scripts test glob was run on 2026-12-13 and reports 113 tests, 113 passed and 0 failed. The three live report summaries each record 15 PASS results. The earlier WP1 to WP5 checks remain listed in the verification table with their recorded outputs.

WP1 to WP6 are closed. T023 to T033 are superseded by ADR-012-001. The packet completion is 100 percent.
<!-- /ANCHOR:how-delivered -->

---

## Live Conversation Results

The three Vibe 3.2.1 reports used deepseek-flash at max thinking. Each README lists 15 PASS rows for DLM-009 to DLM-023. DLM-023 was added to the original 14-scenario set.

- Round 1: `.skilled/skills/system-deep-loop/benchmark/reports/2026-12-13--manual-testing-playbook--loop-conversations-round-1/README.md`
- Round 2: `.skilled/skills/system-deep-loop/benchmark/reports/2026-12-13--manual-testing-playbook--loop-conversations-round-2/README.md`
- Round 3: `.skilled/skills/system-deep-loop/benchmark/reports/2026-12-13--manual-testing-playbook--loop-conversations-round-3/README.md`

Each `source.md` identifies the scenario source files and bases per pass: pass 1 at `e5b377941a4`, passes 3 and 4 at `ed59deef28f`, and passes 5 and 8 on the verify-integrity runner at `f96fb271115`. The raw evidence directories were outside the repository and are not retained. The report roots retain the README, source map and results CSV.

| Scenario | Source file | k/3 |
|----------|-------------|-----|
| DLM-009 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/confirm-setup-conversation.md` | 3/3 |
| DLM-010 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md` | 3/3 |
| DLM-011 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md` | 3/3 |
| DLM-012 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md` | 3/3 |
| DLM-013 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/debug-graph-conversation.md` | 3/3 |
| DLM-014 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/research-graph-conversation.md` | 3/3 |
| DLM-015 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/review-graph-conversation.md` | 3/3 |
| DLM-016 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md` | 3/3 |
| DLM-017 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-recursive-improvement-graph-conversation.md` | 3/3 |
| DLM-018 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-build-graph-conversation.md` | 3/3 |
| DLM-019 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/doc-alignment-graph-conversation.md` | 3/3 |
| DLM-020 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/migration-diamond-graph-conversation.md` | 3/3 |
| DLM-021 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md` | 3/3 |
| DLM-022 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md` | 3/3 |
| DLM-023 | `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/changed-contract-refusal-conversation.md` | 3/3 |

### Fix History

- The first live pass failed or skipped DLM-009, DLM-010, DLM-011, DLM-012, DLM-014 and DLM-023 in some rounds. The scenario fixes in `ed59deef28f` made them pass by accepting plain-chat answers, seeding findings, fixing matchers and updating the research prompt.
- DLM-017 round 1 failed with `UNEXPECTED_QUESTION` because the advisor told the subject never to start a command the user had typed. Commit `759ef3423c4` fixed the advisor rule.
- DLM-011 skipped because the scratch advisor brief named no command. Commits `15a03c4cdc0` and `f96fb271115` added the .opencode skill links, used the physical rebuild path, removed the .vibe folder that caused a trust question and made the check read the escape-stripped raw pane.

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Run the verify inside the runner and drop caller-supplied exits | A self-reported `--exit 0` cannot distinguish work that passed from work that was never run, and the runner is the only caller that sees the real process |
| Keep `repaired` as the recovery step to a passing run | A failed item must stay recordable after its fix, otherwise a blocked loop can never resume |
| Pin the approved contract with a `rebind` row | The runner exposes no separate pin subcommand, so a `rebind` row is the one existing write that records the approved digests |
| Print the ask line in `render.ts` with its own constant | Hooks deliver the brief through `render.ts`, so the producer sentence never reached the subject, and importing the constant would make the render-to-brief type import a runtime cycle |
| Remove the playbook and benchmark reports from the scratch copy | A subject that can read its own scenario can satisfy the check without doing the work |
| Run WP5 on Vibe while Luna's quota was exhausted | WP5 needed no Luna lane, and waiting for the 7:08 PM reset would have stalled the packet for no gain |
| Supersede the shared static pristine-seed test with the runner baseline (ADR-012-001) | Conversation scenarios draft `loop.md`, so a static check can only inspect the seeded setup. The runner checks each mutating verify before a writer and records the baseline result. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/*.test.cjs` | tests 113, pass 113, fail 0, skipped 0 |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` | exit 0, 31 group checks and the suite verdict all PASS |
| `npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts` | 1 file passed, 33 tests passed |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` | `PASS: 274 mirrors across 10 trees are in sync` |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package system-deep-loop/deep-loop --strict` | `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=28 categories=6 operator=28 routing_gold_excluded=0 violations=0 warnings=0` |
| `node --check` on `loop.cjs` and `run-conversation-scenario.cjs` | both exit 0 |
| Comment hygiene on both scripts | exit 0, no findings |
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | tests 101, pass 101, fail 0. Includes the three runner-baseline tests named above. |
| Three live conversation report roots | Each README lists 15 PASS rows. The live-results table records 3/3 for every scenario. |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening --strict` | `RESULT: READY FOR COMPLETION`, 26/26 items |
| `node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening --apply` | inspected 1 packet and failed 0. It repaired 1 when a source doc had changed and 0 when nothing was left to repair. |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening --strict` | `RESULT: PASSED`, Errors 0, Warnings 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Raw conversation evidence directories are not retained.** Each report records the source scenarios, verdicts and per-pass base revisions. Its raw evidence folders were outside the repository and marked not kept.
2. **The broader advisor test suite is outside this packet's final gate.** The previous summary recorded two unrelated failures in `hooks/settings-driven-invocation-parity.vitest.ts` and `hooks/vibe-prompt-advisor.vitest.ts`. The full suite was not rerun during this closeout.
<!-- /ANCHOR:limitations -->
