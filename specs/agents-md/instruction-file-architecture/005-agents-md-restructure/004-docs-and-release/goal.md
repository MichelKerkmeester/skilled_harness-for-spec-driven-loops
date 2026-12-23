---
title: "Goal: Phase 4: docs-and-release"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "docs and release goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/004-docs-and-release"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Wait for phase 003, then start Setup in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-004-docs-and-release"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: docs-and-release

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make every document agree with the shipped AGENTS.md and leave the manifest correct after the release.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | A note that is already tagged is never edited. |
| D2 | Counts are copied from printed output. |
| D3 | The phase stays open until the manifest was refreshed after the tag. |
| D4 | Landing and releasing need the operator's own yes. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The search for the old counts and the prefix rule finds no line about this file
- [ ] The next patch note names every behavior change of the ledger
- [ ] All suites and the three workflows pass on the final commit
- [ ] `agents-md-manifest.cjs --check` exits 0 after the release tag
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Phase work | Pending | Planned on 2026-12-23. No task has started. |

### Deviations and findings

| Item | Note |
|---|---|
| Counts were already wrong | The catalog says 44 sections where the manifest holds 43. Three canary documents say 21 anchors where it prints 20 |
| The manifest goes stale at each tag | It keeps the bodies of the last six release tags |
<!-- /ANCHOR:log -->
