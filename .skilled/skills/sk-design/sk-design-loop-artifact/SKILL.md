---
name: sk-design-loop-artifact
description: "Progress board for a loop or goal packet: plain notes and roadmap, kanban and decisions pages that stay current while work runs."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]
version: 1.0.3.0
metadata:
  packetKind: workflow
---

# Progress Board

`sk-design-loop-artifact` is the progress-board mode of the `sk-design` parent hub. It turns a loop or a goal packet into a board that a person can read in one minute: an overview, a roadmap, a kanban and the decisions. The board reads the work's own records, so it cannot claim more than they say, and it stays current while the work runs.

---

## 1. WHEN TO USE

### Activation Triggers

Use this mode when the request involves:

- A progress board for a loop, a goal or a packet, such as "progress board for this loop" or "make a progress board for my deep loop".
- Showing the goal phases as a kanban board, or updating the progress board of a packet.
- Writing the notes a board needs, building its pages, or publishing its live page.
- Changing how the board looks, or looking at its design system.

Keyword triggers: `progress board`, `progress board for this loop`, `make a progress board`, `update the progress board`, `progress board of this packet`, `board for this loop`, `goal phases`.

### Use Cases

- **A long loop.** An owner wants to see from a phone what runs, what failed and what waits for them.
- **A goal with phases.** A parent packet shows each child phase in the state its own records carry.
- **A handover.** The next session reads one line and knows where the board stands and whether it is current.

### When NOT to Use

Use a sibling mode when:

- The artifact plots values a reader compares. That is `sk-design-chart`.
- The artifact carries a structure a reader follows. That is `sk-design-diagram`.
- The request measures an existing surface into a Style Reference. That is `sk-design-md-generator`.

A board shows work in progress. A one-time status report with no packet behind it is prose, not a board.

### Packet Boundary

This mode owns the board generator, its pages, its notes and its design system. It does not own the `sk-design` hub identity, and it never carries its own `graph-metadata.json` or `description.json`. It reads loop and phase records and never changes them.

---

## 2. SMART ROUTING

The `sk-design` hub resolves a board request here through `mode-registry.json`. Below that point the request itself decides the path: start a board, write and build, publish, repair a refusal, or change the look.

A normal board needs this file and `references/progress-board.md`, which holds the question in its agreed words. The other references answer one deeper question each and stay closed until that question comes up. Read [`ROUTER.md`](./ROUTER.md) before selecting mode-local resources; open only the matched files.

---

## 3. HOW IT WORKS

Every command runs as `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs <command> --packet <dir>`. Exit 0 is success, 1 a refusal, 2 wrong use. A refusal names what is wrong and prints the command that repairs it.

### The Workflow

1. **Ask once.** Run `ask` and read its `ask:` line. A stored answer is never asked again. A calling command that takes `--board=live|local|none` answers in advance, and `:auto` without the flag asks only this question. A run that cannot ask makes no board, stores nothing and says so. Use the words in `references/progress-board.md` exactly.
2. **Store the answer** with `set --answer live|local|none`.
3. **Set the header.** `note --purpose <text>` says what the work is for. `note --now <text>` says what happens now.
4. **Write notes as the work moves**: before an item starts, when it ends, and when a decision waits. `todo` lists the items still without one.
5. **Build** with `build`. A done, running or in-review item without a note stops the build and names each one. The build prints the pages it wrote, and with a live answer a second line names the live page.
6. **Publish** the live page: hand the file that `build` names to the artifact tool of the runtime by its path, never read it, then run `published --url <https address>`. A board keeps one address. A runtime without such a tool uses the local pages and says so in one sentence.
7. **Check where things stand** with `status`: the answer, the state counts, the address, and whether the live page is current or behind.

Inside a running loop, the loop runner builds after each recorded item. Write the notes there and build nothing by hand.

### The Notes

