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

- [ ] T001 Record the route of each old trigger phrase (`scratch/baseline/routes.json`). Verify: the file lists every phrase of the old mode.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Move templates, scripts, guide text and scenarios (`.skilled/skills/sk-doc/sk-create-skill/`). Verify: the catalog tests exit 0 from the new place.
- [ ] T003 Point the command and CI at the new place (`.skilled/commands/create/`, `.github/workflows/`). Verify: the create command contract tests exit 0.
- [ ] T004 Remove the old mode from registry, routers and advisor tables (`.skilled/skills/sk-doc/mode-registry.json`). Verify: `parent-skill-check.cjs` exits 0.
- [ ] T005 Regenerate manifests and compiled routing (`.skilled/skills/sk-doc/leaf-manifest.json`). Verify: `compiled-route-guard.cjs` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Repeat the recorded requests (`scratch/baseline/routes.json`). Verify: every phrase reaches sk-create-skill.
- [ ] T007 Add changelog entries (`.skilled/skills/sk-doc/sk-create-skill/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The sk-create-feature-catalog folder is gone and /create:feature-catalog works through sk-create-skill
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

- [ ] CHK-001 [P0] Phase 3 has landed, because the rollout uses the scripts of the old mode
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

- [ ] CHK-020 [P0] `parent-skill-check.cjs` passes for sk-doc
- [ ] CHK-021 [P0] A search for `sk-create-feature-catalog` outside changelogs, specs and reports finds nothing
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



