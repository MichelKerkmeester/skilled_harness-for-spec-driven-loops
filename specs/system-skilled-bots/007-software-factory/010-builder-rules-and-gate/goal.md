---
title: "Goal: Phase 10: builder-rules-and-gate"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "builder rules and gate goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/010-builder-rules-and-gate"
    last_updated_at: "2026-12-31T16:20:28Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "af4f7403-53dc-4032-87e0-62f08802c4e7"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 10: builder-rules-and-gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Hold every builder and the reviewer to one named copy of `sk-code`, and let no pull request open after a failed quality gate.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The repository's own `sk-code` wins. Without one the Skilled copy is used and the pull request says so. |
| D2 | The program runs the gate. A failed gate means no pull request. |
| D3 | One bot name, at most two texts: `bot.txt` for a start alone and `factory.txt` for a start by the factory. |
| D4 | Builders and the reviewer keep `memory: false`. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a repository whose base commit holds its own `sk-code`, when a job is written, then `skCode.origin` is `repository`, and it is `skilled` for a repository without one.
- [ ] Given an answer that ends in `done` and a tree with a gate blocker, when the publish job runs, then it ends as `quality-failed` and no push and no pull request call is made.
- [ ] Given a quality config the bot changed to start its own command, when the gate runs, then the command of the base commit is the one used and no secret is in its environment.
- [ ] Given an export of the tree, when its file list is read, then it holds no path that ends in `factory.txt` and no `assets/recipes/ticket/`.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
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
| Plan | Done | This folder |
| Build | Pending | Waits for the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | Nothing is built yet |
<!-- /ANCHOR:log -->
