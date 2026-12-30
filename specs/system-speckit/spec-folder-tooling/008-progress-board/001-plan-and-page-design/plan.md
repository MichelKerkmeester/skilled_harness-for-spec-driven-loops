---
title: "Implementation Plan: Optional progress board for deep loops and nested goals"
description: "One generator in the spec kit reads the records of a packet and writes the board. The commands ask one question through one shared rule and the loop runner refreshes the page."
trigger_phrases:
  - "progress board plan"
importance_tier: "important"
contextType: "planning"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Optional progress board for deep loops and nested goals

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, one HTML template with plain CSS and JavaScript |
| **Framework** | None, no new package |
| **Storage** | `board.json` and `board-notes.json` in the packet |
| **Testing** | `node --test`, plus the existing suites of each touched skill |

### Overview
One script, `board.cjs`, decides whether to ask, stores the answer, reads the records and writes the page. One reference, `progress-board.md`, holds the rule for the AI. Commands and skills only point at these two, so nothing is built three times.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The operator approved this plan
- [x] The operator chose the workspace for the build
- [x] The operator picked the page design, version Q
- [ ] The counts of the existing suites are noted before the first edit

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` prints `fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### The question

> Do you want a progress board for this work? It shows a roadmap, a kanban, highlights and decisions, and stays up to date while the work runs.
>
> A) Live page and local files  B) Local files only  C) No board

`board.cjs ask --packet <dir> [--starting loop|parent-goal]` prints `ask: true` or `ask: false` with the reason. Every caller uses this one answer.

| Caller | When it asks | Where |
|--------|--------------|-------|
| `/deep:loop` | A new loop. Never on a resume | One more numbered question in the consolidated prompt |
| `/create:goal` | `phase-parent`, `phase-add` and `retrofit` or `amend` of a phase parent. Never for a single goal | In the consolidated setup prompt |
| `/speckit:plan`, `complete`, `implement` | The packet is a phase parent whose children have goals, or it holds or contains a recorded loop | One more conditional question in the consolidated prompt |
| Normal words | The same cases, through the rule in the three skills | The question tool of the runtime |

- `--board=live|local|none` answers it in every one of these commands.
- `:auto` without the flag asks this one question, as `/deep:loop` asks for the round cap.
- `:autopilot` and `:unattended` ask it at startup beside the workspace question.
- A run that cannot ask, such as a headless run, makes no board, stores nothing and says so in its result. The next session that can ask then asks.
- "Turn the board off" or "make it live" in normal words runs `board.cjs set` again.

### Files in the packet

| File | Git | Content |
|------|-----|---------|
| `board.json` | Tracked | The answer, its date and the live address |
| `board-notes.json` | Ignored | Highlights, other work, decisions, findings and the last published version |

`goal.md` and `loop.md` cannot hold the answer. The loop runner pins their hashes, so an edit during a run would refuse the next step until a rebind.

The files belong to the phase parent of the work, or to the packet itself when it has none. A lookup walks up from the current packet to the `specs` folder and takes the first `board.json`, so a child phase and a handover find the same answer. `board.json` may name more packet folders under `include` when one loop builds phases that live elsewhere.

### Where a state comes from

| Column | Loop item, from `loop.cjs status` and the state log | Phase without a loop item, from its own documents |
|--------|------|------|
| Done | Verified and not stale | Status complete, every goal criterion and task ticked and no acceptance row unmet |
| Built and in review | A failed, repaired, rolled back or stale result, with that word on the card | Status complete or in review while a box or row is still open |
| Running | In flight | Status in progress |
| Open | No start and no result | Status draft or planned |
| Unknown | The status command refuses or the log cannot be read | No status or one that fits no group |

- Unknown items stand in a marked strip above the four columns and count in the header. They are never moved into a column.
- A loop item with the same id as a phase folder decides that phase. Other pairs are named under `links` in the notes. A phase with several items is Done when all of them are verified.
- The page says which kind of record made an item Done, because a runner that saw exit 0 is stronger proof than a ticked box.
- Other work in the notes, such as research or a release, needs a state and a note. Its Done also needs an `evidence` value, such as a commit or a file.
- `phases.json` is read when a packet has one, for phases without a folder yet. This repository has none today.

### Commands of the generator

| Command | Effect |
|---------|--------|
| `ask` | Says whether to ask and why |
| `set` | Stores the answer, makes an empty notes file and adds the ignore lines |
| `note` | Writes one highlight for an item |
| `build` | Checks the notes, scans the text and writes the four local pages |
| `published` | Stores the live address, version and page hash |
| `todo` | Prints the items that still need a note, one line each |
| `check` | Runs the page checks on the built page |
| `status` | Prints the answer, the counts, the address and whether the live page is behind |

### Design first

