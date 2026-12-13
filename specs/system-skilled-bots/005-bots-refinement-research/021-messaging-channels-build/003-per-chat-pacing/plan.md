---
title: "Implementation Plan: Phase 3: per-chat-pacing"
description: "Adds a per-chat interval to the channel descriptor, spaces chunks inside one entry and keeps one head per chat in the drain."
trigger_phrases:
  - "per chat pacing plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: per-chat-pacing

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The queue folder; no schema change |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The descriptor gains the interval. The transport sleeps between chunks through an injectable clock. The drain filters due entries so a chat whose oldest open entry is in flight or backed off sends nothing else. WhatsApp's pair-rate code sets the back-off on the chat head instead of the whole channel.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The baseline pass count is recorded in `goal.md`
- [x] Phase 001 is merged or the build notes which side of the drain loop it changes (not merged: the gate is a filter at the top of the send loop, and 001's refusal path sits in the error branch below it; see the seams in `implementation-summary.md`)

### Definition of Done
- [x] Every requirement's acceptance command exits 0
- [x] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [x] The channel reference names the interval per channel
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Per-key serial queue

### Key Components
- **Channel descriptor**: Declares the interval each transport must honour
- **Drain gate**: Picks at most one sendable entry per chat per pass

### Data Flow
The drain lists due entries, groups them by channel and conversation, keeps the oldest open one per chat, and sends it; the transport spaces its chunks; the next pass moves on once the head reaches a final state.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the interval, the chunk spacing, the gate and the `131056` back-off. Verification runs the ordering, thread and spacing cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | The gate over a hand-built entry list | vitest |
| Integration | Drain passes with an injected clock and a fake transport that backs off | vitest |
| Manual | Optional live five-chunk send, operator-run only | A test bot the operator owns |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phase 001 refusal path | Internal | Yellow until 001 merges | A merge conflict, not a functional block |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A chat stalls behind a head that never reaches a final state, or the suite fails.
- **Procedure**: Revert the phase merge commit; queue files keep their schema.
<!-- /ANCHOR:rollback -->

---
