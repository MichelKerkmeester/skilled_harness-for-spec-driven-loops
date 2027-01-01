---
title: "sk-design-loop-artifact: BOARD FEATURES"
description: "Feature catalog for BOARD BASICS, PAGES and INTEGRATIONS."
version: 1.0.8.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "board ask command"
  - "store the board answer"
  - "board.json answer"
  - "ask before making a board"
  - "board loop states"
  - "board states from the loop"
  - "loop-state.jsonl board"
  - "item states on the board"
  - "board phase states"
  - "goal phases on the board"
  - "phase status words board"
  - "child phases on the board"
  - "board notes"
  - "note a loop item"
  - "board todo list"
  - "notes file board-notes.json"
  - "build the board pages"
  - "board five views"
  - "board before and after"
  - "board views overview list graph"
  - "board.cjs build"
  - "board privacy scan"
  - "private data in board notes"
  - "scan before the pages are written"
  - "guard scan board"
  - "board page names"
  - "board-- pages"
  - "ignore lines board files"
  - "git exclude board pages"
  - "board links to folders"
  - "live page folder links"
  - "pushed branch board links"
  - "link base of the live page"
  - "live page of the board"
  - "board published address"
  - "one address per board"
  - "status current or behind"
  - "check the board pages"
  - "board.cjs check"
  - "page checks headless browser"
  - "built page faults"
  - "board theme tokens"
  - "theme in board.json"
  - "change the board colors"
  - "page theme build"
  - "loop runner refreshes the board"
  - "board stays current while the loop runs"
  - "refreshBoard loop.cjs"
  - "runner builds the board"
  - "board question in the commands"
  - "--board flag"
  - "command asks the board question"
  - "speckit plan board question"
  - "board line of a handover"
  - "Board: packet local current"
  - "handover note board"
  - "hand over a board"
---

# sk-design-loop-artifact: BOARD FEATURES

## Ask and store the answer

Runs ask to decide whether the one board question is asked and set to store the answer in the owning folder's board.json.

One command decides whether a run asks the board question, and one command stores the answer. `ask` prints `ask: true` or `ask: false` with a `reason:` line and writes nothing. `set` writes `board.json` in the owning folder.

### How It Works

`ask` prints false when an answer is already stored. Without one it prints true when `--starting loop` or `--starting parent-goal` is given, when the owner has a child phase that holds a `goal.md`, or when the packet or one of its child phases holds a `loop.md`. Otherwise it prints false, so a plain packet is never asked.

`set --answer live|local|none` writes the answer file in the owner the store resolves: the packet itself when it has child phases, else the folder that holds the board. For a live or local answer it also creates `board-notes.json` when missing and adds the ignore lines. For a none answer it removes the built pages of this board and keeps the notes. A second `set` keeps the address, the theme and the include list unless new values are given. The owner walk and the ask rules live in the store library; the commands themselves are thin wrappers in the generator.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The ask and set commands and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The owner walk, the ask rules and the answer file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The ask, owner and answer cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh loop asks once and stores the local answer |
| [no-board.md](../../manual-testing-playbook/asking/no-board.md) | Manual playbook | The none answer stores none and builds no pages |
| [resume.md](../../manual-testing-playbook/command-surfaces/resume.md) | Manual playbook | A stored answer is never asked again |

## States from a loop

Reads the loop's items from loop.md and their recorded rows from loop-state.jsonl and states each item open, running, in review, done or unknown.

A loop packet's board shows the loop's own items in their own states. The records library reads the items from `loop.md` and their recorded rows from `loop-state.jsonl`, and states each item open, running, in review, done or unknown.

### How It Works

The item list comes from the loop contract table in `loop.md`, parsed with the same parser the deep-loop runner uses when it is present. The recorded rows decide the state: an item with no row is open, a started row marks it running, a row in review marks it in review, a verified row marks it done, and a row the reader cannot place marks it unknown. `status` prints the counts as one line, `board: <answer>, N done, N in review, N running, N open, N unknown`, and the board view groups the items by these states. An item that repeats over areas carries its area in the id the board shows.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The loop items and their states from the packet's records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The status line and the data the pages are built from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The loop-state and unknown cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A loop packet's board is built from its loop records |

## States from phase records

Reads the child phase folders of a goal packet and states each phase from the status words in its own records.

A goal packet's board shows its child phases in the states their own records carry. The records library reads the numbered child phase folders in name order and states each phase from the status words in its `spec.md` and goal records.

### How It Works

