---
title: "Implementation Plan: Phase 7: advisor-routing-and-recipes"
description: "Replaces the hand-written bots rows with metadata-generated bridges and wider signals, pins three probe prompts, moves two recipes to worktree isolation and adds a deep review recipe."
trigger_phrases:
  - "advisor routing and recipes plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: advisor-routing-and-recipes

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+, JSON metadata, recipe text files |
| **Framework** | The skill advisor scorer and the bots recipes |
| **Storage** | None |
| **Testing** | vitest in the advisor and the bots runtime |

### Overview
The advisor already generates bridges for standalone skills from their command metadata, so the bots rows go and the metadata grows the missing signals. Three golden prompts pin the result. The recipe changes are one line each plus one new recipe.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The live probe output is recorded in spec.md
- [ ] The bots and advisor baselines are recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` in `$R` prints 0 failed and the advisor drift guard and golden prompts print 0 failed
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Metadata-driven routing bridges

### Key Components
- **`command-metadata.json`**: The single source of the bots command vocabulary
- **`projection.ts`**: Loses its bots hand rows

### Data Flow
The advisor reads command-metadata.json, projects one bridge per bots command, and the scorer matches prompt words against its signals.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the three live probes and both baselines. Implementation adds the failing golden cases, retires the hand rows, widens the signals, then changes the recipes and adds the new one. Verification reruns the live probes and both suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Drift guard on bridge sources | vitest in the advisor |
| Integration | Golden prompts through the real scorer; the recipe gate | vitest |
| Manual | The three live probes after an advisor rebuild | skill-advisor.cjs |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The advisor runtime and its build | Internal | Green | No live probe |
| The bots recipe gate | Internal | Green | No recipe check |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Another skill's golden case fails, or a bots prompt still misroutes.
- **Procedure**: Revert the phase merge commit and rebuild the advisor.
<!-- /ANCHOR:rollback -->
