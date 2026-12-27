---
title: "bots-tui tests/gallery: the gallery entry modules"
description: "The gallery target's entry modules: the components each one draws, the states behind them and the count the state table holds."
trigger_phrases:
  - "bots-tui gallery entry modules"
  - "component gallery states"
version: 1.0.1.0
---

# bots-tui tests/gallery: the gallery entry modules

---

## 1. OVERVIEW

This folder holds the entry modules of the `gallery` integration test target. The target root, `tests/gallery.rs`, is a crate root, so it names each module by its file under this folder through a `#[path = "gallery/<name>.rs"]` line. Each module returns the entries of the components it owns from one public function, `pub fn entries() -> Vec<Entry>`, and `all()` in the target root chains the six lists in the order below.

An `Entry` names the component's file without `.rs`, the state it draws, the columns and rows the component draws in and a `draw` closure. The closure paints one state into a `ratatui` frame from a fixture and a fixed clock, so the folder needs no terminal and no live state root. The fixtures come from the support modules the pane and chat targets own, `pane_support` and `chat_support`, which the target root loads through its own `#[path]` lines.

The target root draws every entry into a `TestBackend` terminal and prints the rows to stdout, so one run with `-- --nocapture` shows the whole library. The same run writes `<component>.ans` and `<component>.txt` under `CARGO_TARGET_TMPDIR/gallery`, the folder cargo hands the test binary, so a run writes nothing into the crate's own folders and two runs can be compared.

```text
tests/gallery.rs
  mod chat    -> tests/gallery/chat.rs
  mod frame   -> tests/gallery/frame.rs
  mod lists   -> tests/gallery/lists.rs
  mod pages   -> tests/gallery/pages.rs
  mod panels  -> tests/gallery/panels.rs
  mod states  -> tests/gallery/states.rs
  mod timeline -> tests/gallery/timeline.rs
```

---

## 2. FILES

| File | Components it draws | Entries |
|---|---|---|
| `frame.rs` | `header`, `sidebar`, `rule`, `selection_mark`, `too_small`, `pane_frame`, `status_line`, `footer_keys` | 73 |
| `lists.rs` | `group_heading`, `status_mark`, `detail_block` | 28 |
| `chat.rs` | `welcome`, `turn`, `markdown`, `highlight`, `scroll_marker`, `slash_list`, `working_line`, `composer` | 72 |
| `states.rs` | `empty_state`, `first_run`, `step_row` | 26 |
| `panels.rs` | `panel`, `palette_panel`, `palette_confirm`, `help_panel`, `health_page`, `permissions_page`, `elsewhere_page` | 38 |
| `timeline.rs` | `button_look`, `question_card`, `schedule_line`, `timeline_event` | 32 |

`pages.rs` draws no entry. It compares `design-system/components` with the library.

The six counts add up to the 269 states the `STATES` table in `tests/gallery.rs` names. That table holds one row for each of the 35 component files under `src/components`. `activity_row` and `key_fit` stand there with no state of their own, and every component named in this folder's entries has a row there.

---

## 3. RUNNING IT

Run from the repository root.

```bash
cargo test -q --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery -- --nocapture
```

The six tests of `tests/gallery.rs`:

- `every_component_has_every_state` fails when a component file under `src/components` has no row in `STATES`, when a row names a file no folder holds, when a component draws a number of states other than the count its row names, when an entry names a component with no row, or when one component draws the same state twice.
- `every_state_draws` fails when a state leaves its whole area blank, and when a draw lands in a cell outside the area the entry names.
- `every_key_reaches_a_cell` fails when a sheet key, moved alone in a copy of the sheet, changes no drawn cell of any entry, and the failure lists each key by name as `ink <name>`, `role <name>`, `glyph <name>`, `stand-in <name>` or `spacing <name>`.
- `gallery_shows_every_component` fails when the gallery folder or one of its files cannot be written, and otherwise prints every component's rows as ANSI and writes the `.ans` and `.txt` pair.
- `every_component_has_its_page_and_picture` writes the frames in full colour under `gallery/pictures` and fails when a component has no page under `design-system/components`, when the page leaves out a heading or a state, when a link does not lead to the source or the picture, when the picture was drawn from other frames, when a state picture is missing or was drawn from other frames, when a state picture belongs to no state, or when a folder belongs to no component.
- `composer_surroundings_keep_their_order_and_the_cursor_in_the_composer` draws the whole screen at five sizes in eight chat cases and fails when a neighbour of the composer loses its order, when the prompt row is not drawn, when the cursor leaves that row while typing, or when the fields panel, the command menu or the help panel covers the input, the status row or the footer.

---

## 4. ADDING A STATE

When a component gains a state, or a new component file is added, its entry goes in the module of its group and its count in the `STATES` table of `tests/gallery.rs`. `every_component_has_every_state` fails until both agree, because it counts the entries a component holds and compares that count with the number its row names. Then name the state on the page of the component and draw its pictures again, as [`change-a-picture.md`](../../../skilled-bot-status/references/design-system/change-a-picture.md) says.

Each module adds an entry through its own private builder, so a new state is one more call in the function that holds the component's states: `entry` in `frame.rs`, `chat.rs` and `panels.rs`, `paragraph_entry` in `lists.rs`, `body_entry`, `lines_entry` and `step_entry` in `states.rs`, `menu_entry` in `panels.rs`, and `turn_entry`, `markdown_entry`, `marker_entry`, `highlight_entry`, `working_entry` and `composer_entry` in `chat.rs`.

A new state also has to draw a cell inside its area and stay inside it, or `every_state_draws` fails. An ink, role, glyph, stand-in or column width the sheet gains has to be destructured into `every_ink`, `every_role`, `every_glyph` or `every_spacing` in `tests/gallery.rs`, because a field the sheet gains does not compile there until it is, and `every_key_reaches_a_cell` then holds that key to a drawn cell.
