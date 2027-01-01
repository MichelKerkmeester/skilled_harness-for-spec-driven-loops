---
title: "sk-design-loop-artifact: Feature Catalog"
description: "Current-reality feature catalog of the progress board mode: the question and its stored answer, the states the board reads, the notes, the built page, the live address, and the places the mode meets the loop runner, a save, the commands and a handover."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-design-loop-artifact"
  - "progress board feature catalog"
  - "board mode features"
  - "progress board pages notes"
---

# sk-design-loop-artifact: Feature Catalog

This catalog is the current-reality inventory of the `sk-design-loop-artifact` mode. Each entry describes one capability a user or a session meets, names the files that carry it today, and links to the leaf page with the full source and validation anchors. The mode turns a loop or a goal packet into one self-contained page with five views that stays current while the work runs.

## OVERVIEW

The board has one question, one stored answer and one generator, `scripts/board.cjs`. The generator reads the work's own records, writes the notes file beside them, and builds the page into the folder that owns the board. Three groups follow below: the basics of asking and reading state, the page and its guards, and the integrations with the loop runner, a save, the calling commands and a handover.

## BOARD BASICS

### Ask and store the answer

Runs ask to decide whether the one board question is asked and set to store the answer in the owning folder's board.json.

See [features.md](features.md#ask-and-store-the-answer)

### States from a loop

Reads the loop's items from loop.md and their recorded rows from loop-state.jsonl and states each item open, running, in review, done or unknown.

See [features.md](features.md#states-from-a-loop)

### States from phase records

Reads the child phase folders of a goal packet and states each phase from the status words in its own records. A done phase with open boxes shows how many are still open.

See [features.md](features.md#states-from-phase-records)

### Notes and todo

Writes optional notes. An item never owes one, and only other work without a note stops the build.

See [features.md](features.md#notes-and-todo)

## PAGES

### Show and the five views

One command reads, checks and builds one self-contained page with the five views Overview, Board, List, Graph and Decisions. It names the next step with its command. `--out` keeps page, notes and address in another folder and changes nothing in the packet.

See [features.md](features.md#show-and-the-five-views)

### Before and after

Tells per topic how a thing worked before, what changed and how it works now, in plain words.

See [features.md](features.md#before-and-after)

### Privacy scan

Scans every string of the data and the finished pages for private data before anything is written and refuses with a repair hint.

See [features.md](features.md#privacy-scan)

### Page names and ignored files

Names the built pages board.html and board-live.html in the folder that owns the board and adds the ignore lines that keep the board's files out of git.

See [features.md](features.md#page-names-and-ignored-files)

### Links to folders

Derives the https base of the live page from the local git records and links the packet's folders that stand on the pushed branch.

See [features.md](features.md#links-to-folders)

### The live page and its address

Builds the live page for a live answer, stores the one https address with published and reports current or behind with status.

See [features.md](features.md#the-live-page-and-its-address)

### Page checks

Runs the headless browser checks over the built pages with check and reports each fault by name.

See [features.md](features.md#page-checks)

### The card and the panel of an item

Shows one item with its state, path, parts, order, agents and history. The agent in flight stands out.

See [features.md](features.md#the-card-and-the-panel-of-an-item)

### Theme

Applies the theme tokens stored in board.json to the built pages and refuses tokens the pages do not define.

See [features.md](features.md#theme)

## INTEGRATIONS

### Refresh by the loop runner

The deep-loop runner rebuilds the board after each recorded item, so a run never builds by hand.

See [features.md](features.md#refresh-by-the-loop-runner)

### Refresh after a save

A full-auto save rebuilds the board when it ends, silently, and never changes the save.

See [features.md](features.md#refresh-after-a-save)

### The question in the commands

The calling commands carry the one agreed question in their setup, take the --board flag and store the answer with set.

See [features.md](features.md#the-question-in-the-commands)

### The board line of a handover

A run that leaves a board behind ends its handover note with one line naming the packet, the address or local, and current or behind.

See [features.md](features.md#the-board-line-of-a-handover)
