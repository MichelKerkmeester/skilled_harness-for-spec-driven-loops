---
title: "Goal: Phase 7: root-index-and-checks"
description: "The hub root leads to all five modes, the version and changelog say what changed and every check is green."
trigger_phrases:
  - "root index and checks goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/007-root-index-and-checks"
    last_updated_at: "2026-12-30T19:27:27Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-root-index-and-checks"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: root-index-and-checks

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The hub root leads to all five modes and says what this packet changed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The root names modes and counts, and never repeats the pages of a mode. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0.
- [x] `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double.
- [x] The changelog holds an entry that names what each mode gained.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Plan | Done | `spec.md`, `plan.md` and `tasks.md` are written |
| Work | Complete, on main as c8dbd90f437 | Counts, version 1.20.0.0 and release note. All document checks exit 0 and GitHub run 52888568263 is green on macOS and Linux |

### Deviations and findings

| Item | Note |
|------|------|
| None | Nothing diverged so far |
<!-- /ANCHOR:log -->
