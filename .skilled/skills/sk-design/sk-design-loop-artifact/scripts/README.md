---
title: "sk-design-loop-artifact Scripts"
description: "The progress board generator, its libraries, the preview builder and how to run their tests."
trigger_phrases:
  - "progress board generator"
  - "board.cjs libraries"
  - "board tests"
  - "build-previews"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# sk-design-loop-artifact Scripts

Two commands live here. `board.cjs` keeps the board of a packet, and `build-previews.cjs` writes the pages that show the design system.

---

## 1. OVERVIEW

```bash
# keep a board
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs <command> --packet <dir>

# write the design system previews, or only compare them with their parts
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs --check
```

Both need Node and no package. `board.cjs check` also needs `playwright-core` from the `sk-design-md-generator` mode and an installed browser. Without them it reports that nothing was checked.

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
| `guard.test.cjs` | The scan, refused input, broken files, the lock and the previews |
| `records.test.cjs` | How records become states |
