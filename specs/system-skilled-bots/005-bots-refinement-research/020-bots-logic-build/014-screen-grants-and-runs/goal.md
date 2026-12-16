---
title: "Goal: Phase 14: screen-grants-and-runs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "screen grants and runs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 14: screen-grants-and-runs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let an operator revoke a grant and read a run's detail from the screen, with expired questions folded away.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Revoke needs a confirm. |
| D2 | The screen is dark only and pictures are headless frames. |
| D3 | The build waits until the one-screen redesign's screen phases are Complete. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --locked --test render_keys -- revoke` prints 0 failed.
- [x] `cargo test --locked --test panes -- run_detail` prints 0 failed.
- [x] `cargo test --locked --test panes -- expired` prints 0 failed.
- [x] `cargo test --locked` in bots-tui prints no FAILED line and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Crate baseline | Done | On `6113862f93b` before any change: `cargo test --locked --no-fail-fast` 1143 passed, 0 failed, 0 ignored; clippy exit 0 |
| Built | Done | Revoke, run detail and the folded expired group, commits `f98c526b3d3` and `58610f9818e`; `cargo test --locked --no-fail-fast` 1153 passed, 0 failed on the final state; clippy exit 0 |
| Pictures | Done | Shots 127, 128 and 129 taken headless with `capture.sh --no-window`; no published picture drew differently |

### Deviations and findings

| Item | Note |
|------|------|
| No Inbox screen | The redesign removed `screens/inbox.rs`, so the folded group stands on the bot page's timeline, where expired questions drew one card each |
| Run detail on the health sheet | The run opens on the sheet the health page and settings share, so it keeps their keys, rule and paging and adds no context |
| Sheet paging | A page step on the sheet now moves by the rows it draws; before, at 70x16 it passed two of a run's steps no frame showed |
| Pty flake | `interposer_passes_a_paste_with_escapes_whole` fails about 1 in 10 alone on the unchanged base too |
<!-- /ANCHOR:log -->
