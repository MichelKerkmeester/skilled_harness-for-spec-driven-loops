---
title: "Goal: Phase 3: behaviour-comparison"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "behaviour comparison goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/003-behaviour-comparison"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Wait for phase 002 and the operator choice of model, then start Setup in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-003-behaviour-comparison"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: behaviour-comparison

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Decide with measured runs whether agents follow the new AGENTS.md about as well as the old one.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Pass line: no scenario loses 3 or more of 10 and, after ten more runs of both texts, 5 or more of 20. A total loss of 7 or more of 60 goes to the operator. |
| D2 | Repair loop. Round cap: at most 2 rounds. No-progress exit: the old wording of the section returns. |
| D3 | Nothing from phases 001 to 003 reaches `main` before the line is met. |
| D4 | A run that fails for a technical reason is repeated, never scored. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `results.md` records ten runs per scenario and text for six scenarios
- [ ] The new text is within the pass line, or every failing section has its old wording back
- [ ] Twelve runs were read by hand and agree with their scores
- [ ] `rule-experiment.py` starts OpenCode 2 and runs an existing prompt file with an unchanged environment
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
| The runner hides gates | It sets `AI_SESSION_CHILD=1` and `SYSTEM_SPEC_GATE_ENFORCE=0` on every run, measured at line 149 |
| The runner cannot start OpenCode 2 | `--variant` and `--dir` exit 1 on 2.6.7, and shell calls have a new tool name. Repaired in this phase |
| Sample size | Ten runs per cell show large losses only. This is stated in the result |
<!-- /ANCHOR:log -->
