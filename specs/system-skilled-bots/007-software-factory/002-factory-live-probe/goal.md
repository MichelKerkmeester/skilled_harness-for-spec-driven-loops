---
title: "Goal: Factory live probe"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/002-factory-live-probe"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Factory live probe

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Measure with live runs each fact the factory design rests on so that every no-go names the phase it blocks.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The operator is asked before the scratch repository, the tracker lists and the first paid run are created. |
| D2 | At most 14 run records exist in the pinned state root. |
| D3 | No factory code, profile or recipe is built here and a fault found in `runtime/lib/` goes to the phase that owns it. |
| D4 | Codex full access is never a way around a failed item and the Codex or Claude settings of the operator stay unchanged. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `probe-results.md` holds `ASK-1`, `ASK-2` and `ASK-3`, each with question, answer and a time earlier than the first command it covers.
- [ ] `rg -c '^\| P(0[1-9]|1[0-2]) \|' probe-results.md` prints 12 and each row holds `go`, `no-go` or `unknown` with command, output excerpt and exit status.
- [ ] Each `no-go` or `unknown` verdict names the later phase it blocks and one line reads `BUILD: go` or `BUILD: stop` and was shown to the operator.
- [ ] With the sandbox test item at `no-go`, a `STOP` row holds the answer of the operator and no later paid run exists.
- [ ] The scratch repository is private with a green last CI run and after cleanup the clone equals `origin/main` with an empty vault and queue.
- [ ] `bots runs --json` lists 14 runs or fewer and a search of `probe-results.md` finds neither the marker value nor a token prefix.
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
| Phase closure | Recorded elsewhere | `spec.md` status read Complete when this goal was written |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
