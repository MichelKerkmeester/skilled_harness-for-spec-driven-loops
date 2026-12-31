---
title: "Tasks: Phase 4: barter-copies-and-legacy-removal"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "barter copies and legacy removal tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: barter-copies-and-legacy-removal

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

- [ ] T001 Confirm that phase 3 is on the Skilled remote (`.skilled/skills`). Verify: after `git fetch`, `git merge-base --is-ancestor <last phase 3 commit> origin/main` exits 0.
- [ ] T002 Read what else a sync would move (`AI Systems/Barter - Product Owner/scripts/vendor-sync.py`). Verify: `status` output is saved in `scratch/`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Sync Product Owner (`AI Systems/Barter - Product Owner/`). Verify: `vendor-sync.py status` reports it level.
- [ ] T004 Sync Document Writer (`AI Systems/Barter - Document Writer/`). Verify: `vendor-sync.py status` reports it level.
- [ ] T005 Mistral: remove leftover old layout advice (`.skilled/skills/sk-doc/sk-create-feature-catalog/references/`). Verify: a search of `.skilled/` outside changelogs for "per-feature file" and one-file-per-feature paths finds the pinned file rule only.
- [ ] T006 Record both changes (`AI Systems/*/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Run `benchmark/gates/run_gates.sh` of Product Owner, `benchmark/run_checks.py` of Document Writer and `validate-output-format.cjs --system` for both (`AI Systems/z — Claude Project Sync Loop/`). Verify: each command exits 0.
- [ ] T008 List the other catalogs with file counts (`implementation-summary.md`). Verify: the list names five owners.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Both Barter systems match the pushed Skilled version and pass their gates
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

- [ ] CHK-001 [P0] Phase 3 pushed to Skilled, because the vendor tool must pin a public commit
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

- [ ] CHK-020 [P0] `vendor-sync.py status` reports both systems level with Skilled
- [ ] CHK-021 [P0] ClickUp holds 16 catalog files in each system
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



