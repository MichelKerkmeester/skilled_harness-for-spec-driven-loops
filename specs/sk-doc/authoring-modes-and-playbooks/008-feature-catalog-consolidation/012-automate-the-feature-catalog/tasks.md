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

- [ ] T001 Read the existing tools and their tests (`.skilled/skills/sk-doc/sk-create-skill/scripts/`). Verify: `ls .skilled/skills/sk-doc/sk-create-skill/scripts/` lists validate_catalog_package.py, consolidate_catalog.py and catalog_layout.py.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Write catalog.py with the six commands over the existing functions (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` lists check, sync, add, drift, facts and convert.
- [ ] T003 Write the tests for the six commands on fixture packages (`.skilled/skills/sk-doc/sk-create-skill/scripts/tests/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog.py` prints ALL PASS.
- [ ] T004 Keep the old script names working as thin calls (`.skilled/skills/sk-doc/sk-create-skill/scripts/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py | wc -c` prints 3644.
- [ ] T005 Add the pre-commit gate catalog (`.skilled/scripts/git-hooks/pre-commit`). Verify: a commit with a planted catalog fault is refused with a repair line, and a clean commit passes in under 5 seconds.
- [ ] T006 Add the CI job (`.github/workflows/sk-doc-script-tests.yml`). Verify: the job runs check --all, the tests and a check that the gate and the CI call the same command.
- [ ] T007 Bring the load of `/create:feature-catalog` for an update below 30 KB and add the measuring test (`.skilled/commands/create/assets/`, `.skilled/skills/sk-doc/sk-create-skill/references/catalog/`). Verify: the test prints the measured bytes, 66430 today, and fails above 30 KB.
- [ ] T008 Write the second-reader order asset (`.skilled/skills/sk-doc/sk-create-skill/assets/catalog/second-reader-order.md`). Verify: its first step names `catalog.py facts`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Plant faults in a copy of a real package and run the six commands (`../scratch/`). Verify: each planted fault is found by check, sync repairs what it may and a second sync changes nothing.
- [ ] T010 Run the tool in a repository outside Skilled (`../scratch/`). Verify: check --all gives the same answer there as in Skilled.
- [ ] T011 Land the tool and the gates (`git log`). Verify: the CI is green.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The six commands work and the gates call them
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

- [ ] CHK-001 [P0] Phase 011 is closed and on main
- [ ] CHK-002 [P0] The existing tools and their tests are read
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The comment hygiene check passes on changed code
- [ ] CHK-011 [P1] No case or option serves an unlikely failure
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Each planted fault is found by check
- [ ] CHK-021 [P0] sync repairs what it may and a second run changes nothing
- [ ] CHK-022 [P0] The gate refuses a commit with a planted fault in under 5 seconds
- [ ] CHK-023 [P1] The load test fails above 30 KB
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal value enters a commit
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The scripts README names catalog.py
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Scripts stay in `scratch/` and out of commits
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 0/7 |
| P1 Items | 4 | 0/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: pending
<!-- /ANCHOR:summary -->

---



