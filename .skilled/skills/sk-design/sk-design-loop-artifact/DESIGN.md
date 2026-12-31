# Progress Board Design System

Open this only when a view of the board has to look different.

---

## 1. OVERVIEW

A progress board shows a body of work as groups of items, each open, running, in review, done or unknown, across four views. The page is quiet and neutral, warm greys for reading and a colour only to mark a state. Whoever changes how one view looks reads this file and the two files of that part, nothing else.

To see it all, open [`assets/previews/design-system.html`](./assets/previews/design-system.html) in a browser.

---

## 2. TOKENS

Every colour, size, font and corner is a custom property in `assets/system/tokens.css`, light and dark in one value through `light-dark()`. No part writes a raw colour.

| Token | Value | Use |
|---|---|---|
| `--zoom` | `1.1` | Text scale factor |
| `--background-base` | `light-dark(#faf8f6,#0f0d0b)` | Page background |
| `--background-raised` | `light-dark(#fff,#181513)` | Cards, panel, group rows |
| `--background-hover` | `light-dark(#f1edea,#1c1916)` | Hover fill |
| `--surface-primary` | `light-dark(#ece7e3,#201c19)` | Count badges |
| `--surface-selected` | `light-dark(#e6e0db,#26221f)` | Pressed fill |
| `--surface-border` | `light-dark(#0000002b,#ffffff30)` | Card borders, high contrast takes `--border-strong` |
| `--border-strong` | `light-dark(#00000080,#ffffff5c)` | Strong borders |
| `--list-hairline` | `light-dark(#e6e0db,#24201e)` | Row separators, high contrast takes `--surface-border` |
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
| `--title` | `600 calc(20px*var(--zoom))/1.3 var(--font)` | Page title |
| `--pane-title` | `600 calc(16px*var(--zoom))/1.4 var(--font)` | Section titles |
| `--body` | `400 calc(13px*var(--zoom))/1.5 var(--font)` | Body text |
| `--metadata` | `400 calc(11px*var(--zoom))/1.5 var(--font)` | Small facts |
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
| `--corner-hairline` | `1px` | Hairline corners |
| `--meter-height` | `6px` | Progress bar height |
| `--bar-clear` | `56px` | Sticky bar height |
| `--rail-width` | `2px` | Route line width |
| `--page-width` | `1680px` | Maximum page width |
| `--dialog-width` | `480px` | Panel width on desktop |

---

## 3. PARTS

A part is a pair of files in `assets/system/parts/`: `<part>.css` holds its style and `<part>.js` its script. The generator joins all seven into the frame `shell.html.tmpl`.

| Part | For | Classes | Reads | Rule |
|---|---|---|---|---|
| `frame` | The header with the board name and the view tabs, and what every part shares: icons, small text, buttons, focus rules, the reading of the data | `.bar`, `.name`, `nav`, `.sym`, `.btn`, `.tag`, `.facts`, `.soft` | `title`, `groups`, `other`, `need` | A state icon always stands beside its word |
| `lists` | The shared rows and boxes, the folding of long lists, dates and state words | `.row`, `.stop`, `.kids`, `.box`, `.plain`, `.ask`, `.questions`, `.links` | `groups[].items[]`, `need[]` | Every row is a button that opens the panel |
| `panel` | The detail dialog that opens when a row is pressed | `dialog`, `.top`, `.body`, `dl` | item `id`, `title`, `note`, `state`, `proof`, `at`, `path` | One panel for every view |
| `overview` | The first view: progress, what runs, what is in trouble, what waits | `.head`, `.lead`, `.breakdown`, `.urgent`, `.two` | `title`, `now`, `purpose`, `groups`, `other`, `need`, `found` | What runs and what is in trouble come first |
| `roadmap` | The groups as an outline, with a line of links to jump between them | `.route`, `.group`, `.tg`, `.name-of` | `groups[].id`, `title`, `path`, `items[]` | The route line is unbroken |
| `kanban` | The items as cards in lanes by state | `.board`, `.col`, `.lane-head`, `.kcard`, `.pick` | `items[].state`, `flag`, `title`, `note` | Lanes never wrap on a desktop |
| `decisions` | The questions that wait for an answer and the decisions made | `.log`, `.questions`, `.ask`, `.history` | `need[]`, `made[]` | No search here |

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

## 5. CHANGE A VIEW

1. Read this file and the `.css` and `.js` file of the part you change.
2. Make the change there, with the tokens above and no raw colour.
3. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs` and open the two previews, in light and dark and on a narrow window.
4. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs check --packet <dir>` on a real board.
