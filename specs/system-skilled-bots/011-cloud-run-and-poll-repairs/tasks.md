---
title: "Tasks: Cloud run and poll repairs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cloud run and poll repairs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Cloud run and poll repairs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the failing tests (`runtime/tests/delegate.vitest.ts`, `runtime/tests/event-intake.vitest.ts`). Verify: `npx vitest run` prints 3 failed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Skip local checks after every clean delegated run (`runtime/lib/runner.ts`). Verify: the delegate suite passes.
- [x] T003 Quarantine an unknown start (`runtime/lib/request-drain.ts`). Verify: the delegate suite passes.
- [x] T004 Yield before each ClickUp entry (`runtime/lib/event-intake.ts`). Verify: the intake suite passes.
- [x] T005 Add the harness to CI (`.github/workflows/bots-runtime.yml`). Verify: the harness prints 38 passed, 0 failed.
- [x] T006 Let the report finish (`ci-router-vocabulary-reach.cjs`). Verify: its suite prints pass 4.
- [x] T007 Update guides, changelogs and version 1.2.2.0. Verify: `rg -n 'started-unknown' USER-GUIDE.md` prints two lines.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the whole bots suite and the type check. Verify: three parts exit 0.
- [x] T009 Merge to main and read the CI result. Verify: the bots job is green. Evidence: `b93a135c96e` on main, 20 of 20 CI runs passed, Bots Runtime Tests among them.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (whole suite and both commit harnesses run by hand, no live cloud run)
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



