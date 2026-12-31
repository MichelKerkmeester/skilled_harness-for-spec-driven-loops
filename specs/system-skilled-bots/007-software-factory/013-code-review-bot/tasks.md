---
title: "Tasks: Phase 13: code-review-bot"
description: "Ordered tasks of phase 13, each with the check that proves it."
trigger_phrases:
  - "code review bot tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: code-review-bot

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

`B` is `.skilled/skills/system-skilled-bots`. Test commands run from `B/backend`, the others from the repository root.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the tests that name the three old bots and list what each one proves (`scratch/tests-in-use.md`). Verify: the file names every hit of `rg -l 'factory-review|commit-reviewer|clickup-code-review' B/backend/tests`.
- [ ] T002 Try to fill the start of a sample from a parameter (`B/assets/recipes/code-review/recipe.json`). Verify: the gallery gate accepts or refuses it, and the result is written in `scratch/tests-in-use.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the two texts and the parameters (`B/assets/recipes/code-review/`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: code-review`.
- [ ] T004 Remove the three old folders and move their tests (`B/backend/tests/recipe-gate.vitest.ts`). Verify: `npx vitest run tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts tests/factory-recipes.vitest.ts tests/factory-review.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T005 Read the whole change for what can be left out and for copied code (`spec.md`). Verify: the list of what was cut stands in `implementation-summary.md`, or the line that nothing was.
- [ ] T006 Run the type check, the gallery gate and the whole suite once from the final state (`B/backend/package.json`). Verify: `npm run typecheck`, `node B/scripts/recipe-instantiate.cjs --check` and `npm test` exit 0.
- [ ] T007 Write the summary and close the papers (`implementation-summary.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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
