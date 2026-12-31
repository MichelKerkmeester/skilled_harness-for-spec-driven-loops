---
title: "Build and the four tabs"
description: "Builds the four self-contained pages, overview, roadmap, kanban and decisions, from the packet's own records and notes."
trigger_phrases:
  - "build the board pages"
  - "board four tabs"
  - "roadmap kanban decisions pages"
  - "board.cjs build"
version: 1.0.1.0
---

# Build and the four tabs

## 1. OVERVIEW

`build` turns the packet's records and notes into four self-contained HTML pages: overview, roadmap, kanban and decisions. Each page carries its data inline and renders without any network request.

## 2. HOW IT WORKS

The build first reads the records and the notes, then runs its checks, then writes the pages. Without a stored live or local answer it writes nothing, prints `board: none` and exits 0. With an answer it writes the four pages into the `specs` folder and prints the pages it wrote; with a live answer a second line names the live page. A done, running or in-review item without a note stops the build and names each one on stderr. A page that already stands is replaced by the new build, and a page path that holds something that is not a page of this board is refused by name rather than overwritten. The page library joins the shell, the part of each view and the inline data; the design system under `assets/system` supplies the shell, the parts and the tokens, and a normal build never reads `DESIGN.md`.

## 3. SOURCE FILES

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
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh board builds its four pages |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Manual playbook | A small model rebuilds through the generator alone |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/build-and-four-tabs.md`
