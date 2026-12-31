---
title: "Progress Board Rule"
description: "The one question a run asks before it makes a progress board, the answers it accepts, the moments an update happens, and the handover line a run leaves behind."
trigger_phrases:
  - "progress board question"
  - "board ask rule"
  - "progress board answers"
  - "board handover line"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Rule

This file holds the board question once, in the words every run uses. Ask it in these words and with these choices, and never reword it.

## The Question

Do you want a progress board for this work? It shows a roadmap, a kanban, highlights and decisions, and stays up to date while the work runs.
A) Live page and local files  B) Local files only  C) No board

## Who Decides Whether to Ask

`node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet <dir>` decides. It prints `ask: true` or `ask: false` with a reason, and writes nothing. A stored answer is never asked again. A calling command that takes `--board=live|local|none` answers the question in advance, so the run never asks. `:auto` without the flag asks only this question and nothing else. A run that cannot ask makes no board, stores nothing and says so in one sentence.

## The Answers

- Live page and local files: `set --answer live` keeps the local pages and one live page, published to a single https address.
- Local files only: `set --answer local` keeps the pages in the specs folder and publishes nothing.
- No board: `set --answer none` removes the built pages and keeps the notes, so a later answer can start again.

## The Moments of an Update

Write a note before an item starts, when it ends, and when a decision waits. Record a decision when it is made, and remove a question when it is answered. Build again after the notes change, or let the loop runner refresh the board after each recorded item, so the pages never drift behind the work.

## The Handover Line

A run that leaves a board behind ends its handover note with one line:

`Board: <packet>, <address or local>, <current or behind>`

The packet is the folder the board belongs to. The address is the live page address, or the word local when the board keeps local pages only. Current or behind says whether the live page matches the work now, as `board.cjs status --packet <dir>` reports.
