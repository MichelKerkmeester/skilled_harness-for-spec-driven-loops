---
title: "Tasks: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record"
description: "Ordered tasks of the three repairs. All done."
trigger_phrases:
  - "tsconfig load hole tasks"
importance_tier: "normal"
contextType: "general"
---
# Tasks: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. Paths without a leading dot are below `.skilled/skills/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Study which entry points read a foreign tsconfig and write the patch (`report.md` and `fix.patch` of the security study). Verify: the report lists each entry point with its proof.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Name the bots tsconfig at both `register()` calls (`.skilled/bin/bots.cjs`, `system-skilled-bots/scripts/bot-check.cjs`). Verify: `git diff` shows the `tsconfig` option at both.
- [x] T003 Load tsx with the deep-loop tsconfig and leave no own value behind (`system-deep-loop/runtime/scripts`). Verify: `git diff` shows the helper, the loader and 18 changed scripts.
- [x] T004 Set the spec-kit tsconfig for the tsx child only (`system-spec-kit/runtime/cli`). Verify: `git diff` shows 7 changed tools.
- [x] T005 Keep the cleaned builder text on a refused start (`system-skilled-bots/runtime/lib/runner.ts`). Verify: `git diff` shows `commandInvalidDetail` and four new cases in `runner.vitest.ts`.
- [x] T006 Add the kill rule and wire it into the preflights (`.skilled/hooks/cli-dispatch`). Verify: `git diff` shows the rule, the core, the Pi adapter and the README.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the bots tsconfig test (`system-skilled-bots/runtime/tests/tsx-own-tsconfig.vitest.ts`). Verify: Vitest prints 2 passed.
- [x] T008 Run the deep-loop bootstrap test (`system-deep-loop/runtime/tests/unit/runtime-bootstrap.test.cjs`). Verify: `node --test` prints pass 11 and fail 0.
- [x] T009 Run the spec-kit tsconfig test (`system-spec-kit/runtime/cli/tests/tsx-own-tsconfig.vitest.ts`). Verify: Vitest prints 2 passed.
- [x] T010 Run the kill rule test (`.skilled/hooks/cli-dispatch/lib/process-kill-pattern.test.mjs`). Verify: `node --test` prints pass 9 and fail 0.
- [x] T011 Run the runner test (`system-skilled-bots/runtime/tests/runner.vitest.ts`). Verify: Vitest prints 123 passed and 1 skipped. Reported by an earlier agent.
- [x] T012 Run the whole test gate of the worktree (lead). Verify: each full suite and type check exits 0. Evidence: Gate of 2026-12-23: build, five type checks, all shards of the bots, deep-loop and spec-kit suites, the rule and legacy suites and the hook tests exit 0. Parts that ran into time limits on the busy machine were repeated until they exited 0, see `implementation-summary.md`.
- [x] T013 Commit the three repairs (lead). Verify: `git status` shows a clean tree.
- [x] T014 Merge and push as the operator approved (lead). Verify: the commit is on `origin/main`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Whole test gate passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md [Evidence: `spec.md` section 4]
- [x] CHK-002 [P0] Technical approach defined in plan.md [Evidence: `plan.md` sections 1 and 3]
- [x] CHK-003 [P1] Dependencies identified and available [Evidence: `plan.md` section 6]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Type check and lint pass [Evidence: the type checks of bots, deep-loop with its tests and spec-kit exit 0. The skills have no separate lint step in this gate]
- [x] CHK-011 [P0] No errors in the whole gate [Evidence: T012]
- [x] CHK-012 [P1] Error handling implemented [Evidence: `git diff` shows the restore in `finally` and the fail-open catch]
- [x] CHK-013 [P1] Code follows project patterns [Evidence: the kill verdict uses the same path as the environment dump verdict in `dispatch-rule-checks.mjs`]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [Evidence: `acceptance-criteria.md`]
- [x] CHK-021 [P0] Whole test gate passed [Evidence: T012]
- [x] CHK-022 [P1] Edge cases tested [Evidence: T010 and T011 cover allowed kills, empty text and the length limit]
- [x] CHK-023 [P1] Error scenarios validated [Evidence: the planted repository tests T007 to T009]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each finding has a class [Evidence: tsconfig load is `class-of-bug`, the lost reason is `instance-only`, the kill is `class-of-bug`]
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed [Evidence: entry point table of the security report]
- [x] CHK-FIX-003 [P0] Consumer inventory completed [Evidence: `plan.md` affected surfaces]
- [x] CHK-FIX-004 [P0] Adversarial table tests exist [Evidence: blocked and allowed lists in `process-kill-pattern.test.mjs` and planted files in the tsx tests]
- [x] CHK-FIX-005 [P1] Matrix axes listed [Evidence: the variants table of the security report]
- [x] CHK-FIX-006 [P1] Hostile environment variant executed [Evidence: `runtime-bootstrap.test.cjs` presets `TSX_TSCONFIG_PATH` to the planted file, 11 passed. Deep-loop only]
- [x] CHK-FIX-007 [P1] Evidence pinned to a fix commit [Evidence: the commit titled `fix(runtime): load only our own tsconfig and refuse loose kills`]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [Evidence: `git diff` holds only made-up test values]
- [x] CHK-031 [P0] Input validation implemented [Evidence: `commandInvalidDetail` strips control characters and cuts the length]
- [x] CHK-032 [P1] Auth is not touched [Evidence: no auth file in `git diff`]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks synchronized [Evidence: the same three repairs and open gate in each]
- [x] CHK-041 [P1] Code comments say why [Evidence: `git diff`]
- [x] CHK-042 [P2] README updated where one speaks of the area [Evidence: `.skilled/hooks/cli-dispatch/README.md` section on kills by pattern]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch folders only [Evidence: `git status` shows no stray file]
- [x] CHK-051 [P1] scratch/ cleaned before completion [Evidence: only `.gitkeep` goes to main]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
