---
title: "Feature Specification: Phase 3: lists-and-settings"
description: "The bots, health and settings screens become searchable lists in the place of the input, and a setting changed on screen acts at once and is kept for the next start."
trigger_phrases:
  - "lists and settings"
  - "phase 3 lists and settings"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: lists-and-settings

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-questions-and-permissions |
| **Successor** | 004-picture-check-and-docs |
| **Handoff Criteria** | The three screens draw as their proposals at 120 and 80 columns, the keys and the mouse work, and a changed setting is kept in the user config file |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Closer to Pi screens specification.

**Scope Boundary**: The bots, health and settings screens as lists in the place of the input, the keys and mouse that work them, and one small settings file under the user config folder. The question and permission answer flow, the checks of a permission and the documents stay as they are.

**Dependencies**:
- Phase 001, whose shared look and input band these screens stand in
- Phase 002, whose answer flow and safety steps stay untouched
- The app crate dependencies `serde` and `serde_json`, already in `Cargo.toml`

**Deliverables**:
- A flat bots list with a search line and typed search
- A health list with a picked row and Enter to open its bot
- A searchable settings list whose six rows change at once and save to `skilled-bots/ui.json`
- Keys and mouse that match the proposals at 120 and 80 columns
- Tests and recorded frames for the three screens
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots list opens as a layer over the page with group headings and filters. The health and settings screens open as BOTS pages with their own header and key legend. A letter on the bots list acts on a bot instead of searching. The settings screen only reports the flags the screen started with, so the owner cannot change a setting without editing a launch line.

### Purpose
The three lists stand where the input stood, under the transcript, and the owner can type to search, pick a row by key or mouse, open what it names, and change a display setting on screen with the choice kept for the next start.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n '30,38p' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-bots.txt
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Bots · 3
 Done  3
 ❯ ✓ shop-helper  Done · A code now counts once, even when it is entered twice.                                       1m
   ✓ release-notes  Done                                                                                              1h
   ✓ price-watch  Done                                                                                                2h

 ↑↓ move · Enter open · Esc close
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
$ sed -n '1,5p' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-health.txt
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Health

 Every bot is fine.
$ sed -n '39,40p' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-health.txt
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back                                                       ✓ shop-helper done
$ sed -n '35,38p' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-settings.txt
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message shop-helper
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Draw the bots, health and settings screens in the place of the input between two accent rules, with the transcript above and the two quiet footer rows below
- Give the bots screen one flat list, a search line, one row per bot, typed search and the `/` actions menu
- Give the health screen a picked row, Enter to open a bot and a repair command under the bot it belongs to
- Give the settings screen six rows, a search line, live change and one saved config file
- Work all three by keys and by mouse at 120 and 80 columns and in mono and ASCII

