---
title: "Feature Specification: Phase 2: grouped-panel"
description: "The bots column ranks bots but draws no groups, the Activity list repeats a bot once per run, and a tab strip carries the counts. This phase first removes the light theme, then draws one grouped panel with each bot once, a slim header line in place of the strip, and a reverse-video selection where no band can paint."
trigger_phrases:
  - "grouped panel"
  - "phase 2 grouped panel"
  - "grouped bots panel"
  - "bots header line"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: grouped-panel

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 8 |
| **Predecessor** | 001-runtime-reads |
| **Successor** | 003-bot-page-timeline |
| **Handoff Criteria** | No light theme path is left, the panel draws each bot once in its group, the frame-writer guard exists, and the suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The light theme removal first (decision D009), then the left panel, the header line, the selection treatment per colour tier and the frame-writer guard. The tabs still exist and Alt+1..4 still switch them until 005.

**Dependencies**:
- 001-runtime-reads: `bots list --json` and `BoardPayload`

**Deliverables**:
- A grouped panel: Needs you, Failed and Working open; Scheduled, Done and Idle folded
- The header line `bots  ? N need you · ◐ N working · ✗ N failed` in place of the tab strip
- Reverse-video selected name at 16 colours and mono; the band and bold name only in the focused zone
- The light theme removed in full before any new screen work: code, theme switching, frames, tests, pictures and docs
- An old `--theme light` launch line draws dark and prints one notice line
- The `write-frames.sh` guard
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots column ranks bots by attention but draws them as one flat list, and the Activity tab lists one row per run, open item, live run, queued run and cron fire, so one bot shows up several times. The counts live in a tab strip that the one screen no longer has. At 16 colours and with no colour the selected row is marked by a `❯` that the operator rejected, and the needs-you mark is bold too, so selection hides among bold rows.

### Purpose
Every bot appears exactly once on the left, in the group of its most urgent state, under a one-line header that says how many need you, work and failed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -c '^=== ' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/lists.txt
656
$ grep -n 'focus_mark: glyph' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs
160:        focus_mark: glyph("❯", ">"),
$ rg -n -i 'light' .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs .skilled/commands/bots --glob '!**/node_modules/**' --glob '!**/target/**' | rg -v -i 'highlight|flight|slightly|loadLight|LIGHT_VERBS|lightListen|light set|light load' | wc -l
     596
