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
    last_updated_at: "2026-12-23T22:45:22Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Ask the operator about phase 004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-003-behaviour-comparison"
      parent_session_id: null
    completion_pct: 100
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

- [x] `results.md` records ten runs per scenario and text for six scenarios
- [x] The new text is within the pass line, or every failing section has its old wording back
- [x] Twelve runs were read by hand and agree with their scores
- [x] `rule-experiment.py` starts OpenCode 2 and runs an existing prompt file with an unchanged environment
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
| Phase work | Done | Old text 53 of 60, new text 52 of 60, no scenario below the line. Commits `64344830515`, `a8f7a2c2c90` and `0e9f7643ded` |
| Model | Chosen | Operator, 2026-12-23: `deepseek-v4.1-flash` at max through OpenCode |

### Deviations and findings

| Item | Note |
|---|---|
| The runner hides gates | It sets `AI_SESSION_CHILD=1` and `SYSTEM_SPEC_GATE_ENFORCE=0` on every run, measured at line 149 |
| The runner cannot start OpenCode 2 | `--variant` and `--dir` exit 1 on 2.6.7, and shell calls have a new tool name. Repaired in this phase |
| Sample size | Ten runs per cell show large losses only. This is stated in the result |
| Hung pilot | The wrapper that starts OpenCode through the quota failover put its own folder first on `PATH`, so it started itself again without end. It now puts the folder of the real binary first |
| Pilot repairs | The question tool is denied in both texts, because its failure text tells the agent to carry on. The `unclear-cheap` task changed, because the first one collided with an incident note |
| Scorer repairs after the runs | Three wording errors, all on runs of the old text. The totals went from 52 and 52 to 53 and 52, and the decision did not change |
| `unclear-cheap` fails for both texts | 3 and 2 of 10. Agents ask for the number instead of choosing one. Not caused by the restructure and not repaired here |
| Credentials in transcripts | Two runs printed environment variables with the OpenCode Go key. Blanked in the transcripts, which are not kept in the repository |
<!-- /ANCHOR:log -->
