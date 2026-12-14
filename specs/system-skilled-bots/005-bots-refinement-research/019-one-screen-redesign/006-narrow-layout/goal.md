---
title: "Goal: Phase 6: narrow-layout"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "narrow layout goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/006-narrow-layout"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the stacked layout and the glyph fix"
    next_safe_action: "Merge; the keymap phase binds Tab"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 6: narrow-layout

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep the bots list on screen at narrow widths by stacking it above the page.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Side by side from 100 columns, stacked below. |
| D2 | Stacked, the panel keeps at least 8 rows; Enter grows the page, Esc restores the list. |
| D3 | Draw and click read one split function. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --locked --test panes -- column budget click_stacked` prints 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | On `54a8389784c` (the integration head after the fast-forward): `cargo test --locked --no-fail-fast` 1300 passed, 0 failed, 1 ignored; `npx vitest run --no-coverage` 107 files, 2027 passed, 2 failed (`queue-property` and `race` timed out at 133 s and 152 s while cargo ran beside them) |
| Built | Done | Stacked split, page-expanded flag, clicks from the split, rewritten breakpoint tests, reply mark and composer label fixed; see `implementation-summary.md` |

### Breakpoint tests before the change

The output of `rg -n 'fn ' tests/panes/column.rs tests/panes/budget.rs` on `54a8389784c`, before any edit:

```text
column.rs:15:fn landed(cols: u16, rows: u16) -> State {
column.rs:24:fn status_defining_a_new_bot() -> bots_tui::model::StatusPayload {
column.rs:42:fn from_100_columns_the_ruled_column_grows_with_the_width() {
column.rs:62:fn below_100_columns_no_column_draws() {
column.rs:78:fn every_defined_bot_is_listed_and_a_new_one_stands_last() {
budget.rs:28:fn row(index: usize) -> ActivityRow {
budget.rs:42:fn group(id: String, title: String, first: usize, count: usize) -> ActivityGroup {
budget.rs:51:fn one_group() -> State {
budget.rs:66:fn many_groups() -> State {
budget.rs:76:fn selected_row(state: &State) -> (String, String) {
budget.rs:85:fn focus_row(state: &State) -> String {
budget.rs:92:fn assert_within_budget(state: &State, count: usize) {
budget.rs:110:fn two_thousand_rows_visit_at_most_the_body_height() {
budget.rs:146:fn two_thousand_rows_draw_under_16ms() {
```

Every name is still there after the change. `below_100_columns_no_column_draws` is rewritten for the stacked panel at 99 columns, and two tests are new: `the_column_breakpoint_sits_between_99_and_100_columns` and `stacked_budget_keeps_eight_panel_rows_and_a_usable_page`.

### Deviations and findings

| Item | Note |
|------|------|
| Tab focus | REQ-003's Tab is not built: phase 005 owns the Tab key. Focus reaches the stacked panel by a click or the panel keys, and `Esc` on the opened page hands it back |
| Docked panels | The prompt, the command menu, help and the health page take the whole body while open, as they do where no panel stacks, since each holds every key |
| Picks open the page | `Alt+N` and a pick from the bot picker open the page over the stacked panel, because both say the operator came to that bot's page |
| Glyph fix | The reply mark is `●` and the composer frame names the bot alone; the bot icon is removed from the sheet because the faces draw it two cells wide in a one-cell slot |
<!-- /ANCHOR:log -->
