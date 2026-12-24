---
title: "Goal: Pi-Bolt design for the bots terminal app"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi bolt app design goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design"
    last_updated_at: "2026-12-23T14:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Pi-Bolt design for the bots terminal app

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator follows and answers a bot in the bots terminal app the way Pi and Pi-Bolt show their own work, without a stored secret on the screen and without a yes that was not meant.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The parts are built in this order: buttons with full mouse support, the look of Pi, live thoughts, live command output. |
| D2 | A live thought or output passes the hold-back rule first. Stored secrets stay hidden as today. |
| D3 | Every answer takes two clicks on real buttons: one chooses and a second one on `Send` sends. |
| D4 | Workers are `mistral-5-flash` at `max` through `cli-mistral-vibe` only, several side by side where the work splits. No OpenCode Go model runs through any CLI. This holds for single dispatches, for every loop and fan-out, which name this executor outright, and for every session that takes over. |
| D5 | An Opus high reviewer judges the pictures of phases 003 and 004, as the operator asked, in at most 3 rounds. A round whose P1 count does not fall stops with its findings kept. |
| D6 | A run of a bot with a real model starts only after the operator agreed to it. |
| D7 | Code taken from Pi or Pi-Bolt keeps its MIT notice in `THIRD-PARTY-NOTICES.md`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-research-pi-bolt-terminal-design | `001-research-pi-bolt-terminal-design/goal.md` |
| 002-buttons-and-mouse | `002-buttons-and-mouse/goal.md` |
| 003-pi-look | `003-pi-look/goal.md` |
| 004-live-thoughts-and-text | `004-live-thoughts-and-text/goal.md` |
| 005-live-command-output | `005-live-command-output/goal.md` |
| 006-research-pi-chat-ux-parity | `006-research-pi-chat-ux-parity/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design -g acceptance-criteria.md` prints nothing.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0 with no failed test.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exits 0 with no failed test, the hold-back test among them.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/003-pi-look/pictures` and `specs/system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text/pictures` hold PNG files of the running app, and the review file of each phase holds no open P0 or P1.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design --strict --recursive` prints `RESULT: PASSED`.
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
| Goal authored | Done | Operator, 2026-12-23: "No opencode go anymore only use  mistral 5 flash max swarm cli vibe as workers", then "Add to goal, state, loops" |
| 002-buttons-and-mouse | Done | Commits `df4ab29adc9` and `5b62e4aebcd` |
| 003-pi-look | Done | Commit `879c506ee63`. 1,658 tests passed, 0 failed, and no open P0 or P1 |
| 004-live-thoughts-and-text | Done | Commit `720c0911a83`. vitest: 6,082 passed against 6,034, 0 failed, 10 skipped in both. App: 1,659 passed, 0 failed |
| 005-live-command-output | Done | Commit `5b58ef7d4c3`. vitest: 6,103 passed against 6,082 before this phase, 0 failed, 10 skipped in both. App: 1,662 passed against 1,659, 0 failed |
| 006-research-pi-chat-ux-parity | In progress | Research and a first mock are done. The open questions are answered in follow-up reports. Three reviews of the mock are done, the operator chose the design and has a private page. The start of a build is open |
| 001-research-pi-bolt-terminal-design | Done with a limit | The close of the research loop is refused, limit 1 of its `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Goal written after phases 001 and 002 | The packet ran without a goal until the operator asked for the worker rule to stand in one |
<!-- /ANCHOR:log -->
