---
title: "Recipe: change words"
description: "Change words the bots terminal app shows: find the literal, rewrite the golden files on purpose and refresh the READMEs and pictures that quote them."
trigger_phrases:
  - "change words"
  - "change a button label in the bots tui"
  - "change the text the app shows"
importance_tier: important
contextType: general
version: 1.0.2.0
---

# Recipe: change words

Use this recipe when text on the screen must read in another way.

---

## 1. OVERVIEW

### Purpose

Find each literal that draws the words and change the text at its source. Then refresh the recorded frames, READMEs and pictures that show the old text.

### When to Use

- A button, a title, a hint or an error reads in new words.
- A key label or a key description in the help changes.
- A sign changes only as words.

### Boundaries

- **Out of scope**: a glyph change. It follows [`change-a-token.md`](./change-a-token.md).

---

## 2. THE CHANGE

The steps use three short names:

- `APP` means `.skilled/skills/system-skilled-bots/app`.
- `DS` means `APP/design-system`.
- `<target>` means the cargo build folder, `APP/target` unless `CARGO_TARGET_DIR` names another.

### 1. Find each literal

- Search the exact old words in `APP/src`.
- Words stand as literals where they draw.
- Part words stand in `APP/src/components/<part>.rs`.
- Screen words stand in `APP/src/screens/` and `APP/src/layout/`.
- Key labels and descriptions stand in the rows in `APP/src/keys/`.
- Arrow words stand as constants in `APP/src/style/sheet.rs`.
- Mouse help labels stand in `APP/src/keys/mod.rs`.

### 2. Change the text

- Change the text at each source that means the same thing.
- Change a shared constant once when the words already stand there once.
- Keep format placeholders such as `{}` as they are.
- Keep the width logic around the words as it is.

### 3. Check the longest form

- Read the longest form of the words.
- Check the narrow widths too.
- The width in `NARROW_BELOW` in `APP/src/style/metrics.rs` starts the narrow forms.
- A longer word must not push its neighbours off the screen.

### 4. Point the tests at the new words

- Search the old words in `APP/tests` and in the test modules under `APP/src`.
- Point each assertion at the new words.
- Keep what each test proves.
- Do not weaken a test to make it pass.

### 5. Rewrite the golden files

- Rewrite the recorded golden files when the drawn change is intended.
- Run `BOTS_GOLDEN_WRITE=1 .skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test golden` from the repository root.
- That run rewrites the files in `APP/tests/golden/`.
- The files are `lists.txt`, `chat.txt`, `panels.txt`, `tiers.txt`, `withdrawn.txt` and `mockups.txt`.
- A key label or description change also rewrites `keys.txt`.
- That file records each row of `bots_tui::keys::rows()` in `APP/tests/golden.rs`.
- Never edit a golden file by hand.

### 6. Search the design system folder

- Search the old words in `DS`.
- Update hand written quotes in `DS/DESIGN.md`.
- Update hand written quotes in each part README and page README that shows the words.
- Leave generated blocks alone.
- The blocks between `component-pages` markers belong to the folder script.

### 7. Draw the pictures again

- Run the gallery test for a part picture.
- Run the golden test for a page picture.
- Run `python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py <target>/tmp`.
- Run the folder script in section 3.

### 8. Look at each picture

- Open each changed PNG file and look at it.
- The new words must show whole at the normal width.
- The new words must show whole at the narrow width too.
- One changed word changes only the pictures that draw it.

---

## 3. CHECK

Run these from the repository root.

1. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test golden`.
2. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery` when a part picture changed.
3. Run `python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py <target>/tmp`.
4. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --apply`.
5. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --check`.
   It prints `issues 0` twice when clean.
6. Run `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/check-readme-shape.py` on each README you touched.
7. Search the old words again in `APP/src` and in `DS`.
   No source or hand written README may still quote them.
   Test fixtures may still hold the old words only when they are data and not drawn text.

---

## 4. RELATED RESOURCES

- [`folder-rule.md`](./folder-rule.md): what a word change owes the design system folder.
- [`change-a-picture.md`](./change-a-picture.md): pictures drawn again from test frames.
- [`change-a-token.md`](./change-a-token.md): a sign or a spacing change behind words.
- [`readme-template.md`](./readme-template.md): the form of a part README or page README.
- [`add-a-state.md`](./add-a-state.md): words that belong to a new state.
