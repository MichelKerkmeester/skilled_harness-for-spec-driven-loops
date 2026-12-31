---
title: "sk-design-loop-artifact: PAGES"
description: "Feature catalog for the PAGES category of the sk-design-loop-artifact skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "build the board pages"
  - "board four tabs"
  - "roadmap kanban decisions pages"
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
---

# sk-design-loop-artifact: PAGES

## Build and the four tabs

Builds the four self-contained pages, overview, roadmap, kanban and decisions, from the packet's own records and notes.

`build` turns the packet's records and notes into four self-contained HTML pages: overview, roadmap, kanban and decisions. Each page carries its data inline and renders without any network request.

### How It Works

The build first reads the records and the notes, then runs its checks, then writes the pages. Without a stored live or local answer it writes nothing, prints `board: none` and exits 0. With an answer it writes the four pages into the `specs` folder and prints the pages it wrote; with a live answer a second line names the live page. A done, running or in-review item without a note stops the build and names each one on stderr. A page that already stands is replaced by the new build, and a page path that holds something that is not a page of this board is refused by name rather than overwritten. The page library joins the shell, the part of each view and the inline data; the design system under `assets/system` supplies the shell, the parts and the tokens, and a normal build never reads `../DESIGN.md`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The build command, its checks and its output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Page library | Joins the shell, the view part and the inline data |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The page names and the pre-write checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html.tmpl` | Design system | The shell every page is joined from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The build, text and keep-old-page cases of the generator |
| [new-loop.md](../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh board builds its four pages |
| [small-model.md](../manual-testing-playbook/updates/small-model.md) | Manual playbook | A small model rebuilds through the generator alone |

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

Names the built pages board--packet--tab.html in the specs folder and adds the ignore lines that keep the board's files out of git.

Every built page has a deterministic name in the `specs` folder, and the board's own files stay out of git through ignore lines the store adds.

### How It Works

The guard names the pages `board--<packet>--<tab>.html` in the `specs` root, with the tabs overview, roadmap, kanban, decisions and live. The packet part joins the folders of the board key with double dashes, and a folder name that could collide carries a short hash of its real path so two boards never share a name. `set` adds the ignore lines to the shared git exclude file: the page pattern, its temporary files, the notes file and the lock folder. The lines stand once, so a second `set` adds nothing. The lock folder `board.lock` beside the answer file serializes the commands that read and then write.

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

A live answer keeps the local pages and one live page at one https address. `build` writes the live page and names it, `published` stores the address, and `status` reports the address and whether the live page is current or behind.

### How It Works

With a live answer the build also writes the live page, the overview view carrying the link base of the pushed branch, and prints a second line that names it. The session hands that file to the runtime's artifact tool by path, never reads it, and then runs `published --url <https address>`, which stores the address in `board.json` and the version and content hash in the notes. A board keeps one address: a second address that differs is refused unless `--replace` is given. `status` prints the answer, the state counts, the address and whether the live page is current or behind. A runtime without an artifact tool keeps the local pages and says so in one sentence.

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
| [no-artifact-tool.md](../manual-testing-playbook/asking/no-artifact-tool.md) | Manual playbook | A runtime without an artifact tool keeps the local pages |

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

## Theme

Applies the theme tokens stored in board.json to the built pages and refuses tokens the pages do not define.

A board may carry a theme: the tokens stored in `board.json` recolor the built pages, and the build refuses a token the pages do not define.

### How It Works

The answer file may hold a `theme` object beside the answer. The build checks it against the token names the page library declares and refuses unknown tokens and values that are not plain colours, naming the repair in `board.json`. A second `set` keeps the theme unless a new one is given. The page library applies the theme when it joins each view, so every tab of the board carries the same tokens. Changing how a view looks otherwise belongs to the design system, which a normal board never reads. The preview pages under `assets/previews` show that system in a browser, and a test fails when they no longer match their parts.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The theme check at build time |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Page library | The token names and the theme applied to each view |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/theme.css` | Design system | The tokens a theme may set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` | Preview builder | Writes the design system page and the sample board |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The theme cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Node test | The previews match their parts |
