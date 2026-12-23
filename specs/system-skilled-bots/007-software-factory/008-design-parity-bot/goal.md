---
title: "Goal: Design parity bot"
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
    packet_pointer: "system-skilled-bots/007-software-factory/008-design-parity-bot"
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
# Goal: Design parity bot

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Compare running code with its Figma design, repair what differs and always hand a person the design, before and after side by side with the findings and the changes.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Repairs go to a separate pull request that a person merges and the checked branch is never pushed to. |
| D2 | At most three repair rounds run and a round is kept only when fewer checks fail and none that passed fails. |
| D3 | Preview, build and Chrome run confined with one port, no other network, no vault and no keychain. |
| D4 | The bot never changes the design map, the fixtures, the preview route or anything in Figma. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npm test` in `system-skilled-bots/runtime` exits 0 with no failed test and no fewer passed tests than the baseline taken before the first edit.
- [ ] Each planted fault in `fixtures/parity/` is found, the clean page gives zero findings and a one-off copy of an approved component counts as a difference.
- [ ] Tests show that a failed confinement self-test starts nothing and that a bad capture, a missing map entry or two matching pull requests end with their word.
- [ ] Tests show one pull request, one closing comment and one set of attachments after a restart at any step.
- [ ] The documents state the bot, the design map, the confinement and that ClickUp attachment links open without an account by default.
- [ ] Live and waiting for the operator: after a yes to a model run cap, planted faults on one page and one component are fixed on the scratch repository and the operator opens the page from the ClickUp task.
- [ ] Live and waiting for the operator: after that run the checked branch has the same head as before and the task keeps its status and tag.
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
| Code, tests and documents | Pending | Status in `spec.md` reads Draft |
| Live scenario | Waiting | Needs the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
