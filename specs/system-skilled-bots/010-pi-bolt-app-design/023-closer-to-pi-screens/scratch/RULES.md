# Mockups of the bots terminal app, closer to Pi-Bolt

You draw or judge terminal screens. Nothing here is app code. Work only inside this folder. Never open a browser, never call a model, never touch the repository, never stop a process you did not start.

## Look first
- `ref/pi-<120|80>-<state>.png` and `.txt`: the real Pi-Bolt with the plugin pi-claude-code-ui, on invented data. States: empty multiline grouped done expanded command steer think stopped slash slashfilter failed ask askmove askmulti askpreview askreview askleft settings resume hotkeys.
- `ref/app-<120|80>-<state>.png` and `.txt`: our app today. States: rest (= Pi's done) expanded think group group-open command queued failed edit ask ask-move ask-send ask-folded approve approve-send attention empty slash bots settings health steps.
- `mock/r1/done-120.mk` and `.png`: the first proposal. It sets the look. Match it.
Open the PNG files, not only the text.

## Drawing
Write `<name>-<120|80>.mk`, then run `python3 mk.py <files>`. It checks the width and the row count and makes the PNG. The top of mk.py explains the format. 120 is 120 by 40, 80 is 80 by 24. Open every PNG you made and repair what looks wrong.

## The grammar (measured from Pi)
1. Counted from 0: a mark in column 1, its text in column 3, tool details in column 3 with `├ │ └` and their words in column 5.
2. One blank row between blocks. A tool and its details touch. (Pi leaves two or three blank rows round a tool. We keep one.)
3. A turn ends with one quiet line `✻ Turn took 21s (8 steps · 22:42)`. No clock stands in front of anything and no run row stands above the work.
4. A path, a command and a list bullet `◉` wear the accent. A tool name is bold.
5. The input is two accent rules and `❯`. Two quiet footer rows: place and bot, then tokens and cost on the left and model and effort on the right.
6. A list, a setting, a question: it stands in the place of the input between two rules, with the transcript still above it. No page with a BOTS header, no key legend bar with a chip, no capitals.
7. The working line says what runs and gives facts in brackets.

## Fixed, never change
- Orca colours only, the ink names in mk.py. Blue `accent` where Pi draws pink. Yellow `needs` only for what waits on the operator. No side panel.
- A question and a permission open with NOTHING chosen. Every answer takes two steps: choose, then a send line. A permission shows its whole command, where it runs and when it expires. Never weaken this to look more like Pi.
- Facts the app has: bot name, folder and branch, runtime, model, tokens in and out, thinking tokens, cost (not every runtime), duration, step count, clock time, exit code, line count, option descriptions, several questions in one ask, schedule and next fire, last run per bot, changed files with counts, delivery, expiry. It does NOT have: context window use, subscription use, a percentage done. Never draw a fact it lacks.
- Invented data only: the folder ~/storefront (main), bots shop-helper, release-notes, price-watch, the texts from the captures. No real name, host or path.
- Plain words a person understands. No serial comma, no semicolon, no em dash in text you invent.

## Severity
P0: a safety rule above is broken or a fact is made up. P1: the screen reads as another program than Pi, or a reader misses or misreads something important. P2: polish.
