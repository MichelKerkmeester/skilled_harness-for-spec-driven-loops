---
title: "sk-design-loop-artifact: Feature Catalog"
description: "Current-reality feature catalog of the loop progress artifact mode: the question and its stored answer, the states the artifact reads, the notes, the built page, the live address, and the places the mode meets the loop runner, a save, the commands and a handover."
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-design-loop-artifact"
  - "progress board feature catalog"
  - "loop progress artifact feature catalog"
  - "board mode features"
  - "progress board pages notes"
---

# sk-design-loop-artifact: Feature Catalog

## Overview

The loop progress artifact mode asks one question, stores one answer and turns a loop or a goal packet into one self-contained page with four views. One generator, `scripts/board.cjs`, reads the work's own records, writes the notes file beside them and builds the page into the folder that owns the artifact for the session that runs the loop or goal.

| Category | Features | Details |
|---|---|---|
| [Artifact basics](#artifact-basics) | 4 | [features.md](features.md) |
| [Pages](#pages) | 9 | [features.md](features.md) |
| [Integrations](#integrations) | 4 | [features.md](features.md) |

---

## Artifact basics

| Feature | What it does |
|---|---|
| [Ask and store the answer](features.md#ask-and-store-the-answer) | Decides whether a run asks the artifact question and stores the answer in board.json. |
| [States from a loop](features.md#states-from-a-loop) | States each item of a loop open, running, in review, done or unknown from its recorded rows. |
| [States from phase records](features.md#states-from-phase-records) | States each child phase of a goal packet from the status words in its own records. |
| [Notes and todo](features.md#notes-and-todo) | Writes notes for the artifact and names other work that still owes a note or evidence. |

---

## Pages

| Feature | What it does |
|---|---|
| [Show and the four views](features.md#show-and-the-four-views) | Builds one self-contained page with the four views Overview, Board, Graph and Decisions and a board that shows cards in lanes or rows in a list. |
| [Before and after](features.md#before-and-after) | Tells per topic how a thing worked before, what changed and how it works now. |
| [Privacy scan](features.md#privacy-scan) | Scans every string of the data and the finished pages for private data before anything is written. |
| [Page names and ignored files](features.md#page-names-and-ignored-files) | Names the built pages and adds the ignore lines that keep the artifact's files out of git. |
| [Links to folders](features.md#links-to-folders) | Derives the https base from the local git records and links the folders on the pushed branch. |
| [The live page and its address](features.md#the-live-page-and-its-address) | For a live answer, keeps one live page at one https address and reports whether it is current or behind. |
| [Page checks](features.md#page-checks) | Runs the headless browser checks over the built pages and reports each fault by name. |
| [The card and the panel of an item](features.md#the-card-and-the-panel-of-an-item) | Shows each item as a card on the board and its whole record with the files of its spec folder in a panel. |
| [Theme](features.md#theme) | Applies the theme tokens stored in board.json to the built pages. |

---

## Integrations

| Feature | What it does |
|---|---|
| [Refresh by the loop runner](features.md#refresh-by-the-loop-runner) | The deep-loop runner rebuilds the artifact after each recorded item. |
| [Refresh after a save](features.md#refresh-after-a-save) | A full-auto save rebuilds the artifact when it ends, silently. |
| [The question in the commands](features.md#the-question-in-the-commands) | The calling commands carry the artifact question in their setup and take the --board flag. |
| [The board line of a handover](features.md#the-board-line-of-a-handover) | A run that leaves an artifact behind ends its handover note with one line that names the packet, the address or local and current or behind. |
