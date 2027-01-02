---
title: "sk-design-loop-artifact Scripts"
description: "The loop progress artifact generator, its libraries, the preview builder and how to run their tests."
trigger_phrases:
  - "progress board generator"
  - "loop progress artifact generator"
  - "board.cjs libraries"
  - "board tests"
  - "build-previews"
importance_tier: normal
contextType: reference
version: 1.0.4.0
---

# sk-design-loop-artifact Scripts

Three commands live here. `board.cjs` keeps the artifact of a packet, `build-previews.cjs` writes the pages that show the design system and `build-pictures.cjs` draws the pictures of the design system.

---

## 1. OVERVIEW

```bash
# build the artifact of a packet and read where it stands, the one command a plain artifact needs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <dir>

# keep an artifact
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs <command> --packet <dir>

# write the design system previews, or only compare them with their parts
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs --check

# draw every picture of the design system, or those of the folders you name
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs [atoms/icon ...]
```

The first two need Node and no package. `build-pictures.cjs` and `board.cjs check` also need `playwright-core` from the `sk-design-md-generator` mode and an installed browser. Without them the check reports that nothing was checked, and no picture is drawn.

---

## 2. KEY FILES

| File | Role |
|---|---|
| [`board.cjs`](./board.cjs) | The command line: reads arguments, calls the libraries and prints |
| [`lib/store.cjs`](./lib/store.cjs) | Finds the owner folder, stores the answer and the notes, holds the lock and the ask rules |
| [`lib/records.cjs`](./lib/records.cjs) | Reads phases and loops into groups, items and states |
| [`lib/guard.cjs`](./lib/guard.cjs) | The privacy scan, page names, links, the ignore check and the theme check |
| [`lib/page.cjs`](./lib/page.cjs) | Joins tokens, parts and data into one page |
| [`lib/check-page.cjs`](./lib/check-page.cjs) | Checks a finished page in a headless browser |
| [`build-previews.cjs`](./build-previews.cjs) | Writes the two preview pages |
| [`build-pictures.cjs`](./build-pictures.cjs) | Draws the pictures: each part, the tokens, and each view in dark, in light and on a phone |

---

## 3. HOW A BUILD PROTECTS THE OLD PAGES

The build reads everything, checks it and scans the finished pages before it writes one. Each page goes to a temporary file first and is then renamed. A refused or broken build leaves the old pages as they were.

---

## 4. TESTS

```bash
node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs \
  .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs \
  .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs
```

| Suite | Covers |
|---|---|
| `board.test.cjs` | The commands, one case per rule |
| `guard.test.cjs` | The scan, refused input, broken files, the lock, the previews and the design READMEs |
| `records.test.cjs` | How records become states |
