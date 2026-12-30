# Contract of the generator

The mode folder is `.skilled/skills/sk-design/sk-design-loop-artifact/`, called MODE here. Plain Node.js CommonJS, Node 20 or newer, no new package, no network.

## Files

| File | Content |
|------|---------|
| `MODE/assets/system/tokens.css` | Every colour, size, font and corner as a CSS variable, for light and dark |
| `MODE/assets/system/shell.html` | The empty page. Holds `/*TOKENS*/`, `/*STYLE*/`, `/*SCRIPT*/`, `/*DATA*/` and `/*VIEW*/`, each exactly once |
| `MODE/assets/system/parts/<name>.html` | `frame`, `lists`, `overview`, `roadmap`, `kanban`, `decisions`, `panel`. One `<style>` and one `<script>` block each. At most 7,000 bytes |
| `MODE/scripts/lib/page.cjs` | `joinPage(data, view)` returns the finished page as a string |
| `MODE/scripts/lib/records.cjs` | `readBoard(owner, {notes, include, repoRoot})` returns the board data. The state reader |
| `MODE/scripts/lib/store.cjs` | Finds the owner folder, reads and writes `board.json` and `board-notes.json`, ask rules, ignore lines |
| `MODE/scripts/lib/guard.cjs` | The scan, the page names and the link base |
| `MODE/scripts/lib/check-page.cjs` | The page checks in a headless browser |
| `MODE/scripts/board.cjs` | The command line. Thin |
| `MODE/scripts/tests/board.test.cjs` | One case per rule, `node --test` |
| `MODE/assets/notes.schema.json` | JSON Schema of `board-notes.json` |

Parts join in this order: frame, lists, panel, overview, roadmap, kanban, decisions. Script text goes in one `<script>`, style text in one `<style>`. `joinPage` replaces with functions, never with a replacement string, because `$&` in data would be read as a pattern. Data goes in as JSON with every `<` written as `\u003c` and U+2028 and U+2029 escaped.

## Data the page reads

The shape of `../../001-plan-and-page-design/scratch/design/sample.json`: `title, purpose, now, at, kind, base, groups[{id,title,path,items[{id,title,state,flag,note,proof,at,path}]}], other[{title,kind,state,note,evidence,at}], need[{title,group,detail,advice}], made[{group,title,detail,at}], found[{title,detail}]`.

Two additions. `base` is an `https` address or exactly `../`. An item or group with `nolink: true` shows its path as text.

## The owner folder

Walk up from `--packet` to the folder named `specs`. The first folder with a `board.json` owns the board. Without one the owner is the packet itself when it has child phase folders (`NNN-name/spec.md`), else its parent when that parent holds a `spec.md`, else the packet.

A packet outside a folder named `specs` is refused with exit 2.

## Commands

`node MODE/scripts/board.cjs <command> --packet <dir> [options]`. Exit 0 is success, 1 is a refusal, 2 is wrong use. At most three lines on stdout. An error goes to stderr, names the item or place and names the command that repairs it.

| Command | Behaviour |
|---------|-----------|
| `ask [--starting loop\|parent-goal]` | First line `ask: true` or `ask: false`, second line `reason: ...`. False when an answer is stored. Without one it is true when `--starting` is given, when the owner has child phases of which one holds a `goal.md`, or when the packet or one of its child phases holds a `loop.md`. Otherwise false. Writes nothing |
| `set --answer live\|local\|none [--include <dir>]... [--track yes\|no]` | Writes `board.json` in the owner. For live and local it also creates `board-notes.json` when missing and adds the ignore lines. For none it removes the built pages of this board and keeps the notes. A second `set` keeps address, theme and include |
| `note` | One of the forms below. Refuses an unknown item id and an empty text |
| `build` | Checks, then writes the pages. Without a stored live or local it writes nothing, prints `board: none` and exits 0 |
| `published --url <https address> [--version <text>]` | Stores the address in `board.json`, and version and content hash in the notes. A second address that differs is refused unless `--replace` is given, because a board keeps one address |
| `todo` | One line per done, running or in review item without a note as `<id>: <title>`, or `nothing to write`. The only command that may print more than three lines |
| `check` | Runs the page checks on the built page. Exit 1 with one line per fault, exit 2 with `not checked: ...` when no browser is found |
| `status` | Three lines: `board: <answer>, <n> done, <n> in review, <n> running, <n> open, <n> unknown`, then `address: <url or none>`, then `live page: current`, `live page: behind` or `live page: none` |

Forms of `note`:

- `--item <id> --text <text>` with optional `--title <text>` and `--phase <folder name>`, which ties a loop item to a phase
- `--now <text>`, `--purpose <text>`, `--title <text>` alone
- `--other <title> --state open|running|review|done --text <text> [--kind <text>] [--evidence <text>]`. Done without evidence is refused
- `--ask <title> --text <text> [--advice <text>] [--group <text>]` and `--answered <title>`, which removes the question
- `--decision <title> --text <text> [--group <text>]` and `--found <title> --text <text>`