$ find .skilled/skills/system-skilled-bots/assets -iname '*light*' ! -iname '*highlight*'
.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/92-theme-list-light.png
.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/104-chat-rows-light.png
```

Measured on `746da901e5e`, 2026-12-12. The 596 lines are the light theme's whole footprint across the crate, the bots skill and its docs, the CLI and the /bots commands.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove the light theme first, before any other change in this phase, so no later phase builds a light path (decision D009). Item by item:
  - The light sheet and every light override in `src/style`: the light sheet in `sheet.rs`, `ThemeName::Light` and `Polarity::Light` in `look.rs`, the light pick in `style/mod.rs`, the boxed structure kept only for light, and the light branches in the components that draw it.
  - Theme switching: the theme list overlay (`components/theme_list.rs`, `ThemeList`, `theme_choices`), its Alt+T key and `Action::OpenThemes`, the theme fields on the state, and the light value of `--theme` in the crate (`src/lib.rs`) and the CLI (`.skilled/bin/bots.cjs`).
  - Terminal background detection used only to pick light: the background colour query, the colour-scheme reports (mode 2031) and their redraw in `src/terminal.rs`, and the `BOTS_NO_BG_QUERY` switch in `src/main.rs`. A part another feature still reads stays and is listed with its reader in `implementation-summary.md`.
  - Light goldens and light-only tests: light frames in `tests/golden/*.txt` and the gallery, light cases in the crate tests and the runtime vitest suite, and any test that exists only for light.
  - Light pictures: the light frames and theme-list pictures under `assets/screenshots/`, their rows in `index.md` and `contact-sheet.html`.
  - Light passages in docs: `design/DESIGN.md`, `design/mockups.md`, `design/chat-mockups.md`, `design/README.md`, the crate and folder READMEs, `USER-GUIDE.md`, `skilled-bot-status/references/terminal-screen.md`, `assets/architecture-map.html`, the feature catalog, the manual-testing playbook, and the /bots command docs with their runtime mirrors.
- A light request from an old launch line is ignored with a one-line notice: `--theme light` draws dark and prints `the light theme was removed; drawing dark` once on stderr; `--theme system` draws dark with no notice. The crate and the CLI each name the old value once, as a `REMOVED_THEME` constant, so the sweep can tell that path from a leftover.
- Add a guard to `design/write-frames.sh` that refuses to copy over the packet mockups when more than 10 frames changed unless `BOTS_FRAMES_ACCEPT=1` is set, printing the frame names.
- Extend `attention::rank` so its rest bucket splits into Scheduled, Done and Idle, and draw the panel from `BoardPayload` with group headings that fold (`group_heading`), each bot once.
- Replace the tab strip with the header line, keeping the read age and the listener-down flag.
- Draw the selection as the `#2a2726` band plus bold name only in the focused zone, and as a reverse-video name at 16 colours and mono, replacing the `❯` mark.

### Out of Scope
- The bot page on the right - phase 003. Until then the right side keeps the active tab's pane.
- Removing the tabs and their keys - phase 005.
- Stacking under 100 columns - phase 006.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/style/sheet.rs`, `look.rs`, `mod.rs`, `README.md` | Modify | The light sheet and every light override removed |
| `$C/src/components/theme_list.rs`; `$C/src/state/mod.rs`, `$C/src/keys/shell.rs`, `$C/src/update/overlay.rs` and the other files that name `ThemeName` | Delete, Modify | The theme list, Alt+T and the theme state removed |
| `$C/src/lib.rs`, `$C/src/main.rs`, `$C/src/terminal.rs`; `.skilled/bin/bots.cjs` | Modify | `--theme light` ignored with a notice; the background query and colour-scheme reports removed |
| `$C/tests/golden/*.txt`, `$C/tests/*.rs`, `$C/tests/chat/`, `$R/tests/*.vitest.ts` | Modify, Delete | Light frames and light-only tests removed |
| `.skilled/skills/system-skilled-bots/assets/screenshots/` | Delete, Modify | Light pictures and their index rows removed |
| `$C/design/DESIGN.md`, `mockups.md`, `chat-mockups.md`, `$C/tests/design_md.rs`; crate READMEs; the skill's `USER-GUIDE.md`, `skilled-bot-status/references/terminal-screen.md`, `assets/architecture-map.html`, `feature-catalog/terminal-screen/`, `manual-testing-playbook/`; `.skilled/commands/bots/` and its mirrors | Modify, Delete | Light passages removed; the playbook's theme-list page deleted and its index row removed |
| `$C/design/write-frames.sh`, `$C/design/README.md` | Modify | The frame-writer guard and its process note |
| `$C/src/state/attention.rs` | Modify | Six groups: needs you, failed, working, scheduled, done, idle |
| `$C/src/components/sidebar.rs`, `group_heading.rs`; `$C/src/screens/bot_panel.rs` | Modify, Create | The grouped panel with folds and selection by bot id |
| `$C/src/components/header.rs`, `tab_bar.rs` | Modify | The header line replaces the strip; `tab_bar` stops drawing |
| `$C/src/style/sheet.rs`, `$C/src/state/mod.rs`, `$C/src/update/reads.rs`, `$C/src/update/mod.rs` | Modify | The reverse-video tier rule, the focus zone field, the board read and the panel click map |
| `$C/tests/panes/*.rs`, `$C/tests/golden/lists.txt`, `tiers.txt`, `$C/tests/gallery.rs` | Modify | Expectations and re-recorded frames for the panel |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The panel draws each bot exactly once, in the first group that applies of Needs you, Failed, Working, Scheduled, Done, Idle; the first three groups are open and the last three folded, with a count on each heading. |
| REQ-002 | The header line reads `bots` then `? N need you`, `◐ N working` and `✗ N failed`, each segment drawn only when its count is above zero, and no tab strip draws. |
| REQ-003 | Dark only: before any other change in this phase, the light theme is removed in full: the light sheet and its overrides, theme switching, background detection used only to pick light, light frames and light-only tests, light pictures, and every light passage in the bots docs and /bots command docs. A case-insensitive sweep for `light` finds no theme reference (AC-003 names the allowed false positives). |
| REQ-004 | `design/write-frames.sh` refuses to overwrite the packet mockups when more than 10 frames changed, unless `BOTS_FRAMES_ACCEPT=1` is set. |
| REQ-008 | A light request from an old launch line is ignored with a one-line notice: `bots-ui --theme light` and `bots ui --theme light` draw dark and print `the light theme was removed; drawing dark` once on stderr; `--theme system` draws dark with no notice; `dark` and `mono` work as before. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | At truecolor and 256 colours the selected row takes the `#2a2726` band and a bold name only in the focused zone; at 16 colours and mono the selected name draws in reverse video and no `❯` draws. |
| REQ-006 | Selection follows the bot by id when its group changes after a refresh, and a click hit-test reads the same split function the draw uses. |
| REQ-007 | State is never colour alone: needs you is `?` plus orange, failed is `✗` plus red, so a red-green colour-blind reader can tell them apart. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked --test panes -- panel` prints 0 failed with a case where a bot with a failed run and an open question sits only in Needs you.
- **SC-002**: `cargo test --locked --test golden` prints 0 failed, and the light sweep in AC-003 prints nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001's `bots list --json` and `BoardPayload` | Without them the panel must rebuild the reduction in Rust | Phase 002 starts only after 001's handoff row is met. |
| Risk | Removing the light theme deletes a branch that a dark path also reads, such as the background polarity or the boxed structure | Med | Each removal item runs the whole suite before the next; a part a dark path still reads stays and is listed with its reader in `implementation-summary.md`. |
| Risk | An old launch line or shell alias passes `--theme light` | Low | It draws dark with one notice line instead of failing (REQ-008). |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A refresh redraw of the panel at 140x40 with 50 bots stays under 4 ms in `cargo test --release` timing, measured once and recorded.

### Security
- **NFR-S01**: No new data leaves the machine; the panel reads the same local CLI.

### Reliability
- **NFR-R01**: When the board read fails the panel shows its error line and keeps the last good rows, marked stale.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No bots: the first-run body draws in place of the panel.
- Maximum input: 60 bots: the panel scrolls with a scroll marker, folded groups count their bots, and selection stays visible.
- Failure path: A failed board read: the stale caption and the last good rows, no blank panel.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 17/25 | About 900 LOC over about 14 files for the panel, plus the light removal across the crate, pictures and docs; goldens re-recorded |
| Risk | 10/25 | Light removal touches shared style code before the panel work |
| Research | 5/20 | The tier rules are known from the reviews |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None open. The light-theme layout question is answered: the operator dropped the light theme (parent decision D009, 2026-12-12), so this phase removes it first.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
