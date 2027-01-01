# Progress Board Design System

Open this only when a view of the board has to look different.

---

## 1. OVERVIEW

A progress board shows a body of work as groups of items, each open, running, in review, done or unknown, in four views on one page: Overview, Board, Graph and Decisions. The page is quiet and neutral, with a colour only to mark a state. Whoever changes how one view looks reads this file and the files of that part, nothing else.

To see it all, open [`assets/previews/design-system.html`](./assets/previews/design-system.html) in a browser.

---

## 2. TOKENS

The tokens stand in `assets/system/tokens/` in two files. A part never writes a colour or a length, it reads a token:

1. `palette.css` holds the colours, light and dark in one `light-dark()` value. Text shades pass 4.5 to 1.
2. `sizes.css` holds the lengths: text steps, weights, fonts, corners and space steps. A length that fits no token stands as a constant at the top of its part, with a comment that says why.

A chosen theme sets `data-theme`, and `light-dark()` follows it. Auto follows the system.

| Token | Value | Use |
|---|---|---|
| `--canvas` | `light-dark(#fafafa,#09090b)` | Page background |
| `--surface` | `light-dark(#fff,#111114)` | Cards and panel |
| `--lane` | `light-dark(#f4f4f5,#0c0c0f)` | A lane of the board |
| `--line` | `light-dark(#e4e4e7,#ffffff14)` | Borders and row separators |
| `--ink` | `light-dark(#09090b,#f4f4f5)` | Main text |
| `--ink-2` | `light-dark(#52525b,#a1a1aa)` | Secondary text |
| `--muted` | `light-dark(#67676f,#85858d)` | Facts and metadata |
| `--waiting`, `--ready`, `--running`, `--review`, `--trouble`, `--done` | Each with a `-text` and a `-soft` partner | The state colours |
| `--t-xs` to `--t-xl` | `11px` to `24px` | Text steps |
| `--w`, `--w-b`, `--w-h` | `400`, `600`, `800` | Weights |
| `--sans`, `--mono` | The two font stacks | Text and figures |
| `--r-s` to `--pill` | `6px` to `999px` | Corners |
| `--s-3` to `--s-960` | `3px` to `960px` | Every gap, padding and margin |

---

## 3. PARTS

A part has a folder with its `.css` file, its `.js` file when it draws something, its README and its pictures. The folder and the files share one name, such as `atoms/icon/icon.css`. A layer uses the layers above it in this list and never one below it.

| Layer | Folder | Holds |
|---|---|---|
| Atoms | `atoms/` | `base`, `button`, `element`, `icon`, `meter`, `tag` |
| Molecules | `molecules/` | `card`, `line` |
| Organisms | `organisms/` | `changes`, `chart`, `files`, `lanes`, `lead`, `list`, `panel` |
| Pages | `pages/` | `overview`, `board`, `graph`, `decisions` and the `router` |

Beside the layers, `model/` turns the board data into words, lists and what the reader has chosen. `scripts/lib/page.cjs` lists every file in the order the page reads it, and joins them into `shell.html.tmpl`.

To change a view, open these folders:

| View | Folder | What it shows |
|---|---|---|
| Overview | `pages/overview` | The lead lines, the charts, what runs now, the questions, what is done last and how it worked before and works now |
| Board | `pages/board` | The lead lines and the items, as cards in lanes or as rows in a list, with a switch between the two |
| Graph | `pages/graph` | Items as nodes and a replay of the history, with wires for what an item waits for and softer wires for the phases its spec names before it |
| Decisions | `pages/decisions` | The questions that wait, what is decided and what was found |
| Router | `pages/router` | The header bar with the four views and the theme, and the filter row |

---

## 4. RULES

- A part never writes a colour or a length. It reads a token.
- A lane and a card wear the colour of their state, and no other colour.
- The text of an item keeps the main colour in every view, also when the item is done.
- A done item with open boxes says how many, in words.
- The card of an item names its agents, and the agent in flight stands out.
- Text from records only as text.
- Nothing is loaded from elsewhere.
- On a phone a page ends 24 px above the bar, one and a half times the space at its sides. The bar stands in the page, so no part reserves room for it.
- A title that folds its group may take three lines. Its icon and its count stay on the first one.
- The page starts dark. A choice is remembered in this browser under `board-theme`.
- Text shades pass 4.5 to 1, and a focus ring shows for the keyboard.

---

## 5. HOW THE FILES ARE WRITTEN

- The code follows the JavaScript style guide of `sk-code-skilled`: the module header, `'use strict'`, numbered sections in a long file and JSDoc on a function that others call.
- A style file opens with one comment that says what the part is.
- The joined page drops comments and indentation, so write them for the reader of the source.
- A comment stands above the code and says why, in the present tense. It never repeats the code, and never names a task, a ticket or a spec folder.
- A class or function says what it is in whole words. A yes or no name starts with `is` or `has`.

---

## 6. CHANGE A VIEW

1. Read this file and open the files of the part you change.
2. Make the change there, by the rules above. A new part also needs its name in `scripts/lib/page.cjs`, a README and a line in `scripts/build-pictures.cjs`.
3. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` and open the two previews, in light and dark and on a narrow window.
4. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs` to draw the pictures again, or name the changed folders, such as `atoms/icon`. Look at each new picture.
5. Bring the README of the part up to date when it looks or works in another way. A new part copies the headings of `assets/system/molecules/card/README.md`.
6. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs check --packet <dir>` on a real board.
