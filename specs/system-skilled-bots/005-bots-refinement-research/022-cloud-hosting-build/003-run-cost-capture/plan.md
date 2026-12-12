---
title: "Implementation Plan: Phase 3: run-cost-capture"
description: "Reads usage from each executor's output into the run record's costUsd, with a dated price table for token-only kinds."
trigger_phrases:
  - "run cost capture plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: run-cost-capture

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `runtime/lib` |
| **Framework** | None beyond the runner's record writer |
| **Storage** | The run record's existing `budget.measured.costUsd` and `costSource` fields |
| **Testing** | vitest in `$R` with recorded fixtures |

### Overview
Dispatch hands the executor's final output to `run-cost.ts`, which picks the parser for the kind, keeps only usage numbers and returns a cost and a source. The runner writes both into the record it already builds.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The baseline vitest count is recorded in `goal.md`
- [ ] T002 has listed which kinds report usage and in which field

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A pure parser per kind behind one function, fed by the dispatch result.

### Key Components
- **`run-cost.ts`**: Parsers, the price table and the `costFor(kind, output)` entry
- **`runner.ts`**: Writes the result into the record
- **`dispatch.ts`**: Keeps the final output for the parser

### Data Flow
Executor stdout to dispatch result to `costFor` to the run record's `budget.measured`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `run-history.ts` | Prints cost per run | unchanged | The runs output test prints a number for a priced fixture |
| `bots-tui` crate | Reads run records through the CLI | unchanged | `cargo test --locked` in the crate prints 0 failed in test-all |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and lists the usage formats. Implementation adds the parsers, the table and the runner write. Verification runs the new tests, the old-record case and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each parser, pricing, unpriced, unreported, malformed | vitest |
| Integration | A fixture run writes the record with a cost | vitest with the runner support world |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Documented executor output formats | External | Partly known | Unknown kinds stay unreported |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A record fails to parse, or a cost is wrong.
- **Procedure**: Revert with `git revert <sha>`; the fields return to null.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 004-linux-host-move |
<!-- /ANCHOR:phase-deps -->

---
