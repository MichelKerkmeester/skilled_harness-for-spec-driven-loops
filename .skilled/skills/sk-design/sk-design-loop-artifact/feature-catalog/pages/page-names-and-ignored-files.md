---
title: "Page names and ignored files"
description: "Names the built pages board--packet--tab.html in the specs folder and adds the ignore lines that keep the board's files out of git."
trigger_phrases:
  - "board page names"
  - "board-- pages"
  - "ignore lines board files"
  - "git exclude board pages"
version: 1.0.0.0
---

# Page names and ignored files

## 1. OVERVIEW

Every built page has a deterministic name in the `specs` folder, and the board's own files stay out of git through ignore lines the store adds.

## 2. HOW IT WORKS

The guard names the pages `board--<packet>--<tab>.html` in the `specs` root, with the tabs overview, roadmap, kanban, decisions and live. The packet part joins the folders of the board key with double dashes, and a folder name that could collide carries a short hash of its real path so two boards never share a name. `set` adds the ignore lines to the shared git exclude file: the page pattern, its temporary files, the notes file and the lock folder. The lines stand once, so a second `set` adds nothing. The lock folder `board.lock` beside the answer file serializes the commands that read and then write.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The page names and their collision hash |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The ignore lines and the lock folder |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The names and ignore cases of the generator |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/page-names-and-ignored-files.md`
