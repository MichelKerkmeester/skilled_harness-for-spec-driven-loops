---
title: "Feature Specification: Phase 3: per-chat-pacing"
description: "The drain sends every due entry with no per-chat gate and the chunk loop sends chunks back to back, so a backed-off message is overtaken and a run's thread can invert. This phase spaces sends per chat and keeps each chat's messages in order."
trigger_phrases:
  - "per chat pacing"
  - "head of line block"
  - "chunk spacing"
  - "thread inversion"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: per-chat-pacing

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 17 |
| **Predecessor** | 002-channel-names-and-hygiene |
| **Successor** | 004-per-part-cursor |
| **Handoff Criteria** | Chunks in one entry are spaced by the channel's interval, and a backed-off first message is never overtaken in its chat |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #2 (defect D4) (wave 2, effort S-M, risk Low) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: Spacing inside one entry, and one in-flight or backed-off head per chat in the drain. Per-part resume after a failure is phase 004.

**Dependencies**:
- None. The research lists none; the research places it before the per-part cursor inside wave 2.

**Deliverables**:
- A per-chat minimum interval on the channel descriptor: Telegram 1 s (20 a minute in groups), Slack 1 s
- Chunks of one entry spaced by that interval
- A head-of-line gate in the drain: later entries of a chat wait while its head is in flight or backed off
- The WhatsApp `131056` back-off applied to that recipient's chat only
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Telegram asks for no more than one message a second in a chat and 20 a minute in a group, and Slack allows about one a second per channel, but the runtime spaces neither chunks nor entries. The drain sends every due entry with no per-chat gate, so an entry in back-off is overtaken by a later one, and because the thread parent is the run's first delivered entry, an overtaken first message can end up as a reply under its own follow-up.

### Purpose
Each chat receives its messages in order and no faster than its provider allows.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'const due = entries.filter' lib/channel-queue.ts
768:  const due = entries.filter((entry) => entry.state === 'queued' && isDue(entry, now));
$ rg -n 'minInterval|perChat' lib/channel.ts lib/channel-queue.ts lib/channel-telegram.ts lib/channel-slack.ts
(exit 1)
$ rg -n 'export const BACKOFF_MS|export const MAX_ATTEMPTS' lib/channel-queue.ts
32:export const BACKOFF_MS: readonly number[] = Object.freeze([0, 5000, 25000, 120000, 600000]);
35:export const MAX_ATTEMPTS = 5;
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. The drain takes every queued, due entry at line 768 with no per-chat filter; no interval field exists in the channel or transport code; back-off runs 0, 5, 25, 120 and 600 seconds over 5 attempts.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `minIntervalMs` per chat (and a group rate for Telegram) to the channel descriptor; WhatsApp and Signal declare 0 until a source gives a figure.
- Space the chunks of one entry by the interval inside the transport.
- Keep one in-flight or backed-off head per chat in the drain, and skip later entries of that chat until the head is delivered, failed or unknown.
- Apply WhatsApp's `131056` (pair rate limit) back-off to that chat's head, so other chats keep draining.

### Out of Scope
- Resuming a long message from the failed chunk - phase 004
- A live send to measure real 429s - an operator-run probe, listed under operator actions in the parent spec

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel.ts` | Modify | The interval fields on the descriptor |
| `runtime/lib/channel-queue.ts` | Modify | The head-of-line gate in the drain |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts` | Modify | Space chunks by the interval |
| `runtime/lib/channel-whatsapp.ts` | Modify | The `131056` back-off on the chat head |
| `runtime/tests/channel-queue.vitest.ts`, `channel-transports.vitest.ts` | Modify | Ordering, spacing and thread cases with an injected clock |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The pacing rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | A chat's later entries never go out while its earlier entry is in flight or in back-off. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "head of line"` exits 0 with a backed-off first message and two later ones |
| REQ-002 | A run's first message stays the thread parent when it was backed off. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-003 | Chunks of one Telegram or Slack entry are at least the channel's interval apart. | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t spacing` exits 0 with a five-chunk message and an injected clock |
| REQ-004 | A WhatsApp `131056` backs off only that chat; another chat's entry still sends in the same drain. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t 131056` exits 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A backed-off first message is never overtaken in its chat: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "head of line"` exits 0.
- **SC-002**: A five-chunk Telegram message is spaced at least 1 s per chunk under the injected clock: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t spacing` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phase 001's refusal path in the same drain loop | A merge conflict in `channel-queue.ts` | The coordinator merges 001 first when both are ready; the gate is a separate filter step before the send loop. |
| Risk | One stuck head blocks its whole chat | Med | The head moves on any final state, and `unknown` is final, so a chat waits at most the back-off ladder's 600 seconds per attempt. A head left sending by a drain that stopped is ended `unknown` once its process is gone or its claim is older than 15 minutes. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does a back-to-back five-chunk send draw 429s, and from which chunk? It sizes the gain, and only a live send settles it; it is an optional operator-run probe.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
