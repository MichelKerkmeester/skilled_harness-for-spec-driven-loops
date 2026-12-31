---
title: Keep the Bots Design System Folder Current
description: "What every change to a part, page, colour, word or sign of the bots terminal app owes its design system folder: README, picture, lists and the checks, in the same commit."
trigger_phrases:
  - "keep the bots design system current"
  - "update the bots tui design system"
  - "add a page to the bots design system"
importance_tier: important
contextType: general
version: 1.0.2.0
---

# Keep the Bots Design System Folder Current

Open this with every change a person can see in the terminal app. Open it also with every new, renamed or removed part or page.

---

## 1. OVERVIEW

### Purpose

Keep `app/design-system/` equal to the app as it is today, in its READMEs, its pictures and its lists.

### When to Use

- A change moves a cell, a colour, a sign, a key or a word on the screen.
- A part, a page or a token file appears, gets another name or goes.

### Core Principle

A change to the app is done when this folder shows it too, in the same commit.

---

## 2. WHAT A CHANGE OWES

| You change | Do this in the same commit |
| --- | --- |
| How a part looks or behaves | Its README under `components/<layer>/<part>/`, and a new picture |
| A new part | An entry in `components.json`, its README from the template and a gallery picture. Follow [`add-a-part.md`](./add-a-part.md) |
| A new state of a part | Its gallery entry, its name in `components.json` and its row under States. Follow [`add-a-state.md`](./add-a-state.md) |
| A new token file | An entry under `tokens` in `components.json` and its README under `components/tokens/` |
| How a page looks or works | Its README under `pages/<page>/`, and new pictures of each changed state |
| A new page or a new source file of a page | Its entry in `pages/pages.json` with its code and pictures, and its README |
| A colour, weight, sign or size | The style sheet, the tables of `DESIGN.md` and the export. Follow [`change-a-token.md`](./change-a-token.md) |
| A rename or a removal | The entry in `components.json` or `pages.json`. The script removes old links |
| A rule for the whole app | The guide under `guides/` |

A README holds what is true now, in short plain sentences.

It never holds history. Its form stands in [`readme-template.md`](./readme-template.md).

### Rules of the Folder

- Every folder has a `README.md`.
- No folder is an exception.
- READMEs and pictures are real files here.
- Only Rust code is a link.
- The picture library `assets/screenshots/components/` links back to this folder.
- Never write a picture, a list or a link by hand where the script does it. Never edit text between `component-pages` markers.

---

## 3. PICTURES

1. Pictures come from the frames of the `gallery` and `golden` tests, with invented data only. Never take one from a window.
2. Draw them with the two commands of [`change-a-picture.md`](./change-a-picture.md).
   Each picture carries a sum of its frames. A test finds an old picture by that sum.
3. A new picture of a page needs its entry in `pages.json`. A part takes the picture its `gallery` field names.
4. Look at every picture before you commit it.

---

## 4. THE CHECKS

```bash
DS=.skilled/skills/system-skilled-bots/app/design-system
python3 $DS/scripts/component-pages.py --apply
python3 $DS/scripts/component-pages.py --check
python3 $DS/scripts/check-readme-shape.py
python3 $DS/scripts/generate_glyphs.py --check
python3 $DS/scripts/generate_catalogue.py --check
```

- `--apply` files pictures, repairs links and writes the generated blocks and the READMEs of the `code/` and `screenshots/` folders.
- `--check` and the shape check must print `issues 0`.
- They fail on a folder without a README.
- They fail on a page without a picture.
- They fail on a link that leads nowhere.
- They fail on a text that is too long to scan.

### Code tests

- The `gallery` and `design_md` tests hold the states, the pictures and the token values to the code.
- All of them run on GitHub for every push that touches the app.

---

## 5. RELATED RESOURCES

- [`readme-template.md`](./readme-template.md): the form of every README.
- [`change-words.md`](./change-words.md): how to change a text the app shows.
- [`terminal-screen.md`](../terminal-screen.md): how the screen binds keys and draws.