| What happened | Command after `board.cjs` |
|---|---|
| An item starts or ends | `note --packet <dir> --item <id> --text <text>` |
| The focus of the work moves | `note --packet <dir> --now <text>` |
| Work outside the loop or the phases | `note --packet <dir> --other <title> --state open\|running\|review\|done --text <text>`, with `--evidence <text>` when done |
| A question waits for the owner | `note --packet <dir> --ask <title> --text <text> --advice <text>` |
| The owner answered | `note --packet <dir> --answered <title>`, then record the outcome with `--decision` |
| A decision was made | `note --packet <dir> --decision <title> --text <text>` |
| Something surprising came up | `note --packet <dir> --found <title> --text <text>` |

One call takes one form. A note is one or two plain sentences for a reader who was not there: what the item does, or what came out. `references/writing-notes.md` shows weak notes beside better ones.

### What the Board Shows

| View | Answers | Comes from |
|---|---|---|
| Overview | How far is it, what runs, what is in trouble, what waits for me | Item states and the header notes |
| Roadmap | What are the groups and what is left in each | Phases and loops, in order |
| Kanban | What is in which state | The same items, in lanes |
| Decisions | What must I decide, what was decided | The `--ask` and `--decision` notes |

An item is open, running, in review, done or unknown. No note can change a state, because states come from the records alone. When a state looks wrong, open `references/states-and-records.md` and correct the record it names.

### Changing the Look

Open `DESIGN.md` only for this. To see the design system, open `assets/previews/design-system.html` in a browser. It shows every colour, type size and part, in light and dark. A normal board never reads either file.

---

## 4. RULES

### ✅ ALWAYS

- Write notes as plain sentences a reader who was not there understands, with no private data.
- Run `todo` before `build`, and write the notes it names.
- Hand the live page to the runtime's artifact tool by path, and never read the page yourself.
- Publish to the one address the board keeps.
- End a handover note with the `Board:` line from `references/progress-board.md`.

### ❌ NEVER

- Never ask the board question when an answer is stored, and never reword it.
- Never edit a built page by hand. Change the notes and build again.
- Never write a note that says more than the record shows, such as calling an item finished while it runs.
- Never publish with `--replace` unless the owner agreed to a new address.
- Never act as a separate advisor identity or carry packet-level identity metadata.

### ⚠️ ESCALATE IF

- The packet lies outside a folder named `specs`. The generator refuses it, and the board stays out of that tree.
- A state is unknown and its record cannot be repaired without guessing what happened.
- The privacy scan refuses a text that the owner wants to keep.
- The board already keeps another address than the one you published to.

---

## 5. REFERENCES

- `references/README.md` - the reference index, which says what to open for which question.
- `references/progress-board.md` - the question, the answers, the update moments and the handover line.
- `references/writing-notes.md` - what a good note says, with weak and better examples.
- `references/states-and-records.md` - which record decides which state.
- `references/publishing-and-privacy.md` - the live page, its address, and what may not leave the machine.
- `references/command-reference.md` - every command with its options, exit codes and repairs.
- `DESIGN.md` - the design system, opened only when a view's look changes.
- `../mode-registry.json` - authoritative packet registration.

---

## 6. SUCCESS CRITERIA

- The board shows the work's own states, and every done, running or in-review item carries a note.
- A person who was not there understands the overview without opening another file.
- The live page stands at one address, and `status` reports it current after a publish.
- A run that cannot ask says so and leaves no board behind.
- After a change to the look, `check` prints `check: ok` and `build-previews.cjs --check` prints `previews: current`.

---

## 7. INTEGRATION POINTS

- Input: board requests routed from the `sk-design` hub, and the records of the packet they name.
- Output: the built pages, the notes file, and one published address.
- `system-deep-loop`: the loop runner refreshes the board after each recorded item.
- `/deep:loop`, `/create:goal` and `/speckit:plan`, `:implement` and `:complete`: they carry the board question and the `--board` flag.
- `/speckit:handoff`: it names the board in the note it writes.

---

## 8. RELATED RESOURCES

- [`README.md`](./README.md) - what this mode is and how to start.
- [`scripts/README.md`](./scripts/README.md) - the generator, its libraries and its tests.
- [`assets/README.md`](./assets/README.md) - the design system files and the previews.
- [`feature-catalog/feature-catalog.md`](./feature-catalog/feature-catalog.md) - what the mode does today, one page per behaviour.
- [`../SKILL.md`](../SKILL.md) - the hub that routes here.
