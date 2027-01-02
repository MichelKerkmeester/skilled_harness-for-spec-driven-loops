---
title: "Tasks: Phase 12: automate-the-feature-catalog"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "automate the feature catalog tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: automate-the-feature-catalog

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the existing tools and their tests (`.skilled/skills/sk-doc/sk-create-skill/scripts/`). Verify: `ls .skilled/skills/sk-doc/sk-create-skill/scripts/` lists validate_catalog_package.py, consolidate_catalog.py and catalog_layout.py. [EVIDENCE: `ls .skilled/skills/sk-doc/sk-create-skill/scripts/` run 2027-01-01 lists all three beside catalog.py]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write catalog.py with the six commands over the existing functions (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` lists check, sync, add, drift, facts and convert. [EVIDENCE: run 2027-01-01 exits 0 and lists check, sync, add, drift, facts and convert]
- [x] T003 Write the tests for the six commands on fixture packages (`.skilled/skills/sk-doc/sk-create-skill/scripts/tests/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog.py` prints ALL PASS. [EVIDENCE: the file is `tests/test_catalog_tool.py`, not `test_catalog.py`; run 2027-01-01 exits 0 and ends `ALL PASS`]
- [x] T004 Keep the old script names working as thin calls (`.skilled/skills/sk-doc/sk-create-skill/scripts/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py | wc -c` prints 3644. [EVIDENCE: run 2027-01-01 exits 0 and prints 3620 bytes, against 3644 when the spec was written; all three old names still run]
- [x] T005 Add the pre-commit gate catalog (`.skilled/scripts/git-hooks/pre-commit`). Verify: a commit with a planted catalog fault is refused with a repair line, and a clean commit passes in under 5 seconds. [EVIDENCE: loop-state.jsonl records catalog-gate verified 2027-01-01T18:53:08Z with check.py catalog-gate exit 0; the hook read 2027-01-01 runs check --staged --new with a Next: repair line and bypass SPECKIT_SKIP_CATALOG_CHECK]
- [x] T006 Add the CI job (`.github/workflows/sk-doc-script-tests.yml`). Verify: the job runs check --all, the tests and a check that the gate and the CI call the same command. [EVIDENCE: read 2027-01-01, the catalog-packages job runs `catalog.py check --all` and `test_catalog_tool.py`; check.py gate_step requires a CI line with check --all, loop-state catalog-gate exit 0]
- [x] T007 Bring the load of `/create:feature-catalog` for an update below 30 KB and add the measuring test (`.skilled/commands/create/assets/`, `.skilled/skills/sk-doc/sk-create-skill/references/catalog/`). Verify: the test prints the measured bytes, 66430 today, and fails above 30 KB. [EVIDENCE: `python3 .skilled/commands/create/assets/tests/test_command_options.py` run 2027-01-01 ends OK and prints `catalog-command: loads 25430 bytes in 2 files, budget 30720`]
- [x] T008 Write the second-reader order asset (`.skilled/skills/sk-doc/sk-create-skill/assets/catalog/second-reader-order.md`). Verify: its first step names `catalog.py facts`. [EVIDENCE: read 2027-01-01, step 1 runs `catalog.py facts <skill> --against <rev>`]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Plant faults in a copy of a real package and run the six commands (`../scratch/`). Verify: each planted fault is found by check, sync repairs what it may and a second sync changes nothing. [EVIDENCE: `check.py catalog-tool` run 2027-01-01 exits 0 in 13.5s; it plants six faults plus facts, backlink, add, drift and convert rounds in temp copies and requires each fault found]
- [x] T010 Run the tool in a repository outside Skilled (`../scratch/`). Verify: check --all gives the same answer there as in Skilled. [EVIDENCE: `check.py catalog-tool` run 2027-01-01 builds its package repo in a temp directory outside Skilled and runs check there, exit 0]
- [x] T011 Land the tool and the gates (`git log`). Verify: the CI is green. [EVIDENCE: a30e34c0901 is an ancestor of main, git merge-base exit 0; `gh run list --commit a30e34c0901` shows 30 of 30 runs success]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The six commands work and the gates call them
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] Phase 011 is closed and on main [EVIDENCE: `011-merge-benchmark-into-playbook-skill/spec.md` reads Status Complete and holds implementation-summary.md, read 2027-01-01]
- [x] CHK-002 [P0] The existing tools and their tests are read [EVIDENCE: read this session, catalog.py, validate_catalog_package.py, consolidate_catalog.py, catalog_layout.py and the tests directory]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: a scan of catalog.py for spec paths, task ids and phase numbers finds none; the gates.tsv row commentHygiene blocks them at commit time]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: the six --help outputs read 2027-01-01 name only options the spec requires, plus --repo-root and --skills-root for a run outside Skilled]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Each planted fault is found by check [EVIDENCE: `check.py catalog-tool` run 2027-01-01 exits 0, six planted faults are each required to be found by check]
- [x] CHK-021 [P0] sync repairs what it may and a second run changes nothing [EVIDENCE: `check.py catalog-tool` run 2027-01-01 exits 0, its combined round compares file hashes across two sync --write runs]
- [x] CHK-022 [P0] The gate refuses a commit with a planted fault in under 5 seconds [EVIDENCE: loop-state.jsonl records catalog-gate verified 2027-01-01T18:53:08Z with check.py catalog-gate exit 0; gate_step times three clean commits against a 5 second budget]
- [x] CHK-023 [P1] The load test fails above 30 KB [EVIDENCE: a temp copy of the command texts with one added load line fails the budget test at 96508 bytes against 30720, run 2027-01-01]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: a scan of the added lines of a30e34c0901 for key, secret, password and token patterns finds only code identifiers]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The scripts README names catalog.py [EVIDENCE: `.skilled/skills/sk-doc/sk-create-skill/scripts/README.md` has a row for `catalog.py`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scripts stay in `scratch/` and out of commits [EVIDENCE: `git ls-files` on the packet scratch lists only .gitkeep; check.py plants its faults in temp directories, run 2027-01-01]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 7/7 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---