### Out of Scope
- Changing the editor from the screen, because the editor comes from `VISUAL` or `EDITOR`
- The Nerd font icons row, which is gone because no frame draws an icon
- Question labels, checkboxes, notes and previews from other phases
- Any change to the answer flow, the permission checks or the two-step send
- The documents that say the app opens no state file, because those sentences change in phase 004: `.skilled/skills/system-skilled-bots/app/README.md` line 25 says "The binary opens no state file." and line 42 says "The binary reads the bots CLI's JSON output and opens no state file of its own.", and `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` line 805 says "The crate reads no state file" and line 828 says the binary reads environment variables "never to find a state file"
- A release, screenshots or design-system pages, which belong to phase 004

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | Modify | Six settings, effective values, overrides, search matching, health row count and defaults |
| `.skilled/skills/system-skilled-bots/app/src/state/mod.rs` | Modify | Search text and picked rows for the three lists |
| `.skilled/skills/system-skilled-bots/app/src/keys/mod.rs` | Modify | Actions for settings change, search typing and list pick movement |
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | Modify | Bots list keys, typed search and `/` actions |
| `.skilled/skills/system-skilled-bots/app/src/keys/health.rs` | Modify | Health pick and open keys, settings pick and change keys |
| `.skilled/skills/system-skilled-bots/app/src/update/lists.rs` | Modify | Typed search, pick movement and open on the bots list |
| `.skilled/skills/system-skilled-bots/app/src/update/shell.rs` | Modify | Health and settings key actions and settings change |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | Modify | Key and mouse routing for the three lists |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | Modify | Flat bots rows, search line, marks, words and timed ages |
| `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs` | Modify | Health and settings rows in the input band, picked row and detail |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | Modify | Flat bots list entries and click targets |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | Modify | Draw the three lists between the rules in the input band |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | Modify | Measure the three lists in the input band and map a click to a row |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | Modify | Load the settings file, apply a change at once and save it |
| `.skilled/skills/system-skilled-bots/app/src/lib.rs` | Modify | Config path, file values and atomic mode 600 write |
| `.skilled/skills/system-skilled-bots/app/src/main.rs` | Modify | Read `XDG_CONFIG_HOME` and `HOME` and pass the config folder in |
| `.skilled/skills/system-skilled-bots/app/src/terminal.rs` | Modify | Turn mouse capture on or off while the screen runs |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | Modify | Keys, search, empty search, settings change and override cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs` | Modify | Bots click pick and flat list cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/column.rs` | Modify | Bots list title and layout cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/drawn.rs` | Modify | Health and settings frames, open cases and 80 column cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs` | Modify | Sheets over the welcome block cases |
| `.skilled/skills/system-skilled-bots/app/tests/golden.rs` | Modify | Golden entries for the changed frames |
| `.skilled/skills/system-skilled-bots/app/tests/golden/lists.txt` | Modify | Recorded list frames |
| `.skilled/skills/system-skilled-bots/app/tests/golden/panels.txt` | Modify | Recorded panel frames |
| `.skilled/skills/system-skilled-bots/app/tests/gallery/lists.rs` | Modify | Sidebar gallery states |
| `.skilled/skills/system-skilled-bots/app/tests/gallery/panels.rs` | Modify | Health and settings gallery states |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/app/src/state/health.rs
.skilled/skills/system-skilled-bots/app/src/state/mod.rs
.skilled/skills/system-skilled-bots/app/src/keys/mod.rs
.skilled/skills/system-skilled-bots/app/src/keys/shell.rs
.skilled/skills/system-skilled-bots/app/src/keys/health.rs
.skilled/skills/system-skilled-bots/app/src/update/lists.rs
.skilled/skills/system-skilled-bots/app/src/update/shell.rs
.skilled/skills/system-skilled-bots/app/src/update/mod.rs
.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs
.skilled/skills/system-skilled-bots/app/src/components/health_page.rs
.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs
.skilled/skills/system-skilled-bots/app/src/screens/mod.rs
.skilled/skills/system-skilled-bots/app/src/layout/palette.rs
.skilled/skills/system-skilled-bots/app/src/app.rs
.skilled/skills/system-skilled-bots/app/src/lib.rs
.skilled/skills/system-skilled-bots/app/src/main.rs
.skilled/skills/system-skilled-bots/app/src/terminal.rs
.skilled/skills/system-skilled-bots/app/tests/render_keys.rs
.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs
.skilled/skills/system-skilled-bots/app/tests/panes/column.rs
.skilled/skills/system-skilled-bots/app/tests/panes/drawn.rs
.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs
.skilled/skills/system-skilled-bots/app/tests/golden.rs
.skilled/skills/system-skilled-bots/app/tests/golden/lists.txt
.skilled/skills/system-skilled-bots/app/tests/golden/panels.txt
.skilled/skills/system-skilled-bots/app/tests/gallery/lists.rs
.skilled/skills/system-skilled-bots/app/tests/gallery/panels.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | All three screens stand in the place of the input between two accent rules with the transcript above and the two quiet footer rows below, as `bots-120.txt`, `bots-80.txt`, `health-120.txt`, `health-80.txt`, `settings-120.txt` and `settings-80.txt` draw them. No BOTS header and no key legend bar or chip stands around them, and no page covers the transcript. |
| REQ-002 | The bots screen has a title `Bots (3)` with `? 1 needs you` at the right when a bot waits, a search line `>` and one flat row per bot in attention order. Each row shows the mark, the name, the state in whole words, the detail and a time at the right edge that says what it is: `2m ago`, `for 41s` or `4m ago`. |
| REQ-003 | Typing a printable character on the bots screen adds it to the search line and narrows the rows to the bots whose shown name or id holds the text, case aside. `/` opens the actions menu for the picked bot. A search that matches no bot shows one line `Nothing matches <text>.` with no pick and Enter does nothing. `Esc` clears a non-empty search first and closes the list on the next press. |
| REQ-004 | The letter actions that act on the bots list move behind `/` so typing can search. The table below names every key that changes from today. |
| REQ-005 | A bot in any state is told apart without colour: its state mark glyph and its whole state words stand on the row. Mono and ASCII keep the same words and use only ASCII stand-ins for the glyphs, so no meaning depends on colour alone. |
| REQ-006 | On all three lists a left mouse click on a row that is not picked moves the pick to that row without opening it or changing it. A click on the row that is already picked does what `Enter` does there. A click on a wrapped detail or repair row under a bot picks the same bot. A click on a blank row or outside a row changes nothing. On the bots and health lists the picked row wears the `›` mark and the selection band. On settings the picked row wears the accent `→` mark as `settings-120.txt` draws it. |
| REQ-007 | The health screen is a list titled `Health` with its problem count at the right, the hint `↑↓ move · Enter open · i show ids · Esc close` and rows in attention order. A bot row shows its mark, its name, its state words and its detail. Its repair command stands on the lines directly under that bot as `to fix it, run:` then the command from the status read. A listener stands after one blank row and reads `× listener down: <channel>`. The count is one for each bot listed and one for each listener line. With nothing to show the list reads `Every bot is fine.` |
| REQ-008 | On the health list `Enter` opens the picked bot's page and closes the list: a bot row or any detail or repair row under that bot opens that bot. A listener row, a calm line, a waiting line, a stale line and a failed read line have no page and `Enter` does nothing on them. `i` still shows or hides the holder and job ids. |
| REQ-009 | The settings screen is a searchable list of six rows in this order: `Theme`, `Mouse`, `Notices`, `Motion`, `Glyphs` and `Editor`, with the picked row on an accent `→` mark. A picked row's explanation stands one blank row under the list. The hint reads `Type to search · Enter/Space to change · Esc to close`. The Nerd font icons row is gone and `Mouse` reads `on` on a start with no flag. A search with no match shows `Nothing matches <text>.` |
| REQ-010 | Each setting has fixed values and acts the moment it changes. `Theme` toggles `dark` and `mono`. The old name `system` draws the dark sheet, so a flag or a file that says `system` shows as `dark` and the explanation reads `Colours of the screen: dark or mono`. `Mouse` toggles `on` and `off`. `Notices` cycles `off`, `questions`, `questions and failed runs`, `off`. `Motion` toggles `on` and `off`. `Glyphs` toggles `unicode` and `ascii`. `Editor` is read-only and reads `none` or the command from `VISUAL` then `EDITOR`. Changing `Theme`, `Mouse`, `Notices`, `Motion` or `Glyphs` redraws or arms its effect before the next key. `Enter` and `Space` on `Editor` do nothing. |
| REQ-011 | Settings live in one JSON file `skilled-bots/ui.json` under `XDG_CONFIG_HOME`, else under `~/.config`. The file holds `theme`, `mouse`, `notices`, `motion` and `glyphs` only. It holds no editor, no answer, no token and no bot data. Each change writes the whole file through a temporary file in the same folder and a rename, with mode 600. A missing or broken file reads as the defaults and never stops the app. An unwritable file never stops the app, the change still acts for that run and one line starting `Could not save settings:` names the path. |
| REQ-012 | A start flag, `NO_COLOR` and `BOTS_NO_MOTION` win over the file for that start. The row shows the value in effect and its explanation says which source won, such as `--mono wins this start` or `BOTS_NO_MOTION wins this start`. `Enter` and `Space` on such a row do nothing and the file is not changed. |
| REQ-013 | At 80 columns the three screens draw as `bots-80.txt`, `health-80.txt` and `settings-80.txt` draw them. The bots hint drops `↑↓ move` and keeps `type to search · Enter open · / actions · Esc close · Ctrl+N next question`. The health screen drops the blank row under its hint so the first problem stays in view. Long names, details and times are cut with the ellipsis at the right edge and the time stays at the right edge one cell in from the edge. |
| REQ-014 | The safety rules of `scratch/RULES.md` hold. The repair command and the listener line only show facts the status read has. No setting runs a command, sends an answer, touches a bot or writes anything to a bot. A setting change stores display choices only. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-015 | In mono and in ASCII the three screens keep every mark, word, pick and time readable at 120 and 80 columns. The ASCII pass writes no byte at or above 0x80. |

