---
title: "Feature Specification: Phase 2: retry-after-ceiling"
description: "The channel delivery queue waits as long as a provider asks before it retries a send, with no upper bound, so one huge Retry-After parks an entry and every later message of its chat. This phase adds one named ceiling: a retryable send whose asked wait is above it ends failed as a dead letter instead of waiting."
trigger_phrases:
  - "retry after ceiling"
  - "phase 2 retry after ceiling"
  - "retry-after ceiling channel queue"
  - "retry after too long dead letter"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: retry-after-ceiling

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 12 |
| **Predecessor** | 001-pr-pushed-status-line |
| **Successor** | 003-memory-proposal-sightings |
| **Handoff Criteria** | With a fake transport, a retryable send that asks for a wait above `RETRY_AFTER_CEILING_MS` ends `failed` with kind `retry-after-too-long` and shows in the dead-letter list, a wait at or below the ceiling is honoured as today, and the next message of the same chat is no longer held |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Omega recommendations build. It builds Omega research rank 5 (section 2.5): a ceiling on the retry wait a messaging provider asks for. Effort S, risk Low.

**Scope Boundary**: One ceiling constant and one failure kind in the channel delivery queue's drain, plus one new test file and two doc lines. The kept-dead-letters half of the original idea is already built (research section 3, `dismissedAt` and `resentAs` at `runtime/lib/channel-queue.ts:153-156`) and is not re-planned here.

**Dependencies**:
- None. The phase starts at once.
- The in-flight Matrix and email channel merges edit `channel-queue.ts` and `messaging-channels.md`, so the change stays inside the one seam named in section 3.

**Deliverables**:
- `RETRY_AFTER_CEILING_MS`, one exported constant beside `MAX_ATTEMPTS` in `channel-queue.ts`
- `RETRY_AFTER_TOO_LONG_KIND`, one exported error kind, and the drain branch that uses both
- `tests/channel-queue-retry-ceiling.vitest.ts`, a new test file on fakes only
- One sentence and one troubleshooting row in `messaging-channels.md`, and one row in `tests/README.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When a send fails with a retryable error, the drain schedules the next attempt at `Math.max(BACKOFF_MS[entry.attempts], retryAfterMs)` (`runtime/lib/channel-queue.ts:1524-1528`). The asked wait is read from the error with no upper bound (`runtime/lib/channel-queue.ts:1525-1526`), so a provider that asks for a day parks the entry for a day. The drain also keeps a chat in order, so every later message of that chat waits behind the parked head (`skilled-bot-execution/references/messaging-channels.md:78`). The reference page even promises that a chat waits at most the back-off ladder of 5, 25, 120 and 600 s (`messaging-channels.md:80`), which a large asked wait breaks today.

Eight adapters feed an asked wait into the queue: Telegram from the body `retry_after` or the header (`runtime/lib/channel-telegram.ts:382-389`), Slack from the header (`runtime/lib/channel-slack.ts:461-465`), Discord from the body `retry_after` or the header (`runtime/lib/channel-discord.ts:505-510`) and from its own invalid-request guard (`runtime/lib/channel-discord.ts:1434-1443`), WhatsApp from the header (`runtime/lib/channel-whatsapp.ts:987-989`), Teams from the header (`runtime/lib/channel-teams.ts:1199-1201`), Twilio SMS from the header (`runtime/lib/channel-sms.ts:772-774`), ntfy from the header (`runtime/lib/channel-ntfy.ts:646-648`) and Web Push from the header (`runtime/lib/channel-webpush.ts:660-662`). The Matrix adapter in flight reads `retry_after_ms` the same way.

**Omega reference.** Omega caps its send-retry wait at `SEND_RETRY_MAX_WAIT_MS = 60_000` (`packages/gateway/src/send-retry.ts:15`), and its `maxAskedMs` option (`:25`) returns a failure when the asked wait is too long. The research keeps the fail-when-too-long shape and drops the 60 s value, because Omega's ceiling bounds an in-process sleep while bots' queue is durable and can wait hours (research section 2.5 and the eliminated list).

### Purpose
A provider can no longer park a queue entry, or the chat behind it, for longer than one named ceiling: above it the send ends as a dead letter the operator can see, resend or dismiss.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'Math.max\(BACKOFF_MS' .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts
1528:          entry.nextAttemptAt = new Date(now.getTime() + Math.max(BACKOFF_MS[entry.attempts], retryAfterMs)).toISOString();
$ rg -n -i 'retry_after_ceiling|RETRY_AFTER_CEILING|retry-after-too-long' .skilled/skills/system-skilled-bots/runtime/lib
(no output, exit 1)
```
Read at HEAD `3dde91c9091`. No test was run for this plan.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `RETRY_AFTER_CEILING_MS = 3_600_000` (one hour) as one exported constant beside `MAX_ATTEMPTS` (`runtime/lib/channel-queue.ts:50`), with a doc comment that says the value is an operator default and why.
- Add `RETRY_AFTER_TOO_LONG_KIND = 'retry-after-too-long'` beside the other dead-letter kinds (`runtime/lib/channel-queue.ts:1807-1813`).
- Change the one retry branch in `drainQueue` (`runtime/lib/channel-queue.ts:1524-1531`): read the asked wait before the branch, skip the retry when it is above the ceiling, and in the existing `failed` branch store the ceiling error in place of the provider error. No other line of the drain moves.
- Add a new test file, `runtime/tests/channel-queue-retry-ceiling.vitest.ts`, so the busy `channel-queue.vitest.ts` is not touched.
- Correct the back-off promise at `messaging-channels.md:80` in one sentence and add one troubleshooting row for the new kind, and add one row for the new test file in `runtime/tests/README.md`.

