---
title: "Tasks: Phase 15: upkeep-bot"
description: "Ordered tasks of phase 15, each with the check that proves it."
trigger_phrases:
  - "upkeep bot tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: upkeep-bot

<!-- SPECKIT_LEVEL: 3 -->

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

- [ ] T001 List every place that looks at the rule `standards` or at the bot's rule (`scratch/rule-places.md`). Verify: the file holds every hit of `rg -n "'standards'|\.rule\b" B/backend/factory`, each with keep or change.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Write the guard cases for the merged bot first (`B/backend/tests/factory-publisher-guard.vitest.ts`). Verify: the new cases fail before T003 and pass after it.
- [ ] T003 Decide the guard by the item kind (`B/backend/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-guard.vitest.ts` exits 0.
- [ ] T004 Add the chore, its limits and the refusal (`B/backend/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts` exits 0.
- [ ] T005 Find the bot by its chore, end an item by its kind and keep the chore out of the plain proposals (`B/backend/factory/feeder.ts`). Verify: `npx vitest run tests/factory-standards.vitest.ts tests/factory-upkeep.vitest.ts` exits 0.
- [ ] T006 Add the chore to the known ones and point the table at the new recipe (`B/backend/factory/setup.ts`). Verify: `npx vitest run tests/factory-setup.vitest.ts` exits 0.
- [ ] T007 Write the one text and remove the two old folders (`B/assets/recipes/upkeep/factory.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: upkeep`.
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
- **Decisions**: See `decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|---|---|---|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The operator said yes to building this phase
- [ ] CHK-002 [P0] The Setup tasks have their results in `scratch/`
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0
- [ ] CHK-011 [P0] The quality gate of `sk-code` finds no blocker in the changed files
- [ ] CHK-012 [P1] No module, option or test was added that no requirement needs
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole suite passed once from the final state
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No token or secret reaches a bot, a log or a report
- [ ] CHK-031 [P0] Text from outside is named as data in the bot text and checked by the program
<!-- /ANCHOR:security -->

<!-- ANCHOR:arch-verify -->
## L3: Architecture Verification

- [ ] CHK-100 [P0] The change follows each record in `decision-record.md`, or a new record says why not
- [ ] CHK-101 [P1] Each record names the options that were refused and the way back
<!-- /ANCHOR:arch-verify -->

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The recipe gallery names the bot as it now is. Phase 018 brings the other guides over
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Notes of the build stand in `scratch/` only
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 9 | 0/9 |
| P1 Items | 4 | 0/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
