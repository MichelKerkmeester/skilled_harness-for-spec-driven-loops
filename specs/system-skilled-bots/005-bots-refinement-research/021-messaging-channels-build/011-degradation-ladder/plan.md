---
title: "Implementation Plan: Phase 11: degradation-ladder"
description: "Adds a mandatory fallback to every rich part, Markdown in each adapter's dialect, file sends and a declared thread model, and records the form used on each part receipt."
trigger_phrases:
  - "degradation ladder plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: degradation-ladder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The part receipt from phase 004 gains a `form` field |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A new formatter module owns dialects and escaping. The queue walks the ladder per part against the channel's capabilities and records the form. Transports gain file upload where the platform has it and declare their thread model.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 004 is merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference carries the ladder and thread table
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Capability-driven graceful degradation

### Key Components
- **`lib/channel-format.ts`**: Dialect renderers and escaping
- **Ladder walk in the queue**: Picks the best form per part and records it

### Data Flow
A rich part is enqueued with its fallback; the drain asks the channel's capabilities; the best form goes out; the receipt records it; a rejected rich form retries once as the fallback.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase changes what each transport sends, so the addendum lists the shared surfaces.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Capability matrix | Says what each transport can do | update: `file` true where built | `npx vitest run --no-coverage tests/channel.vitest.ts -t capability` |
| Conformance suite | Holds transports to the contract | update: ladder and thread rows | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` |
| Part receipts | Record what landed | update: `form` field | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t form` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the fallback rule, the formatter, the ladder walk, file sends and thread models. Verification runs the dialect, ladder and conformance cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Escaping per dialect, with a fast-check property for Telegram | vitest with fast-check |
| Integration | Ladder per channel, file upload, rejected-parse fallback | vitest with fake servers |
| Manual | None | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phase 004 part receipts | Internal | Yellow until merged | No place to record the form |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A message is lost instead of falling back, or the suite fails.
- **Procedure**: Revert the phase merge commit; receipts without `form` read as plain.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 004 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
