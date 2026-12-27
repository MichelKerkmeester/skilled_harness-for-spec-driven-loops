---
title: "Recipe: change a picture"
description: "Draw a part picture or a page picture of the bots terminal app again from gallery or golden frames and file it in the design system folder."
trigger_phrases:
  - "change a picture"
  - "redraw a component picture"
  - "update a bots tui screenshot"
importance_tier: important
contextType: reference
version: 1.0.0.0
---

# Change a picture

Use this recipe when a draw changed and its picture must change with it.

---

## 1. OVERVIEW

### Purpose

- Write fresh frames with a test.
- Draw PNG files from those frames with a script.
- File each PNG in its design system folder.
- Look at each PNG before you keep it.

- `APP` means `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
- `DS` means `APP/design-system`.
- `<target>` means the cargo build folder, `APP/target` unless `CARGO_TARGET_DIR` names another.

### When to Use

- A part looks or behaves in a new way.
- A page looks or works in a new way.
- A word, a colour or a sign moved on the screen.
- You never take a picture from a window.
- You never open a browser for a picture.

---

## 2. THE CHANGE

### 1. Find the picture

- Find the picture in `DS/components.json` or in `DS/pages/pages.json`.
- A part entry names its picture in the `gallery` field.
- A page entry names each picture with its `entry`, its `cols` and its `rows`.

### 2. Write the part frames

- Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery` from the repository root.
- It writes `<target>/tmp/gallery/pictures/<part>.ans` for each part.

### 3. Write the page frames

- Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden` from the repository root.
- It writes `<target>/tmp/golden/pictures/<picture-stem>.ans` for each picture in `DS/pages/pages.json`.
- Each frame uses the entry, the columns and the rows that the page entry names.
- Each frame is in truecolour in the same `.ans` form.

### 4. Rewrite golden files if intended

- Rewrite the recorded golden files first when a golden failure names an intended change.
- Run `BOTS_GOLDEN_WRITE=1 .skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden`.
- Run the plain golden test after that rewrite.
- See [`change-words.md`](./change-words.md) for the golden files.

### 5. Draw the pictures

- Run `python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py <target>/tmp` from the repository root.
- The script reads the `.ans` files under `<target>/tmp`.
- It writes each PNG into its folder under `DS`.
- Each PNG carries the FNV sum of its frame text in the PNG text key `gallery`.
- A file with no drawn state gets no picture.
- `activity-row` and `key-fit` show the picture of another part.
- The next step refreshes their copy.

### 6. File the pictures and repair the links

- Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --apply` from the repository root.
- It writes the generated README in each `code/` folder.
- It writes the generated README in each `screenshots/` folder.

### 7. Repair the links

- It links each Rust file in its part or token folder.
- It links each page code file in its `code/` folder.
- It links `.skilled/skills/system-skilled-bots/assets/screenshots/components/<part>.png` to the real PNG in `DS`.
- It fills the generated blocks in the READMEs.
- Never edit text between `component-pages` markers.

### 8. Look at each picture

- Open each new PNG file and look at it.
- Each state of a part must show under its name.
- No word may be cut.
- No sign may stand as an empty box.
- Colours and weights must match the frames.

---

## 3. CHECK

Run these from the repository root.

1. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery`.
2. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden`.
3. Run `python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py <target>/tmp`.
4. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --apply`.
5. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --check`.
   It prints `issues 0` twice when clean.
6. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/check-readme-shape.py` on each README that links a changed picture.
7. Look at each changed PNG once more.
   A plain gallery or golden run must find no stale picture.

---

## 4. RELATED RESOURCES

- [`folder-rule.md`](./folder-rule.md): what a change of the app owes the design system folder.
- [`add-a-part.md`](./add-a-part.md): a picture for a part that does not stand yet.
- [`add-a-state.md`](./add-a-state.md): a picture with a new state in it.
- [`change-words.md`](./change-words.md): the golden files behind a page picture.
- [`change-a-token.md`](./change-a-token.md): every picture a token touches.