The page gets its own design step before any generator code. The operator asked for this on 2026-12-30.

1. Three versions of the page are drawn, each a full working page with the four tabs and the same sample data.
2. The operator sees them side by side and picks one, or parts of several.
3. The picked version is refined until the operator says yes. That yes freezes the page, which is then split into tokens, shell and parts. The joined page must look the same as the frozen one in every picture.
4. Only then the generator is built against it.

Round one was refused as far too busy. Round two starts from real references found through the Mobbin and Refero modes and follows the hierarchy rules of `sk-code-frontend`. It hid most of the text and was refused as too bare.

Round three keeps the content of round one readable without a press and takes away what made it loud: equal emphasis, repeated signals, boxes in boxes and too many text sizes.

The sample data is invented and holds the hard cases: a failed item, a stale item, an unknown item, long titles, a title with HTML in it and a second set of 301 items.

### The mode and its mini design system
The page of version M is one file of 37 kB, about 12,000 tokens, and its design system adds 28 kB. An AI that has to read both for each board or each change pays that every time. The mode therefore splits what an AI uses from what the generator uses.

```text
sk-design-loop-artifact/
├── SKILL.md              the only file for a normal board: when, five commands, how to write a note
├── DESIGN.md             the mini design system: tokens, type, parts, rules
├── ROUTER.md  README.md  changelog/
├── feature-catalog/  manual-testing-playbook/     after the sk-doc standards
├── references/progress-board.md     the question, answers, update moments and live page
├── assets/
│   ├── notes.schema.json
│   └── system/
│       ├── tokens.css    colours, sizes and corners, for light and dark
│       ├── shell.html    the empty page
│       └── parts/        frame, lists, overview, roadmap, kanban, decisions, panel
└── scripts/board.cjs     joins tokens, parts and data into one page
```

What an AI reads and writes, per job:

| Job | Reads | Writes |
|-----|-------|--------|
| Make or update a board | `SKILL.md` | One note of one or two sentences per item, then `build` |
| Put it live | Nothing more | The file path to the artifact tool. Never the page itself |
| Change how one view looks | `DESIGN.md` and one part | That part |
| Another accent colour or font for one project | The token table in `DESIGN.md` | A few lines `theme` in `board.json` |

- `board.cjs` fills in all that a record already says: titles, numbers, states, dates, counts and order. The AI writes only what no record knows, which is the note, the decision and the finding.
- `board.cjs todo` prints only the items that still need a note, one line each. An AI never reads the notes file or the records to find out.
- Each command prints at most three lines. An error names the item and the command that repairs it.
- `DESIGN.md` uses the token headings of `sk-design-md-generator`, so the chart and diagram modes can dress a chart in the same look. A test compares its token table with `tokens.css`.
- `DESIGN.md` has one row per part: what it is for, its class names, its data fields and one rule about its use. It holds the decisions of the operator as rules, such as a fill and no border on group rows and no focus ring after a tap.
- A test holds the size limits, so the mode cannot grow back into one large file.
- `check` runs the page checks of the design step on the built page: contrast, sizes, text without a press, folding, focus ring and phone width.

### Page and output

- One page with the tabs Overview, Roadmap, Kanban and Decisions, joined from the parts. All four stay in one page.
- Local names carry the packet path, such as `specs/board--system-deep-loop--loop-architecture--013-example--kanban.html`. Two packets with the same last name stay apart.
- Records go in as JSON with `<` escaped, and the page writes them as text only. It loads no font or script from elsewhere.
- The ignore lines go into `.git/info/exclude`, so the feature works in any repository that uses Skilled without a change to its tracked files. A build stops when git would still track a page, unless the operator allowed it.
- Each group carries the path of its spec folder and each item the path of its phase folder, taken from the folder the record was read from. A loop item without a folder of its own gets the folder of its loop.
- The live page links to the folder on the host of the repository, built from the git remote and the branch. The generator gives the link only when the folder exists on the pushed branch, so a page never leads to a missing address. Otherwise the path stands there as text.
- The local pages stand in the root of the specs folder and use relative links, so they open the folder on the disk without a remote.
- The page accepts only an `https` base or a relative one and encodes each part of a path. The scan treats the address of a private repository as allowed, because the page is private to the operator until they share it.
- The scan checks the finished page before anything is written, so a refused build keeps the last good page.

### Data Flow
1. A command asks, and `set` stores the answer.
2. The AI writes a note before it starts an item and changes it when the item ends.
3. `loop.cjs` runs `build` after `start`, `record`, `rollback` and a final verify. Work without a loop runs `build` in the shared lifecycle block.
4. With the answer live, the AI publishes the same page to the stored address when `status` says it is behind.
5. The handover note gets one `Board:` line with the packet, the address and the behind state.

