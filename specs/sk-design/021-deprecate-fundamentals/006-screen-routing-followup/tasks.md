---
title: "Tasks: Phase 6: screen-routing-followup"
description: "Ordered tasks and checks for moving screen design prompts to sk-code and adding the concept-screen rules."
trigger_phrases:
  - "screen routing followup tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: screen-routing-followup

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

**Variables**: `ADV` is `.skilled/skills/system-skilled-advisor/runtime`, `SC` is `.skilled/skills/sk-doc/sk-create-skill/scripts`, `SD` is `.skilled/skills/sk-design`, `CODE` is `.skilled/skills/sk-code` and `P` is this packet folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Measure the 26-prompt replay before any edit. Verify: the replay prints 13 / 26. Evidence: the Measured Behavior block in `spec.md`.
- [x] T002 Find the cause in the scored vocabulary (`$SD/SKILL.md`). Verify: `git show 0e9af428e97:$SD/SKILL.md | rg -n 'Keywords: design'` prints the comment that starts with the bare word. Evidence: the diff removes that word.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Remove the bare `design` keyword and correct the rule about scored vocabulary (`$SD/SKILL.md`). Verify: `rg -n '^<!-- Keywords' $SD/SKILL.md` prints a line that starts with "style reference".
- [x] T004 Retire four stale signals and add six chart and diagram phrases (`$SD/graph-metadata.json`). Verify: `rg -c 'anti-slop ui' $SD/graph-metadata.json` prints nothing and the ten sk-design replay rows stay correct.
- [x] T005 Add the screen and mockup phrases to the hub and its copies (`$CODE/hub-router.json`, `$CODE/ROUTER.md`, `$CODE/graph-metadata.json` and `$CODE/sk-code-frontend/ROUTER.md`). Verify: `node $SC/ci-hub-vocabulary-source.cjs` exits 0.
- [x] T006 Add rules H37, H38 and H39 and point the reading-side notes at them (`$CODE/sk-code-frontend/references/web-visual-hierarchy.md`). Verify: `rg -c '^### H3[789]' $CODE/sk-code-frontend/references/web-visual-hierarchy.md` prints 3.
- [x] T007 Change the gold row `fresh-skill-07` and add four golden rows (`$ADV/scripts`). Verify: `rg -c 'golden-design-' $ADV/scripts/fixtures/gate2-golden-prompts.jsonl` prints 4.
- [x] T008 Add `/design:extract` as an intent signal (`$SD/graph-metadata.json`). Verify: `(cd $ADV && npx vitest run tests/command-routing-slice.vitest.ts)` prints 12 passed. Evidence: without the signal the row `cmd-design-extract-typed-01` lost its sk-design result and two tests failed.
- [x] T009 Bump the versions, write four changelogs and regenerate the manifests and `skill-graph.json`. Verify: `node .skilled/bin/compiled-route-guard.cjs` reports every hub fresh.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Rerun the replay. Verify: it prints 24 / 26 with all ten sk-design rows correct. Evidence: the two misses are listed in `implementation-summary.md`.
- [x] T011 Run the routing gates of `routing-registry-drift.yml`. Verify: each exits 0. Evidence: the Verification table in `implementation-summary.md`.
- [x] T012 Run the full advisor suite (`$ADV`). Verify: `npx vitest run` in four shards. Evidence: 3,626 passed, 4 skipped and 1 failed. The failure is the scorer latency test, a timing check. Run alone it failed once and then passed, and it also failed on an unmodified export of HEAD, so machine load explains it
- [x] T013 Run the packet validator (`$P`). Verify: `validate.sh $P --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The packet gate prints `RESULT: PASSED` and every acceptance row is Met
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] Requirements documented in `spec.md`. Evidence: REQ-001 to REQ-007.
- [x] CHK-002 [P0] Technical approach defined in `plan.md`. Evidence: `plan.md` section 3 names each component.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: the replay, the gates and the suite all ran.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Every edited JSON file parses. Evidence: `skill_graph_compiler.py --validate-only` and the parent-skill checks read them and exit 0.
- [x] CHK-011 [P0] No scorer code changed. Evidence: `git diff --name-only` lists no file under `$ADV/lib`.
- [x] CHK-012 [P1] No bare generic word is a new signal. Evidence: the only entry without a space in `code-frontend-visual` is `focus-visible`, which was there before.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: every row of `acceptance-criteria.md` is Met.
- [x] CHK-021 [P0] Manual testing complete. Evidence: the 26-prompt replay prints 24 / 26.
- [x] CHK-022 [P1] Edge cases tested. Evidence: four prompts that say "design" without naming a screen are in the replay, and three avoid sk-design.
- [x] CHK-023 [P1] Failures compared with an unmodified export of HEAD. Evidence: the command baseline failure had one row this change caused, and T008 fixed it.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The finding has one class: `cross-consumer`. One scored word changed the route of every design prompt.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: `rg -n '<!-- Keywords:' .skilled/skills/*/SKILL.md` lists the scored comments.
- [x] CHK-FIX-003 [P0] Consumer inventory completed. Evidence: `ci-hub-vocabulary-source.cjs` and `verify-router-sync.cjs` compare every copy and pass.
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed in `plan.md`. Evidence: 12 sk-code rows, 10 sk-design rows and 4 rows for neither.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: the diff holds phrases, prose, versions and generated hashes only.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks synchronized. Evidence: all three name the same files and the same 24 / 26 result.
- [x] CHK-042 [P2] README updated. Evidence: `$CODE/sk-code-frontend/README.md` names the concept-screen use.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files kept out of the repository. Evidence: `git status --short` lists only the files of this phase.
- [x] CHK-051 [P1] `scratch/` holds only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 8 | 8/8 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-22
<!-- /ANCHOR:summary -->

---



