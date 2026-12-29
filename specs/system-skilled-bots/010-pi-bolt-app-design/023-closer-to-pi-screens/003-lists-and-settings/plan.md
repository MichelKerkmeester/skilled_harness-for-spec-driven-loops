---
title: "Implementation Plan: Phase 3: lists-and-settings"
description: "How phase 3 builds the bots, health and settings lists in the input band and keeps a changed setting in the user config folder."
trigger_phrases:
  - "lists and settings plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: lists-and-settings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui 0.30, crossterm 0.29 |
| **Framework** | The app crate `bots-tui` in `.skilled/skills/system-skilled-bots/app` |
| **Storage** | One JSON file `skilled-bots/ui.json` under `XDG_CONFIG_HOME`, else `~/.config`, mode 600 |
| **Testing** | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` |

### Overview
The three lists move into the input band between the two accent rules. Settings get six rows, live values and one small config file written whole through a temporary file and a rename. The bots and health lists get a picked row, typed bots search and Enter to open. The whole app suite runs once at the end of the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` prints no failed test
- [ ] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
State reducer with one drawing layer and one config file

### Key Components
- **`state::health`**: holds the six settings, their effective values, their overrides and the health and settings rows. `settings_rows` and `health_rows` build the rows. New search matching and pick targets stay pure here.
- **`components::sidebar` and `components::health_page`**: draw the flat bots rows and the health and settings lists in the input band. `draw_health` owns the health list in the place of the input.
- **`screens::bot_panel` and `layout::palette`**: measure the flat bots list, the health list and the settings list, and map a click to a row.
- **`keys::shell` and `keys::health`**: hold the key rows for typed search, `/` actions, pick movement and settings change.
- **`update::lists`, `update::shell` and `update::mod`**: turn keys and mouse clicks into picks, searches, opens and setting changes.
- **`app::App` and `lib`**: load `skilled-bots/ui.json` at start, apply a change at once, save it through a temporary file and a rename, and pass the config folder in from `main`.

### Data Flow
`main` reads `XDG_CONFIG_HOME` and `HOME` and builds the config folder. `lib` reads the file values, the start flags and the environment, and returns the effective settings. `app` holds the effective settings and the source that won each row. A key on the settings list cycles one value in `update::shell`. The app loop sees the changed value, applies it to the draw options, the mouse capture, the notice flags and the motion flag, and writes the next file whole. The three lists filter and pick from state alone and start no read.

