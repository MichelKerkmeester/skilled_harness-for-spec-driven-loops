---
title: "Goal: Phase 7: cli-commands"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cli commands goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: cli-commands

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the CLI's daily surface about ten verbs while every old verb keeps working.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Old verbs stay as aliases with one stderr notice; none is removed in this packet. |
| D2 | Notices never print on stdout, under `--json`, under a scheduled fire, or for job forms. |
| D3 | Bare `bots` opens the screen on a terminal. |
| D4 | `PAYLOAD_CONTRACT` moves to 2 here. |
| D5 | The four /bots:* commands stay and point at the new verbs. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node $B --help | wc -l` prints at most 40.
- [ ] The alias and silence vitest cases print 0 failed.
- [ ] The canaries and advisor fixtures show no metric below baseline.
- [ ] `npx vitest run --no-coverage` and `cargo test --locked --no-fail-fast` report 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
