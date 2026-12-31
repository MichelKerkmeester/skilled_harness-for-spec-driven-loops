---
title: "Tasks: Phase 13: one-command-board"
description: "The tasks of phase 13 in order, each with the command that proves it."
trigger_phrases:
  - "one command board tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: one-command-board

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

- [ ] T001 Write the failing cases for `show` and `--out` (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs`). Verify: they fail.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add `show` and `--out` (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs`). Verify: the cases of T001 pass.
- [ ] T003 Write the command (`.skilled/commands/design/board.md`). Verify: `wc -c` prints at most 2000 and the command validator passes.
- [ ] T007 Build the board again after a save (`.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts`). Verify: `check.cjs refresh` of phase 015 exits 0.
- [ ] T004 Refresh the runtime mirrors of the commands. Verify: the mirror check prints no drift.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T005 Run the three calls on a packet of 159 phases with `--out`. Verify: the page opens and the packet is unchanged.
- [ ] T006 Run all tests of the mode. Verify: the suite prints `fail 0`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



