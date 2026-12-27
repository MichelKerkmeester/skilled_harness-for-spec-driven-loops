---
title: "Recipe: add a part"
description: "Add a new part to the bots terminal app: Rust module, gallery entries, manifest entry, README and picture in the design system folder."
trigger_phrases:
  - "add a part"
  - "add a component to the bots tui"
  - "new bots tui part"
importance_tier: important
contextType: reference
version: 1.0.0.0
---

# Add a part

Use this recipe when the app needs a part that other parts or pages draw.

---

## 1. OVERVIEW

### Purpose

- Give a new part a Rust module.
- Give it gallery entries in every state it draws.
- Give it a folder in the design system with a README and a picture.

- `APP` means `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
- `DS` means `APP/design-system`.
- `<target>` means the cargo build folder, `APP/target` unless `CARGO_TARGET_DIR` names another.

### When to Use

- You build a new draw that a screen or a layout file calls.
- You split one draw out of a file into a part of its own.
- You do not use it for a new state of a part that already stands.
- Use [`add-a-state.md`](./add-a-state.md) for that.

---

## 2. THE CHANGE

### 1. Pick the layer

- Pick the layer.
- Read the nearest entries in `DS/components.json`.
- Follow their layer.
- An atom draws one sign or one line.
- A molecule joins atoms into one row or one block.
- An organism holds a whole panel or a whole page section.

### 2. Write the module

- Write the module in `APP/src/components/<module>.rs`.
- The module takes a `Look` from `crate::style::look`.
- It takes each colour, glyph and weight value from that look.
- Widths come from look spacing or from constants in `metrics.rs`.
- It names no colour, glyph or size of its own.

### 3. Declare the module

- Add one `pub mod <module>` line in `APP/src/components/mod.rs`.
- Give the line a doc comment.

### 4. Call the part

- Call the part from the file that owns its place.
- That file can stand in `APP/src/screens/`.
- It can stand in `APP/src/layout/`.
- It can stand in `APP/src/components/`.

### 5. Add gallery entries

- Add one gallery entry per state in the group file that owns the part.
- The group files stand in `APP/tests/gallery/`.
- They are `frame.rs`, `lists.rs`, `chat.rs`, `states.rs`, `panels.rs` and `timeline.rs`.
- Each entry sets `component` to the module name without `.rs`.
- Each entry sets `state`, `cols` and `rows`.
- Each entry draws from invented fixture data and a fixed clock.

### 6. Raise the state count

- Raise the count of the part by its state count in the `STATES` table in `APP/tests/gallery.rs`.
- Add one row there when the part is new.
- The test `every_component_has_every_state` compares the table with the folder and with the entries.

### 7. Add the manifest entry

- Add the entry to `DS/components.json`.
- Set `name`, `layer`, `folder`, `file`, `gallery` and `states`.
- The `file` path starts at `APP`.
- The `gallery` name is the picture file in the part folder.

### 8. Make the part folder

- Make the folder `DS/components/<layer>/<part-with-hyphens>/`.
- Copy the Part form from section 3 of [`readme-template.md`](./readme-template.md) into its `README.md`.
- Read `DS/components/atoms/status-mark/README.md` first as a filled page.
- Name every state in backticks in the States table.
- Leave the generated blocks empty.
- The script fills them.
- Never edit text between `component-pages` markers.

### 9. Draw the picture

- Run the gallery test in section 3.
- It writes `<target>/tmp/gallery/pictures/<part>.ans`.
- Run `python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py <target>/tmp`.
- The script writes the real PNG into the part folder.
- A part that draws nothing itself takes a copy of the picture of the part that shows it.
- `activity-row` and `key-fit` stand that way in `DS/components.json`.

### 10. Run the folder script

- Run the folder script in section 3.
- It makes the link to the Rust module in the part folder.
- It makes the link in `.skilled/skills/system-skilled-bots/assets/screenshots/components/`.
- It fills the generated blocks in the READMEs.

### 11. Look at the picture

- Open the PNG file.
- Look at every state.
- Fix the draw or the entry and draw the picture again when a state is blank or cut.

---

## 3. CHECK

Run these from the repository root.

1. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery`.
2. Run `python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py <target>/tmp`.
3. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --apply`.
4. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --check`.
   It prints `issues 0` twice when clean.
5. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/check-readme-shape.py .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components/<layer>/<part-with-hyphens>/README.md`.
6. Open the PNG in the part folder.
   Each state must read as a state of the new part.

---

## 4. RELATED RESOURCES

- [`folder-rule.md`](./folder-rule.md): what a change of the app owes the design system folder.
- [`readme-template.md`](./readme-template.md): the form of the README of a part.
- [`add-a-state.md`](./add-a-state.md): a new state of a part that stands.
- [`change-a-picture.md`](./change-a-picture.md): a picture drawn again from test frames.
- [`terminal-screen.md`](../terminal-screen.md): how the screen binds keys and draws.
