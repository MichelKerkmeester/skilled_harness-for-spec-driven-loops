---
title: "Tasks: Phase 10: builder-rules-and-gate"
description: "Ordered tasks of phase 10, each with the check that proves it."
trigger_phrases:
  - "builder rules and gate tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: builder-rules-and-gate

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

`B` is `.skilled/skills/system-skilled-bots`. Test commands run from `B/backend`, the others from the repository root.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the start commit and the results of the last green CI run for the bots suite (`scratch/baseline.txt`). Verify: the file holds a commit id and the totals of that run.
- [ ] T002 Run the gate by hand inside the capture lock on a clean and on a broken change and note each program it needs (`scratch/gate-in-lock.md`). Verify: the file holds both exit codes, one of them 0 and one of them 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the copy picker and the field `skCode` (`B/backend/factory/clone-prep.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts` exits 0.
- [ ] T004 Add the gate step with the word `quality-failed` (`B/backend/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-guard.vitest.ts` exits 0.
- [ ] T005 Read the review rules from the picked copy (`B/backend/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0.
- [ ] T006 Accept `factory.txt` in the gallery gate and the setup and rename the ticket bot (`B/scripts/recipe-instantiate.cjs`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: ticket` and no `FAIL`.
- [ ] T007 Leave factory texts out of the public copy (`B/scripts/public-export.mjs`). Verify: `npx vitest run tests/public-export.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Read the whole change for what can be left out and for copied code (`spec.md`). Verify: the list of what was cut stands in `implementation-summary.md`, or the line that nothing was.
- [ ] T009 Run the type check, the gallery gate and the whole suite once from the final state (`B/backend/package.json`). Verify: `npm run typecheck`, `node B/scripts/recipe-instantiate.cjs --check` and `npm test` exit 0.
- [ ] T010 Write the summary and close the papers (`implementation-summary.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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
- **Criteria**: See `acceptance-criteria.md`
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

- [ ] CHK-001 [P0] The operator said yes to building this phase
- [ ] CHK-002 [P0] The Setup tasks have their results in `scratch/`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0
- [ ] CHK-011 [P0] The quality gate of `sk-code` finds no blocker in the changed files
- [ ] CHK-012 [P1] No module, option or test was added that no requirement needs
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole suite passed once from the final state
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No token or secret reaches a bot, a log or a report
- [ ] CHK-031 [P0] Text from outside is named as data in the bot text and checked by the program
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The recipe gallery names the bot as it now is. Phase 018 brings the other guides over
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Notes of the build stand in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 3 | 0/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
