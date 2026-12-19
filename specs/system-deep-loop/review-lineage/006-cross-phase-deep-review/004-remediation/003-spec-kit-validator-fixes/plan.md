---
title: "Implementation Plan: Phase 3: spec-kit-validator-fixes"
description: "Two missing reference rows, a drift guard that also reads the shell rules, and an overlap parser that reads an unquoted claim list. Each behavior fix is proven by a test that fails with it reverted."
trigger_phrases:
  - "spec kit validator fixes plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: spec-kit-validator-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript tests, one ES module CLI, Markdown reference |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest, run from `.skilled/skills/system-spec-kit/runtime` |

### Overview
The plan adds two rows to `ENV-REFERENCE.md`, widens the drift guard in `tests/env-reference-drift.vitest.ts` to the shell rules under `cli/`, and gives `cli/spec/parallel-task-overlap.mjs` a fallback for an unquoted list. The changes are small enough to write inline. Each behavior fix gets a revert check.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run --no-coverage tests/env-reference-drift.vitest.ts tests/parallel-task-overlap.vitest.ts` prints no failure
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern
Targeted in-place fixes

### Key Components
- **`ENV-REFERENCE.md` section 3**: one row per new operator switch, in the existing column order.
- **`tests/env-reference-drift.vitest.ts`**: a shell scan of `cli/**/*.sh` for `${SPECKIT_X` and `$SPECKIT_X`, merged into the undocumented-token check, and a `SHELL_INTERNAL` set for tokens `validate.sh` sets for its rules.
- **`cli/spec/parallel-task-overlap.mjs`**: `readTouchedFiles` tries `JSON.parse` first, then splits the bracket body on commas at brace depth zero, trims each item and strips matching quotes.

### Data Flow
`speckit:implement` runs the overlap command on `tasks.md` before a fan-out. Each `[P]` row's annotation yields a claim list, the lists are compared, and the rows that share a file run one at a time.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `readTouchedFiles` | Parses one annotation's claim list | update | new `parallel-task-overlap.vitest.ts` cases |
| Quoted claim lists | Every annotation written by the plan workflow | unchanged | existing overlap cases pass |
| `collectRuntimeEnvTokens` and its check | Undocumented-token guard | update | the guard fails with either new row removed |
| `speckit-implement.yaml` overlap step | Reads `groups` and `unchecked` | unchanged | output shape is the same |

Algorithm invariant: a list that `JSON.parse` reads gives the same claims as before.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
Setup records the failing drift guard and the overlap output on the 041/001 `tasks.md`. Implementation adds the rows, widens the guard and adds the parser fallback. Verification reruns both suites and reverts each behavior fix once. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Unquoted list, brace glob, empty item, two tasks on one file | vitest |
| Integration | The drift guard over the real runtime tree and reference | vitest |
| Manual | The overlap command on the 041/001 `tasks.md`; each fix reverted once | node, vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The review synthesis citations | Internal | Green | The sites would need finding again |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
- **Trigger**: a spec-kit suite fails after the change, or the overlap command serializes tasks it should not.
- **Procedure**: revert the phase commit with `git revert <sha>`. No state is written.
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
| Implementation | Setup measurements | Verification |
| Verification | Every fix landed | Phase close |
<!-- /ANCHOR:phase-deps -->