The status words are matched longest first, so a long phrase wins over its first word: complete, completed, done, implemented, landed, shipped, closed, superseded and withdrawn read done; review and in review read in review; in progress and active read running; draft, planned, pending, ready, not started, scaffolded and approved read open. A phase whose records hold no deciding row reads unknown. A done word makes the phase done, and the board counts the boxes and criteria its records still leave open: the item shows "N boxes still open". A record that exists but cannot be read keeps the phase unknown. The owner rule puts the board of a goal packet on the parent folder, so the phases appear as the board's items.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The status words and the phase states |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The child phase folders and the owner rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The phase-state cases of the generator |
| [parent-goal.md](../../manual-testing-playbook/asking/parent-goal.md) | Manual playbook | A goal packet's board states its phases |

## Notes and todo

Writes optional notes. An item never owes one, and only other work without a note stops the build.

The notes are the board's memory: one or two plain sentences, written for a reader who was not there. A plain board needs none of them. `note` writes them, `todo` names other work that still owes a note or evidence, and the build refuses only while other work has no note or done other work has no evidence.

### How It Works

`note --item <id> --text <text>` notes a loop item or a phase, with an optional title and phase folder. An item without a written note carries the first sentence of the description in its spec, cut at 200 characters. `note --now <text>` and `--purpose <text>` set the header lines. `note --decision <title> --text <text>` records a decision, `--ask <title> --text <text>` records a question that waits, and `--answered <title>` removes it. The command refuses an unknown item id and an empty text. The notes live in `board-notes.json` in the owning folder, in the shape the notes schema declares. The build names other work without a note, and done other work without evidence, on stderr before it writes anything. An item is never named.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The note and todo commands and the build refusal |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The notes file and its shape checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Schema | The shape of the notes file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The notes and todo cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Schema | The notes shape the store validates against |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Manual playbook | A session notes one item and rebuilds |

## Show and the five views

One command reads, checks and builds one self-contained page with the five views Overview, Board, List, Graph and Decisions. `--out` puts the page in another folder and changes nothing in the packet.

`show --packet <dir>` turns the packet's records and notes into one self-contained HTML page. The page carries its data inline and renders without any network request. Five views stand on it: Overview, Board, List, Graph and Decisions, with the router between them.

### How It Works

The command first reads the records and the notes, then runs its checks, then writes the page. It prints the page, its title, the live address, the state counts and one next step. Without `--out` the typed command is the yes: a packet without an answer, or with a stored `none`, becomes `live`, and a stored `local` stays local, and the page stands in the folder that owns the board. With `--out <dir>` the one page stands in that folder as `board.html` and nothing in the packet changes. A problem is one line `problem: <what>; <repair>` and the exit code is 1. `build` remains for a stored answer: without a live or local answer it writes nothing, prints `board: none` and exits 0. A local answer writes the overview page, a live answer writes the overview page and the live page. A page that already stands is replaced by the new build, and a page path that holds something that is not a page of this board is refused by name rather than overwritten. The page library joins the shell, the parts and the inline data; the design system under `assets/system` supplies the shell, the parts and the tokens, and a normal build never reads `DESIGN.md`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The show and build commands, their checks and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Page library | Joins the shell, the parts and the inline data |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The page names and the pre-write checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html.tmpl` | Design system | The shell every page is joined from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The show, build, text and keep-old-page cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh board builds its page |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Manual playbook | A small model rebuilds through the generator alone |

## Before and after

Tells per topic how a thing worked before, what changed and how it works now, in plain words.

The view Overview ends with one box per topic, with three texts beside each other and the related specs below them. A press on a spec opens its details. A reader who never saw the work can follow it. On a phone the texts stand under each other.

### How It Works

`note --change <title> --before <text> --text <what changed> --after <text> --spec <id>` writes one topic into `board-notes.json`. All three texts are required. `--spec` may repeat, and an id that is not on the board is refused. The same title again replaces the topic in its place, so the order of the story stays. `story` prints the topics and the done items no topic names, and `note --file -` takes the whole list in one call. The part is left out while no topic exists. The privacy scan reads every text of a topic. The writing rules stand in `references/writing-notes.md`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The `--change` form of `note` |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The scan of each text |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/changes/changes.js` | Design system | The boxes on Overview |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The before and after case of the generator |

## Privacy scan

Scans every string of the data and the finished pages for private data before anything is written and refuses with a repair hint.

No private data reaches a page. Before anything is written, the guard scans every string of the data and of the finished pages, and the build refuses with a repair hint when a string fails.

### How It Works

The scan walks every string of the board data and every finished page. It refuses private keys, credentials, home paths and IP addresses in the ranges a public page must not carry, including the local ranges and an IPv4 address written inside an IPv6 form. A fault names its place by the id of the item or the name of the page, never by repeating the text that failed, so the refusal itself leaks nothing. The build prints each fault with the command that repairs it and writes no page while a fault stands. Notes carry the same rule in prose: plain sentences with no private data.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The scan over the data and the finished pages |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | Runs the scan before anything is written and prints the faults |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The scan cases of the generator |