The same title again replaces the entry.

## board.json, tracked by git

`{"answer":"live|local|none","at":"<ISO time>","url":null,"include":[],"track":false,"theme":{}}`. `include` holds packet folders relative to the repository. `theme` may set tokens that exist in `tokens.css` to plain colours. Anything else in `theme` is refused.

## board-notes.json, ignored by git

`{"title":null,"now":null,"purpose":null,"items":{"<item id>":{"note":"","title":null,"phase":null}},"other":[],"need":[],"made":[],"found":[],"published":{"version":null,"hash":null}}`

A file that is not valid JSON is refused by name and never overwritten.

## Items and groups

- A parent whose children are plain phases gives one group: the parent, with a row per phase. A child that has child phases itself gives its own group.
- A folder with a `loop.md` gives one group with the loop items, named after its packet. An item that repeats over areas gives one row per area.
- The item id is the number for a phase (`002`, or `002/001` below a nested parent) and the loop id for a loop item (`page-parts`, or `page-parts/<area>`). When two loops of one board share an id, both get the number of their folder in front, as in `004/page-parts`.
- A loop item with the same name as a phase folder, with or without its number, decides that phase and gets no row of its own. Items tied with `--phase` keep their row and decide the phase together: done when all are done, else the furthest behind of trouble, unknown, running, review, open.
- Titles come from the first heading of `spec.md` without its prefix up to the colon, and for a loop item from its id with spaces and a capital, unless the notes give a title.

## States

A loop item, from `loop.cjs status --packet <dir>` and the log:

| Record | State | Flag |
|--------|-------|------|
| Verified, not open and not stale | `done` | |
| Verified but listed as stale | `review` | `stale` |
| In flight | `running` | |
| Latest row failed | `review` | `failed` |
| Latest row repaired | `review` | `repaired` |
| Verified row taken back | `review` | `rolled_back` |
| No row | `open` | |
| `loop.cjs` refuses, crashes, times out or prints no JSON, or the log cannot be read | `unknown` for every item of that loop | |

A loop without a `loop-state.jsonl` is all open. A loop whose `loop.md` cannot be read gives one unknown row for the folder. Never a guess and never a missing row.

A phase without a deciding loop item, from its own files. The status is the Status row of the table in `spec.md`, compared without case:

- complete, completed, done, implemented, shipped, closed: `done` when every box in the completion criteria of `goal.md` and every box in `tasks.md` is ticked and no row in `acceptance-criteria.md` is Unmet. Else `review`
- review, in review: `review`
- in progress, active: `running`
- draft, planned, pending, not started, scaffolded, approved: `open`
- no status, or any other word: `unknown`

A status may go on after the word with a bracket, a dash, a comma or a slash, as in `Complete (research)`. `Incomplete` and `Not complete` are not done. A missing `tasks.md`, `goal.md` or `acceptance-criteria.md` leaves its own rule out, but a phase with none of the three is `review` and not done.

`proof` is `verified by the loop` or `closed by its own records`. `at` is the time of the deciding row, or `last_updated_at` from the records of the phase. Never the time of a file.

## Build

1. A done, running or in review item without a note stops the build with exit 1 and names each one on stderr. So does other work without a note.
2. The scan runs over the data and over the finished pages before anything is written. It refuses home folder paths, mail addresses, private network addresses and secrets (keys, tokens, private key blocks, credentials in an address). It names the place, such as `item 002 note`, and never repeats the text it found.
3. Git must ignore the pages and the notes, unless `track` is true. Otherwise exit 1. Outside a git repository this step is skipped. The ignore lines stand once in the file `git rev-parse --git-path info/exclude` gives, which also works in a linked worktree.
4. The pages are written to a temporary file beside the target and renamed, so a refused or broken build keeps the old pages.

Local pages: `<specs root>/board--<packet path below specs with -- between folders>--<tab>.html` for the tabs overview, roadmap, kanban and decisions. A folder name that itself holds `--` or starts or ends with `-` adds a short hash of the real path, so no two packets ever share a name. Local pages use the base `../`.

With the answer live a fifth page `...--live.html` carries the `https` base. The base comes from the remote of the branch and the branch name: GitHub `/tree/<branch>/`, GitLab `/-/tree/<branch>/`, Bitbucket `/src/<branch>/`. SSH addresses are turned into `https`, credentials are dropped. An item or group whose folder is not on the pushed branch, by the local record of the remote, gets `nolink: true`. Without a known remote there is no base.

`live page: behind` compares a hash of the live data without its `at` with the hash that `published` stored.

`build` prints one line: `board: <n> of <n> done, 4 pages in <specs root relative to the repository>`, and with live a second line `publish: <path of the live page>` plus the stored address when there is one.
