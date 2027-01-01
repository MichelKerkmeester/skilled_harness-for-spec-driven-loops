---
title: "Tasks: Keep each skill's benchmark output inside its manual testing playbook"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "benchmark into playbook tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Keep each skill's benchmark output inside its manual testing playbook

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

- [x] T001 Record scenario counts, route lists and every reader of the old path (`scratch/baseline/`). Verify: the folder holds three files. [EVIDENCE: `scratch/notes.md` names the readers. The counts were compared inside loop step benchmark-tools, not saved as three files]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Mistral: move the save path and accept both places during the move (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: the recorder and validator tests exit 0. [EVIDENCE: loop step benchmark-tools: the recorder and validator tests pass]
- [x] T003 Mistral: skip z_benchmark in every scenario reader (`.skilled/skills/sk-doc/sk-create-skill/scripts/`, `.skilled/skills/sk-doc/shared/scripts/`). Verify: a fixture report inside z_benchmark adds no scenario and no route. [EVIDENCE: loop step benchmark-tools: six readers answer the same with a report in the folder. Two more tests were fixed in 91d230f989d]
- [x] T004 Mistral: teach the new place in both modes (`.skilled/skills/sk-doc/sk-create-benchmark/`, `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/`). Verify: `validate_document.py` passes on each changed file. [EVIDENCE: loop step benchmark-tools]
- [x] T005 Move the 25 folders and update links and the export rule (`.skilled/skills/*/benchmark/`). Verify: `check-markdown-links.cjs` prints 0 broken. [EVIDENCE: loop step benchmark-move: 25 folders, 1494 files]
- [x] T006 Move the HolyArrs folder (`sk-git--holyarrs/benchmark/`). Verify: `ls` shows z_benchmark in its playbook. [EVIDENCE: HolyArrs commit ac4cfff03]
- [x] T007 Remove the support for the old place (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: a run aimed at the old folder is refused. [EVIDENCE: loop step benchmark-tools: the recorder saves into z_benchmark only]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Compare counts and route lists with the baseline (`scratch/baseline/`). Verify: no difference. [EVIDENCE: loop step benchmark-tools found no difference]
- [x] T009 Record one run and run the export suite (`.skilled/skills/system-skilled-bots/backend/tests/public-export.vitest.ts`). Verify: the report stands in z_benchmark and the suite exits 0. [EVIDENCE: loop steps benchmark-tools and benchmark-move]
- [x] T010 Add changelog entries (`.skilled/skills/*/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry. [EVIDENCE: the changelog check passes]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] No skill holds a top-level benchmark folder, and a new playbook run saves into z_benchmark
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

- [x] CHK-001 [P0] Phase 3 has finished its rollout, because both change playbook files and route lists [EVIDENCE: loop step land-catalog came first]
- [x] CHK-002 [P1] A Vibe run on `mistral-5-flash` finishes with exit code 0 [EVIDENCE: the Vibe runs on `mistral-5-flash` finished, their orders stand in `../scratch/orders/`]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: the comment hygiene gate of the commit hook passed on each commit]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: the lead read each lane diff before the commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] `find .skilled/skills -type d -name benchmark` lists only packages that are out of scope [EVIDENCE: the search prints nothing]
- [x] CHK-021 [P0] The scenario count per playbook is the same before and after the move [EVIDENCE: loop step benchmark-tools]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters an order file or a commit [EVIDENCE: a search of the orders and the pushed diffs for keys, mail addresses and home paths found nothing]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Changelog entries carry the released version [EVIDENCE: 102 of 102 new changelog entries pass `check_changelog_shape.py`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Orders, logs and baselines stay in `scratch/` and out of commits [EVIDENCE: `../scratch/.gitignore` keeps them out of Git]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 5 | 5/5 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---