### Key Changes From Today

| Screen | Key | Today | After this phase |
|--------|-----|-------|------------------|
| Bots | `a` on a failed bot | Drafts the `ask why` line | Types `a` into the search. `ask why` stands in `/` actions |
| Bots | `e` on a shown bot | Opens `BOT.md` in the editor | Types `e` into the search. `edit` stands in `/` actions |
| Bots | `p` on a shown bot | Opens the pause or resume confirm line | Types `p` into the search. `pause` or `resume` stands in `/` actions |
| Bots | `r` | Reads every surface again now | Types `r` into the search. `refresh` stands in `/` actions |
| Bots | `/` | Not bound on the list | Opens the actions menu for the picked bot |
| Bots | Any other printable character | Not bound on the list | Types into the search line |
| Bots | `Esc` with search text | Cleared the panel filter or closed the list | Clears the search first, then closes the list on the next press |
| Health | `↑` and `↓` | Scrolled the page one row | Move the pick one row, scrolling to keep it in view |
| Health | `Enter` | Not bound on the list | Opens the picked bot's page and closes the list. No-op on a listener or note row |
| Health | `i` | Toggled the holder and job ids | Same |
| Settings | `↑` and `↓` | Scrolled the settings sheet | Move the pick one row, scrolling to keep it in view |
| Settings | `Enter` and `Space` | Not bound on the list | Cycle the picked setting. No-op on `Editor` |
| Settings | Any printable character | Mostly not bound, `i` toggled ids | Types into the search line |
| Settings | `Esc` with search text | Closed the sheet | Clears the search first, then closes the sheet on the next press |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The whole app suite passes with no failed test, including the cases for search, keys, mouse, health open and the settings file.
- **SC-002**: The apps frames at 120 and 80 columns for `Bots`, `Health` and `Settings` match the six proposal text files line for line, except the theme row and its explanation as REQ-010 states and any fact the app does not hold.
- **SC-003**: A test that changes a setting writes its own temporary `skilled-bots/ui.json`, reads it back and leaves the real user config file untouched.
- **SC-004**: Every acceptance row is `Met` with observed evidence.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 001 shared look and input band | High | Build package 1 first and read the 001 files before the list layout |
| Dependency | Phase 002 answer flow | Med | Keep the question and permission keys untouched and run its cases in the suite |
| Risk | A failed settings write stops or crashes the screen | High | Write through a temporary file and rename, catch every error, keep the change for this run and show one line |
| Risk | A test writes the real user `~/.config/skilled-bots/ui.json` | High | Pass the config folder into the app and give every test its own temporary folder through `test_dir` |
| Risk | Typing search breaks the old letter actions | Med | Move `a`, `e`, `p` and `r` to the `/` actions menu and test each action from there |
| Risk | Mouse capture toggled while a drag is open | Low | Toggle capture only on a setting change, clear the press and selection, and keep the state flag the click check reads |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: Typing in a search or changing a setting adds no CLI call and redraws within one frame.
- **NFR-S01**: The settings file holds only display choices, is mode 600 and is written whole through a rename, so no partial file is read.
- **NFR-S02**: No setting value can name a command, a path outside the config folder, a token or an answer.
- **NFR-R01**: A missing, broken or unwritable settings file never stops the app, and the app works with defaults when none exists.
- **NFR-R02**: The app suite gives the same result on macOS and Linux.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty search lists all bots or all six settings, and a search with no match shows `Nothing matches <text>.` with no pick.
- Maximum input: a very long bot name, state detail, time or setting value is cut with the ellipsis at the right edge and does not push the time off the right edge.
- Failure path: a broken JSON file, a wrong type, a missing folder or an unwritable file never stops the app. A broken file reads as defaults. An unwritable file keeps the change for this run and shows one `Could not save settings:` line.
- Override path: a start flag, `NO_COLOR` or `BOTS_NO_MOTION` wins for that start, the row says so and `Enter` or `Space` does not change the file.
- No editor path: with neither `VISUAL` nor `EDITOR`, `Editor` reads `none` and does not change on screen.
- No bot path: with no bot listed the bots list draws no rows and the health list reads `Every bot is fine.` when nothing needs a look.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | Three screens, key routing and one config file in the app crate |
| Risk | 12/25 | Persistence, mouse capture and existing key meanings change |
| Research | 6/20 | The proposals and the current code paths were read |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
