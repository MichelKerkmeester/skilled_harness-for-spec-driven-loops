---
title: "Goal: Phase 1: research-pi-bolt-terminal-design"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi bolt research goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design"
    last_updated_at: "2026-12-23T14:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 1: research-pi-bolt-terminal-design

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show how Pi, Pi-Bolt and the question tool of Claude Code draw their work, what our app lacks beside them and what to build.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A finished research round is never edited. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md` marks each recommendation as checked, corrected or refused.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/pictures` holds five or more PNG files made by the running app.
- [x] `synthesis-closeout.cjs` exits 0 for the research folder, or its refusal is recorded as a limit in `implementation-summary.md`.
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
| T008 research close | Done with a limit | `synthesis-closeout.cjs` exits 2 with `count_only_state_findings_not_reconstructed`, tried again on 2026-12-23. The refusal is limit 1 of `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
