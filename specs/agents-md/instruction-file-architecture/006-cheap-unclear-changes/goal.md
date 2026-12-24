---
title: "Goal: Choose and state the assumption when an unclear change is cheap to undo"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cheap unclear changes goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/006-cheap-unclear-changes"
    last_updated_at: "2026-12-24T05:23:25Z"
    last_updated_by: "claude-opus"
    recent_action: "Changed the three passages, all pass lines hold"
    next_safe_action: "None here. Barter takes the wording over in its own plan"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-006-cheap-unclear-changes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Choose and state the assumption when an unclear change is cheap to undo

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make agents choose, say what they chose and continue when an unclear change is cheap to undo, without asking less where a wrong guess is costly.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The cost of a wrong guess decides, not a second percentage. |
| D2 | `AGENTS.md` owns the answer. The reply rules follow it. |
| D3 | The pass line is committed before the first scored run. |
| D4 | Planning builds nothing. The build and its runs start after the operator approved them. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Both cheap scenarios pass at least 8 of 10 runs with the new text
- [x] `unclear-costly` passes at least 9 of 10 runs with the new text
- [x] The manifest, canary, rule and card checks exit 0
- [x] `validate.sh <this folder> --strict` prints `RESULT: PASSED`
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
| Plan | Done | The operator chose "Plan a separate fix" on 2026-12-24 |
| Build approval | Done | "Build, mistral-5-flash" and "Create a git worktree", 2026-12-24 |
| Test setup | Done | Runner, scenarios and pass line committed before the first run |
| Way of running | Approved | "Yes, run them this way", 2026-12-24: no worker flag, no repository hooks, `--trust` |
| Comparison | Done | New text 10 of 10 in all three scenarios, old text 2, 3 and 10, see `results.md` section 4 |
| Checks | Done | Manifest, canary, rules and cards exit 0. The doctor suites print 7 passed, 0 failed. `AGENTS.md` is 21,014 bytes |
| Landing | Approved | "Commit push all but make part of last skilled changelog dont make a new release tag version number for this agents md", 2026-12-24. It goes to `main` inside the existing `v4.2.2.2` note, without a tag |

### Deviations and findings

| Item | Note |
|---|---|
| A third passage | The earlier result named one reply rule. `communication.md` says the same and has to change too |
| The model name in the Vibe journal | A run with `--model mistral-5-flash` records `deepseek-v4-1-flash-1017` under `agent_config`. The request itself names `mistral-5-flash`, checked with a local listener. Do not read the served model from that field |
| The gap below 40% | The table asks below 40% without looking at the cost. A value nobody named easily falls there |
<!-- /ANCHOR:log -->
