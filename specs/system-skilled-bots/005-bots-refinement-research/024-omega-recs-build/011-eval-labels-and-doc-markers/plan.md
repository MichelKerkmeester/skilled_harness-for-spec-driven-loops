---
title: "Implementation Plan: Phase 11: eval-labels-and-doc-markers"
description: "Mark ten bots guide fences with the deep-loop verified-by marker, check them with the deep-loop rule from one bots test, and teach the bots benchmark to pass the shared recorder grader and evidence-class flags."
trigger_phrases:
  - "eval labels and doc markers plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: eval-labels-and-doc-markers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown docs and one TypeScript vitest file |
| **Framework** | The deep-loop `check-documentation-drift.cjs` rule and the sk-doc `record-playbook-run.cjs`, both loaded as they are after the merge |
| **Storage** | None. The test writes only to a temp directory |
| **Testing** | vitest 4 in the bots runtime, run from `.skilled/skills/system-skilled-bots/runtime` |

### Overview
This phase adds no mechanism. It places `verified-by` markers before ten bots guide fences whose scripts a test already runs, and writes one bots test that hands the three guides to the deep-loop rule and fails on any error it returns. The same test runs the shared recorder with the bots label flags, so the benchmark README's recording command is proven, not just written.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The dependency gate exits 0 in the build worktree. It tests for files only the 010/011 and 010/012 merges bring:. Evidence: exit 0 on 2026-12-21.

```bash
cd "$(git rev-parse --show-toplevel)" \
  && test -f .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md \
  && test -f .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs \
  && test -f .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs \
  && grep -q -- '--evidence-class' .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs \
  && grep -q 'verified-by' .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
```

  At planning HEAD `3dde91c9091` it exits 1.
- [x] The merged checker exports a function that runs the `verified-by` rule over a given list of files (task T002). Evidence: `verifiedByErrors(paths, root)`.
- [x] The baseline bots vitest count is recorded in `goal.md` section 4. Evidence: goal log row `Baseline`: whole suite recorded at `7ab50d2a19a`, which lacks this phase: 3,462 passed, 1 skipped, 0 failed. It was not run by this phase's builder.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` reads `Met`. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/doc-truth-markers.vitest.ts)` prints 0 failed. Evidence: 9 passed, 0 failed on 2026-12-21.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. Evidence: `npm run typecheck` exit 0.
- [x] `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` prints the same errors as before the change. Evidence: `"errors": []`, exit 0 on 2026-12-21, as before the change.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reuse by reference. The bots side owns only the markers and the call. The rule and the recorder stay in their own skills.

### Key Components
- **Markers**: one `<!-- verified-by: <path> -->` line before each of the ten fences in spec.md Scope. Each named test already mentions the fence's script basename (`parent-skill-check.cjs` 9 times in `parent-skill-check-invariants.test.cjs`, `bots.cjs` in `cli-setup.vitest.ts`, `bot-check.cjs` in `bot-check.vitest.ts`, `recipe-instantiate.cjs` and `bot-check.cjs` in `recipe-gate.vitest.ts:21-22`).
- **`doc-truth-markers.vitest.ts`**: loads the checker with `createRequire`, the way `recipe-gate.vitest.ts:11` loads CommonJS today. It passes the three guide paths to the exported rule and asserts no error and the per-guide marker counts. A second case breaks a marker in a temp copy. A third spawns the recorder with `process.execPath` in a temp folder from `tests/support.ts`.
- **Benchmark docs**: a "Recording a run" section in `benchmark/README.md` and one changed sentence at `manual-testing-playbook.md:12`.