### Out of Scope
- Kept dead letters, `dismissedAt` and `resentAs` - already built (research section 3, `runtime/lib/channel-queue.ts:153-156`).
- Changing any adapter's parsing of `Retry-After`, including the HTTP-date form, which every adapter reads as not-a-number today - the ceiling acts at the one queue seam, so no adapter file changes.
- A per-channel or per-bot ceiling, or a config key - one constant is enough until a provider needs another value.
- The ClickUp poller's own 60 s cap (`runtime/lib/event-poll-clickup.ts:48`) - it bounds an in-process wait, not the queue.
- The pre-connect refusal path (`DRAIN_REFUSALS`, `runtime/lib/channel-queue.ts:1514-1523`) and the `unknown` path - neither reads the asked wait.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts | Modify | Two exported constants, and the asked-wait check inside the one retry branch of `drainQueue` |
| .skilled/skills/system-skilled-bots/runtime/tests/channel-queue-retry-ceiling.vitest.ts | Create | Over, at and under the ceiling, chat order, the hook, the stored error and the resend |
| .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md | Modify | One sentence at the back-off promise and one troubleshooting row |
| .skilled/skills/system-skilled-bots/runtime/tests/README.md | Modify | One row for the new test file |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A send that fails retryable, not `sentBeforeError`, with `retryAfterMs` of `RETRY_AFTER_CEILING_MS + 1` ends the entry `failed` in the same pass, with `nextAttemptAt` null, `error.kind` equal to `retry-after-too-long`, the drain report's `failed` count raised by one, and the entry listed by `listDeadLetters`. |
| REQ-002 | A send whose asked wait equals `RETRY_AFTER_CEILING_MS` stays `queued` with `nextAttemptAt` exactly `now + RETRY_AFTER_CEILING_MS`, and a 9,000 ms wait still schedules `now + 9000` as the existing ladder test pins. |
| REQ-003 | With two entries for the same chat, when the first is failed by the ceiling, the second is sent by a drain at the same instant instead of carrying the note `waits for <key> in its chat`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `RETRY_AFTER_CEILING_MS` is exported from `channel-queue.ts`, equals `3_600_000`, and is the only ceiling value the drain reads. A test pins the value, so a change to it is a deliberate edit. |
| REQ-005 | When the failed entry carries an item id, the drain's `afterFailed` hook runs once for it, as it does for every other failed entry. |
| REQ-006 | The stored error keeps exactly the five fields `kind`, `message`, `unsupported`, `retryable` and `sentBeforeError`, with `retryable` false and `sentBeforeError` false, and the message reads `<provider kind>: <provider message> (the provider asked to wait <n> s, above the 3600 s ceiling)` with `<n>` the asked wait in whole seconds rounded up, so no `retryAfterMs` and no header value is stored. |
| REQ-007 | `resendDeadLetter` accepts an entry failed by the ceiling and queues a fresh entry, so the operator's normal dead-letter path covers it. |
| REQ-008 | `messaging-channels.md` states the ceiling and the `retry-after-too-long` kind in the back-off paragraph and in one troubleshooting row, and `runtime/tests/README.md` lists the new test file. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts)` reports 0 failed, and the same file run against the code before the change reports every one of its cases failed, because the over-ceiling entry stays queued there and the two constants do not exist.
- **SC-002**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/channel-queue.vitest.ts)` still reports 0 failed, so the ladder and the 9,000 ms case are unchanged.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Matrix merge (worktree `711-r021-013`) and the email merge (worktree `720-r021-010`) both edit `channel-queue.ts` or `messaging-channels.md` | A wide edit here conflicts with them | Touch only the constant block near `MAX_ATTEMPTS`, the dead-letter kind block and the one retry branch, put every test in a new file, and rebase onto whichever merges first |
| Risk | One hour is too short for a provider that legitimately asks for longer | Med | The send ends as a dead letter the operator resends with `bots channel resend <key>`, nothing is lost, and the value is one constant the operator can change |
| Risk | A failed prompt loses its answer path on a channel | Low | `afterFailed` removes the index entry as it does for every failure, and the needs-you item is still answered with `bots answer` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The check adds one comparison per failed send. It adds no file read, no write and no wait.
- **NFR-S01**: No secret, token, header value or URL enters the stored error or any output. The new message is built only from the adapter's already-redacted message and kind plus two whole-second numbers, and a test asserts the exact message text.
- **NFR-S02**: The change adds no log line and no new environment variable, and every test uses `fakeTransport`, so no real provider, credential or message is touched.
- **NFR-R01**: An entry failed by the ceiling is a normal dead letter: it survives a restart on disk and is closed only by the operator's resend or dismiss.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no asked wait, a negative one or a non-finite one (`Number('Infinity')` included) reads as 0 as today (`channel-queue.ts:1526`), so the entry follows the ladder and the ceiling never fires.
- Maximum input: an asked wait of exactly the ceiling is honoured, and one millisecond more fails the entry. On the fifth attempt an over-ceiling wait also ends with `retry-after-too-long`, so the reason names the wait, and the message keeps the provider's own kind.
- Failure path: a `sentBeforeError` failure ends `unknown` and a pre-connect refusal stops the pass, both before the asked wait is read, so neither changes. The Discord invalid-request hold is at most `DISCORD_INVALID_WINDOW_MS` of 10 minutes (`channel-discord.ts:115`), under the ceiling, so the guard is never failed by it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Files: 4, LOC: about 20 in the runtime and about 150 in the new test, Systems: the channel delivery queue |
| Risk | 6/25 | Auth: N, API: N, Breaking: N. One new error kind on a path that already fails |
| Research | 3/20 | Done in the Omega research, rank 5 |
| **Total** | **15/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which ceiling fits the providers (research open question 4)? Assumption, not a blocker: one hour. The queue's longest ladder row is 600 s (`channel-queue.ts:47`), the scheduled drain already caps its own back-off at 3,600 s (`DRAIN_BACKOFF_MAX_SECONDS`, `runtime/lib/installer.ts:226`), and the longest wait any adapter makes on its own is Discord's 10-minute guard window. No adapter cites a numeric maximum from its provider's docs: the comments name the throttle signals only (Teams 429 and 412 at `channel-teams.ts:1290`, WhatsApp codes `130429`, `80007` and `4` at `channel-whatsapp.ts:97-101`, Twilio `20429` at `channel-sms.ts:94`). So the value is a judgment the operator can change by editing the one constant.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
