---
title: "Tasks: Phase 5: open-ends"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "open ends tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: open-ends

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.

`D` is `.skilled/skills/system-deep-loop/runtime`. `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Reproduce the test type errors on main (`$D/tests/unit/fanout-pool.vitest.ts`). Verify: `npm run typecheck:tests` in `$D` prints four errors at lines 1691, 1702, 1703 and 1706.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Declare `pool?: string` on `PoolItem` and replace the three casts with `item.pool` (`$D/tests/unit/fanout-pool.vitest.ts`). Verify: `npm run -s typecheck:tests` in `$D` exits 0 and `npx vitest run tests/unit/fanout-pool.vitest.ts` prints 60 passed.
- [x] T003 Add the failing case for a past prose time before a future one (`$D/tests/unit/executor-audit-provider-reset.vitest.ts`). Verify: before T004 it fails with `expected null to be 1797523200000`.
- [x] T004 Try prose times in text order and return the first still ahead (`$D/lib/deep-loop/executor-audit.ts`). Verify: the reset suite prints 7 passed and `npm run -s typecheck` in `$D` exits 0.
- [x] T005 Add the failing case for one space against a run of spaces (`$C/tests/chat.rs`). Verify: before T006 it fails with `"release date" at the narrow width`, left `[]`.
- [x] T006 Fold whitespace runs to one space in `transcript_matches` for the text and the query (`$C/src/layout/chat.rs`). Verify: `cargo test --locked --test chat` prints 222 passed, 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings` in `$C`. Verify: both exit 0.
- [x] T008 Update the catalog sentence and the sibling records (`$D/feature-catalog/executor/executor-audit.md`, `../001-chain-step-loss-notice/tasks.md`, `../002-provider-reset-delay/tasks.md`, `../decision-record.md`). Verify: `rg -n 'first one still ahead' $D/feature-catalog/executor/executor-audit.md` prints one line.
- [x] T009 Run the post-merge gate on main: bots vitest and typecheck, deep-loop vitest and `typecheck:tests`, cargo test, clippy. Verify: each prints 0 failed or exits 0. Observed on merge `7e78430b62a`: bots 3521 passed, deep-loop 4580 passed, cargo 1199 passed, 0 failed, and both typechecks, clippy and fmt exit 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `../decision-record.md` ADR-002 and ADR-003
<!-- /ANCHOR:cross-refs -->

---
