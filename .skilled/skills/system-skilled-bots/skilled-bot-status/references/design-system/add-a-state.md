---
title: "Recipe: add a state"
description: "Add a drawn state to a part of the bots terminal app: gallery entry, state count, manifest entry, States table row and a new picture."
trigger_phrases:
  - "add a state"
  - "add a bots tui component state"
  - "new gallery state"
importance_tier: important
contextType: general
version: 1.0.3.0
---

# Recipe: add a state

Use this recipe when a part gains one look it can draw.

---

## 1. OVERVIEW

### Purpose

Draw the new state in the part and name it in the gallery test, the manifest and the README. Then draw the picture again from the new frames.

### When to Use

- A part can show a look it could not show before.
- A reader must tell that look apart from the states beside it.

### Boundaries

- **Out of scope**: a whole new part. Use [`add-a-part.md`](./add-a-part.md) for that.

---

## 2. THE CHANGE

The steps use three short names:

- `APP` means `.skilled/skills/system-skilled-bots/app`.
- `DS` means `APP/design-system`.
- `<target>` means the cargo build folder, `APP/target` unless `CARGO_TARGET_DIR` names another.

### 1. Open the manifest entry

- Open the entry of the part in `DS/components.json`.
- Note its `layer`, its `folder`, its `file` and its `states`.

### 2. Draw the state

- Draw the state in `APP/src/components/<module>.rs`.
- The draw stays inside the area the caller gives it.
- The draw takes colour, glyph and weight from the `Look` it receives.
- The draw names no colour, glyph or size of its own.

### 3. Give the state its data

- Give the state its data at each call site that can reach it.
- The call sites stand in the files under `APP/src/components/`.
- They also stand under `APP/src/screens/` and `APP/src/layout/`.

### 4. Add a gallery entry

- Add one entry in the group file that owns the part in `APP/tests/gallery/`.
- The group files are `frame.rs`, `lists.rs`, `chat.rs`, `states.rs`, `panels.rs` and `timeline.rs`.
- Set `component` to the module name without `.rs`.
- Set `state` to the short plain name of the new state.
- Set `cols` and `rows` to the area the state draws in.
- Draw it from invented fixture data and a fixed clock.
- Use the builder the group file already uses for that part.

### 5. Raise the state count

- Raise the count of the part by one in the `STATES` table in `APP/tests/gallery.rs`.

### 6. Add the state to the manifest

- Add the state name to the `states` list of the part in `DS/components.json`.
- Use the exact string the gallery entry carries.

### 7. Add the States table row

- Add one row to the States table in `DS/components/<layer>/<part-with-hyphens>/README.md`.
- Name the state in backticks.
- Say what changes in sign, colour, weight, words or layout.

### 8. Change Anatomy or Variants if needed

- Change the Anatomy or Variants section of that README when the state adds a slot or an axis.
- Follow section 3 of [`readme-template.md`](./readme-template.md).

### 9. Change a token if needed

- Follow [`change-a-token.md`](./change-a-token.md) when the state needs a new ink, role, glyph or spacing.
- A new field in the sheet will not compile in `APP/tests/common/sheet_lines.rs` until its line stands there.

### 10. Draw the picture again

- Draw the picture again with the commands in section 3.
- The gallery test writes the frames to `<target>/tmp/gallery/pictures/<part>.ans`.
- The picture script writes the PNG from those frames.
- The PNG carries a sum of its frame text in the `gallery` text key.

### 11. Draw the state picture

- The picture script in step 10 also draws the picture of the new state alone.
- It writes `DS/components/<layer>/<part-with-hyphens>/states/<slug>.png`.
- The slug is the state name in lowercase with each run of other signs as one hyphen.
- No hyphen stands at either end.
- The combined picture of the part stands as before.
- Run `component-pages.py --apply` as step 3 of section 3 does.
- It writes the state-pictures block after the States table.
- The block holds the bold name of each state above its picture.

### 12. Look at the picture

- Open the PNG files and look at the new state.
- It must read as a state of the same part.
- It must not read as a new part.

---

## 3. CHECK

Run these from the repository root.

1. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery`.
   The test `every_component_has_every_state` holds the count and the entries together.
   The test `every_state_draws` fails a blank state or a draw past its area.
2. Run `python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py <target>/tmp`.
3. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --apply`.
4. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --check`.
   It prints `issues 0` twice when clean.
5. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/check-readme-shape.py .skilled/skills/system-skilled-bots/app/design-system/components/<layer>/<part-with-hyphens>/README.md`.
6. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test golden` when a page draws the new state.
   Rewrite the golden files first when the drawn change is intended.
   See [`change-words.md`](./change-words.md) for the rewrite command.

---

## 4. RELATED RESOURCES

- [`add-a-part.md`](./add-a-part.md): a part that does not stand yet.
- [`folder-rule.md`](./folder-rule.md): what a change of the app owes the design system folder.
- [`change-a-picture.md`](./change-a-picture.md): a picture drawn again from test frames.
- [`change-a-token.md`](./change-a-token.md): a new ink, role, glyph or spacing.
- [`readme-template.md`](./readme-template.md): the States table of a part.