### Points for approval

1. **Done without a loop rests on ticked records.** Nothing runs a check for such a phase, and the existing completion script reports a gap on packets that are closed. The board shows the kind of proof instead of hiding it.
2. **Research and review ask nothing.** They have iterations and no items. A board that already exists shows such a run as a phase.
3. **A detached loop updates local pages only.** The live page follows when a chat with an artifact tool is open again, and `status` says it is behind until then.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `loop.cjs` | Only writer of the loop state | Update: refresh after a write | Its tests, plus a case with a crashing board |
| `goal.md` and `loop.md` | Pinned by hash | Unchanged | A run with a board needs no rebind |
| `loop.cjs` workspace copy | Lists tracked and unignored files | Unchanged, ignored board files stay out | A case with an `isolate:` item |
| `/deep:research` and `/deep:review` | Compiled command contracts | Not a consumer | Their contract checks stay green |
| Branch `worktrees/601-sk-doc-goal-types` | Unmerged work on the goal skill | Unchanged | Only a pointer is added to the files it also edits |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup draws the page, gets the yes of the operator on one version and notes the existing test counts. Implementation builds the generator, then the loop refresh, then the question in the commands and skills. Verification runs the proof cases, one real loop and the existing suites once.

The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | States, notes, names, scan, escaping, ask rules | `node --test` on `board.test.cjs` |
| Integration | A loop, a parent goal with three children, both together, a crashing board | Temporary git repositories in the same file |
| Page | Light, dark, 390 pixels, keyboard, 301 items, HTML in a title | A headless browser |
| Conversation | New loop, resume, `:auto` with and without the flag, no board, no artifact tool | Playbook scenarios |

Each rule is first run against a version without it, and the failing output goes into `implementation-summary.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `loop.cjs status` | Internal | Green | Loop items show as unknown |
| Artifact tool | External | Differs per runtime | Local files only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop or goal behaves differently without a board.
- **Procedure**: revert the commits of this packet. Boards are extra files, so no loop or goal needs a repair.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The approval of this plan | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: The generator lives in a mode of sk-design

**Status**: Accepted, by the operator on 2026-12-30

**Context**: Loops, goals and spec commands all need it, and all of them work on a spec packet.

**Decision**: Put the page, the generator and the rule file in `sk-design/sk-design-loop-artifact/`. The operator: "this should be put in a sk-design-loop-artifact sk design skill that gets connected to system spec kit, deep loop etc".

**Consequences**:
- Goals without a loop do not depend on the loop skill.
- The loop runner and the spec commands call one script of another skill. When that script is missing they go on without a board.
- The hub gets a fourth mode, so its registry, router, manifest and vocabulary change together.

**Alternatives Rejected**:
- `system-spec-kit/runtime/cli/board/`, the first proposal: the operator chose the design hub.
- The runtime of `system-deep-loop`: a goal without a loop would then need the loop skill.

### ADR-002: The answer has its own file

**Status**: Proposed

**Context**: `goal.md` and `loop.md` are pinned by hash during a run.

**Decision**: Store the answer in `board.json` and private text in `board-notes.json`.

**Consequences**:
- The operator can change the answer during a run without a rebind.
- The notes stay in one checkout. A build in another worktree reports the missing notes and changes no page.

**Alternatives Rejected**:
- A row in `goal.md`: each change would stop the running loop.

### ADR-003: The loop runner refreshes the page

**Status**: Proposed

**Context**: An instruction alone is forgotten, and a detached lead has no chat.

**Decision**: `loop.cjs` starts the build after a write, with a time limit, and reports a failure on stderr only.

**Consequences**:
- The local pages are right without any action of the AI.
- Each write takes a little longer when a board exists. Without a board it costs one file lookup.

**Alternatives Rejected**:
- A watcher process: one more thing that can die unseen.

---

### ADR-004: The AI writes notes and never the page
**Status**: Proposed, on the direction of the operator of 2026-12-30: "In that mode we want a mini design system, design md, etc and make it really easy for ai to make the artifact without much token spend"

**Context**: One template and a full design system cost about 20,000 tokens to read, estimated at three to four bytes per token. A board is updated many times in one loop.

**Decision**: Split the page into tokens, a shell and seven parts, with a short `DESIGN.md` above them. The generator joins them. The AI gives notes through commands and hands the finished file to the artifact tool by its path.

**Consequences**:
- A normal update costs a few hundred tokens and has no way to break the design.
- A change to one view touches one small file.
- The generator has one more job, joining the files, and one more test that compares the joined page with the approved one.

**Alternatives Rejected**:
- One `template.html`: every change in looks needs the whole file.
- A set of building blocks from which the AI writes each page itself: more freedom, but it spends tokens on every board and two boards never look the same.