## Page names and ignored files

Names the built pages board.html and board-live.html in the folder that owns the board and adds the ignore lines that keep the board's files out of git.

Every built page has a fixed name in the folder that owns the board, so any runtime finds it beside the spec, and the board's own files stay out of git through ignore lines the store adds.

### How It Works

The guard names the local page `board.html` and the page to put online `board-live.html`. Older versions wrote `board--<key>--*.html` into the `specs` folder; a build or a `none` removes those that carry the mark of this board. `set` and every build add the ignore lines to the shared git exclude file: the two pages, their temporary files, the notes file and the lock folder. The lines stand once, so a second `set` adds nothing. The lock folder `board.lock` beside the answer file serializes the commands that read and then write.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The page names and their collision hash |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The ignore lines and the lock folder |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The names and ignore cases of the generator |

## Links to folders

Derives the https base of the live page from the local git records and links the packet's folders that stand on the pushed branch.

The live page links the packet's folders on the branch the work stands on. The guard derives the https base from the local git records and marks the folders that are not pushed as unlinked.

### How It Works

The link base reads only local git records, never the network: one rev-parse answers the branch and its upstream, and one cat-file batch-check answers many folders at once. A remote address becomes an https base, SSH addresses become https and credentials are dropped; a local path has no https address and no base. The data builder marks a group or an item whose folder is not in the pushed set with `nolink`, so the page shows the work without a link that would miss. A local answer builds no link base at all.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The https base and the pushed folder set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | Marks the unpushed folders with nolink in the page data |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The links cases of the generator |

## The live page and its address

Builds the live page for a live answer, stores the one https address with published and reports current or behind with status.

A live answer keeps the local page and one live page at one https address. `build` writes the live page and names it, `published` stores the address, and `status` reports the address and whether the live page is current or behind.

### How It Works

With a live answer the build also writes the live page, which carries the link base of the pushed branch, and prints a second line that names it. The session hands that file to the runtime's artifact tool by path, never reads it, and then runs the command `show` names, `published --url <https address> --version <id>`, which stores the address in `board.json` and the version and the hash of the page in the notes. An update needs no address. The hash covers the design too, and `show` ends with one line when the live page is current. A board keeps one address: a second address that differs is refused unless `--replace` is given. `status` prints the answer, the state counts, the address and whether the live page is current or behind. `show` and `status` also name the local page, so a runtime without an artifact tool gives its path in one sentence.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The live page build, the published command and the status line |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The link base the live page carries |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The address in the answer file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The publish cases of the generator |
| [no-artifact-tool.md](../../manual-testing-playbook/asking/no-artifact-tool.md) | Manual playbook | A runtime without an artifact tool keeps the local pages |

## Page checks

Runs the headless browser checks over the built pages with check and reports each fault by name.

`check` runs the page checks over the built pages in a headless browser and reports each fault by name, so a page that renders wrong never passes as done.

### How It Works

The command collects the built pages of this board and runs the check library over them. It prints `check: ok` when every page passes, exits 1 with one line per fault when a page fails, and exits 2 with a `not checked:` line when no pages are built or no browser is found. The checks read the finished page the way a browser reads it, so they catch what the generator's own data checks cannot see.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The check command and its exit codes |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs` | Page checks | The headless browser checks over the built pages |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The check cases of the generator |

## The card and the panel of an item

Shows one item with its state, path, parts, order, agents and history. The agent in flight stands out.

The board view shows each item as a card, and a press opens the panel with the whole record of the item.

### How It Works

The card carries the state of the item, its folder name, path, parts, order and agents. The agents come from the executor cell of the loop table, read as a model, an effort and a cli, and the agent in flight stands out in the running colour. A done item with open boxes says how many on its card, in words. The panel opens as a modal dialog with the path, state, proof, note, order, parts, agents and history of the one item.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/molecules/card/card.js` | Molecule | The card of one item and its agents |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/panel/panel.js` | Organism | The detail panel of one item |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/model/words.js` | Model | The words for the open boxes of a done item |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The agents and the open boxes read from the records |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs` | Node test | The agents and open boxes cases of the records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Node test | The previews match their parts |

## Theme

Applies the theme tokens stored in board.json to the built pages and refuses tokens the pages do not define.

A board may carry a theme: the tokens stored in `board.json` recolor the built pages, and the build refuses a token the pages do not define.

### How It Works

