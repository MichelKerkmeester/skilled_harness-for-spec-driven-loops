---
title: "Tasks: Phase 5: alignment-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "alignment fixes tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: alignment-fixes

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

`H` is `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`. `RUN` is `~/.local/state/local-skilled-alignment/.scratch-skilled-space/20261216T133212Z`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the fix plan and findings (`RUN/fix-plan.md`). Verify: every in-scope id has a task below. Evidence: A-1 to A-9, D-1 to D-4, B-01 to B-11, C-01 to C-11 and CRITIC-1 to CRITIC-7 map to T004 to T014.
- [x] T002 Checkpoint the tree and fast-forward the clone to GitHub main (scratch clone root). Verify: `git log -1` shows `d5d8ef3804e`. Evidence: the reapply had no conflicts, and `RUN/checkpoint-162528.patch` holds the pre-merge edits.
- [x] T003 Check the Code Mode tool names the new scenarios use (Code Mode `list_tools`). Verify: both names are listed. Evidence: `peekaboo.peekaboo.permissions` and `chrome_devtools_headless.chrome_devtools_headless.list_pages`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Fix the script failure paths A-3 to A-8 (`H`). Verify: the suite covers each. Evidence: login exit status at `H:321-322`, missing values at `H:115`, timeout cleanup at `H:289-290`, pid identity at `H:183`, JSON escaping at `H:64`, port range at `H:136-137`.
- [x] T005 Add the script test suite for A-1 (`shared/scripts/tests/headless-profile.test.sh`). Verify: it prints `36 passed, 0 failed`. Evidence: the run in T015.
- [x] T006 Report a broken Peekaboo entry as WARN and test all four states, A-2 and A-9 (`.skilled/commands/doctor/scripts/mcp-doctor.sh:350-365`, `tests/mcp-doctor.test.sh:201,216`). Verify: the suite prints `25 passed, 0 failed`.
- [x] T007 Surface the Peekaboo check in the command assets, D-4 (`.skilled/commands/doctor/assets/doctor-mcp-debug.yaml:23-28`, `doctor-mcp-presentation.txt`). Verify: `rg -n peekaboo` finds both.
- [x] T008 Add router vocabulary and advisor signals, D-1 to D-3 (`hub-router.json:35,114`, `ROUTER.md:37`, `mcp-browser-use/graph-metadata.json:179`, `mcp-code-mode/graph-metadata.json:57`, `system-skilled-doctor/graph-metadata.json:98`). Verify: the probes in T016.
- [x] T009 [P] Chrome DevTools docs, B-01, B-02, B-04, B-09, C-03, C-05 (`assets/utcp-chrome-devtools-manuals.md:17`, `SKILL.md:229`, `feature-catalog/mcp-parallel-instances/headless-instance.md`, playbook BDG-023 at `manual-testing-playbook.md:361`, `README.md:95`). Verify: the catalog and playbook validators pass.
- [x] T010 [P] Aside docs, B-05, B-07, CRITIC-3 (`feature-catalog/headless/headless-signed-in-runs.md`, ASD-031 at `manual-testing-playbook.md:110`, `README.md:50`). Verify: catalog `--strict` PASS, playbook PASS with 39 scenarios.
- [x] T011 [P] Bladebro docs, B-06, B-08, CRITIC-4 (`clone-mode.md:33`, BB-016 at `manual-testing-playbook.md:20`, `README.md:22`). Verify: catalog and playbook PASS.
- [x] T012 [P] Code Mode and doctor playbooks, CRITIC-1, B-10, B-11 (CM-028 and CM-029 at `mcp-code-mode/manual-testing-playbook/manual-testing-playbook.md:94`, DOC-413 at `system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md:413`, `doctor-mcp-debug.md:3`). Verify: 30 Code Mode scenarios, next free doctor number DOC-414.
- [x] T013 READMEs, release notes, env and versions, CRITIC-2, C-01, C-06 to C-11 (`mcp-browser-use/README.md:34,73`, `README.md:641,657`, `.skilled/changelog/skilled/v4.2.2.0.md:159-161,590`, `.env.example:457`, six skill versions and changelogs). Verify: `check-release-coverage.cjs` prints `STATUS=OK required=6 missing=0`.
- [x] T014 Reconcile phases 1 to 4, CRITIC-5 to CRITIC-7 (`../spec.md`, `../004-publish-and-repin/spec.md:48,102,121`, each phase's `acceptance-criteria.md`). Verify: `validate.sh --strict` passes on each with full AC coverage.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T015 Run both suites. Verify: `36 passed, 0 failed` and `25 passed, 0 failed`. Evidence: both printed on 2026-12-16 in this session.
- [x] T016 Probe the advisor on a scratch copy of the Skilled database patched with this tree's three metadata files. Verify: the headless and `set up Peekaboo` probes go top-1 to mcp-browser-use (0.95) and mcp-code-mode (0.85). Evidence: both routed, and the screenshot and TypeScript controls stayed on mcp-browser-use and sk-code. The doctor probe still goes to sk-code, see the implementation summary.
- [x] T017 Rebuild the skill graph and check freshness. Verify: `skill-graph-freshness.cjs --strict` prints SIGNAL DRIFT none. Evidence: none.
- [x] T018 Rerun the router signal check, the battery and the alignment check. Verify: no in-scope finding open. Evidence: `generate-router-intent-signals.cjs --check --hub mcp-browser-use` printed missing 0, orphans 0. The battery rerun found three rows this change had broken (stale `mcp-code-mode` and `system-skilled-doctor` leaf manifests and aliases, a stale `mcp-tooling` compiled route) plus two mode README paths, all fixed, with `XDG_STATE_HOME` listed in `.env.example`. `/local-alignment :auto --recheck` wrote `/Users/michelkerkmeester/.local/state/local-skilled-alignment/.scratch-skilled-space/20261216T154746Z/recheck.md`: 4 resolved, 0 new, and the 2 open findings are C-02 and D-5, both out of scope. Every open battery row is pre-existing or needs a file the sparse clone leaves out.
- [x] T019 Validate this phase and the parent, then save continuity. Verify: `RESULT: PASSED` for both. Evidence: both passed after the rebase, and the save wrote 005's continuity. Skilled main took the fix as `bcd41c47a83`, Product Owner re-pinned to it as `14dc3c9f` and Barter carried that as `c5274bd70`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed, shown by the alignment rerun in T018
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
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

A finding left unfixed carries its reason in `spec.md` Out of Scope.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: REQ-001 to REQ-007.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: plan section 3.
- [x] CHK-003 [P1] Dependencies identified and available Evidence: plan section 6.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `bash -n` passes on the script, its suite, the doctor and its suite Evidence: `bash -n` printed nothing and exited 0 for all four files.
- [x] CHK-011 [P0] No new warning in either suite Evidence: 36 and 25 passed, 0 failed.
- [x] CHK-012 [P1] Every `die` path in the script has a test Evidence: T004 and T005.
- [x] CHK-013 [P1] Code follows project patterns Evidence: the doctor keeps its `record_pass`, `record_warn` and `record_skip` helpers.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: acceptance-criteria.md, every row Met.
- [x] CHK-021 [P0] Both suites pass Evidence: T015.
- [x] CHK-022 [P1] Edge cases tested Evidence: missing values, port 0 and 65536, newline in the state path.
- [x] CHK-023 [P1] Error scenarios validated Evidence: login failure, startup timeout, broken Peekaboo entry.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class Evidence: script and doctor findings are `class-of-bug`, docs and versions are `cross-consumer`, CRITIC-5 to CRITIC-7 are `matrix/evidence`.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed Evidence: every `die` in the script and every option with a value were checked, not only the one each finding named.
- [x] CHK-FIX-003 [P0] Consumer inventory completed Evidence: `rg -n 'headless-profile|chrome_devtools_headless|peekaboo'` over the skills and root docs, each hit updated or already current.
- [x] CHK-FIX-004 [P0] Process-signal fix includes adversarial cases Evidence: the suite covers a stale pid file naming an unrelated process, which reads as stopped and is never signaled.
- [x] CHK-FIX-005 [P1] Matrix axes and row count listed Evidence: plan addendum.
- [x] CHK-FIX-006 [P1] Hostile env variant executed Evidence: every run passes its own `SKILLED_HEADLESS_STATE` through `env` (`tests/headless-profile.test.sh:69`).
- [x] CHK-FIX-007 [P1] Evidence pinned to a fix SHA Evidence: Skilled `bcd41c47a83`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets Evidence: `.env.example` gains only the state folder variable.
- [x] CHK-031 [P0] Input validation implemented Evidence: port range and missing values exit 2.
- [x] CHK-032 [P1] N/A, no auth surface changes.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] Code comments keep the durable reason and name no packet id
- [x] CHK-042 [P2] README updated Evidence: T013.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: `scratch/checkpoint-20261216T1520.patch`.
- [x] CHK-051 [P1] scratch/ cleaned before completion Evidence: only `.gitkeep` is left, and the checkpoint patch moved to the alignment run folder.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
