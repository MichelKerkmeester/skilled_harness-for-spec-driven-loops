---
title: "Implementation Plan: Phase 5: channel-verb-policy"
description: "Declares a trust tier on every channel, maps each tier to its default verbs, and checks the verb on start, chat and answer."
trigger_phrases:
  - "channel verb policy plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: channel-verb-policy

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | None; the tier is a constant on the descriptor |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The descriptor gains `tier`. One table maps tiers to verbs. The three entry points, starting a run, sending a chat message and answering a prompt, ask the table before the roster check. Existing channels are tier a or b, so nothing changes for them; a tier c fixture proves the refusal.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every requirement's acceptance command exits 0
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference carries the tier table
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Capability table keyed by trust tier

### Key Components
- **Tier table in `lib/channel.ts`**: The one place verbs are decided
- **`mayStartFromChat`**: Now checks the verb, then the approver

### Data Flow
An inbound message names its channel; the entry point looks up the channel's tier and verbs; a missing verb gets a refusal reply; otherwise the roster check and the per-item lock run as today.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the tier, the table and the three checks. Verification runs the tier c and tier e fixtures and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | The tier table and the verb lookup | vitest |
| Integration | Start, chat and answer from a tier c and a tier e fixture channel | vitest |
| Manual | None | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| None | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An existing channel loses a verb in any test, or the suite fails.
- **Procedure**: Revert the phase merge commit; no state changes.
<!-- /ANCHOR:rollback -->

---
