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

- [ ] T001 Record scenario counts, route lists and every reader of the old path (`scratch/baseline/`). Verify: the folder holds three files.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Mistral: move the save path and accept both places during the move (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: the recorder and validator tests exit 0.
- [ ] T003 Mistral: skip z_benchmark in every scenario reader (`.skilled/skills/sk-doc/sk-create-skill/scripts/`, `.skilled/skills/sk-doc/shared/scripts/`). Verify: a fixture report inside z_benchmark adds no scenario and no route.
- [ ] T004 Mistral: teach the new place in both modes (`.skilled/skills/sk-doc/sk-create-benchmark/`, `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/`). Verify: `validate_document.py` passes on each changed file.
- [ ] T005 Move the 25 folders and update links and the export rule (`.skilled/skills/*/benchmark/`). Verify: `check-markdown-links.cjs` prints 0 broken.
- [ ] T006 Move the HolyArrs folder (`sk-git--holyarrs/benchmark/`). Verify: `ls` shows z_benchmark in its playbook.
- [ ] T007 Remove the support for the old place (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: a run aimed at the old folder is refused.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Compare counts and route lists with the baseline (`scratch/baseline/`). Verify: no difference.
- [ ] T009 Record one run and run the export suite (`.skilled/skills/system-skilled-bots/backend/tests/public-export.vitest.ts`). Verify: the report stands in z_benchmark and the suite exits 0.
- [ ] T010 Add changelog entries (`.skilled/skills/*/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] No skill holds a top-level benchmark folder, and a new playbook run saves into z_benchmark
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

- [ ] CHK-001 [P0] Phase 3 has finished its rollout, because both change playbook files and route lists
- [ ] CHK-002 [P1] A Vibe run on `mistral-5-flash` finishes with exit code 0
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

- [ ] CHK-020 [P0] `find .skilled/skills -type d -name benchmark` lists only packages that are out of scope
- [ ] CHK-021 [P0] The scenario count per playbook is the same before and after the move
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal value enters an order file or a commit
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Changelog entries carry the released version
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Orders, logs and baselines stay in `scratch/` and out of commits
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 5 | 0/5 |
| P1 Items | 4 | 0/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->

---



