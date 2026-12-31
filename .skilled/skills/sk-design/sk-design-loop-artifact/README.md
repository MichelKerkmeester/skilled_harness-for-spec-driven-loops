---
title: "sk-design-loop-artifact"
description: "Builds a progress board for a loop or goal packet from the work's own records: roadmap, kanban, highlights and decisions pages, with plain notes and one live address."
trigger_phrases:
  - "progress board mode"
  - "what does sk-design-loop-artifact do"
  - "board for this loop"
  - "progress board pages"
importance_tier: normal
contextType: general
version: 1.0.1.0
---

# sk-design-loop-artifact

> Turn a loop or a goal packet into a board of pages that stays up to date while the work runs.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | A progress board for a loop, a goal or a packet: roadmap, kanban, highlights and decisions |
| **Invoke with** | A plain-language request routed from the `sk-design` hub, then `scripts/board.cjs` |
| **Works on** | A packet folder inside a folder named `specs`, with its own records |
| **Produces** | Four local pages, and with a live answer a fifth page published to one https address |
| **See it first** | Open [`assets/previews/sample-board.html`](./assets/previews/sample-board.html) in a browser |

### What It Does

The mode reads the work's own records: the phases of a packet, the items of a loop and their states, and the notes a run writes as the work moves. It joins them into quiet pages: an overview, a roadmap, a kanban and a decisions view. A done, running or in-review item without a note stops the build, so the board never claims more than the notes say.

The board answers one question once, in one wording, held in `references/progress-board.md`. A stored answer is never asked again.

### What Stays Out of This Mode

Charts and diagrams belong to their own modes. Deciding what a value should be belongs to `sk-code`. The hub identity belongs to the `sk-design` root, and this mode carries no identity metadata of its own.

---

## 2. QUICK START

```bash
# Decide whether the board question should be asked
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet <dir>

# Store the answer
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --packet <dir> --answer local

# See which items still need a note, then write them
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs todo --packet <dir>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --packet <dir> --item <id> --text <text>

# Build the pages and read where things stand
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet <dir>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs status --packet <dir>
```

With a live answer, `build` also names the live page. Hand that file to the artifact tool of the runtime by its path, never read it, then record the address:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs published --packet <dir> --url <https address>
```

---

## 3. HOW IT WORKS

### The Design System

Open [`assets/previews/design-system.html`](./assets/previews/design-system.html) in a browser to see every colour, type size and part, in light and dark. The files under `assets/system/` are the sources behind it. They are style and script files that the generator joins into a page, so they show nothing on their own.

### The Generator

`scripts/board.cjs` is a thin command line over five libraries. `store.cjs` finds the owner folder and reads and writes `board.json` and `board-notes.json`. `records.cjs` reads the phases and loop items and their states. `guard.cjs` runs the scan over the data and the finished pages and names the pages. `page.cjs` joins tokens, shell, parts and data into one page. `check-page.cjs` runs the page checks in a headless browser.

The pages are written to a temporary file beside the target and renamed, so a refused build keeps the old pages. Git must ignore the pages and the notes unless the answer was set with `--track yes`.

---

## 4. VERIFICATION

The mode's own tests:

```bash
node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs \
  .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs \
  .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs
```

The page checks on a built board:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs check --packet <dir>
```

The previews still match the design system:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs --check
```

The hub structure and the coupled metadata:

```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/sk-design
```

---

## 5. RELATED DOCUMENTS

| Document | Purpose |
|---|---|
| [`SKILL.md`](./SKILL.md) | The mode contract an AI reads for a normal board |
| [`ROUTER.md`](./ROUTER.md) | The mode-local router |
| [`references/progress-board.md`](./references/progress-board.md) | The question, the answers, the update moments and the handover line |
| [`references/README.md`](./references/README.md) | Which reference answers which question |
| [`scripts/README.md`](./scripts/README.md) | The generator, its libraries and its tests |
| [`assets/README.md`](./assets/README.md) | The design system files and the previews |
| [`DESIGN.md`](./DESIGN.md) | The mini design system, opened only to change how a view looks |
| [`../SKILL.md`](../SKILL.md) | The hub that routes here |