The answer file may hold a `theme` object beside the answer. The build checks it against the token names the page library declares and refuses unknown tokens and values that are not plain colours, naming the repair in `board.json`. A second `set` keeps the theme unless a new one is given. The page library applies the theme when it joins the page, so every view carries the same tokens. Changing how a view looks otherwise belongs to the design system, which a normal board never reads. The preview pages under `assets/previews` show that system in a browser, and a test fails when they no longer match their parts. Every folder of the design system has a README with its pictures, and a test fails when one is missing.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The theme check at build time |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Page library | The token names and the theme applied to the page |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/palette.css` | Design system | The colour tokens a theme may set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/sizes.css` | Design system | The length tokens a theme may set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` | Preview builder | Writes the design system page and the sample board |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The theme cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Node test | The previews match their parts |

## Refresh by the loop runner

The deep-loop runner rebuilds the board after each recorded item, so a run never builds by hand.

A running loop keeps its board current without anyone building by hand. The deep-loop runner rebuilds the board after each recorded item, so the pages never drift behind the work.

### How It Works

The runner's refresh walks from the packet up to the folder named `specs`, looking for the first `board.json`. Without one, or with the answer none, there is nothing to refresh and the walk returns. With a live or local answer it runs the mode's `board.cjs build` in its own process group under a time limit, so a stuck build cannot hold the loop. The runner also keeps the board's own files out of the tree digests it records, so a rebuild never looks like a change to the work. The detached driver tells its lead the same rule in prose: note an item before it starts and when it ends, and build nothing by hand because the runner does it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Loop runner | The refresh walk, the build call and the digest exclusions |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Detached driver | The note-and-never-build rule given to the lead |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Node test | The runner's board refresh against a fake generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Reference | The update moments the runner carries out |

## Refresh after a save

A full-auto save rebuilds the board when it ends, silently, and never changes the save.

A save that ends in full-auto mode keeps the board current without anyone building by hand. The save runs the mode's `board.cjs build` once it is done, and every failure of that build is silent.

### How It Works

The continuity writer of system-spec-kit calls the refresh after a successful save in full-auto mode. It finds `board.cjs` relative to its own file, in the source and the dist layout, and returns when the board skill is not installed. The build itself decides whether the packet has a stored yes, so a packet without one is left alone. The build runs in its own process group under a time limit of 10 seconds, which `LOOP_BOARD_TIMEOUT_MS` may lower, and the save waits for it because the caller reads the page as soon as the save returns. However the build ends, its process group is ended. The save has already succeeded at that point: its exit code and its output are final, and no word of the build reaches them.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Continuity writer | The refresh call, the script walk and the time limit |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The build the save runs |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Reference | The update moments the save carries out |

## The question in the commands

The calling commands carry the one agreed question in their setup, take the --board flag and store the answer with set.

The calling commands carry the board question in their own setup, in the same words the mode uses. A command that takes `--board=live|local|none` answers the question in advance; without the flag, `ask` decides whether the question appears.

### How It Works

The deep-loop, create-goal and speckit plan, complete and implement commands each name the question once in their presentation contract, with the same three choices, and each takes the `--board` flag in its argument hint. The flag binds the answer, so the run never asks. Without the flag the command runs `board.cjs ask` against the packet: `:auto` asks only the board question when `ask` prints true, and a run that cannot ask makes no board, stores nothing and says so. Once the answer is given, from the flag or from the reply, the command stores it with `board.cjs set`. A resume never asks, and a stored answer is never asked again. The one wording lives in the mode's rule reference, and every command copies it from there.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The one agreed question, the flag rule and the auto rule |
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | Command contract | The plan setup questions including the board question |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Command contract | The loop setup questions including the board question |
| `.skilled/commands/create/goal.md` | Command router | The goal command that starts the parent-goal ask |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [spec-command.md](../../manual-testing-playbook/command-surfaces/spec-command.md) | Manual playbook | A spec command asks once in the same words and stores the answer |
| [auto-with-flag.md](../../manual-testing-playbook/command-surfaces/auto-with-flag.md) | Manual playbook | The flag answers in advance and no question is asked |
| [auto-without-flag.md](../../manual-testing-playbook/command-surfaces/auto-without-flag.md) | Manual playbook | Auto mode without the flag asks only the board question |

## The board line of a handover

A run that leaves a board behind ends its handover note with one line naming the packet, the address or local, and current or behind.

A run that leaves a board behind ends its handover note with one line: `Board: <packet>/board.html, <address or local>, <current or behind>`. The next session reads that line first.

### How It Works

The rule reference holds the line and its three parts. The packet is the folder the board belongs to, and `board.html` is its local page. The address is the live page address, or the word local when the board keeps local pages only. Current or behind says whether the live page matches the work now, as `board.cjs status` reports. The speckit handoff command names the board in the note it writes, so a handover that leaves a board never loses track of it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The handover line and its three parts |
| `.skilled/commands/speckit/handoff.md` | Command router | The handover note that names the board |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [handover.md](../../manual-testing-playbook/updates/handover.md) | Manual playbook | A handover note ends with the one board line |
