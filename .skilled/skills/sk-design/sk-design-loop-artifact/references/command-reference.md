---
title: "Loop Progress Artifact Command Reference"
description: "Every loop progress artifact command with its options, output, exit codes and the usual repairs."
trigger_phrases:
  - "board.cjs options"
  - "progress board commands"
  - "loop progress artifact commands"
  - "board exit codes"
  - "board build refused"
importance_tier: normal
contextType: reference
version: 1.0.8.0
---

# Loop Progress Artifact Command Reference

Look here for an option, an exit code or the meaning of a refusal.

---

## 1. OVERVIEW

### Purpose

Give the exact call for each step, so nobody has to read the generator.

### When to Use

- A command needs an option that `SKILL.md` does not show.
- A command refused and its message is not enough.

### The Call

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs <command> --packet <dir> [options]
```

`--packet` names the folder of the loop or the goal. The artifact may belong to a folder above it: the first folder with a `board.json` owns the artifact. Without one, a packet with child phases owns it, and otherwise its parent when that is a packet.

---

## 2. COMMANDS

| Command | Options | What it does |
|---|---|---|
| `show` | `--out <dir>` | Reads, checks and builds, then prints the page, its title, the local page to open without an artifact tool, the live address and version, the state counts and one next step. When the live page is current it prints no page and says so. Without `--out` the typed command is the yes: a packet without an answer, or with a stored `none`, becomes `live`, and a stored `local` stays local. With `--out` the page, its notes, its address and its version stand in that folder and the packet does not change. Give the same `--out` to `note`, `story` and `published` |
| `ask` | `--starting loop\|parent-goal\|request` | Says whether to ask the artifact question, and prints its words. Writes nothing |
| `set` | `--answer live\|local\|none`, `--include <dir>` (may repeat), `--track yes\|no` | Stores the answer. `--include` adds another packet to the artifact |
| `note` | One form from the table below, `--out <dir>` | Writes one note. No item owes one |
| `story` | `--out <dir>` | Prints the topics of the before and after, the done items no topic names, at most 40, and how to write them in one call |
| `todo` | | Names other work that still owes a note or evidence, each with its command, else prints `nothing to write`. An item never owes a note |
| `build` | | Checks everything, then writes `board.html` and, for a live artifact, `board-live.html` into the folder that owns the artifact. Pages an older version left in the `specs` folder go |
| `published` | `--url <https address>`, `--version <id>`, `--replace`, `--out <dir>` | Stores the address, the version and what was published. An update needs no `--url` |
| `status` | | The answer, the counts, the local page, the address, and current or behind |
| `check` | | Opens the built pages in a headless browser and reports faults |

---

## 3. FORMS OF A NOTE

One call takes one form. Options of another form are refused.

| Form | Required | Optional |
|---|---|---|
| `--item <id>` | `--text` | `--title`, `--phase <folder>` |
| `--now <text>` | | |
| `--purpose <text>` | | |
| `--title <text>`, the artifact title | | |
| `--other <title>` | `--state`, `--text`, and `--evidence` when done | `--kind` |
| `--ask <title>` | `--text` | `--advice`, `--group` |
| `--answered <title>` | | |
| `--decision <title>` | `--text` | `--group` |
| `--found <title>` | `--text` | |
| `--change <title>` | `--before`, `--text` with what changed, `--after` | `--spec <id>`, once per related spec |
| `--file <path>`, or `-` for the standard input | A JSON object with any of `title`, `purpose`, `now`, `changes`, `need`, `made`, `found`, `other` | |

`--file` writes many notes in one call. Each part it names takes the place of the stored one, and the other parts stay. The entries have the fields of [`notes.schema.json`](../assets/notes.schema.json). One fault stores nothing.

---

## 4. EXIT CODES

| Code | Meaning |
|---|---|
| 0 | It worked. `build` without a stored answer also ends with 0 and prints `board: none` |
| 1 | A refusal, or `check` found a fault. The message holds the command that repairs it |
| 2 | Wrong use. For `check` it means not checked: no pages or no browser |

---

## 5. COMMON REFUSALS

| Message says | Do this |
|---|---|
| Other work has no note | Write it with the command in the message, then build again |
| Other work is done without evidence | Add `--evidence` to the same title |
| An item does not exist on this board | Use one of the ids the message suggests |
| A fault such as `item 004: mail address` | Correct that text. See [`publishing-and-privacy.md`](./publishing-and-privacy.md) |
| Git would track a page | Run `set` again with the same answer, which adds the ignore lines. A page git already holds also needs `git rm --cached <page>` |
| The path is not a page of this board | Somebody else owns that file. Move it away yourself, the build never overwrites it |
| The board keeps one address | Publish to the stored address |
| The board is locked | Another command runs. Wait and try again |
| A stored file is not valid JSON | Repair it by hand. It is never overwritten |

---

## 6. THEME

`board.json` may hold a `theme` object with token names and colours, for an artifact in the colours of a project:

```json
{ "answer": "local", "theme": { "--done": "light-dark(#047857, #10b981)" } }
```

A key must be a token of `assets/system/tokens/palette.css` or `assets/system/tokens/sizes.css`. A value must be a hex colour, or `light-dark()` with two of them. A later `set` keeps the theme.

---

## 7. RELATED RESOURCES

- [`progress-board.md`](./progress-board.md) - when to ask and when to update.
- [`states-and-records.md`](./states-and-records.md) - where the states come from.
- [`../scripts/README.md`](../scripts/README.md) - how the generator is built and tested.
