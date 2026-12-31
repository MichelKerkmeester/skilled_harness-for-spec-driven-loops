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
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Rewrote the directive with the Level 3 plan"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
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

**Objective:** Hold every builder and the reviewer to one named copy of `sk-code`, let no pull request open after a failed quality gate and give each factory bot its own memory.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The repository's own `sk-code` wins. Without one the Skilled copy is used and the pull request says so. |
| D2 | The program runs the gate, with the gate program and config of the base commit. A failed gate means no pull request. |
| D3 | One bot name, one pair of text and data file per kind of start: `bot.txt` with `recipe.json` alone, `factory.txt` with `factory.json` by the factory. |
| D4 | Each factory bot has its own memory. It proposes at most one fact a run that it checked itself, and a person confirms it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a repository whose base commit holds its own `sk-code`, when a job is written, then `skCode.origin` is `repository`, and it is `skilled` for a repository without one.
- [ ] Given an answer that ends in `done` and a tree with a gate blocker, when the publish job runs, then it ends as `quality-failed` and no push and no pull request call is made.
- [ ] Given a quality config the bot changed to start its own command, when the gate runs, then the command of the base commit is the one used and no secret is in its environment.
- [ ] Given an export of the tree, when its file list is read, then it holds no path that ends in `factory.txt` or `factory.json` and no `assets/recipes/ticket/`.
- [ ] Given an answer with one `[REMEMBER]` line before its result line, when the run ends, then one `memory-proposal` item waits, the result word is read as before and the next run holds the fact only after a confirm.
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
| Rewrite of 2026-12-31 | Q049 asked for Level 3 and Q050 for a memory of its own for each bot. Nothing is built yet |
<!-- /ANCHOR:log -->
