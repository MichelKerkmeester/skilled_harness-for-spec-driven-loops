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
version: 1.0.1.0
---

# Progress Board Rule

Open this when a run may start a board, and again when a session that has one ends.

---

## 1. OVERVIEW

### Purpose

Every command asks for a board in the same words, never twice, and every session that ends tells the next one where the board stands.

### When to Use

- A command starts a loop or a parent goal and may offer a board.
- Somebody asks for a progress board in their own words.
- A session with a board ends.

### Core Principle

The owner answers once. After that the stored answer decides, not the session.

---

## 2. THE QUESTION

Ask it in these words and with these choices, and never reword it.

Do you want a progress board for this work? It shows a roadmap, a kanban, highlights and decisions, and stays up to date while the work runs.
A) Live page and local files  B) Local files only  C) No board

---

## 3. WHO DECIDES WHETHER TO ASK

`node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet <dir>` decides. It prints `ask: true` or `ask: false` with a reason, and writes nothing.

| Situation | What happens |
|---|---|
| An answer is stored | Never ask again |
| The calling command got `--board=live\|local\|none` | The flag is the answer, so the run never asks |
| `:auto` without the flag | Asks this question when `ask` prints true, and nothing else |
| The run cannot ask | It makes no board, stores nothing and says so in one sentence |
| A plain packet with no loop and no goal phases | `ask` prints false. A person can still ask for a board in words |

---

## 4. THE ANSWERS

- **Live page and local files**: `set --answer live` keeps the local pages and one live page, published to a single https address.
- **Local files only**: `set --answer local` keeps the pages in the specs folder and publishes nothing.
- **No board**: `set --answer none` removes the built pages and keeps the notes, so a later answer can start again.

---

## 5. THE MOMENTS OF AN UPDATE

| Moment | What to do |
|---|---|
| Before an item starts | Note what the item will do |
| An item ends | Note what came out |
| A decision waits | Add the question with your advice |
| The owner answers | Remove the question and record the decision |
| The notes changed | Build again, unless the loop runner does it |

The loop runner refreshes the board after each recorded item. Outside a loop, build by hand after the notes change, so the pages never drift behind the work.

---

## 6. THE HANDOVER LINE

A run that leaves a board behind ends its handover note with one line:

`Board: <packet>, <address or local>, <current or behind>`

- **Packet**: the folder the board belongs to.
- **Address**: the live page address, or the word local when the board keeps local pages only.
- **Current or behind**: whether the live page matches the work now, as `board.cjs status --packet <dir>` reports.

---

## 7. RELATED RESOURCES

- [`writing-notes.md`](./writing-notes.md) - what a good note says.
- [`publishing-and-privacy.md`](./publishing-and-privacy.md) - how the live page gets its address.
- [`command-reference.md`](./command-reference.md) - the options of `ask` and `set`.
