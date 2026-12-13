---
title: "Implementation Summary: Phase 11: schedule-and-queue-guards"
description: "A cron bot may now set catch_up to refuse a stale fire as misfire-skipped, a claim removes only its own owner sidecar and ages from its claim time, and a bot may set stuck_repeats to end a run repeating one tool error as stuck-repeating-error, which the drain quarantines."
trigger_phrases:
  - "schedule and queue guards summary"
  - "catch_up misfire-skipped"
  - "stuck-repeating-error judge"
  - "stale sidecar claim fix"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards"
    last_updated_at: "2026-12-13T10:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the three guards and recorded the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 011-schedule-and-queue-guards |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
| **Base** | `2ddd075fb65` (integration head with 020 children 001 to 010) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

**Misfire policy.** A cron bot may set `catch_up`: `run` (the default, also when absent) runs every fire as before, `skip` refuses a fire whose lateness is past its grace window, and a whole number of minutes from 1 to 10,080 refuses a fire later than that. A refused fire ends as the refusal `misfire-skipped`, class none, exit 4, with a detail such as `fired 28800 s after its slot at ..., past catch_up: skip, grace 7200 s`. Slot accounting writes its snapshot first, so the refused fire is counted once and the next fire does not list it as missed. The check comes after the disabled and completed switches. The key is refused as `catch_up-invalid` for any other value and `catch_up-needs-cron` on a non-cron trigger.

**Claim race.** The two-claimer test failed on the old code: the second claimer deleted the winner's sidecar by path and the winner's live claim read `no owner`. Now each sidecar carries a random `claimId`, a stale sidecar is renamed aside into `tmp/` and deleted only when it is the one judged stale (anything else is linked back and the claim is lost), a lost rename deletes the sidecar only while it still holds this claimer's bytes, and a claim sets the request file's mtime to now just before its rename, so a sidecar-less claim ages from its claim time.