The settings file path is `skilled-bots/ui.json` under `XDG_CONFIG_HOME`, else under `$HOME/.config`. A test passes its own folder from `test_dir` into the app or the loader, so it never reads or writes the real user file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `src/state/health.rs` `settings_rows` | Draws seven start-only settings and one note line | update | `state/health.rs` tests and `tests/render_keys.rs` settings cases |
| `src/app.rs` `App` state settings | Copies start options once and keeps no file | update | `app.rs` settings file cases and `tests/render_keys.rs` |
| `src/lib.rs` `parse_args` and `Args` | Reads start flags and environment with no config file | update | `lib.rs` args tests and settings path cases |
| `src/terminal.rs` `Guard` mouse capture | Sets mouse capture once at install | update | `terminal.rs` tests for capture on, off and restore |
| `src/keys/shell.rs` `SHELL_ROWS` | Binds `a`, `e`, `p` and `r` on the panel | update | `tests/render_keys.rs` key cases |
| `src/keys/health.rs` `HEALTH_ROWS` | Scrolls health and settings with the arrows, no Enter or Space | update | `tests/render_keys.rs` health and settings key cases |
| `src/update/mod.rs` `on_click` | Click on a bot row opens it and closes the list | update | `tests/panes/panel.rs` click pick cases |
| `src/components/sidebar.rs` `list_bot_line` | Draws grouped rows under group headings | update | `tests/panes/column.rs` and `tests/golden.rs` |
| `src/components/health_page.rs` `draw_health` | Draws a page with a title row and status bar | update | `tests/panes/drawn.rs` and `tests/gallery/panels.rs` |
| `.skilled/skills/system-skilled-bots/app/README.md` lines 25 and 42 | Says the binary opens no state file | unchanged in this phase, update in phase 004 | `rg -n 'opens no state file' app/README.md` prints the two lines this phase leaves for 004 |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` lines 805 and 828 | Says the crate reads no state file and the binary never looks for one | unchanged in this phase, update in phase 004 | `rg -n 'no state file' ARCHITECTURE.md` prints the two lines this phase leaves for 004 |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the three current frames, the settings row builder and the key rows. Implementation builds the shared settings and state core, then the list screens and the key routing side by side, then the tests and recorded frames. Verification runs the whole app suite once from the final state and checks the settings file with a temporary folder.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Work Packages

Run the packages in this order. Packages 2 and 3 may run side by side when package 1 is done, because their file lists do not overlap.

| Order | Package | Files | Notes |
|-------|---------|-------|-------|
| 1 | Shared settings and state core | `.skilled/skills/system-skilled-bots/app/src/state/mod.rs`, `.skilled/skills/system-skilled-bots/app/src/state/health.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/mod.rs`, `.skilled/skills/system-skilled-bots/app/src/lib.rs`, `.skilled/skills/system-skilled-bots/app/src/main.rs`, `.skilled/skills/system-skilled-bots/app/src/app.rs`, `.skilled/skills/system-skilled-bots/app/src/terminal.rs` | Goes first. Packages 2 and 3 both need `state/mod.rs`, `state/health.rs` and `keys/mod.rs` for the new state fields, rows and actions, so package 1 owns those files first. |
| 2 | List screens and layout | `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs`, `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs`, `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs`, `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`, `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | Runs after package 1. Shares no file with package 3. |
| 3 | Keys and update routing | `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/health.rs`, `.skilled/skills/system-skilled-bots/app/src/update/lists.rs`, `.skilled/skills/system-skilled-bots/app/src/update/shell.rs`, `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | Runs after package 1, side by side with package 2. Both packages read the package 1 types and actions. |
| 4 | Tests and recorded frames | `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs`, `.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs`, `.skilled/skills/system-skilled-bots/app/tests/panes/column.rs`, `.skilled/skills/system-skilled-bots/app/tests/panes/drawn.rs`, `.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs`, `.skilled/skills/system-skilled-bots/app/tests/golden.rs`, `.skilled/skills/system-skilled-bots/app/tests/golden/lists.txt`, `.skilled/skills/system-skilled-bots/app/tests/golden/panels.txt`, `.skilled/skills/system-skilled-bots/app/tests/gallery/lists.rs`, `.skilled/skills/system-skilled-bots/app/tests/gallery/panels.rs` | Runs after packages 2 and 3. Rewrites recorded frames only when the suite runs at the end. |

Files both package 2 and package 3 need: none of their own files. They both read `state/mod.rs`, `state/health.rs` and `keys/mod.rs`, which package 1 owns and must land first. The test package reads source files from packages 1 to 3 and changes none of them.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Settings values, overrides, search match, health count, file read and write | `cargo test` in the app crate |
| Integration | Keys, mouse picks, health open, settings change, 120 and 80 frames | `tests/render_keys.rs`, `tests/panes/panel.rs`, `tests/panes/column.rs`, `tests/panes/drawn.rs`, `tests/golden.rs` |
| Component | Sidebar and health page gallery states | `tests/gallery/lists.rs`, `tests/gallery/panels.rs` |
| Manual | Read the six proposal frames beside the drawn frames at 120 and 80 | Eyes, after the suite passes |

Tests run once at the end of the phase, from the repository root, with `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml`. A settings file test gets its own folder from `test_dir` and passes it as the config home, so it never touches the real user file.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 shared look and input band | Internal | Green | The list placement would have no shared rules or footer |
| Phase 002 answer flow | Internal | Green | The safety cases would need a new check |
| `serde` and `serde_json` | Internal crate dependency | Green | The settings file could not be read or written as JSON |
| Rust 1.92 and cargo | External | Green | The app suite could not run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The three lists draw wrong at 120 or 80, a key action regresses, or a settings write damages the user config file.
- **Procedure**: Revert the commit of this phase and build the app again. The user file is outside the repository. Remove `$XDG_CONFIG_HOME/skilled-bots/ui.json` only when the owner wants the old start flags alone again.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | None |
<!-- /ANCHOR:phase-deps -->

---
