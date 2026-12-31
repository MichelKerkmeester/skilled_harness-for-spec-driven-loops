---
title: "Tasks: Phase 16: deep-loop-and-follow-ups"
description: "Ordered tasks of phase 16, each with the check that proves it."
trigger_phrases:
  - "deep loop and follow ups tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: deep-loop-and-follow-ups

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

- [ ] T001 Read where each deep-loop recipe leaves its state and whether research takes the same executor route as review (`scratch/deep-loop.md`). Verify: the file cites a line of `.skilled/commands/deep/review.md` and of `.skilled/commands/deep/research.md`.
- [ ] T002 Compare the two readers of notes and threads by file type, depth and memory of what was read (`scratch/readers.md`). Verify: the file holds one row per point with both values.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write `deep-loop` and remove its two sources (`B/assets/recipes/deep-loop/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: deep-loop`.
- [ ] T004 Write `follow-ups` and remove its two sources (`B/assets/recipes/follow-ups/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: follow-ups`.
- [ ] T005 Move the hand-off example to the guide (`B/USER-GUIDE.md`). Verify: `rg -n 'hand-off' B/USER-GUIDE.md` prints its heading and the recipe folder is gone.
- [ ] T006 Move the tests to the new names (`B/backend/tests/recipe-smoke.vitest.ts`). Verify: `npx vitest run tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts tests/ticket-proposals.vitest.ts tests/cli-tickets.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Read the whole change for what can be left out and for copied code (`spec.md`). Verify: the list of what was cut stands in `implementation-summary.md`, or the line that nothing was.
- [ ] T008 Run the type check, the gallery gate and the whole suite once from the final state (`B/backend/package.json`). Verify: `npm run typecheck`, `node B/scripts/recipe-instantiate.cjs --check` and `npm test` exit 0.
- [ ] T009 Write the summary and close the papers (`implementation-summary.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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
