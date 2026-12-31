# Progress Board Design System

Open this only when a view of the board has to look different.

---

## 1. OVERVIEW

A progress board shows a body of work as groups of items, each open, running, in review, done or unknown, across four views. The page is quiet and neutral, warm greys for reading and a colour only to mark a state. Whoever changes how one view looks reads this file and the files of that part, nothing else.

To see it all, open [`assets/previews/design-system.html`](./assets/previews/design-system.html) in a browser.

---

## 2. TOKENS

The tokens stand in `assets/system/tokens/` in three tiers, the way the Skilled Transcriber app keeps them. The dark surfaces are one step lighter than in the app:

1. `palette.css` holds raw colours with no meaning attached. Only `theme.css` reads them.
2. `theme.css` names what each colour and type style means, light and dark in one `light-dark()` value. Parts read these roles.
3. A part names a length that fits no token as a constant at its own top, or explains it in a comment.

`sizes.css` holds spaces, corners, icons, heights and page widths. `motion.css` holds the durations.

The table shows what each role resolves to.

| Token | Value | Use |
|---|---|---|
| `--background-base` | `light-dark(#faf8f6,#161311)` | Page background |
| `--background-raised` | `light-dark(#fff,#1f1b19)` | Cards, panel, group rows |
| `--background-hover` | `light-dark(#f1edea,#24201d)` | Hover fill |
| `--surface-primary` | `light-dark(#ece7e3,#2a2522)` | Count badges |
| `--surface-selected` | `light-dark(#e6e0db,#312c28)` | Pressed fill |
| `--surface-border` | `light-dark(#0000002b,#ffffff30)` | Card borders, high contrast takes `--border-strong` |
| `--border-strong` | `light-dark(#00000080,#ffffff5c)` | Strong borders |
| `--list-hairline` | `light-dark(#e6e0db,#2c2725)` | Row separators, high contrast takes `--surface-border` |
| `--text-primary` | `light-dark(#0f0d0b,#fff)` | Main text |
| `--text-row` | `light-dark(#2f3031,#e6e6e6)` | Row and note text |
| `--text-label` | `light-dark(#595b5d,#9c9c9d)` | Secondary labels |
| `--text-tertiary` | `light-dark(#595b5d,#98999a)` | Facts and metadata |
| `--accent-text` | `light-dark(#201c19,#e6e6e6)` | Links and focus ring |
| `--info` | `light-dark(#116594,#56c2ff)` | Review colour |
| `--success` | `light-dark(#1b6e3c,#59d499)` | Done colour, progress bars |
| `--transcribing` | `light-dark(#855600,#ffc531)` | Running colour |
| `--destructive-text` | `light-dark(#a61b12,#ff6363)` | Trouble colour |
| `--on-destructive` | `light-dark(#fff,#000)` | Text on trouble fill |
| `--chart-track` | `light-dark(#d2ccc7,#454647)` | Bar track, route line |
| `--scrim` | `#0000004d` | Panel backdrop |
| `--status-fill` | `12%` | State tint strength |
| `--floating` | `0 10px 18px light-dark(#0003,#0009)` | Panel shadow |
| `--title` | `600 var(--text-20) / 1.3 var(--font)` | Page title |
| `--pane-title` | `600 var(--text-16) / 1.4 var(--font)` | Section titles |
| `--body` | `400 var(--text-13) / 1.5 var(--font)` | Body text |
| `--metadata` | `400 var(--text-11) / 1.5 var(--font)` | Small facts |
| `--font` | `Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif` | The only font |
| `--control` | `42px` | Control height, 44px on coarse pointers |
| `--row` | `44px` | Minimum row height |
| `--corner-badge` | `6px` | Badge corners |
| `--corner-button` | `8px` | Button and row corners |
| `--corner-card` | `12px` | Card and lane corners |
| `--corner-dialog` | `16px` | Panel corners on a phone |
| `--feedback` | `.12s` | Colour transition |
| `--reveal` | `.2s` | Reveal transition |
| `--face` | `var(--background-base)` | Icon fill behind the stroke |
| `--space-2` to `--space-64` | `2px` to `64px` | Every gap, padding and margin |
| `--zoom` | `1.1` | Factor behind `--text-11` to `--text-20` |
| `--page-gutter` | `24px`, `44px` on a desktop, `16px` on a phone | Side space of the page |
| `--corner-hairline` | `1px` | Hairline corners |
| `--meter-height` | `6px` | Progress bar height |
| `--bar-clear` | `56px` | Sticky bar height |
| `--rail-width` | `2px` | Route line width |
| `--page-width` | `1680px` | Maximum page width |
| `--dialog-width` | `480px` | Panel width on desktop |

