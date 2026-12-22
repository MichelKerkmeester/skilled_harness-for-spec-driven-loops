---
title: "Goal: Ticket, review and upkeep bots"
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
    packet_pointer: "system-skilled-bots/007-software-factory/005-ticket-review-upkeep-bots"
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
# Goal: Ticket, review and upkeep bots

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Take one ticket from an approved plan to a reviewed pull request and give one chore one tested pull request or a clear reason why not.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The factory never approves a pull request and code works out the verdict from the severity of the findings. |
| D2 | The reviewer has only `Read`, `Grep` and `Glob` and works from the files in its job folder. |
| D3 | Each write bot stops after 2 local fix rounds and ends `gave-up`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `recipe-instantiate.cjs --check` prints `PASS` for `factory-ticket`, `factory-review` and `factory-upkeep` and exits 0.
- [ ] `npm test` in `system-skilled-bots/runtime` exits 0 with the recipe gate and smoke tests covering all 11 recipes.
- [ ] Tests show that a bad result line or a bad review block publishes nothing and that any P0 or P1 gives `changes-requested`.
- [ ] Live and waiting for the operator: the yes and the run cap stand in `scratch/live-proof.md` above the first run and at most 14 paid runs are used.
- [ ] Live and waiting for the operator: one scratch ticket goes through change, approve and build to one open pull request whose packet reads `Complete` and passes strict validation.
- [ ] Live and waiting for the operator: the reviewer rates the planted defect P0 or P1, rates the clean pull request `clear` and posts one comment per head.
- [ ] Live and waiting for the operator: one chore gives one tested pull request while a red base and a failed query give none.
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
| Recipes, rules, parsing and tests | Pending | Status in `spec.md` reads Draft |
| Live proofs | Waiting | Needs the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
