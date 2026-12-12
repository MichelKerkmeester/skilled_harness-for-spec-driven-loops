---
title: "Implementation Plan: Phase 12: reconcile-dead-letter"
description: "Adds an optional reconcile hook per adapter and a CLI dead-letter view with resend and dismiss."
trigger_phrases:
  - "reconcile dead letter plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: reconcile-dead-letter

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | Queue entries gain a `dismissed` marker; no other schema change |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The contract gains an optional reconcile method. The listener tick asks it about `unknown` entries and moves them on a definite answer. Three new `bots channel` verbs list, resend and dismiss. Old verbs keep their output.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 004 is merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every requirement's acceptance command exits 0
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference names the three verbs
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reconciliation handler plus an operator queue view

### Key Components
- **Reconcile hook**: Asks the provider about one uncertain send
- **CLI view**: Lists, resends and dismisses

### Data Flow
Tick to reconcile for unknown entries; definite answers move state; the operator lists the rest and resends or dismisses each.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the hook, the tick call, the Slack lookup and the three verbs. Verification runs the CLI and reconcile cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | State moves on each reconcile answer | vitest |
| Integration | CLI verbs against a seeded state root | vitest |
| Manual | None | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phase 004 part receipts | Internal | Yellow until merged | No landed-part detail |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Resend reuses a key or the suite fails.
- **Procedure**: Revert the phase merge commit; a `dismissed` marker left on disk is ignored by the old code.
<!-- /ANCHOR:rollback -->

---
