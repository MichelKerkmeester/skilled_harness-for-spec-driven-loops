---
title: "Feature Specification: Phase 2: grouped-panel"
description: "The bots column ranks bots but draws no groups, the Activity list repeats a bot once per run, and a tab strip carries the counts. This phase draws one grouped panel with each bot once, a slim header line in place of the strip, and a reverse-video selection where no band can paint."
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
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 8 |
| **Predecessor** | 001-runtime-reads |
| **Successor** | 003-bot-page-timeline |
| **Handoff Criteria** | The panel draws each bot once in its group, the light frame snapshot and the frame-writer guard exist, and the suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The left panel, the header line, the selection treatment per colour tier and the two safeguards. The tabs still exist and Alt+1..4 still switch them until 005.

**Dependencies**:
- 001-runtime-reads: `bots list --json` and `BoardPayload`

**Deliverables**:
- A grouped panel: Needs you, Failed and Working open; Scheduled, Done and Idle folded
- The header line `bots  ? N need you · ◐ N working · ✗ N failed` in place of the tab strip
- Reverse-video selected name at 16 colours and mono; the band and bold name only in the focused zone
- `tests/golden/light.txt` recorded from main and the `write-frames.sh` guard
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
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Record full light-sheet frames from main at 80x24, 104x30 and 140x40 into `tests/golden/light.txt` before any change, read by `golden.rs`.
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
| `$C/tests/golden/light.txt`, `$C/tests/golden.rs` | Create, Modify | The light frame snapshot from main and its test |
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
| REQ-003 | Light frames: `tests/golden/light.txt` is recorded from main before any change, and every light frame this phase changes is listed with its reason in `implementation-summary.md`, with the light inks unchanged. |
| REQ-004 | `design/write-frames.sh` refuses to overwrite the packet mockups when more than 10 frames changed, unless `BOTS_FRAMES_ACCEPT=1` is set. |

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
- **SC-002**: `cargo test --locked --test golden` prints 0 failed, `golden_light` included.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001's `bots list --json` and `BoardPayload` | Without them the panel must rebuild the reduction in Rust | Phase 002 starts only after 001's handoff row is met. |
| Risk | The light sheet's boxed compact column changes with the shared layout | High | The light snapshot catches any change; each changed light frame is listed with its reason, and inks must not move. |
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
| Scope | 14/25 | About 900 LOC over about 14 files, goldens re-recorded |
| Risk | 10/25 | Shared layout with the light sheet |
| Research | 5/20 | The tier rules are known from the reviews |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does the one-screen layout apply to the light theme too? Default taken: yes for layout, never for inks or the boxed structure; the parent spec records this as an open question for the operator.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
