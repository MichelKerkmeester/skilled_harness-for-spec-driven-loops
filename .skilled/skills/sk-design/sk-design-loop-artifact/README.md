---
title: "sk-design-loop-artifact"
description: "Builds a loop progress artifact for a loop or goal packet from the work's own records: one page with four views and one live address."
trigger_phrases:
  - "progress board mode"
  - "loop progress artifact mode"
  - "what does sk-design-loop-artifact do"
  - "board for this loop"
  - "progress board pages"
importance_tier: normal
contextType: general
version: 1.0.8.0
---

# sk-design-loop-artifact

> Turn a loop or a goal packet into an artifact of pages that stays up to date while the work runs.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | A loop progress artifact for a loop, a goal or a packet: one page with the views Overview, Board, Graph and Decisions |
| **Invoke with** | A plain-language request routed from the `sk-design` hub, `/design:board`, or `scripts/board.cjs show` |
| **Works on** | A packet folder inside a folder named `specs`, with its own records |
| **Produces** | One local page with four views, `board.html` in the spec folder of the artifact, and with a live answer a second page published to one https address |
| **See it first** | Open [`assets/previews/sample-board.html`](./assets/previews/sample-board.html) in a browser |

### What It Does

The mode reads the work's own records: the phases of a packet, the items of a loop and their states, and the notes a run writes as the work moves. It joins them into one quiet page with four views: Overview, Board, Graph and Decisions. The artifact shows its items as cards in lanes or as rows in a list. The panel of an item shows the files of its spec folder. Overview also tells in plain words how a thing worked before, what changed and how it works now, once a topic is written. A done item with open boxes shows how many are still open, and the panel of an item names the agents of its phase. An item never owes a note, so a plain artifact needs no notes at all.

The artifact answers one question once, in one wording, held in `references/progress-board.md`. A stored answer is never asked again.

### What Stays Out of This Mode

Charts and diagrams belong to their own modes. Deciding what a value should be belongs to `sk-code`. The hub identity belongs to the `sk-design` root, and this mode carries no identity metadata of its own.

---

## 2. QUICK START

```bash
# Build the artifact of a packet and read where it stands
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <dir>

# Keep page, notes and address in another folder, and change nothing in the packet
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <dir> --out <dir>
```

`show` prints the page, its title, the live address and version, the state counts and one next step with the command to run. When the live page is current it says so, and an update ends after one call. A plain artifact needs only this command. The commands below cover the optional paths.

```bash
# Decide whether the artifact question should be asked, and store the answer
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet <dir>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --packet <dir> --answer local

# Write a note, or read what a before and after needs and send it in one call
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --packet <dir> --item <id> --text <text>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs story --packet <dir>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --packet <dir> --file -
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet <dir>
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs status --packet <dir>
```

Hand the page to the artifact tool of the runtime by its path, never read it, then record the address. An update needs only the version:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs published --packet <dir> --url <https address> --version <id>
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

The page checks on a built artifact:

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
| [`SKILL.md`](./SKILL.md) | The mode contract an AI reads for a normal artifact |
| [`ROUTER.md`](./ROUTER.md) | The mode-local router |
| [`references/progress-board.md`](./references/progress-board.md) | The question, the answers, the update moments and the handover line |
| [`references/README.md`](./references/README.md) | Which reference answers which question |
| [`scripts/README.md`](./scripts/README.md) | The generator, its libraries and its tests |
| [`assets/README.md`](./assets/README.md) | The design system files and the previews |
| [`DESIGN.md`](./DESIGN.md) | The mini design system, opened only to change how a view looks |
| [`../SKILL.md`](../SKILL.md) | The hub that routes here |

<!-- readme-check
allow-ref board-notes.json | written beside a packet when its artifact is made, so no checkout holds it
-->
