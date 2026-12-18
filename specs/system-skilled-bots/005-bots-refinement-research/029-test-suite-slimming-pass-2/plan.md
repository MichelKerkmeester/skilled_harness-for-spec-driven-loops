---
title: "Implementation Plan: Phase 29: test-suite-slimming-pass-2"
description: "Take fifteen Astra review findings and nine timing sites one commit at a time in the bots test suite, measuring speed changes per file and proving each tightened test still fails on its fault."
trigger_phrases:
  - "test suite slimming pass 2 plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 29: test-suite-slimming-pass-2

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | Vitest 4, three projects in `runtime/vitest.config.ts` |
| **Storage** | None (tests use temporary Git repositories and SQLite fixtures) |
| **Testing** | `npm test` and `npm run test:stress` in `.skilled/skills/system-skilled-bots/runtime/` |

### Overview
The change edits test files and test helpers only, one commit per review finding, in the order of the review's ranking. Speed findings are measured with a Vitest run of the touched files before and after and kept only on a saving. Proof findings are checked by breaking the fault they guard once, watching the test fail, and reverting.

Unknowns: finding 15's outcome depends on per-project durations not yet measured, so its task records them before choosing. No unknown needs `/deep:research`, because the review already locates every site.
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
- [ ] `npm test` in `runtime/` prints 0 failed and a Duration below 413.24 s, and `npm run test:stress` passes on the changed files
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Test-only refactor, no runtime component changes.

### Key Components
- **`tests/support.ts` and `tests/status-support.ts`**: build Git repositories for fixtures. Finding 6 gives them the once-per-file template that `botWorld()` in `tests/runner-support.ts` already uses, copied into a fresh directory per call.
- **`tests/stress-support.ts`**: the phase 28 switch. The nine timing sites reuse `stressIt` and add nothing to it.

### Data Flow
A fixture call copies a committed template into a new temp directory. A test acts on that copy, and `cleanupTemp` removes it. The template itself is built once per test file and removed in `afterAll`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this is a test refactor with no review FAIL verdict, and no finding changes runtime security, path handling or persistence. The surfaces each change touches are the test files listed in `spec.md` §3.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup records the per-file baseline durations and the per-project durations on main. Implementation takes the findings in the review's ranked order, 8, 11, 13, 12, 6, 16, 17, 14, 18, 23, 22, 15, 19, 20, 21, then the timing sites, one commit each. Verification runs the full suite, the stress run and strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each changed test file, run alone before and after its change | `npx vitest run --no-coverage <files>` |
| Integration | The whole suite and the stress run on the final tree | `npm test`, `npm run test:stress` |
| Manual | Mutation checks: break the guarded fault once for findings 8, 11 and 22, confirm the test fails, revert | `git diff` shows `lib/` clean afterwards |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `tests/stress-support.ts` from phase 28 | Internal | Green, on main `4aa24a83160` | The timing sites would need their own switch |
| Git and macOS sandbox (`sandbox-exec`) for the seatbelt cases | External | Green on the baseline Mac | Finding 12 cannot be measured off Darwin |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a changed test passes against a fault it guarded before, or a file runs slower than its baseline.
- **Procedure**: `git revert` the one commit for that finding. Each finding is its own commit, so the others stay.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Main at `4aa24a83160` or later | Implementation, because each finding compares against its baseline |
| Implementation | Setup baselines | Verification |
| Verification | Every finding committed | Packet close |
<!-- /ANCHOR:phase-deps -->

---
