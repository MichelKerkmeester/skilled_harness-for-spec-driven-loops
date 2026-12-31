---
title: "Page checks"
description: "Runs the headless browser checks over the built pages with check and reports each fault by name."
trigger_phrases:
  - "check the board pages"
  - "board.cjs check"
  - "page checks headless browser"
  - "built page faults"
version: 1.0.0.0
---

# Page checks

## 1. OVERVIEW

`check` runs the page checks over the built pages in a headless browser and reports each fault by name, so a page that renders wrong never passes as done.

## 2. HOW IT WORKS

The command collects the built pages of this board and runs the check library over them. It prints `check: ok` when every page passes, exits 1 with one line per fault when a page fails, and exits 2 with a `not checked:` line when no pages are built or no browser is found. The checks read the finished page the way a browser reads it, so they catch what the generator's own data checks cannot see.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The check command and its exit codes |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs` | Page checks | The headless browser checks over the built pages |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The check cases of the generator |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/page-checks.md`
