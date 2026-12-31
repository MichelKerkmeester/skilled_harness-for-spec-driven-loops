---
title: "sk-design-loop-artifact: Feature Catalog"
description: "Current-reality feature catalog of the progress board mode: the question and its stored answer, the states the board reads, the notes, the built pages, the live address, and the places the mode meets the loop runner, the commands and a handover."
trigger_phrases:
  - "sk-design-loop-artifact"
  - "progress board feature catalog"
  - "board mode features"
  - "progress board pages notes"
version: 1.0.0.0
---

# sk-design-loop-artifact: Feature Catalog

This catalog is the current-reality inventory of the `sk-design-loop-artifact` mode. Each entry describes one capability a user or a session meets, names the files that carry it today, and links to the leaf page with the full source and validation anchors. The mode turns a loop or a goal packet into a board of plain notes and self-contained pages that stay current while the work runs.

---

## 1. OVERVIEW

The board has one question, one stored answer and one generator, `scripts/board.cjs`. The generator reads the work's own records, writes the notes file beside them, and builds the pages into the `specs` folder. Three groups follow below: the basics of asking and reading state, the pages and their guards, and the integrations with the loop runner, the calling commands and a handover.

---

## 2. BOARD BASICS

### Ask and store the answer

#### Description

Runs ask to decide whether the one board question is asked and set to store the answer in the owning folder's board.json.

#### Source Files

See [board-basics/ask-and-store-the-answer.md](board-basics/ask-and-store-the-answer.md) for the implementation and validation anchors.

---

### States from a loop

#### Description

Reads the loop's items from loop.md and their recorded rows from loop-state.jsonl and states each item open, running, in review, done or unknown.

#### Source Files

See [board-basics/loop-states.md](board-basics/loop-states.md) for the implementation and validation anchors.

---

### States from phase records

#### Description

Reads the child phase folders of a goal packet and states each phase from the status words in its own records.

#### Source Files

See [board-basics/phase-states.md](board-basics/phase-states.md) for the implementation and validation anchors.

---

### Notes and todo

#### Description

Writes the plain notes a board needs, lists the items still without one, and stops the build when a done, running or in-review item has no note.

#### Source Files

See [board-basics/notes-and-todo.md](board-basics/notes-and-todo.md) for the implementation and validation anchors.

---

## 3. PAGES

### Build and the four tabs

#### Description

Builds the four self-contained pages, overview, roadmap, kanban and decisions, from the packet's own records and notes.

#### Source Files

See [pages/build-and-four-tabs.md](pages/build-and-four-tabs.md) for the implementation and validation anchors.

---

### Privacy scan

#### Description

Scans every string of the data and the finished pages for private data before anything is written and refuses with a repair hint.

#### Source Files

See [pages/privacy-scan.md](pages/privacy-scan.md) for the implementation and validation anchors.

---

### Page names and ignored files

#### Description

Names the built pages board--packet--tab.html in the specs folder and adds the ignore lines that keep the board's files out of git.

#### Source Files

See [pages/page-names-and-ignored-files.md](pages/page-names-and-ignored-files.md) for the implementation and validation anchors.

---

### Links to folders

#### Description

Derives the https base of the live page from the local git records and links the packet's folders that stand on the pushed branch.

#### Source Files

See [pages/folder-links.md](pages/folder-links.md) for the implementation and validation anchors.

---

### The live page and its address

#### Description

Builds the live page for a live answer, stores the one https address with published and reports current or behind with status.

#### Source Files

See [pages/live-page-and-address.md](pages/live-page-and-address.md) for the implementation and validation anchors.

---

### Page checks

#### Description

Runs the headless browser checks over the built pages with check and reports each fault by name.

#### Source Files

See [pages/page-checks.md](pages/page-checks.md) for the implementation and validation anchors.

---

### Theme

#### Description

Applies the theme tokens stored in board.json to the built pages and refuses tokens the pages do not define.

#### Source Files

See [pages/theme.md](pages/theme.md) for the implementation and validation anchors.

---

## 4. INTEGRATIONS

### Refresh by the loop runner

#### Description

The deep-loop runner rebuilds the board after each recorded item, so a run never builds by hand.

#### Source Files

See [integrations/loop-runner-refresh.md](integrations/loop-runner-refresh.md) for the implementation and validation anchors.

---

### The question in the commands

#### Description

The calling commands carry the one agreed question in their setup, take the --board flag and store the answer with set.

#### Source Files

See [integrations/question-in-commands.md](integrations/question-in-commands.md) for the implementation and validation anchors.

---

### The board line of a handover

#### Description

A run that leaves a board behind ends its handover note with one line naming the packet, the address or local, and current or behind.

#### Source Files

See [integrations/handover-board-line.md](integrations/handover-board-line.md) for the implementation and validation anchors.