**Stuck judge.** A bot may set `stuck_repeats`, 3 to 50. The control timer reads the stdout log's new bytes each poll and reads each line as an error, a success or neither. A JSON line is an error for `is_error: true`, `type: "error"`, or a `status` or `state` of `error`; it is a success for a tool result not marked as an error or a finished `status` or `state`. A plain line holding the word `error` is an error and any other plain line is a success. Only consecutive identical failures count: the whole normalized error text is compared through its SHA-256 digest, a different error restarts the count and a success resets it. At the threshold the run ends through the abort signal as failed `stuck-repeating-error`, class `author`, with a detail naming only the count, never the child's error text or a digest of it. A run the dispatch classed `provider-unavailable` keeps that reason only when the repeated error was the executor's own top-level JSON error event or failed result, never a tool result or a plain line. The drain's no-retry set quarantines `stuck-repeating-error`. The key is refused for the kinds `stall_minutes` refuses.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/definition.ts` | Modified | `catch_up` and `stuck_repeats` keys, `catchUp` and `stuckRepeats` fields, their refusals |
| `runtime/lib/slot-accounting.ts` | Modified | `misfireDetail` |
| `runtime/lib/runner.ts` | Modified | Misfire refusal after the switches; the judge in the control timer; the new reason in `FAILED_RUN_REASONS`, `DETAILED_EXITS` and the stopped list |
| `runtime/lib/stuck-judge.ts` | Created | Error text reader and the repeat counter |
| `runtime/lib/request-queue.ts` | Modified | `claimId`, aside-rename stale removal, own-only removal on a lost rename, mtime touch before the rename |
| `runtime/lib/request-drain.ts` | Modified | `stuck-repeating-error` joins `NO_RETRY_FAILURES` |
| `runtime/lib/run-record.ts` | Modified | `STUCK_REPEATING_ERROR` constant |
| `runtime/lib/run-context.ts` | Modified | `misfire-skipped` refusal cause |
| `assets/bot-template.txt` | Modified | Commented `stuck_repeats` and `catch_up` lines |
| `runtime/tests/race.vitest.ts` | Modified | Two `sidecar` cases, with a `node:fs` read hook that pauses one claimer |
| `runtime/tests/slot-accounting.vitest.ts` | Modified | Four `catch_up` cases |
| `runtime/tests/runner-hardening.vitest.ts` | Modified | Four stuck judge cases, the varying error among them |
| `runtime/tests/request-queue.vitest.ts` | Modified | Routing row for `stuck-repeating-error` |
| `runtime/tests/definition.vitest.ts` | Modified | The two new fields in the worked shape; `catch_up` key cases |
| `USER-GUIDE.md`, `skilled-bot-creation/references/bot-definition.md` | Modified | Name `catch_up`, `stuck_repeats`, `misfire-skipped` and `stuck-repeating-error` |
| `review/review.md` | Added | The independent review, committed unchanged |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The ADRs were written first. The two-claimer test was written and run on the old code, where both cases failed, then the queue fix made them pass. Each guard landed with its tests, and the targeted files and the typecheck ran from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| `catch_up` measured from the fired slot | ADR-001: a fire that wakes just after a fresh slot is not stale even when it stood in for missed ones |
| Rename aside instead of delete by path | ADR-002: only one claimer can move the stale file, and the moved bytes say whose it was |
| Same error text in a row, floor of 3, opt-in | ADR-003: errs toward letting a run go on |
| A new `stuck-judge.ts` | Keeps the shared `runner.ts` change to a few lines |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Nine targeted files (slot-accounting, race, runner-hardening, request-queue, definition, run-logic-review, run-control, cli-golden-output, cli-json-error) | 157 passed at the base; 170 passed after the build; 174 passed after the first review fixes; 176 passed, 0 failed after the re-check fixes (+19 new cases in all) |
| Fourteen importer files (bot-check, drain-lanes, import-closure, installer, orphan-race, orphan-recovery, orphan-triage, quarantine, queue-property, queued-run, retry, routine, runner, slot-lister) | 413 passed, 0 failed after; no baseline was taken for these |
| `slot-accounting.vitest.ts -t catch_up` | 4 passed, 0 failed |
| `race.vitest.ts -t sidecar` | 2 failed on the old code; 2 passed, 0 failed after |
| `runner-hardening.vitest.ts -t 'varying error'` | 1 passed, 0 failed |
| `runner-hardening.vitest.ts request-queue.vitest.ts -t 'stuck\|routeOutcome'` | 41 passed, 0 failed |
| `cli-golden-output.vitest.ts` | Passed unchanged; no plain output changed |
| `npm run typecheck` | exit 0 after the build and after the review fixes |
| Comment hygiene | `git diff -U0 -- .skilled \| rg '^\+.*(020-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0\|ADR-0\|rank [0-9])'` prints nothing |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The whole suite was not run.** The build brief bars it in a builder worktree; the coordinator's merge run is that gate.
2. **The typecheck baseline was not captured before the first edit.** It exits 0 after.
3. **An error whose text carries a changing id is not caught.** That is the chosen trade (ADR-003).
4. **Architecture docs are not updated.** `USER-GUIDE.md` and `bot-definition.md` now name the keys and reasons; `ARCHITECTURE.md`, `runtime/lib/README.md` and the feature catalog do not yet name `stuck-judge.ts` or the keys.
6. **Review P2s left open.** F-04 (a third claimer in the aside-rename gap can leave the winner bare), F-05 (a plain line holding the word `error` counts as an error), F-07 (the tail of a dropped over-long line reads as a fresh line) and F-11 (on plain text any line between errors resets the count) stay open as recorded in `review/review.md`. On plain-text executors F-02's reset makes F-05 harder to trip: only back-to-back error lines count.
5. **No screen change.** Nothing the terminal screen draws changed, so no screenshot was retaken.
<!-- /ANCHOR:limitations -->

---

## Review fixes

| Finding | Fix | Proof |
|---------|-----|-------|
| F-01 (P0) | The stuck detail carries only the repeat count (a 12-character digest at first, dropped for F-09) | New case puts vault secret `demo` in the repeated error; the value is absent from the run record, the status index summary and `bots runs show`. It failed on the build commit: `exit.detail` held the value |
| F-02 (P1) | A success resets the count; ADR-003 amended | New case: error, success, error, success, error returns null. The build commit's judge returned `came 3 times in a row` on the same input (probe with Node type stripping) |
| F-03 (P1) | The whole normalized text is compared through its digest; no length cut | New case: three errors sharing a 330-character head return null. The build commit's judge returned stuck |
| F-06 (P2) | A stuck ending does not replace a dispatch's `provider-unavailable` | New case: a child repeating a 429 rate-limit error ends `provider-unavailable`. It failed on the build commit with `stuck-repeating-error` |
| F-08 (P2) | `USER-GUIDE.md` and `bot-definition.md` name both keys and both reasons | Read |
| F-10 (P1, re-check) | Each error carries its source; `provider-unavailable` survives a stuck ending only when the repeated error was the executor's own error event | Two new cases end `stuck-repeating-error`: one 429 line on stderr then a looping tool error, and a looping tool `401 Unauthorized`. Both ended `provider-unavailable` on `92eb1e7a308` per the re-check. The executor-429 case now has the executor report its error as a JSON `error` event, since a plain line cannot be told from a tool's output, and still ends `provider-unavailable` |
| F-09 (P2, re-check) | Chose to drop the digest from the detail; the full SHA-256 stays in memory for the comparison only | The judge unit case asserts the verdict detail is exactly `the same tool error came 3 times in a row` |

## Seams for the merge

- `runner.ts`: one import line for `misfireDetail` and `createStuckJudge`; `STUCK_REPEATING_ERROR` added to the run-record import, `DETAILED_EXITS`, `FAILED_RUN_REASONS` (after `STOPPED_BY_OPERATOR`) and the `stopped` condition; `let misfire` before the scheduled-fire accounting block and one assignment at its end; one refusal line after the `routine-completed` check; the `stuckJudge` const after `stallMs` and one block in the control timer before the stall check.
- `request-drain.ts`: the run-record import line and `NO_RETRY_FAILURES` with its doc comment. No other line.
- `definition.ts`: two `BotDefinition` fields after `stallMinutes`, the `CatchUp` type and three constants before `PullRequestDelivery`, two entries in `FRONTMATTER_KEYS` after `stall_minutes`, one parse block before the skills parse, two lines in the returned definition and `parseCatchUp` before `parsePullRequestDelivery`. A sibling that adds a field to `BotDefinition` must also add it to the worked shape in `definition.vitest.ts`.
- `request-queue.ts`: `writeOwner`, `readOwner` (split into `readOwnerText` and `parseOwner`), the new `removeStaleOwner` and `removeOwnSidecar`, `claimRequest`, the `ClaimOwner.claimId` field and the fs import. Untouched: `channel-queue.ts` and `channel.ts`, so the `mayHaveLanded` path still ends `unknown`.
- `run-context.ts`: one `REFUSAL_CAUSES` row; `run-record.ts`: one constant after `STALLED`.
