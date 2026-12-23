---
title: "Goal: Sk-code alignment bot"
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
    packet_pointer: "system-skilled-bots/007-software-factory/009-sk-code-alignment-bot"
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
# Goal: Sk-code alignment bot

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Compare one rule file a day with the code it governs, repair code that drifted and bring each stale-looking rule to a person with its evidence.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | This bot never edits sk-code and a code fix pull request holds no rule change. |
| D2 | Rule changes are off unless the profile sets `ruleChanges: true` and then pass through a ticket behind the plan stop. |
| D3 | At most one check starts a day, a run files at most 3 issues and none are filed while 5 are open. |
| D4 | Practice outside the repository is not compared. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npm test` in `system-skilled-bots/runtime` exits 0 with 0 failed tests and no fewer passed tests than the baseline taken before the first edit.
- [ ] Tests show that the rule files come from sk-code registry data and that the longest-waiting file is picked, never one checked in the last 7 days.
- [ ] Tests show that the publisher refuses a tree that edits a rule file as `rule-file-edit` and that an invalid finding posts and publishes nothing.
- [ ] Tests show one issue per finding while the rule text is unchanged and one pull request after a kill at any point.
- [ ] `factory.cjs status` lists each rule file with its last check, its result and the number of governed files seen out of those that exist.
- [ ] Live and waiting for the operator: after a yes to a run cap, a planted code drift on the scratch repository gives one pull request with no sk-code file in it.
- [ ] Live and waiting for the operator: a planted stale rule gives one issue and changes only through a pull request that followed a label and a plan approval by a person.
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
| Live scenarios | Waiting | Needs the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
