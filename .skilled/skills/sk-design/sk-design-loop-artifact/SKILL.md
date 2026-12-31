---
name: sk-design-loop-artifact
description: "Progress board for a loop or goal packet: plain notes and roadmap, kanban and decisions pages that stay current while work runs."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]
version: 1.0.0.0
metadata:
  packetKind: workflow
---

# Progress Board

`sk-design-loop-artifact` is the progress-board mode of the `sk-design` parent hub. It turns a loop or a goal packet into a board of pages: a roadmap, a kanban, highlights and decisions, built from the work's own records and kept current while the work runs.

---

## 1. WHEN TO USE

### Activation Triggers

Use this mode when the request involves:

- A progress board for a loop, a goal or a packet, such as "progress board for this loop" or "make a progress board for my deep loop".
- Showing the goal phases as a kanban board, or updating the progress board of a packet.
- Writing the notes a board needs, building its pages, or publishing its live page.

Keyword triggers: `progress board`, `progress board for this loop`, `make a progress board`, `update the progress board`, `progress board of this packet`, `board for this loop`, `goal phases`.

### When NOT to Use

Use a sibling mode when:

- The artifact plots values a reader compares. That is `sk-design-chart`.
- The artifact carries a structure a reader follows. That is `sk-design-diagram`.
- The request measures an existing surface into a Style Reference. That is `sk-design-md-generator`.

### Packet Boundary

This mode owns the board generator, its pages and its notes. It does not own the `sk-design` hub identity, and it never carries its own `graph-metadata.json` or `description.json`.

---

## 2. SMART ROUTING

The `sk-design` hub resolves a board request here through `mode-registry.json`. Below that point one question decides the path: does the work hold a stored board answer. `references/progress-board.md` carries the question to ask, the moments of an update and the handover line. Read [`ROUTER.md`](./ROUTER.md) before selecting mode-local resources; open only the matched files.

---

## 3. HOW IT WORKS

Every command runs as `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs <command> --packet <dir>`. Exit 0 is success, 1 a refusal, 2 wrong use.

1. Decide whether to ask. Run `board.cjs ask --packet <dir>` and read its `ask:` line. A stored answer is never asked again. A calling command that takes `--board=live|local|none` answers in advance, and `:auto` without the flag asks only this question. A run that cannot ask makes no board, stores nothing and says so. The question and its choices stand in `references/progress-board.md`, once, in exactly those words.
2. Store the answer with `board.cjs set --packet <dir> --answer live|local|none`.
3. Write notes as the work moves: before an item starts, when it ends, and when a decision waits. A note is one or two plain sentences for a reader who was not there, saying what the item does or what came out, with no private data. `board.cjs todo --packet <dir>` lists the items still without a note.
   - `board.cjs note --packet <dir> --item <id> --text <text>` notes a loop item or a phase.
   - `board.cjs note --packet <dir> --now <text>` and `--purpose <text>` set the header lines.
   - `board.cjs note --packet <dir> --decision <title> --text <text>` records a decision, `--ask <title> --text <text>` records a question that waits, and `--answered <title>` removes it.
4. Build with `board.cjs build --packet <dir>`. A done, running or in-review item without a note stops the build and names each one on stderr. The build prints the pages it wrote, and with a live answer a second line names the live page.
5. Publish the live page: hand the file that `build` names to the artifact tool of the runtime by its path, never read it, then run `board.cjs published --packet <dir> --url <https address>`. A board keeps one address, so always publish to the same one. A runtime without such a tool uses the local pages and says so in one sentence.
6. Read where things stand with `board.cjs status --packet <dir>`: the answer, the state counts, the address, and whether the live page is current or behind.

Open `DESIGN.md` only to change how a view looks. A normal board never reads it.

---

## 4. RULES

### ALWAYS

- Write notes as plain sentences a reader who was not there understands, with no private data.
- Hand the live page to the runtime's artifact tool by path, and never read the page yourself.
- Publish to the one address the board keeps.

### NEVER

- Never ask the board question when an answer is stored.
- Never edit a built page by hand; change the notes and build again.
- Never act as a separate advisor identity or carry packet-level identity metadata.

### ESCALATE IF

- The build refuses and names items without notes: write the notes it names, then build again.
- The packet lies outside a folder named `specs`: the generator refuses it, and the board stays out of that tree.

---

## 5. REFERENCES

- `references/progress-board.md` - the question, the update moments and the handover line.
- `DESIGN.md` - the mini design system, opened only when a view's look changes.
- `README.md` - packet overview and navigation.
- `ROUTER.md` - the mode-local router.
- `../mode-registry.json` - authoritative packet registration.

---

## 6. SUCCESS CRITERIA

- The board shows the work's own states, and every done, running or in-review item carries a note.
- The live page stands at one address, and `status` reports it current after a publish.
- A run that cannot ask says so and leaves no board behind.

---

## 7. INTEGRATION POINTS

- Input: board requests routed from the `sk-design` hub, and the records of the packet they name.
- Output: the built pages, the notes file, and one published address.
- Neighbour: the loop runner refreshes the board after each recorded item, so a run never builds by hand.