---

## 3. PARTS

A part has a folder with its `.css` file, its `.js` file when it draws something, its README and its picture. The folder and the files share one name, such as `atoms/icon/icon.css`. A layer uses the layers above it in this list and never one below it. The one exception is a press on a row, which opens the panel.

| Layer | Folder | Holds |
|---|---|---|
| Atoms | `atoms/` | `base`, `text`, `icon`, `button`, `tag`, `meter`, `select` and the `element` helper |
| Molecules | `molecules/` | `item-row`, `fact`, `list-box`, `fold-list`, `question`, `section`, `page-head` |
| Organisms | `organisms/` | `bar`, `panel`, `roadmap-group`, `route`, `lane` |
| Pages | `pages/` | `overview`, `roadmap`, `kanban`, `decisions` and the `router` |

Beside the layers, `model/` turns the board data into words, lists and what the reader has chosen. `scripts/lib/page.cjs` lists every file in the order the page reads it, and joins them into `shell.html.tmpl`.

To change a view, open these folders:

| View | Folder | Parts it is made of |
|---|---|---|
| Overview | `pages/overview` | `item-row`, `question`, `fact`, `meter` |
| Roadmap | `pages/roadmap` | `organisms/route`, `organisms/roadmap-group` |
| Kanban | `pages/kanban` | `organisms/lane`, `button`, `select` |
| Decisions | `pages/decisions` | `question`, `fact` |
| Panel | `organisms/panel` | `button`, `icon` |

---

## 4. RULES

- Group rows take a fill and no border, with a gap between groups.
- The whole group row can be pressed.
- The route line is unbroken.
- Lanes are tinted and never wrap on a desktop, the board scrolls sideways when they do not fit.
- No search on Kanban and Decisions.
- No focus ring after a tap, always one for the keyboard.
- Text of running, review, trouble and decision items is readable without a press.
- Progress bars are green.
- What runs comes first on a phone.
- At most five text sizes and two weights in a view, contrast 4.5 to 1, targets at least 40 pixels high.
- Text from records only as text.
- Nothing is loaded from elsewhere.
- No raw colour in a part.

---

## 5. HOW THE FILES ARE WRITTEN

The rules follow the code skill of the Skilled Transcriber app, turned to CSS and browser JavaScript.

- A file opens with the MODULE head. A token file adds a Section Index and boxed, numbered sections. A script of several parts takes numbered dividers.
- One declaration stands on one line. Place and size come before the look.
- A class or function says what it is in whole words, such as `.group-head` or `roadmapGroup`. A yes or no name starts with `is` or `has`.
- A colour is a role. A length is a token or a constant with a name. Only a line of one pixel is written out.
- A comment stands above the code and says why, in the present tense. It never repeats the code, and never names a task, a ticket or a spec folder.
- A sentence about the whole part stands at the top of its file.

---

## 6. CHANGE A VIEW

1. Read this file and open the files of the part you change.
2. Make the change there, by the rules above. A new part also needs its name in `scripts/lib/page.cjs`, a README and a line in `scripts/build-pictures.cjs`.
3. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` and open the two previews, in light and dark and on a narrow window.
4. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs` to draw the pictures again, or name the changed parts, such as `atoms/icon`. Look at each new picture.
5. Bring the README of the part up to date when it looks or works in another way.
6. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs check --packet <dir>` on a real board.
