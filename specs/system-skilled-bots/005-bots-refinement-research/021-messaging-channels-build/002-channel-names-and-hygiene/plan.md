---
title: "Implementation Plan: Phase 2: channel-names-and-hygiene"
description: "Five small fixes: one channel-name list, retention on the listener tick, a reply for a dead press, a reply for attachments, and a quick-tunnel warning."
trigger_phrases:
  - "channel names and hygiene plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: channel-names-and-hygiene

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The queue and `seen/` folders under the state root; a new descriptor field, no file schema change |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
Each fix is independent and lands as its own commit inside the phase. The name list goes first so the other edits already read it. Retention runs inside the existing listener tick and reads a per-channel window from the descriptor. The two replies reuse the transport's plain-text send. The warning is one stderr line in the installer.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The baseline pass count is recorded in `goal.md`
- [ ] The seven name lists are re-counted on the build's base commit

### Definition of Done
- [ ] Every requirement's acceptance command exits 0
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference names the retention windows and both replies
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Derived constants and a bounded state sweep

### Key Components
- **`lib/channel.ts`**: Owns the one name list and the per-channel seen window
- **Listener tick**: Runs the queue and `seen/` sweep once per tick
- **`lib/channel-approval.ts`**: Replies to a press from a chat that does not hold the prompt

### Data Flow
Each listener tick drains its channel, then deletes final entries older than 14 days and seen records older than the window. An inbound press or attachment that the runtime cannot act on now produces one reply.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and re-counts the lists. Implementation lands the list, retention, the two replies and the warning in that order. Verification runs one case per fix and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | List derivation, the retention cut-off with an injected clock | vitest |
| Integration | A press from a second chat, an attachment per transport, both tunnel renderers | vitest with the transport fixtures |
| Manual | None; nothing is sent through a real channel | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| The listener tick in each transport | Internal | Green | No place to run the sweep |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A redelivered message runs twice in a test, or the suite fails.
- **Procedure**: Revert the phase merge commit; pruned files are gone, but they were past their window by design.
<!-- /ANCHOR:rollback -->

---
