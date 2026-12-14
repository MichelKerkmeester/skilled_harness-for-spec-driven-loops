---
title: "Goal: Phase 2: grouped-panel"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "grouped panel goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the grouped panel, the header line and the reverse-video low-colour selection"
    next_safe_action: "Merge with 003 and 007, then 005 removes the tabs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-002"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: grouped-panel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Remove the light theme first, then show every bot exactly once, in the group of its most urgent state, under a one-line header.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Needs you, Failed and Working open; Scheduled, Done and Idle folded. |
| D2 | The band and bold name draw only in the focused zone; 16 colours and mono use a reverse-video name, never `❯`. |
| D3 | The light theme is removed in full before any panel work, and the frame-writer guard lands before any frame changes. An old `--theme light` draws dark with one notice line. |
| D4 | One rank function orders the panel, the header counts and Alt+N. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `cargo test --locked --test panes -- panel` prints 0 failed.
- [ ] `cargo test --locked --test golden` prints 0 failed, and the light sweep in AC-003 prints nothing.
- [ ] `write-frames.sh` refuses an 11-frame change without `BOTS_FRAMES_ACCEPT=1`.
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0.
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
| Light removal added | Done | 2026-12-12: the operator dropped the light theme (parent D009); the light snapshot task became the removal, listed first |
| Baselines recorded | Done | baseline at `f5f7317da10` before any removal: cargo 1354 passed, 0 failed, 1 ignored; vitest 1989 passed, 1 failed (`ui-release.vitest.ts`, a `gh` timeout under load), 106 files; light sweep 596 lines |
| Panel built | Done | cargo 1260 passed, 0 failed, 1 ignored (1262 before the panel, 12 tests removed with the tab strip and 10 added); vitest 1991 passed, 106 files; fmt and clippy clean; the light sweep prints nothing; `write-frames.sh` refused 38 changed frames and copied them with `BOTS_FRAMES_ACCEPT=1` |
| Light removal built | Done | cargo 1262 passed, 0 failed, 1 ignored; vitest 1991 passed, 0 failed, 106 files; fmt and clippy clean; the amended AC-003 sweep and the `find` print nothing; `write-frames.sh` refused an 11-frame change |

### Deviations and findings

| Item | Note |
|------|------|
| AC-003 filter amended | The written filter still matched words that name no theme: `daylight`, `lightningcss` in the lock file, the runtime's `light` vitest project and its light verbs, ratatui's `Color::Light*` and `light_` method names, and the diagram palette marker `skin=light`, which `sk-design` scripts read. The amended filter in AC-003, AC-008 and AC-011 adds exactly those words |
| Compact bots column removed | The six-column compact bots column drew only on the boxed light frame, so it went with the light theme, with its two playbook scenarios (BOT-122, BOT-127) and the compact half of BOT-170 |
| Failed group drops the seen gate | The old rank put a failed run in its own bucket only while unseen; the panel follows `board.ts` and keeps a bot in Failed until a later run ends otherwise, so a failure never reads as Done |
| Tab strip removed, not hidden | Its draw code, inks and roles went, since a gallery key nothing draws fails; the Inbox badge, the unseen-run count on Activity and the drill crumb went with it, while `Alt+1..4` and Esc back still work |
| Packet design copies | `mockups.md` and `chat-mockups.md` lost their light lines in the crate, so their packet copies under `003-openbot-parity-build` were copied over to keep the CI diff step equal |
<!-- /ANCHOR:log -->
