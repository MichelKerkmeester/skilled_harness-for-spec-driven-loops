---
title: "Recipe: change a token"
description: "Change one colour, weight, glyph, spacing or metric of the bots terminal app. Then refresh its tables, its export and its pictures."
trigger_phrases:
  - "change a token"
  - "change a colour in the bots tui"
  - "change a glyph or a spacing value"
importance_tier: important
contextType: reference
version: 1.0.0.0
---

# Change a token

Use this recipe when one named value of the style sheet must move.

---

## 1. OVERVIEW

### Purpose

- Change the value in the one place that holds it.
- Keep the written tables equal to the code.
- Refresh the token export.
- Draw each picture the value touches again.

- `APP` means `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
- `DS` means `APP/design-system`.
- `<target>` means the cargo build folder, `APP/target` unless `CARGO_TARGET_DIR` names another.

### When to Use

- A colour, a 256 index or a 16 colour word changes.
- A role takes another ink or another weight.
- A glyph, its ASCII stand-in or its Nerd Font icon changes.
- A spacing width or a metric constant changes.
- You change no call site for a value change.
- Call sites read from the sheet or from a constant.

---

## 2. THE CHANGE

### 1. Find the token

- Find the token by its Rust name.
- Ink fields, role fields, glyph fields and spacing fields stand in `APP/src/style/look.rs`.
- Their values stand in `SHEET` in `APP/src/style/sheet.rs`.
- Metric constants stand in `APP/src/style/metrics.rs`.
- Glyph stand-in values stand in `sheet.rs` beside each glyph.
- The last-pass symbol table stands in `APP/src/style/ascii.rs`.

### 2. Read the meaning

- Read the doc comment on the field or constant.
- That comment is the meaning of the token.
- Change the comment in the same change when the meaning changes.

### 3. Change the value

- Change the value in `APP/src/style/sheet.rs` or in `APP/src/style/metrics.rs`.
- A colour line uses `tiers(...)`.
- A role line uses `role(...)` and calls such as `bold()`.
- A glyph line uses `glyph(...)` or `icon(...)` from `APP/src/style/look.rs`.

### 4. Add a new field if needed

- Add a new field only with its line in the sheet.
- A new ink needs its field in `Inks` and its arm in `Inks::get` in `APP/src/style/look.rs`.
- A new ink, role, glyph or spacing field then needs its line in an `every_*` list in `APP/tests/common/sheet_lines.rs`.
- That file fails to compile until the new field stands in a list.
- The test `every_key_reaches_a_cell` then holds the new key to a drawn cell.

### 5. Update the design table

- Update the token table in `DS/DESIGN.md` by hand in the same change.
- The test in `APP/tests/design_md.rs` reads the `colors: Inks` block in `APP/src/style/sheet.rs` as text.
- It reads the table whose header is `| Name | Ink | Hex | 256 | 16 | Role |` in `DS/DESIGN.md`.
- It fails and names the drifting ink when the two sides disagree.
- The table check writes nothing.
- The export step below writes `tokens.json` only with the switch.
- A changed ink therefore needs its row edited in `DS/DESIGN.md` in the same change.

### 6. Search the design table

- Search `DS/DESIGN.md` for the field name for a role, glyph, spacing or metric.
- Update each row or line that quotes the old value.

### 7. Write the token export

- Run `BOTS_TOKENS_WRITE=1 .skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` from the repository root.
- That run writes `DS/tokens/tokens.json`.
- A plain run compares it.
- The JSON holds `inks`, `roles`, `glyphs`, `spacing` and `metrics` lists.
- Each item takes its name from the Rust field or constant and its meaning from the doc comment.
- A colour holds `rgb` as `#rrggbb` or `null` and `c256` as a number or `null`.
- A glyph holds `nerd` as `null` when it has no icon.

### 8. Update the token README if needed

- Update the token README in `DS/components/tokens/<name>/README.md` when the use or meaning changed.
- It names each token and its use.
- It never copies its value.
- The value stands in `DS/DESIGN.md` and in `DS/tokens/tokens.json`.

### 9. Draw pictures again

- Draw each picture the token touches again with the commands in section 3.
- Rewrite the golden files first when the moved cells are the change you meant.
- See [`change-words.md`](./change-words.md) for that rewrite.

### 10. Search the old value

- Search the old value and the old name in `DS`.
- Update hand written words in the READMEs that quote them.
- Leave generated blocks to the folder script in section 3.

---

## 3. CHECK

Run these from the repository root.

### Run the tests

1. Run `BOTS_TOKENS_WRITE=1 .skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md`.
2. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md`.
3. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery`.
4. Run `.skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden`.

### Draw and file

1. Run `python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py <target>/tmp`.
2. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --apply`.
3. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py --check`.
   It prints `issues 0` twice when clean.

### Look

1. Run `python3 .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/check-readme-shape.py` on each README you touched.
2. Open each changed PNG and look at it.

---

## 4. RELATED RESOURCES

- [`readme-template.md`](./readme-template.md): the form of a token README in section 4.
- [`folder-rule.md`](./folder-rule.md): what a colour or size change owes the folder.
- [`change-a-picture.md`](./change-a-picture.md): pictures drawn again from test frames.
- [`change-words.md`](./change-words.md): the golden files behind a drawn change.
- [`add-a-state.md`](./add-a-state.md): a state that needs a new token.
