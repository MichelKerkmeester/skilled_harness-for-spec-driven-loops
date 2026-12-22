---
title: "Goal: Fixer and review rotation"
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
    packet_pointer: "system-skilled-bots/007-software-factory/006-fixer-and-review-rotation"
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
# Goal: Fixer and review rotation

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give a failed check or a blocking finding on a factory pull request at most two repair runs on that same pull request under rules it cannot change and then hand it to a person.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The reviewer runs on `cli-claude-code` and the fixer on `cli-codex`, each with its locked start. |
| D2 | The definition, the bot rules and the approval are read from the checkout root and never from the pull request. |
| D3 | A tree with a work commit never falls back to HEAD and the runtime never fetches. |
| D4 | Workflow files, forks and pull requests opened by a person are never repaired. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npm test` in `system-skilled-bots/runtime` exits 0 with 0 failed tests and no fewer passed tests than the baseline taken before the first edit.
- [ ] Tests show that a request with `workCommit` runs in a tree at that commit with git hooks off and that a bad or unrelated commit refuses the run.
- [ ] Tests show that a run on a branch that edits `bots/` has the same definition digest, approval key, posture and prompt as a run on a branch that does not.
- [ ] Tests show one count per pull request that queues no third attempt and that a push by a person stops publishing and resuming.
- [ ] The `factory-fix` recipe passes the recipe check and names no secret.
- [ ] Live and waiting for the operator: within a cap of 10 model runs one planted defect is found, fixed and cleared on one pull request and a third attempt starts no run.
- [ ] Live and waiting for the operator: after those runs `git worktree list` in the factory clone names the clone and only trees of open pull requests.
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
