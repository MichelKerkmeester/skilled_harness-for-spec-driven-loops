---
title: "Group heading"
description: "The heading line over a group of rows in a list, with its fold mark and its count."
trigger_phrases:
  - "bots tui group heading"
  - "list group heading"
  - "folded group heading"
version: 1.0.0.0
---

# Group heading

---

## 1. OVERVIEW

The heading line over a group of rows in a list, with a count and a fold mark where the group folds.

**Anatomy.**

- **Plain heading.** The title is in Secondary in regular weight. The count follows in Faint in regular weight with one blank before it. No mark is in front.
- **Folding heading.** The mark is first in Secondary in regular weight. The folded mark is `▸`. The open mark is `▾`. The title follows in Secondary. The count follows in Faint with one blank before it.
- **Selected folding heading.** The title is bold in Secondary. The mark cell is blank at truecolour and 256 colours and at 16 colours and in mono.
- **Bots list heading.** A blank lead column is first from 40 columns. The title follows in bold in the ink of its group. The count follows in the same ink with two blanks before it. Needs you and Elsewhere use Attention Yellow. Failed uses Error Red. Working uses Work Blue. Done uses Done Green. Scheduled and Idle use Secondary.
- **Folded quiet heading in the bots list.** Scheduled, Done and Idle are the quiet groups. The mark `▸` in Secondary is after the lead blank and before the title while a quiet group is folded. An open heading has no mark and open headings line up in one column.
- **Words and clipping.** In the bots list the words come from the group. The waiting heading is `May need you` while the first read of the questions failed. A heading too long for its row is cut at the edge and ends in `…`.

**States.**

| State | What the reader sees |
|---|---|
| `plain` | `Needs you` in Secondary with the count `2` in Faint after one blank. No mark is in front |
| `clipped` | A long title cut at the edge. It ends in `…` |
| `folded` | `▸ Done 4` with the mark and the title in Secondary and the count in Faint |
| `open` | `▾ Done 4` with the mark and the title in Secondary and the count in Faint |
| `selected` | Blank mark cell, then `Done 4` picked. The title is bold on the selection band at truecolour and 256 colours. At 16 colours and in mono the title is bold in reverse video |

**Keys.** With the mouse on, a click folds or opens a quiet group in the bots list and the list stays open. No click acts on a heading for Needs you, Elsewhere, Failed or Working. No key folds or opens a heading. Up and Down arrows move the pick between rows and skip headings.

**Looks by terminal.**

- **Truecolour and 256 colours:** a heading in the bots list takes the ink of its group. The plain heading title is in Secondary and its count is in Faint. A selected folding heading is on the selection band.
- **16 colours:** each ink takes the nearest word of the reader's palette. No band fills a selected heading. Its title is bold in reverse video and its mark cell is blank.
- **Mono:** no colour draws and no band fills a row. A selected title is bold in reverse video and its mark cell is blank. The fold marks `▸` and `▾` stay.
- **`--ascii`:** the fold marks are `[+]` and `[-]`. The ellipsis is `...`. A selected folding heading has `>` in front at 256 colours and truecolour in a colour ASCII frame. No band fills behind it in an ASCII frame.

**Usage.**

- Use it over a group of rows in a list. Put the title and the count on one line.
- Use the bots list form in the bots list. Its ink follows the group. Its count shares the ink of its title.
- Use the folding form where a heading must show whether its group is open or folded.
- Use the plain form outside the bots list. Its title is quiet in Secondary and its count is in Faint.
- Use the [sidebar](../sidebar/README.md) page for the bot rows under the heading.
- Use the [status mark](../status-mark/README.md) page for a single state sign in front of one row.

Rust: `panel_line(group, count, open, width, look)`, `titled_panel_line(title, group, count, open, width, look)`, `line(title, count, width, look)` and `fold_line(title, count, fold, width, look)`.

---

## 2. PICTURE

![Every state of the group heading](group-heading.png)

---

## 3. SOURCE

- [`group_heading.rs`](group_heading.rs)
