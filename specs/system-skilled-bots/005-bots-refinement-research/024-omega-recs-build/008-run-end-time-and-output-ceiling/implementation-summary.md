---
title: "Implementation Summary"
description: "Every bot run now learns its absolute end time in one prompt line, and a bot that sets max_output_mib ends output-capped at its ceiling instead of running on."
trigger_phrases:
  - "run end time and output ceiling implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/008-run-end-time-and-output-ceiling"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-run-end-time-and-output-ceiling"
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
| **Spec Folder** | 008-run-end-time-and-output-ceiling |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run is now told when it will be killed, and a bot can cap how much its child may write. The end line costs every run one prompt line and no configuration. The ceiling costs one opt-in key. A run that reaches its ceiling ends `output-capped` in class `budget` and its queued request is quarantined, so a bot that floods its log is fixed by its author rather than retried until it floods again.

### Phase 8: run-end-time-and-output-ceiling

Each run's prompt carries one line that starts `Your run ends at `, then the absolute time in ISO UTC, the bound in whole minutes and a pointer to `date -u`. The time is the prompt build time plus the bound the run enforces, so it is never later than the kill. The line asks the child to finish before then with what it has, its partial answer or one `[NEEDS-DECISION]` line. A resumed run has the parked line swapped by its prefix rather than added to, so a child never reads two end lines, and a prompt parked before this change gains one.

`max_output_mib` is a whole number from 1 to 1024. The control timer stats the run's stdout log about once a second and ends the group through the abort signal once the log reaches the ceiling. Only the size is ever read: the detail names bytes written and the ceiling, and no output text reaches a record, a log or a detail. The key is refused `max_output_mib-invalid` outside the range or for a value that is not a whole number, and `max_output_mib-unsupported` for the kinds that write nothing until they end, which are the kinds `stall_minutes` already refuses.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/dispatch.ts` | Modified | `RUN_END_PREFIX`, `runEndLine`, and the end block in `buildBotPrompt`, empty without an end time |
| `runtime/lib/runner.ts` | Modified | `endsAt` from the build time and bound, `placeRunEndLine` on a resumed prompt, the ceiling branch in the control timer, the reason in `DETAILED_EXITS`, `FAILED_RUN_REASONS` and the stopped list |
| `runtime/lib/run-record.ts` | Modified | The `OUTPUT_CAPPED` exit reason |
| `runtime/lib/definition.ts` | Modified | `max_output_mib` key, `maxOutputMib` field, its range constants and its two refusals |
| `runtime/lib/request-drain.ts` | Modified | `output-capped` joins `NO_RETRY_FAILURES` |
| `runtime/tests/dispatch.vitest.ts` | Modified | The end line present once, and absent for a null end time |
| `runtime/tests/runner.vitest.ts` | Modified | The stub child's receipt prompt carries one end line inside its bound |
| `runtime/tests/resume.vitest.ts` | Modified | A resumed prompt carries one current end line, with an old line or none |
| `runtime/tests/definition.vitest.ts` | Modified | The key kept in range, read absent as null, and its two refusals |
| `runtime/tests/run-control.vitest.ts` | Modified | The ceiling ends a run with no answer and no output text, leaves a run under it alone, quarantines the request, never trips on an empty log, and trips at exactly its ceiling but not one byte under |
| `runtime/tests/request-queue.vitest.ts` | Modified | The routing row that quarantines `output-capped` |
| `assets/bot-template.txt` | Modified | The commented `max_output_mib` key |
| `skilled-bot-creation/references/bot-definition.md` | Modified | The key, its range, its refusals, `output-capped` and the end line |
| `USER-GUIDE.md` | Modified | One paragraph on the end line and the ceiling |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The cases came first. Eleven of them were run against the code as it stood and ten failed for the reason each one names, while the null-end-time case passed by design because it pins the absent behaviour. Each failure is recorded in `goal.md` section 4. The implementation then landed task by task, each task's own filter printing 0 failed before the next one started.

Closure added two cases the checklist named and no case covered: a log that holds nothing never trips the ceiling, and a run trips at exactly its ceiling but not one byte under. Both sit in the same block, so the two live in `run-control.vitest.ts` and pass with the rest of that file.

The gates ran on the final tree, in this order. The targeted files and the typecheck ran first. The checklist greps ran next, over the diff and over the changed docs. The boundary cases landed last, after which the whole targeted set and the typecheck ran again so every number recorded here is from the final tree.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The end time is computed where the prompt is built, from the same bound the run enforces | A time taken from anywhere else could drift past the kill and would tell the child a bound it does not have |
| A resumed prompt swaps the line by its prefix instead of appending | A child that reads two end times cannot tell which one holds, and the swap keeps one line on every path |
| The ceiling is opt-in and off by default | Bots that write a long log today keep working, and the author who wants a cap chooses one number |
| The ceiling reads the log's size and nothing else | A size is enough to end the run, and reading the text would put child output into a record or a log |
| `output-capped` quarantines at once and counts toward the failure streak | A second run would write the same output again, and a bot that keeps hitting its own cap is its author's to fix, as a used-up budget is |
| The ceiling is checked after the stop request and the stuck judge | An operator's stop and a repeated tool error are nearer facts about why a run ended than its size |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage` over the six targeted files | PASS at 6 files and 273 tests, exit 0, up from the 260 baseline, so 13 new cases and none skipped |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | PASS, exit 0, run both before and after the closure cases landed |
| The end line, `dispatch.vitest.ts -t 'run end line'` | PASS at 2 passed and 42 skipped of 44, exit 0 |
| The end line in a live run, `runner.vitest.ts -t 'run end line'` | PASS at 1 passed and 93 skipped of 94, exit 0 |
| The end line on resume, `resume.vitest.ts -t 'run end line'` | PASS at 1 passed and 6 skipped of 7, exit 0 |
| `max_output_mib` parse and refusals, `definition.vitest.ts -t 'max_output_mib'` | PASS at 3 passed and 51 skipped of 54, exit 0 |
| The ceiling, `run-control.vitest.ts -t 'output ceiling'` | PASS at 5 passed and 7 skipped of 12, exit 0, the two closure cases included |
| The routing, `request-queue.vitest.ts` and `run-control.vitest.ts -t 'output-capped'` | PASS at 1 passed and 73 skipped of 74, exit 0 |
| No ceiling, `run-control.vitest.ts -t 'no ceiling'` | PASS at 1 passed and 11 skipped of 12, exit 0 |
| The whole `run-control.vitest.ts` file after the two cases were added | PASS at 12 passed of 12, exit 0 |
| Docs, `rg -c 'max_output_mib'` over the template, the reference and the guide | PASS at 1, 1 and 3, and the reference names `output-capped` |
| Labels, bypass flags and secrets in the diff | PASS, all three greps print nothing |
| Output text read in the ceiling path | PASS, the added lines hold no `readFileSync` of the stdout log, and the ceiling case finds no marker in the run record |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The ceiling is approximate by one poll.** A child that writes a burst inside one poll interval overshoots the ceiling by that burst, and the run ends at the next poll with the size it reached. The template, the reference and the guide all say so.
2. **The end line is a prompt line, not an enforcement.** A child that ignores it still ends at the kill. The line gives the child a chance to finish with what it has, and only the bound enforces anything.
3. **`output-capped` counts toward the failure streak.** A bot that reaches its own ceiling often enough is switched off by the streak, which is the intent, though an author who raised the ceiling once may meet it again sooner than expected.
4. **The builder did not run the full bots suite.** It ran at closeout. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0.
<!-- /ANCHOR:limitations -->

---
