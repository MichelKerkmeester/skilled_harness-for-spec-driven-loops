---
title: "sk-design-loop-artifact: Artifact features"
description: "Feature catalog for artifact basics, pages and integrations."
version: 1.0.13.0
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
  - "board four views"
  - "board before and after"
  - "board views overview graph decisions"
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

# sk-design-loop-artifact: Artifact features

[All features](feature-catalog.md) · [Ask and store the answer](#ask-and-store-the-answer) · [States from a loop](#states-from-a-loop) · [States from phase records](#states-from-phase-records) · [Notes and todo](#notes-and-todo) · [Show and the four views](#show-and-the-four-views) · [Before and after](#before-and-after) · [Privacy scan](#privacy-scan) · [Page names and ignored files](#page-names-and-ignored-files) · [Links to folders](#links-to-folders) · [The live page and its address](#the-live-page-and-its-address) · [Page checks](#page-checks) · [The card and the panel of an item](#the-card-and-the-panel-of-an-item) · [Theme](#theme) · [Refresh by the loop runner](#refresh-by-the-loop-runner) · [Refresh after a save](#refresh-after-a-save) · [The question in the commands](#the-question-in-the-commands) · [The board line of a handover](#the-board-line-of-a-handover)

---

## Ask and store the answer

Use this to learn whether a run should ask the one artifact question and to store the answer once it is given.

**Example:** `board.cjs set --packet specs/board-loop --answer local`

### How it works

- `ask` prints `ask: true` or `ask: false` with a `reason:` line and writes nothing. With `ask: true` it also prints the question and its choices. `set` writes `board.json` in the owning folder.
- `ask` prints false when an answer is already stored. Without one it prints true when `--starting loop`, `--starting parent-goal` or `--starting request` is given, when the owner has a child phase that holds a `goal.md`, or when the packet or one of its child phases holds a `loop.md`. Otherwise it prints false, so a command never asks for a plain packet. `--starting request` stands for a person who asks for a loop progress artifact in plain words.
- `set --answer live|local|none` writes the answer file in the owner the store resolves: the packet itself when it has child phases, else the folder that holds the artifact. For a live or local answer it also creates `board-notes.json` when missing and adds the ignore lines. For a none answer it removes the built pages of the artifact and keeps the notes. A second `set` keeps the address, the theme and the include list unless new values are given.
- The owner walk and the ask rules live in the store library. The commands themselves are thin wrappers in the generator.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The ask and set commands and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Code | The owner walk, the ask rules and the answer file |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The ask, owner and answer cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Playbook | A fresh loop asks once and stores the local answer |
| [no-board.md](../../manual-testing-playbook/asking/no-board.md) | Playbook | The none answer stores none and builds no pages |
| [resume.md](../../manual-testing-playbook/command-surfaces/resume.md) | Playbook | A stored answer is never asked again |

---

## States from a loop

Use this to see where each item of a loop stands. A loop packet's artifact shows the loop's own items in their own states.

### How it works

- The records library reads the items from `loop.md` and their recorded rows from `loop-state.jsonl`, and states each item open, running, in review, done or unknown.
- The item list comes from the loop contract table in `loop.md`, parsed with the same parser the deep-loop runner uses when it is present. The recorded rows decide the state: an item with no row is open, a started row marks it running, a row in review marks it in review, a verified row marks it done, and a row the reader cannot place marks it unknown.
- `status` prints the counts as one line, `board: <answer>, N done, N in review, N running, N open, N unknown`, and the board view groups the items by these states. An item that repeats over areas carries its area in the id the page shows.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Code | The loop items and their states from the packet's records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The status line and the data the pages are built from |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The loop-state and unknown cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Playbook | A loop packet's artifact is built from its loop records |

---

## States from phase records

Use this to see where each child phase of a goal packet stands.

### How it works

- A goal packet's artifact shows its child phases in the states their own records carry.
- The records library reads the numbered child phase folders in name order and states each phase from the status words in its `spec.md` and goal records.
- The status words are matched longest first, so a long phrase wins over its first word.
- The words complete, completed, done, implemented, landed, shipped, closed, superseded and withdrawn read done.
- The words review and in review read in review.
- The words in progress and active read running.
- The words draft, planned, pending, ready, not started, scaffolded and approved read open.
- A phase whose records hold no deciding row reads unknown.
- A done word makes the phase done, and the artifact counts the boxes and criteria its records still leave open: the item shows "N boxes still open".
- A record that exists but cannot be read keeps the phase unknown.
- The owner rule puts the artifact of a goal packet on the parent folder, so the phases appear as the artifact's items.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Code | The status words and the phase states |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Code | The child phase folders and the owner rule |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The phase-state cases of the generator |
| [parent-goal.md](../../manual-testing-playbook/asking/parent-goal.md) | Playbook | A goal packet's artifact states its phases |

---

## Notes and todo

Use note to write the artifact's memory and todo to name work that still owes a note or evidence. The notes are one or two plain sentences for a reader who was not there. A plain artifact needs none of them.

**Example:** `board.cjs note --packet specs/board-loop --item one --text "The check passes now."`

### How it works

- `note` writes them, `todo` names other work that still owes a note or evidence, and the build refuses only while other work has no note or done other work has no evidence.
- `note --item <id> --text <text>` notes a loop item or a phase, with an optional title and phase folder. An item without a written note carries the first sentence of the description in its spec, cut at 200 characters.
- `note --now <text>` and `--purpose <text>` set the header lines.
- `note --decision <title> --text <text>` records a decision, `--ask <title> --text <text>` records a question that waits, and `--answered <title>` removes it. The notes live in `board-notes.json` in the owning folder, in the shape the notes schema declares. The build names other work without a note, and done other work without evidence, on stderr before it writes anything. An item is never named.

### Limits

- The command refuses an unknown item id and an empty text.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The note and todo commands and the build refusal |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Code | The notes file and its shape checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Config | The shape of the notes file |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The notes and todo cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Config | The notes shape the store validates against |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Playbook | A session notes one item and rebuilds |

---

## Show and the four views

Use show to turn a packet into one self-contained page. The page carries its data inline and needs no network request.

**Example:** `board.cjs show --packet specs/board-loop --out out`

### How it works

1. The command first reads the records and the notes.
2. It then runs its checks.
3. It then writes the page.
- It prints the page, its title, the live address, the state counts and one next step.
- `show --packet <dir>` turns the packet's records and notes into one self-contained HTML page. The page carries its data inline and renders without any network request. Four views stand on it: Overview, Board, Graph and Decisions, with the router between them. The board shows its items as cards in lanes or as rows in a list. The choice is remembered in the browser. The old address `#list` still opens the list.
- The panel of an item shows the file tree of its spec folder. On the local page a press on a file opens the document in the panel, drawn from Markdown, with a Back button. A live page and a page made with `--out` hold the names only. No document text is ever in them.
- The graph draws the waits of a loop table as wires and the phases a spec names as Predecessor or under Dependencies as softer wires. Those links never decide a state.
- `--out` puts the page in another folder and changes nothing in the packet.
- Without `--out` the typed command is the yes: a packet without an answer, or with a stored `none`, becomes `live`, and a stored `local` stays local, and the page stands in the folder that owns the artifact.
- With `--out <dir>` the one page stands in that folder as `board.html` and nothing in the packet changes.
- A problem is one line `problem: <what>; <repair>` and the exit code is 1.
- `build` remains for a stored answer: without a live or local answer it writes nothing, prints `board: none` and exits 0.
- A local answer writes the overview page, a live answer writes the overview page and the live page.
- The page library joins the shell, the parts and the inline data. The design system under `assets/system` supplies the shell, the parts and the tokens, and a normal build never reads `DESIGN.md`.

### Limits

- A page that already stands is replaced by the new build, and a page path that holds something that is not a page of the artifact is refused by name rather than overwritten.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The show and build commands, their checks and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Code | Joins the shell, the parts and the inline data |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The page names and the pre-write checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html.tmpl` | Code | The shell every page is joined from |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The show, build, text and keep-old-page cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Playbook | A fresh artifact builds its page |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Playbook | A small model rebuilds through the generator alone |
| [one-command.md](../../manual-testing-playbook/building/one-command.md) | Playbook | The show command builds the page and --out moves it |

---

## Before and after

Use this to show how the work changed, topic by topic. The view Overview ends with one box per topic, with three texts beside each other and the related specs below them.

### How it works

- `note --change <title> --before <text> --text <what changed> --after <text> --spec <id>` writes one topic into `board-notes.json`. All three texts are required.
- The same title again replaces the topic in its place, so the order of the story stays.
- `story` prints the topics and the done items no topic names, and `note --file -` takes the whole list in one call.
- The part is left out while no topic exists.
- The privacy scan reads every text of a topic.
- The writing rules stand in `references/writing-notes.md`.
- A press on a spec opens its details.
- A reader who never saw the work can follow it.
- On a phone the texts stand under each other.

### Limits

- `--spec` may repeat, and an id that is not in the artifact is refused.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The `--change` form of `note` |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The scan of each text |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/changes/changes.js` | Code | The boxes on Overview |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The before and after case of the generator |

---

## Privacy scan

Use this to keep private data out of the built pages. No private data reaches a page.

### How it works

- Before anything is written, the guard scans every string of the data and of the finished pages.
- The scan walks every string of the artifact data and every finished page.
- It refuses private keys, credentials, home paths and IP addresses in the ranges a public page must not carry, including the local ranges and an IPv4 address written inside an IPv6 form.
- A fault names its place by the id of the item or the name of the page, never by repeating the text that failed, so the refusal itself leaks nothing.
- The build prints each fault with the command that repairs it.
- Notes carry the same rule in prose: plain sentences with no private data.

### Limits

- The build refuses with a repair hint when a string fails.
- It writes no page while a fault stands.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The scan over the data and the finished pages |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | Runs the scan before anything is written and prints the faults |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The scan cases of the generator |

---

## Page names and ignored files

Use this to know where the built pages stand and why the artifact's files stay out of git.

### How it works

- Every built page has a fixed name in the folder that owns the artifact, so any runtime finds it beside the spec. The artifact's own files stay out of git through ignore lines the store adds.
- The guard names the local page `board.html` and the page to put online `board-live.html`.
- Older versions wrote `board--<key>--overview.html` and `board--<key>--live.html` into the `specs` folder. A build or a `none` removes those that carry the mark of the artifact.
- `set` and every build add the ignore lines to the shared git exclude file: the two pages, their temporary files, the notes file and the lock folder. The lines stand once, so a second `set` adds nothing. The lock folder `board.lock` beside the answer file serializes the commands that read and then write.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The page names and their collision hash |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Code | The ignore lines and the lock folder |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The names and ignore cases of the generator |

---

## Links to folders

Use this to see which folders of the packet the live page can link. The base comes from the local git records only.

### How it works

- The live page links the packet's folders on the branch the work stands on.
- The link base reads only local git records, never the network: one rev-parse answers the branch and its upstream, and one cat-file batch-check answers many folders at once.
- A remote address becomes an https base. SSH addresses become https and credentials are dropped.
- A local path has no https address and no base.
- The data builder marks a group or an item whose folder is not in the pushed set with `nolink`, so the page shows the work without a link that would miss. A local answer builds no link base at all.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The https base and the pushed folder set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | Marks the unpushed folders with nolink in the page data |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The links cases of the generator |

---

## The live page and its address

Use this to publish the loop progress artifact at one https address and to check whether the live page is current or behind.

### How it works

- A live answer keeps the local page and one live page at one https address.
- `build` writes the live page and names it, `published` stores the address, and `status` reports the address and whether the live page is current or behind.
- With a live answer the build also writes the live page, which carries the link base of the pushed branch, and prints a second line that names it.
- The session hands that file to the runtime's artifact tool by path, never reads it, and then runs the command `show` names, `published --url <https address> --version <id>`, which stores the address in `board.json` and the version and the hash of the page in the notes.
- An update needs no address.
- The hash covers the design too, and `show` ends with one line when the live page is current.
- `status` prints the answer, the state counts, the address and whether the live page is current or behind. `show` and `status` also name the local page, so a runtime without an artifact tool gives its path in one sentence.

### Limits

- A loop progress artifact keeps one address: a second address that differs is refused unless `--replace` is given.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The live page build, the published command and the status line |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Code | The link base the live page carries |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Code | The address in the answer file |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The publish cases of the generator |
| [no-artifact-tool.md](../../manual-testing-playbook/asking/no-artifact-tool.md) | Playbook | A runtime without an artifact tool keeps the local pages |

---

## Page checks

Use check to test the built pages in a headless browser. A page that renders wrong never passes as done.

### How it works

- The command collects the built pages of the artifact and runs the check library over them.
- `check` runs the page checks over the built pages in a headless browser and reports each fault by name, so a page that renders wrong never passes as done.
- It prints `check: ok` when every page passes, exits 1 with one line per fault when a page fails, and exits 2 with a `not checked:` line when no pages are built or no browser is found.
- The checks read the finished page the way a browser reads it, so they catch what the generator's own data checks cannot see.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The check command and its exit codes |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs` | Code | The headless browser checks over the built pages |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The check cases of the generator |

---

## The card and the panel of an item

Use this to read one item in full. The board view shows a card or a row per item and a press opens its panel.

### How it works

- The board view shows each item as a card or a row. A press opens the panel with the whole record of the item.
- The card carries the state of the item, its folder name as the caption, what it is about as the larger text, its path, parts, order and agents.
- The agents come from the executor cell of the loop table, read as a model, an effort and a cli, and the agent in flight stands out in the running colour.
- A done item with open boxes says how many on its card, in words.
- The panel opens as a modal dialog with the path, state, proof, note, order, parts, agents and history of the one item. It also shows the file tree of its spec folder.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/molecules/card/card.js` | Code | The card of one item and its agents |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/panel/panel.js` | Code | The detail panel of one item |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/model/words.js` | Code | The words for the open boxes of a done item |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Code | The agents and the open boxes read from the records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs` | Test | The agents and open boxes cases of the records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Test | The previews match their parts |

---

## Theme

Use this to change the colours of the built pages.

### How it works

- An artifact may carry a theme: the tokens stored in `board.json` recolor the built pages, and the build refuses a token the pages do not define.
- The answer file may hold a `theme` object beside the answer. The build checks it against the token names the page library declares and refuses unknown tokens and values that are not plain colours, naming the repair in `board.json`. A second `set` keeps the theme unless a new one is given.
- The page library applies the theme when it joins the page, so every view carries the same tokens.
- Changing how a view looks otherwise belongs to the design system, which a normal artifact never reads.
- The preview pages under `assets/previews` show that system in a browser, and a test fails when they no longer match their parts. Every folder of the design system has a README with its pictures, and a test fails when one is missing.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The theme check at build time |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Code | The token names and the theme applied to the page |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/palette.css` | Code | The colour tokens a theme may set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/sizes.css` | Code | The length tokens a theme may set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` | Code | Writes the design system page and the sample artifact |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Test | The theme cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Test | The previews match their parts |

---

## Refresh by the loop runner

Use this to know that a running loop keeps its artifact current without anyone building by hand.

### How it works

- The deep-loop runner rebuilds the artifact after each recorded item, so the pages never drift behind the work.
- The runner's refresh walks from the packet up to the folder named `specs`, looking for the first `board.json`. Without one, or with the answer none, there is nothing to refresh and the walk returns. With a live or local answer it runs the mode's `board.cjs build` in its own process group under a time limit, so a stuck build cannot hold the loop.
- The runner also keeps the artifact's own files out of the tree digests it records, so a rebuild never looks like a change to the work. The detached driver tells its lead the same rule in prose: note an item before it starts and when it ends, and build nothing by hand because the runner does it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | The refresh walk, the build call and the digest exclusions |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Code | The note-and-never-build rule given to the lead |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | The runner's artifact refresh against a fake generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Document | The update moments the runner carries out |

---

## Refresh after a save

Use this to know that a save rebuilds the artifact on its own. A save that ends in full-auto mode keeps the artifact current without anyone building by hand.

### How it works

- The save runs the mode's `board.cjs build` once it is done, and every failure of that build is silent.
- The continuity writer of system-spec-kit calls the refresh after a successful save in full-auto mode.
- It finds `board.cjs` relative to its own file, in the source and the dist layout, and returns when the artifact skill is not installed. The build itself decides whether the packet has a stored yes, so a packet without one is left alone. The build runs in its own process group under a time limit of 10 seconds, which `LOOP_BOARD_TIMEOUT_MS` may lower, and the save waits for it because the caller reads the page as soon as the save returns.
- However the build ends, its process group is ended.

### Limits

- The save has already succeeded at that point: its exit code and its output are final, and no word of the build reaches them.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Code | The refresh call, the script walk and the time limit |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Code | The build the save runs |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Document | The update moments the save carries out |
| [save-refresh.md](../../manual-testing-playbook/building/save-refresh.md) | Playbook | A full-auto save rebuilds the artifact when it ends |

---

## The question in the commands

Use this to know how the commands ask the artifact question. They carry it in their own setup, in the same words the mode uses.

### How it works

- A command that takes `--board=live|local|none` answers the question in advance. Without the flag, `ask` decides whether the question appears.
- The deep-loop, create-goal and speckit plan, complete and implement commands each name the question once in their presentation contract, with the same three choices, and each takes the `--board` flag in its argument hint. The flag binds the answer, so the run never asks. Without the flag the command runs `board.cjs ask` against the packet: `:auto` asks only the artifact question when `ask` prints true, and a run that cannot ask makes no artifact, stores nothing and says so.
- Once the answer is given, from the flag or from the reply, the command stores it with `board.cjs set`. A resume never asks, and a stored answer is never asked again. The one wording lives in the mode's rule reference, and every command copies it from there.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Document | The one agreed question, the flag rule and the auto rule |
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | Code | The plan setup questions including the artifact question |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Code | The loop setup questions including the artifact question |
| `.skilled/commands/create/goal.md` | Document | The goal command that starts the parent-goal ask |
| [spec-command.md](../../manual-testing-playbook/command-surfaces/spec-command.md) | Playbook | A spec command asks once in the same words and stores the answer |
| [auto-with-flag.md](../../manual-testing-playbook/command-surfaces/auto-with-flag.md) | Playbook | The flag answers in advance and no question is asked |
| [auto-without-flag.md](../../manual-testing-playbook/command-surfaces/auto-without-flag.md) | Playbook | Auto mode without the flag asks only the artifact question |

---

## The board line of a handover

Use this to pick up an artifact in the next session. The note ends with one line that names the artifact.

### How it works

- A run that leaves an artifact behind ends its handover note with one line: `Board: <packet>/board.html, <address or local>, <current or behind>`. The next session reads that line first.
- The rule reference holds the line and its three parts.
- The packet is the folder the artifact belongs to, and `board.html` is its local page.
- The address is the live page address, or the word local when the artifact keeps local pages only.
- Current or behind says whether the live page matches the work now, as `board.cjs status` reports. The speckit handoff command names the artifact in the note it writes, so a handover that leaves an artifact never loses track of it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Document | The handover line and its three parts |
| `.skilled/commands/speckit/handoff.md` | Document | The handover note that names the artifact |
| [handover.md](../../manual-testing-playbook/updates/handover.md) | Playbook | A handover note ends with the one board line |
