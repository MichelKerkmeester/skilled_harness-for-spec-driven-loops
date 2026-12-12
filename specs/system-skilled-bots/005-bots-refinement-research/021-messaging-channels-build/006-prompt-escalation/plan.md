---
title: "Implementation Plan: Phase 6: prompt-escalation"
description: "Lets one prompt have several holder chats, escalates to the next only after an opt-in timeout, and tells every other holder how the prompt was answered."
trigger_phrases:
  - "prompt escalation plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: prompt-escalation

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The persisted approval index under the state root, with a read-time migration from one holder |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The index entry becomes a list of holders. A timer checked on the listener tick adds the next target when `escalateAfter` passes. The answer path is unchanged up to the lock; after it, a fan-out queues the answered note to every other holder through the normal queue, so pacing and parts apply.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 002 and 005 are merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The parent decision P006 is carried into the channel reference
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Ordered holder list with timed escalation

### Key Components
- **Approval index**: Holds the holders and the escalation clock per prompt
- **Escalation check**: Runs on the listener tick and adds the next holder
- **Answered fan-out**: Queues one note per other holder after the lock

### Data Flow
A prompt goes to the preferred chat; the tick adds the next target after `escalateAfter`; any holder's answer takes the lock; the winner's answer resolves the item and every other holder gets the note.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported defect; it changes a recorded design choice, so the addendum lists the surfaces that read the approval index.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| `afterFailed` in `bots.cjs` | Removes the failed chat's entry | update: removes one holder | `npx vitest run --no-coverage tests/cli-channel.vitest.ts` |
| Press resolution in `channel-approval.ts` | Finds the chat that holds the prompt | update: any holder | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t holder` |
| `answer.ts` roster check and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes a single-holder index fixture. Implementation adds holders, escalation, the fan-out and per-holder failure. Verification races two answers and runs the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Index migration; escalation timing with an injected clock | vitest |
| Integration | Two-target and five-target bots; race of two answers; a failed holder | vitest with fake transports |
| Manual | None; nothing is sent through a real channel | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phase 002 dead-press reply | Internal | Yellow until merged | A press outside the holders would be silent again |
| Phase 005 verb policy | Internal | Yellow until merged | A weak-tier holder could be added |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An answer resolves an item twice, a holder outside the roster approves, or the suite fails.
- **Procedure**: Revert the phase merge commit; the index migration is read-time, so single-holder files still read under the old code, and a multi-holder file falls back to its first holder.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 002 and 005 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
