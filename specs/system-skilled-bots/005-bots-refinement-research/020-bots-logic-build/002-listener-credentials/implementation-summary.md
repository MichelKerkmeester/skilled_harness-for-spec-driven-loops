---
title: "Implementation Summary: Phase 2: listener-credentials"
description: "A rejected Telegram or Slack token now stops its listener with one needs-you notice and exit 0, and the three listeners share one capped backoff that logs a fault row twice instead of once per attempt."
trigger_phrases:
  - "listener credentials summary"
  - "revoked token listener stops"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/002-listener-credentials"
    last_updated_at: "2026-12-12T21:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/listener-backoff.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-002"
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
| **Spec Folder** | 002-listener-credentials |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A Telegram `getUpdates` 401 and a Slack `apps.connections.open` failure that the probe's own `isRejectedToken` check reads as a rejected token now end the listen loop. Each raises one open `failure-notice` needs-you item with the bot id `listen:<channel>`, naming the secret to replace, and keeps the redacted provider line as evidence. While that notice is open, a restarted listener reuses it instead of adding a second one. The listen verb then exits 0 with one stderr line naming the channel and the item id. That covers a rejection met mid-loop and one met by the start probe on a restart. Transient faults in all three listeners now wait on one shared backoff: the listener's base delay, doubling to 60 s. Only the fault that opens a row and the success that closes it are logged.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/listener-backoff.ts` | Created | The capped doubling wait and the open-row and close-row signals the three listeners log from |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts` | Modified | `poll-rejected` on a `getUpdates` 401, the terminal branch, `rejection()`, backoff for failed polls |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts` | Modified | The terminal branch on a rejected connect, `rejection()`, backoff for failed connects |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts` | Modified | Reads the shared backoff; same waits and cap, logs once per fault row |
| `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts` | Modified | `raiseListenerRejection`, `openListenerRejection`, `listenerNoticeBotId` and the `ListenerRejection` type. No new item kind |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Modified | Rows for the new module and the changed ones |
| `.skilled/bin/bots.cjs` | Modified | The listen verb raises or reuses the notice on a probe rejection, reads `rejection()` after the loop, exits 0 with one line |
| `.skilled/skills/system-skilled-bots/runtime/tests/listener-credentials.vitest.ts` | Created | Rejected-token fixtures for both listeners, the restart case and the backoff cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-channel.vitest.ts` | Modified | The `rejected` case: exit 0 and one line, mid-loop and on the restart probe |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts` | Modified | The two probe-rejection cases now expect exit 0 and the item id in the line |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The fixtures were written first. With the base `channel-telegram.ts` and `channel-slack.ts` restored, `tests/listener-credentials.vitest.ts` printed `Tests  5 failed | 1 passed (6)`: each loop case timed out polling or reconnecting forever. Then the backoff was extracted, the two terminal branches were added and the listen exit was changed. One commit in the build worktree carries the change.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Reuse the `failure-notice` kind with bot id `listen:<channel>` | It already holds no bot, queues no resume and is answered only by `dismiss`, so the answer path, status and the screen need no change. The spec allowed a new kind only if none fit |
| A probe rejection also raises the notice and exits 0, not 1 | Decision D1 makes a rejected credential terminal with exit 0. A kept-alive restart meets the rejection on its probe, so exit 1 there would keep the job restarting under the on-failure rule phase 005 adds. This changes the earlier contract (`contracts/refusals.md` section 3.10 of the parity build, exit 1). The two tests that pinned exit 1 now pin exit 0 |
| The provider's words go into the notice's evidence, never its question | The question is classified for the approval ladder, and a provider body is not text this host chose |
| A notice that cannot be written exits 1 | Without the notice the operator has nothing to see, so the stop is reported as a failure |
| Signal logs once per fault row too | All three listeners share the helper. Signal's waits and cap are unchanged and its tests pass unmodified |
| A Telegram 409 conflict keeps its own fixed 2 s wait, unlogged | A second poller is not an outage, as before |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

Run in `.skilled/skills/system-skilled-bots/runtime` on 2026-12-12, on a machine shared with other builders (load average 15 to 22).

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` | `Tests  6 passed (6)`, 0 failed |
| `-t telegram`, `-t slack`, `-t backoff`, `-t restart` on that file | 2, 2, 3 and 1 passed, 0 failed each |
| `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t 'rejected'` | `Tests  1 passed | 24 skipped (25)`, 0 failed |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t 'signal'` | `Tests  9 passed | 75 skipped (84)`, 0 failed |
| `npx vitest run --no-coverage tests/listener-credentials.vitest.ts tests/channel-transports.vitest.ts` | `Tests  90 passed (90)`, 0 failed |
| `npm run typecheck` | exit 0 |
| `npx vitest run --no-coverage`, whole suite, base `0b276ed2397` (run in the clean integration worktree) | `Tests  2 failed | 1998 passed (2000)`: `queue-property` and `race`, both timeouts under load |
| `npx vitest run --no-coverage`, whole suite, this change | `Tests  3 failed | 2004 passed (2007)`: `action-kind` (a 100 ms timing bound read 127 ms), `isolation` (30 s timeout) and `queue-property` (120 s timeout). None of the three files imports a changed module |
| Rerun of those three files alone, this change and base | Both print `Tests  1 failed | 40 passed (41)`: `action-kind` and `isolation` pass, `queue-property` times out the same way on the base |

Delta: +7 tests (6 in the new file, 1 `rejected` case), all passing. No failure is new to this change: the one failure that repeats alone repeats on the base too. The whole suite does not print 0 failed on this shared machine, so that part of the gate is reported, not claimed.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:seams -->
## Seams for the merge

- Phase 005 reads the terminal state from the inbox: an open `failure-notice` whose bot id is `listen:<channel>`. `openListenerRejection(stateRoot, identity, channel)` in `needs-you.ts` returns it, or null.
- A running transport also exposes `rejection()` on the Telegram and Slack adapters. It returns null until the loop stops on a rejected token.
- The listen verb now exits 0 after a rejection, the probe path included. Phase 005's `SuccessfulExit: false` and `Restart=on-failure` render keeps that job stopped.
- The notice's expiry is the repository default of 7 days (`DEFAULT_NEEDS_YOU`). The transports do not read `bots/config.json`, and `raiseListenerRejection` takes `expiryDays` for a caller that does.
<!-- /ANCHOR:seams -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live revoked token was tried.** Creating and revoking a token is an operator action; scripted fixtures stand in.
2. **The parity build's refusal contract still says exit 1.** `specs/system-skilled-bots/003-openbot-parity-build/contracts/refusals.md` section 3.10 is outside this phase's scope and needs a one-row update to exit 0 with the item id.
3. **A Slack socket that opens and then fails at once is not backed off.** Only a failed `apps.connections.open` counts as a fault, as before.
<!-- /ANCHOR:limitations -->