### Data Flow
Guide file to the deep-loop rule to an error list the test asserts empty. Recording fixture to the recorder to `source.md` rows the test reads.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding. The table lists the shared files this phase reads or edits and the in-flight work that touches the same files.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | Owned by deep-loop 010/012, which adds the `verified-by` rule | unchanged here, loaded only | `git diff --stat` lists no change to it |
| `sk-doc/.../scripts/record-playbook-run.cjs` | Owned by deep-loop 010/011, which adds the label flags | unchanged here, spawned only | `git diff --stat` lists no change to it |
| `system-skilled-bots/USER-GUIDE.md` | Also edited by 024 siblings 001, 003 and 012 and by deep-loop 010/012 (recipe count lines) | update, markers only, placed by command text | The REQ-002 rule passes on the merged file |
| `system-skilled-bots/runtime/tests/README.md` | Also edited by 024 sibling 002 | update, one new row | `rg -n 'doc-truth-markers' $T/README.md` prints one line |
| `system-skilled-bots/INSTALL-GUIDE.md` | Also edited by 022 children 002, 004, 005, 010 and 011 and 021 children 007, 016 and 018 | update, markers only | The REQ-002 rule passes on the merged file |
| `system-skilled-bots/README.md`, `benchmark/README.md`, `manual-testing-playbook.md` | No other planned child edits them (grep of the 020, 021, 022 and 024 specs) | update | AC rows for REQ-001, REQ-005 and REQ-007 |

Required inventories:
- Same-class producers: none. No bots file parses markers, and the test must hold no parser of its own (REQ-002).
- Consumers of the edited docs: `rg -n 'USER-GUIDE.md|INSTALL-GUIDE.md' .skilled/skills/system-skilled-bots/runtime/tests` lists the tests that read guide text, and each must still pass.
- Matrix axes: guide (3) by marker state (well formed, missing target, target without the basename). Rows: 3 passing guides plus 2 broken cases.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup proves the gate, reads the merged exports and records the baseline. Implementation writes the failing test first, then the markers and the benchmark docs. Verification runs the new test, typecheck, the deep-loop facts run and the scope checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `INSTALL-GUIDE.md` | 024/005 |
| `README.md (skill root)` | 024/006 |
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/007, 024/008, 024/009, 024/010, 024/012 |
| `runtime/tests/README.md` | 024/002, 024/004 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The deep-loop rule over the three guides, the per-guide marker count and the two broken-marker cases | vitest, `doc-truth-markers.vitest.ts` |
| Integration | The shared recorder run with `--grader operator --evidence-class fake-executor` into a temp reports folder | vitest, spawned with `process.execPath`, no network |
| Regression | The tests named by the markers and the deep-loop facts run | `npx vitest run tests/bot-check.vitest.ts tests/cli-setup.vitest.ts tests/recipe-gate.vitest.ts`, `node --test` on the parent-skill-check test, `check-documentation-drift.cjs --facts` |

Each new case is written before the doc edit it covers and must fail on the base. The full bots suite is the coordinator's merge gate, not this phase's.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Deep-loop 010/011 merged into this branch | Internal, cross-track | Red, Draft in worktree 726 | No label flags, so REQ-005 and REQ-006 cannot pass |
| Deep-loop 010/012 merged into this branch | Internal, cross-track | Red, Draft in worktree 726, builds last of its twelve | No rule, so REQ-001, REQ-002 and REQ-004 cannot pass |
| 010/012 exports its rule with a file list argument | Internal, cross-track | Yellow, its plan names `factsVerifiedByErrors` but no export | T002 blocks and the coordinator asks for a one-line export |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The new test fails on a later merge for a reason outside the bots docs, or a marker blocks a sibling's doc edit.
- **Procedure**: Revert this phase's commit with `git revert <sha>`. It removes the markers, the test, the test README row and the two benchmark doc edits. No runtime, state or installed job changes, so nothing else needs undoing.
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
| Setup | The 010/011 and 010/012 merges, proven by the gate in section 2 | Implementation |
| Implementation | Setup, the export found in T002 and the baseline | Verification |
| Verification | Implementation | 012-regression-fixture-candidates, which the research gates on 010/011 too |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree off this branch, never in the coordinator's checkout.
2. Run the gate in section 2 and read its exit status. Stop if it is not 0.
3. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
4. Confirm no task needs a real credential, a real message, a real host or a paid API.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change. Never edit the deep-loop checker or the sk-doc recorder |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Run no bots verb, no `cargo` and no executor. The tests use temp folders and fakes only |

### Blocked Task Protocol
If T002 finds no exported rule that takes a file list, mark it `[B]`, record the merged `module.exports` list in `goal.md` section 4 and report to the coordinator. Do not copy the rule into a bots file and do not edit the checker.
