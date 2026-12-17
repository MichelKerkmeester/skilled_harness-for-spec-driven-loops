---
title: "Implementation Plan: Phase 1: quota-error-classes-and-reset-parse"
description: "Split rate-limit refusals out of the quota class in cli-guards.cjs and parse an optional reset time from the lineage output, proven by table tests and the measured 429 command."
trigger_phrases:
  - "quota error classes and reset parse plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: quota-error-classes-and-reset-parse

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Vitest (`npx vitest run` in `.skilled/skills/system-deep-loop/runtime`) |

### Overview
`cli-guards.cjs` gains a retryable `rate_limit` class, a second pattern list for rate-limit wording and a `parseQuotaResetAt` helper. The two `quotaExhausted` call sites in `fanout-run.cjs` pass the detected kind through. Table tests and the measured 429 command prove the split.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run tests/unit/cli-guards-quota-classes.vitest.ts tests/unit/cli-guards-needs-input.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure classifier extension

### Key Components
- **`detectQuotaExhaustion`**: returns `kind` beside `cause`, checking quota patterns before rate-limit patterns.
- **`parseQuotaResetAt`**: turns a printed reset into epoch ms, without it phase 002 cannot wait for a known reset.

### Data Flow
Lineage stderr and the stdout tail go into `detectQuotaExhaustion` and `parseQuotaResetAt`. `fanout-run.cjs` sets `quotaExhausted`, `quotaKind` and `quotaResetAt` on the failure. `classifyLineageFailure` maps them to `failure_class`, `retryable` and `reset_at`, which the pool reads.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `cli-guards.cjs` `classifyLineageFailure` | Owns the class and retry verdict | update | `rg -n 'RATE_LIMIT' scripts/lib/cli-guards.cjs` |
| `fanout-pool.cjs` retry path | Reads `retryable` and requeues | unchanged in this phase | `fanout-pool.vitest.ts` passes |
| Ledger readers of `failure_class` | Report the class string | not a consumer of the new field; a new string value appears | `rg -n "'quota'" scripts tests` reviewed in T002 |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists every reader of `LINEAGE_FAILURE_CLASSES.QUOTA` and collects one real reset line per provider CLI. Implementation adds the `rate_limit` class, the split pattern lists and `parseQuotaResetAt` to `cli-guards.cjs` and passes the kind through `fanout-run.cjs`. Verification runs the new table tests, the existing guard and fan-out suites and the measured 429 command. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `detectQuotaExhaustion`, `parseQuotaResetAt`, `classifyLineageFailure` | Vitest table tests |
| Integration | Failure objects built at the two `fanout-run.cjs` call sites | `tests/unit/fanout-run.vitest.ts` |
| Manual | The measured 429 node command | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and Vitest in the runtime folder | Internal | Green | Tests cannot run |
| Real reset lines from the OpenCode Go and DeepSeek CLIs | External | Yellow | Parser rows rest on the Hapimatic formats only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A lineage that ran out of allowance is retried as `rate_limit`, or the fan-out suites fail.
- **Procedure**: Revert the phase commit; the class set and both call sites return to their current form.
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
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 002 |
<!-- /ANCHOR:phase-deps -->

---
