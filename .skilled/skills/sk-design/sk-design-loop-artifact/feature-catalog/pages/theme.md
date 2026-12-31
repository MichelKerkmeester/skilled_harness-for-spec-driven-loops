---
title: "Theme"
description: "Applies the theme tokens stored in board.json to the built pages and refuses tokens the pages do not define."
trigger_phrases:
  - "board theme tokens"
  - "theme in board.json"
  - "change the board colors"
  - "page theme build"
version: 1.0.2.0
---

# Theme

## 1. OVERVIEW

A board may carry a theme: the tokens stored in `board.json` recolor the built pages, and the build refuses a token the pages do not define.

## 2. HOW IT WORKS

The answer file may hold a `theme` object beside the answer. The build checks it against the token names the page library declares and refuses unknown tokens and values that are not plain colours, naming the repair in `board.json`. A second `set` keeps the theme unless a new one is given. The page library applies the theme when it joins each view, so every tab of the board carries the same tokens. Changing how a view looks otherwise belongs to the design system, which a normal board never reads. The preview pages under `assets/previews` show that system in a browser, and a test fails when they no longer match their parts.

## 3. SOURCE FILES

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

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/theme.md`
