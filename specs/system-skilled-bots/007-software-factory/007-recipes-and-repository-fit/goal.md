---
title: "Goal: Recipes and repository fit"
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
    packet_pointer: "system-skilled-bots/007-software-factory/007-recipes-and-repository-fit"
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
# Goal: Recipes and repository fit

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a person fit the factory to a repository with one command and one merge and add a bot with the same command.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The profile is read from `bots/factory.json` at the HEAD commit of the clone and no command from it runs before a person approves it. |
| D2 | A new bot reuses one of the four feeder rules and no rule is loaded from a user repository. |
| D3 | Secrets go to the login keychain and never to a file. |
| D4 | Every version carrier of the skill reads 1.1.0.0. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` exit 0 with 0 failed tests.
- [ ] Tests show that the bots runtime ignores `bots/factory.json` and that a wrong or unapproved profile starts no factory bot.
- [ ] Tests show that `bots setup factory` writes only after a typed yes, can be stopped at any step and adds one bot with no code.
- [ ] Tests show that setup refuses a recipe that undoes the locked start, a secret in a file, a repository without CI and a call inside a bot run.
- [ ] A request that names the software factory reaches the bots hub and the documents describe `factory.cjs` and `bots setup factory`.
- [ ] Live and waiting for the operator: a one-shot LaunchAgent reads a harmless keychain marker with the screen unlocked, locked and after a restart before the `factory` job is built.
- [ ] Live and waiting for the operator: a second repository in another language gets a factory pull request with no change to a recipe body or to Skilled code.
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
| Keychain proof and second repository | Waiting | Needs the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
