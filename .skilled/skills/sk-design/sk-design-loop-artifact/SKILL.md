---
name: sk-design-loop-artifact
description: "Loop progress artifact of a packet, loop or goal: one command reads its records and builds one page with four views."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]
version: 1.0.17.0
metadata:
  packetKind: workflow
---

# Loop Progress Artifact

`node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <folder>` builds the artifact of a packet and prints where it stands.

Then do what its `next` line says. That makes an artifact and updates it. Asked for an artifact in plain words, run `ask --starting request` first. Notes are optional.

Keyword triggers: `progress board`, `progress board for this loop`, `make a progress board`, `update the progress board`, `progress board of this packet`, `board for this loop`, `goal phases`.

---

## 1. WHEN TO USE

Use this skill when a person wants the state of a packet, a loop or a goal as an artifact. The artifact groups items by state, shows the open boxes of a done item and names the agents of a phase.

---

## 2. SMART ROUTING

Route here when the request names a loop progress artifact, goal phases or the artifact's look. Route away for a chart, a diagram or a design reference.

[`ROUTER.md`](./ROUTER.md) maps a deeper question to its one file. Load only that file.

---

## 3. HOW IT WORKS

`show` reads the packet files, checks them and builds the artifact. Four views stand on one page: Overview, Board, Graph and Decisions. The artifact shows cards or rows. Overview also shows before and after. A lone packet is its own item. The page stands beside the spec or in the folder `--out` names.

---

## 4. RULES

- ALWAYS run the command of this skill. Never hand-build an artifact page.
- NEVER edit a built page by hand. Change the packet and run `show` again.
- NEVER put a private name or path in a note or a page.
- ALWAYS send several notes in one call, `note --file -`. `story` prints what a before and after needs.
- ALWAYS hand the page to the artifact tool by its path. Never read it.
- ALWAYS publish to the one address the artifact keeps. `--replace` needs a yes of the owner.
- NEVER put an artifact online whose stored answer is `local`.
- ESCALATE when the privacy scan refuses a text the owner wants to keep, or a state stays unknown.

---

## 5. REFERENCES

- [references/progress-board.md](references/progress-board.md) - the question and the handover line.
- [references/command-reference.md](references/command-reference.md) - the options of each command.
- [references/states-and-records.md](references/states-and-records.md) - the states and what sets them.
- [references/writing-notes.md](references/writing-notes.md) - a note, or a before and after.
- [references/publishing-and-privacy.md](references/publishing-and-privacy.md) - publishing and the one address.
