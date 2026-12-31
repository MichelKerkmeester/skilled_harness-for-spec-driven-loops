---
title: "The board line of a handover"
description: "A run that leaves a board behind ends its handover note with one line naming the packet, the address or local, and current or behind."
trigger_phrases:
  - "board line of a handover"
  - "Board: packet local current"
  - "handover note board"
  - "hand over a board"
version: 1.0.0.0
---

# The board line of a handover

## 1. OVERVIEW

A run that leaves a board behind ends its handover note with one line: `Board: <packet>, <address or local>, <current or behind>`. The next session reads that line first.

## 2. HOW IT WORKS

The rule reference holds the line and its three parts. The packet is the folder the board belongs to. The address is the live page address, or the word local when the board keeps local pages only. Current or behind says whether the live page matches the work now, as `board.cjs status` reports. The speckit handoff command names the board in the note it writes, so a handover that leaves a board never loses track of it.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The handover line and its three parts |
| `.skilled/commands/speckit/handoff.md` | Command router | The handover note that names the board |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [handover.md](../../manual-testing-playbook/updates/handover.md) | Manual playbook | A handover note ends with the one board line |

## 4. SOURCE METADATA

- Group: Integrations
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `integrations/handover-board-line.md`
