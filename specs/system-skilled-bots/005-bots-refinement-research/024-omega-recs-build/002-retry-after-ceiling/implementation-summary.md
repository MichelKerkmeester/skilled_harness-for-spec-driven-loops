---
title: "Implementation Summary"
description: "What the retry-after ceiling built, the four files it touched, the checks that proved it and the limits it keeps."
trigger_phrases:
  - "retry after ceiling implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/002-retry-after-ceiling"
    last_updated_at: "2026-12-13T09:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the build and its verification"
    next_safe_action: "Hand the phase to the coordinator's merge gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-retry-after-ceiling"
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
| **Spec Folder** | 002-retry-after-ceiling |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Implemented |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A provider can no longer park a delivery queue entry, or the chat waiting behind it, for longer than one hour. A retryable send whose provider asks for a longer wait now ends `failed` with kind `retry-after-too-long` in the same drain, so it becomes an ordinary dead letter the operator resends or dismisses, and the next message of that chat goes at once instead of hours later.

### Phase 2: retry-after-ceiling

One exported constant, `RETRY_AFTER_CEILING_MS = 3_600_000`, sits beside `MAX_ATTEMPTS`, and one exported kind, `RETRY_AFTER_TOO_LONG_KIND`, sits beside the reconcile kinds. `drainQueue` now reads the asked wait once, before it picks a branch. Above the ceiling the retry branch is skipped and the existing `failed` branch runs with a ceiling error in place of the provider error, so the attempt count, the report's `failed` count, the `afterFailed` hook and the dead-letter listing are the code paths that already existed. The stored message names the refused wait in whole seconds and keeps neither the raw `retryAfterMs` nor any header value or URL.

The value is an operator default rather than a provider figure: one hour sits above the longest back-off row and above every wait a transport takes on its own. Changing it is one edit to one constant, and a test pins the number so that edit is deliberate.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts` | Modified | The ceiling constant, the kind constant and the asked-wait guard in the one retry branch of `drainQueue` |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue-retry-ceiling.vitest.ts` | Created | Eight cases on fake transports: an ask above the ceiling, an ask at and below it, the chat behind a failed head, the constant, the failed hook, the stored error, the fifth attempt with an uncertain send, and the resend |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` | Modified | The back-off promise now names the ceiling and the kind, and one troubleshooting row describes what the operator sees |
| `.skilled/skills/system-skilled-bots/runtime/tests/README.md` | Modified | One row for the new test file |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline came first: `tests/channel-queue.vitest.ts` printed `Tests 84 passed (84)` before any edit. The new test file was written next and run against the unchanged code, where it printed `Tests 8 failed (8)` with exit 1 for the reasons section 4 of `goal.md` records, so every case earns its place. The two constants and the guard then landed, followed by the two doc lines and the README row.

Order of the checks that proved it, all on a throwaway `HOME` and state root under `$TMPDIR`, with `fakeTransport` answering every send:

| Command | Result |
|---------|--------|
| `npx vitest run tests/channel-queue-retry-ceiling.vitest.ts` | `Tests 8 passed (8)`, exit 0 |
| `npx vitest run tests/channel-queue.vitest.ts` | `Tests 84 passed (84)`, equal to the baseline, exit 0 |
| `npx vitest run tests/channel-queue-retry-ceiling.vitest.ts tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts` | `Test Files 3 passed (3)`, `Tests 215 passed (215)`, 0 failed, exit 0 |
| `npx vitest run tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts` | `Test Files 2 passed (2)`, `Tests 207 passed (207)`, 0 failed, exit 0 |
| `npm --prefix $R run typecheck` | exit 0, no diagnostic |
| `rg -c 'retry-after-too-long' $S/skilled-bot-execution/references/messaging-channels.md` | 2, exit 0 |

No rollout step belongs to this phase on its own: the guard rides the next drain of a runtime that is already shipped, and an entry failed by the ceiling is a dead letter the previous code still reads and resends.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Fail the send above the ceiling instead of clamping the wait to it | A clamped retry would deliver the message hours late, after the conversation moved on, and nothing would tell the operator. A dead letter is visible, and the operator chooses whether the message is still worth sending |
| One hour, one constant, no config key | The longest back-off row is 600 s, the scheduled drain already caps its own back-off at 3,600 s, and the longest wait any transport takes alone is Discord's ten-minute guard. One hour fits above all three, and a per-channel key would carry a value with no measurement behind it |
| Read the asked wait above the branch chain rather than inside the retry branch | The uncertain (`sentBeforeError`) and pre-connect refusal branches keep their exact order and behavior, and the ceiling becomes one extra condition on one branch |
| Name the refused wait in whole seconds in the stored message | The operator needs to know what was refused to decide on a resend, while the raw `retryAfterMs` and any header value must stay out of the entry. Two rounded numbers are enough and leak nothing |
| Put every case in a new test file | `tests/channel-queue.vitest.ts` takes over three minutes and is being edited in flight by the Matrix merge. A separate file keeps that rebase small and the new behavior cheap to run |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run tests/channel-queue-retry-ceiling.vitest.ts` | PASS: `Tests 8 passed (8)`, 0 failed, exit 0, in 7.81 s |
| The same file against the unchanged code | FAIL as intended: `Tests 8 failed (8)`, exit 1, recorded in `goal.md` section 4 |
| `npx vitest run tests/channel-queue.vitest.ts` | PASS: `Tests 84 passed (84)`, equal to the pre-change baseline |
| `npx vitest run tests/channel-queue-retry-ceiling.vitest.ts tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts` | PASS: `Test Files 3 passed (3)`, `Tests 215 passed (215)`, 0 failed, exit 0 |
| `npx vitest run tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts` | PASS: `Test Files 2 passed (2)`, `Tests 207 passed (207)`, 0 failed, exit 0 |
| `npm --prefix $R run typecheck` | PASS: exit 0, no diagnostic |
| `rg -c 'retry-after-too-long' $S/skilled-bot-execution/references/messaging-channels.md` | PASS: 2 |
| `rg -c 'channel-queue-retry-ceiling.vitest.ts' $R/tests/README.md` | PASS: 1 |
| `git diff --numstat $L/channel-queue.ts` | PASS: 28 added, 3 removed, inside the 30 and 5 the plan allows |
| `git diff --name-only $L \| rg -v 'channel-queue.ts'` | PASS: nothing, so no adapter changed |
| `rg -n '3_600_000' $L/channel-queue.ts` | PASS: the added line is the ceiling alone. Two other matches, `TERMINAL_RETENTION_MS` and `RECONCILE_WINDOW_MS`, are unchanged at HEAD |
| `rg -n 'https://' $T/channel-queue-retry-ceiling.vitest.ts` | PASS: nothing, so no case names a host |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One hour is a judgment, not a provider figure.** No adapter cites a numeric maximum from its provider's documentation, so a provider that legitimately asks for longer has its send failed. Change `RETRY_AFTER_CEILING_MS` if your providers need more, and expect the pinned test to remind you that the change is deliberate.
2. **The ceiling measures only a numeric ask.** Every adapter reads an HTTP-date `Retry-After` as not a number and so as no ask at all, which means such a response is waited out on the back-off ladder and never reaches the ceiling. Fixing that is adapter work this phase deliberately leaves alone.
3. **A failed send is not retried automatically.** The operator resends it from `bots channel dead` or answers on the host. That is the price of never delivering hours late, and the troubleshooting row in `messaging-channels.md` names both commands.
<!-- /ANCHOR:limitations -->

---


