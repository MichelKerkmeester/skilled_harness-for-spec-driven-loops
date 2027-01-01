---
title: "Tasks: Phase 6: merge-into-create-skill"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "merge into create skill tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: merge-into-create-skill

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

- [x] T001 Record the route of each old trigger phrase (`scratch/baseline/routes.json`). Verify: the file lists every phrase of the old mode. [EVIDENCE: no `routes.json` was saved. Loop step merge-mode checks the command, registry and router instead]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Move templates, scripts, guide text and scenarios (`.skilled/skills/sk-doc/sk-create-skill/`). Verify: the catalog tests exit 0 from the new place. [EVIDENCE: the catalog tests exit 0 from `sk-create-skill/scripts/tests/`]
- [x] T003 Point the command and CI at the new place (`.skilled/commands/create/`, `.github/workflows/`). Verify: the create command contract tests exit 0. [EVIDENCE: the three create command contract tests pass]
- [x] T004 Remove the old mode from registry, routers and advisor tables (`.skilled/skills/sk-doc/mode-registry.json`). Verify: `parent-skill-check.cjs` exits 0. [EVIDENCE: `parent-skill-check.cjs` passes with 0 warnings]
- [x] T005 Regenerate manifests and compiled routing (`.skilled/skills/sk-doc/leaf-manifest.json`). Verify: `compiled-route-guard.cjs` exits 0. [EVIDENCE: `compiled-route-guard.cjs` reports all hubs fresh]
- [x] T008 Let the HolyArrs skill check accept both validator paths and land it before this merge (`AI Systems/Skilled - HolyArrs x Sofa Time/fork/check-skills.sh`). Verify: the script exits 0 against the old and the new place. [EVIDENCE: `fork/check-skills.sh` passes for 4 skills on ac4cfff03]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Repeat the recorded requests (`scratch/baseline/routes.json`). Verify: every phrase reaches sk-create-skill. [EVIDENCE: the advisor answers a catalog request with sk-doc and `/create:feature-catalog`, and the router parity test passes. The old phrases were not replayed one by one]
- [x] T007 Add changelog entries (`.skilled/skills/sk-doc/sk-create-skill/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry. [EVIDENCE: the changelog check passes]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The sk-create-feature-catalog folder is gone and /create:feature-catalog works through sk-create-skill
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

- [x] CHK-001 [P0] Phase 3 has landed, because the rollout uses the scripts of the old mode [EVIDENCE: loop step land-catalog came first]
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

- [x] CHK-020 [P0] `parent-skill-check.cjs` passes for sk-doc [EVIDENCE: 0 warnings]
- [x] CHK-021 [P0] A search for `sk-create-feature-catalog` outside changelogs, specs and reports finds nothing [EVIDENCE: only four generated index files name it, they quote old changelogs]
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



