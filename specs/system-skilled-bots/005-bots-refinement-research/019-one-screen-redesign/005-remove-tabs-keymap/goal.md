---
title: "Goal: Phase 5: remove-tabs-keymap"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "remove tabs keymap goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap"
    last_updated_at: "2026-12-13T04:20:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: remove-tabs-keymap

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Leave one model of the screen: a panel and a page, moved between with Tab, with nothing the tabs offered lost.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The tabbed model is deleted only after the panel, page and card are complete. |
| D2 | Ctrl+P opens the palette everywhere and `/` opens it from the panel and page (never inside a text field); no Ctrl+K palette; digits pick answers. |
| D3 | Orphaned features live in the palette and help, never in a new tab. |
| D4 | Tests of removed screens are rewritten, not dropped, when they pin an edge case. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -c 'Tab::' $C/src $C/tests` prints nothing.
- [x] `cargo test --locked --test render_keys` prints 0 failed with no Alt+digit row.
- [x] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0.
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
| Baseline | Done | At `303919a79f0`: cargo 1309 passed, 0 failed, 1 ignored; 631 `Tab::` uses |
| Tabs removed, keymap on panel and page | Done | `rg -c 'Tab::' src tests` prints nothing; cargo 1154 passed, 0 failed, 2 ignored; fmt and clippy exit 0 |
| Answer tests on the card | Done | answer_flow 55 passed, 0 ignored; both card gaps fixed |
| Palette homes | Done | `settings`, the three panel filters and `ask @a @b <text>` built beside `conversations` and `health`; AC-004 Met |
| Page keys, dead list code, `--nerd-font` icon | Done | `e edit · p pause` on the schedule line; list-only components and geometry removed; branch icon on the header |
| Pictures | Done | 27, 115, 118 to 122 retaken and 123 to 125 added, headless, each read by eye |
| Final gates | Done | cargo 1131 passed, 0 failed, 0 ignored; fmt and clippy exit 0; typecheck exit 0; 29 merged vitest files 1054 passed |
| UI review fixes | Done | Both P1s, card reply clicks and the P2s closed; cargo 1140 passed, 0 failed, 0 ignored |
| Pictures after the review | Done | 27, 115, 118 to 125 retaken and 126 added from `b37f3dd5421`, headless, each read by eye |
| UI re-check fixes | Done | F13 to F18 closed; cargo 1141 passed, 0 failed, 0 ignored |
| Second UI re-check fixes | Done | F19 to F21 closed; cargo 1143 passed, 0 failed, 0 ignored |
| Pictures after the second re-check | Done | All 11 retaken from `a034dbc58a9`, headless; 121 replaced, reading `expires in 40m` |

### Deviations and findings

| Item | Note |
|------|------|
| Menu ranking | The first take of shot 115 showed the panel filters ranked above the waiting questions for `answer`; the questions now follow the health command |
| Second merge | The integration branch met this phase in `state/health.rs` (one doc comment, both kept) and brought a header test that still named the retired tab |
<!-- /ANCHOR:log -->
