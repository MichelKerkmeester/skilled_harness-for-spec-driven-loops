---
title: "Feature Specification: Phase 18: design-system-folder"
description: "The terminal app gets a design system folder with the same layout, READMEs and scripts as the one of the Skilled Transcriber."
trigger_phrases:
  - "design system folder"
  - "phase 18 design system folder"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: design-system-folder

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 21 |
| **Predecessor** | 017-component-pages |
| **Successor** | 019-app-folder |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Documents, pictures, scripts and the tests that hold them to the code. No part of the app looks or acts differently.

**Dependencies**:
- Phase 17, whose 35 part pages and 33 pictures move into the new folder
- The folder `app/design-system` of the Skilled Transcriber project, read only, as the example

**Deliverables**:
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/` with the layout of the example
- Three scripts that write the lists and links and check the folder, with their tests
- A README template, a folder rule and five recipes for a change
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

Phase 17 took the first step of the example: a page, a picture and a source link per part, in one flat list. A reader still finds no page of the app, no layers, no guide, no token file and no start page. The lists are written by hand, and GitHub shows no picture on a part page because the picture there is a link.

### Purpose

A person who knows the design system of the Skilled Transcriber finds the same thing in the same place for the bots terminal app.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find .skilled/skills/system-skilled-bots/runtime/bots-tui/design/components -mindepth 1 -maxdepth 1 -type d | wc -l
35
$ find .skilled/skills/system-skilled-bots/runtime/bots-tui/design -name '*.md' | wc -l
40
$ ls .skilled/skills/system-skilled-bots/runtime/bots-tui/design
chat-mockups.md
components
DESIGN.md
mockups.md
README.md
write-frames.sh
$ find "<Transcriber>/app/design-system" -name '*.md' | wc -l
267
$ find "<Transcriber>/app/design-system" -type l | wc -l
384
$ python3 app/design-system/scripts/check-readme-shape.py   (in the Transcriber)
documents 262 with faults 0 issues 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Build `design-system/` beside `design/` with the folders, file names and README forms of the example
- Move the 35 part pages into atoms, molecules and organisms, and add the token files as the fourth layer
- Write a page folder for each of the 13 pages of the app, with its code links and its pictures
- Bring over the scripts that write the lists and links and check the shape of a README
- Hold the folder to the code with the `gallery` and `design_md` tests and CI

### Out of Scope

- A change of any part, colour or key - this phase describes the app as it is
- A logo - the app draws the word `BOTS` in bold and has no artwork
- A change in the Transcriber project - it is read only

### What Each Folder Becomes

| In the Transcriber | In the bots app | Difference |
|---|---|---|
| `README.md`, `START.md`, `DESIGN.md`, `components.json`, `design-system.html` | The same five files | `DESIGN.md` moves from `design/` |
| `components/atoms/` | 9 parts: button-look, highlight, key-fit, rule, schedule-line, scroll-marker, selection-mark, status-mark, too-small | None |
| `components/molecules/` | 12 parts: activity-row, detail-block, empty-state, group-heading, markdown, palette-confirm, pane-frame, panel, status-line, step-row, turn, working-line | None |
| `components/organisms/` | 14 parts: composer, elsewhere-page, first-run, footer-keys, header, health-page, help-panel, palette-panel, permissions-page, question-card, sidebar, slash-list, timeline-event, welcome | None |
| `components/tokens/` | 5 files of `src/style/`: ascii, look, metrics, sheet and theme, which is `mod.rs` | None |
| `pages/<page>/` with `README.md`, topic pages, `code/`, `screenshots/` and `pages.json` | 13 pages: conversation, question, bots-list, live-view, run-detail, command-menu, help, health, settings, permissions, elsewhere, first-run, too-small | Pictures are drawn from test frames, not taken from a window |
| `guides/` with seven guides | Brand, constraints, controls, icons, sizes-and-widths, tokens, visual-language | A terminal has no zoom, so that guide explains widths and the size floor |
| `tokens/` with source links and `tokens.json` | The same, with the inks at truecolour, 256 and 16 colours | None |
| `styles/` with mapping, measured style and licence record | `mapping.md` for the Orca colours and Pi, `provenance.md` for the MIT notices | No measured web style exists for the app |
| `assets/brand/`, `assets/icons/` | The word `BOTS` and the glyph table with its ASCII stand-ins | No logo files and no SVG icons |
| `scripts/` | `component-pages.py`, `component-links.py`, `check-readme-shape.py`, `generate_glyphs.py` and their tests | No script for a logo |

### Other Differences From the Example

- No link to a README stands beside each source file. The README has one place, the new folder.
- `generate_catalogue.py` writes `design-system.html`, and its `--check` compares it. The example writes that file by hand.
- `provenance.md` stands in the place of `veil-provenance.md`, because the notices here cover other projects.
- `activity-row` and `key-fit` hold a copy of the picture of another part. The checks compare the copy, and GitHub shows it.
- No page and no guide has topic pages, because each fits in one document.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/` | Create | The folder described above |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/` | Modify | Keeps only the two frame documents and their script, its `components/` and `DESIGN.md` move |
| `.skilled/skills/system-skilled-bots/assets/screenshots/components/` | Modify | Each picture becomes a link to the real file in the new folder |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery/pages.rs` | Modify | Reads the new folders and compares the pictures of the pages too |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery.rs` | Modify | Names the new folder in its hint |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/design_md.rs` | Modify | Reads `DESIGN.md` and `tokens.json` at their new place |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs` | Modify | Writes the frames of the 13 pages in full colour for the picture script |
| `.skilled/skills/system-skilled-bots/scripts/component_pictures.py` | Modify | Draws the page pictures too |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/design-system/` | Create | Folder rule, README template and recipes |
| `.github/workflows/bots-runtime.yml` | Modify | Runs the three checks |
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Modify | One line leaves this folder to its own shape check |
| `.skilled/skills/sk-doc/scripts/tests/code-folder/` | Modify | The recorded list of folders and README results |
| READMEs of the skill, the app, its tests, `src/components` and `src/style`, `terminal-screen.md`, `claude-code-look.md` and the comment in `sheet.rs` | Modify | Links that lead to the old place |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The new folder has every root file and every folder of the table in section 3, each folder with a README |
| REQ-002 | Each of the 35 parts and 5 token files stands in its layer with a README in the form of the example, a picture where it draws something and a link to its source |
| REQ-003 | Each of the 13 pages has a README in the form of the example, code links and at least one picture of the app of today |
| REQ-004 | A check fails when a part, page, picture, link, state or token differs from the code, or when a README breaks the form |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | READMEs and pictures are real files in the new folder, so GitHub shows each picture |
| REQ-006 | The lists, the source links and the READMEs of `code/` and `screenshots/` are written by a script |
| REQ-007 | `tokens.json`, the tables of `DESIGN.md` and `design-system.html` hold the same values as the style sheet |
| REQ-008 | Every claim on a page is read against the code by someone who did not write it |
| REQ-009 | Nothing in the repository outside `specs/` leads to the old place of a moved file |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `component-pages.py --check` and `check-readme-shape.py` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts` both print `issues 0` and exit 0.
- **SC-002**: `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` ends with no failed test.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The example's script reads Swift, so its largest part does not fit Rust | High | Keep its commands, block names and output, and write a small Rust reader for functions, roles and callers |
| Risk | A README says something the code does not do | Med | Generated tables where the code holds the fact, and a second reader for the rest |
| Risk | Pictures of pages fall behind the code | Med | Each picture carries a sum of its frames, as in phase 17 |
| Risk | A list of folders in the sk-doc tests turns red | Low | Refresh it with its own command in the same commit |
| Dependency | Pillow for drawing | Low | Only needed to draw, not to check |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The folder checks need no build of the app and no network.
- **NFR-S01**: Pictures come from invented test data and hold no name, path or secret of a real bot.
- **NFR-R01**: The checks give the same result on macOS and Linux.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `activity-row` and `key-fit` draw nothing by themselves, so they show the picture of the part that uses them
- Maximum input: the conversation has 13 recorded states, so its README shows the main one and `screenshots/README.md` shows all
- Failure path: a folder that belongs to no part or page fails the check, so a removed part leaves nothing behind
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 20/25 | About 150 files, nearly all documents, pictures and links |
| Risk | 6/25 | No behaviour of the app changes, tests and CI paths do |
| Research | 6/20 | The example is read, its script needs a Rust reader |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator approved the build on 2026-12-27.
<!-- /ANCHOR:questions -->
