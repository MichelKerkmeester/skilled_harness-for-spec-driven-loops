---
title: "Feature Specification: Phase 5: remove-tabs-keymap"
description: "The tab type, three list screens and their key rows still exist beside the new panel and page, so the screen carries two models of the same bots. This phase deletes the tabs and dead screens, installs the one-screen keymap (Tab focus, Alt+N, Ctrl+P everywhere and `/` from the panel and page) and gives the orphaned features homes in help and the palette."
trigger_phrases:
  - "remove tabs keymap"
  - "phase 5 remove tabs keymap"
  - "remove bots tabs"
  - "one screen keymap"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Phase 5: remove-tabs-keymap

<!-- SPECKIT_LEVEL: 3 -->


---

## EXECUTIVE SUMMARY

The tabbed screen and the one screen now live side by side: 691 `Tab::` references, the Activity, Inbox and Routines screens and about 70 key rows describe a model the operator replaced. This phase deletes them, adds the Panel, Page, Composer and Card contexts with Tab and Shift+Tab to move focus, opens the palette with Ctrl+P everywhere and with `/` from the panel and the page, and gives multi-bot asks, the answered history, health and settings a home in the palette. The proof is `rg -c 'Tab::'` printing 0 across the crate with every suite green.

**Key Decisions**: delete the tabs last, after the new view is complete (ADR-001); Ctrl+P everywhere and `/` from the panel and page open the palette, and digits pick answers (ADR-002, amended by parent D010)

**Critical Dependencies**: 004-inline-answer, because the card must answer before the Inbox tab and docked panel can go

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P0 |
| **Status** | In Progress |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 8 |
| **Predecessor** | 004-inline-answer |
| **Successor** | 006-narrow-layout |
| **Handoff Criteria** | `rg -c 'Tab::'` prints 0 across `$C/src` and `$C/tests`, the key table regenerates, and every suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: Deleting the tabbed model and installing the one-screen keymap and palette homes. Layout under 100 columns stays as 002 to 004 left it until 006.

**Dependencies**:
- 002, 003 and 004 landed: the panel, the page and the inline card are complete

**Deliverables**:
- No `Tab` type, no tab strip, no Activity, Inbox or Routines screen, no `detail_block`, `picker_row`, `inbox_row` or docked `overlay_panel` drawing
- Contexts Panel, Page, Composer, Card; `Key::Tab` with Tab and Shift+Tab toggling focus
- Ctrl+P opens the palette everywhere and `/` opens it from the panel and page; no Ctrl+K palette; digits pick answers; one Esc ladder
- Palette homes: `ask @a @b <text>`, `answered today`, `is:answered` and `is:needs` panel filters, `conversations`, health and settings overlays
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After 004 the panel, page and card do every job the tabs did, but the tabbed model is still compiled in: `Tab::` appears 691 times across the crate and its tests, the key table holds 197 rows with tab, cycle and inbox duplicates, and the event loop has no Tab key, so focus cannot move between the panel and the page. Features that only the tabs reached (the answered list, multi-bot asks in chat, the bot picker, the health page) would be lost with them unless they get a new home.

### Purpose
One model of the screen: the panel and the page, moved between with Tab, with every orphaned feature reachable from the palette or help.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -rn 'Tab::' .skilled/skills/system-skilled-bots/runtime/bots-tui/src .skilled/skills/system-skilled-bots/runtime/bots-tui/tests | wc -l
     691
$ grep -c . .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/keys.txt
197
$ grep -n 'KeyCode::Tab' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs; echo "exit=$?"
exit=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete `ids::Tab`, `active_tab`, `tab_bar`, `screens/activity.rs`, `inbox.rs`, `routines.rs`, `body.rs`, `detail_block`, `picker_row`, `inbox_row`, the docked `overlay_panel` drawing, `keys/lists.rs`, `DrillOrigin`, `RowFilters` and `state/rows.rs`.
- Add the Panel, Page, Composer and Card contexts in `state/context.rs`, and `Key::Tab` with an `event.rs` mapping that leaves paste-burst detection intact.
- Install the keymap: Tab and Shift+Tab toggle focus, Alt+N next waiting, Alt+J and Alt+K step bots, Ctrl+P opens the palette everywhere, `/` opens it while the panel or page has focus and types a slash in the message box and any other text field, no Ctrl+K palette, digits pick answers, one Esc ladder, and a real Enter on every row kind.
- Give the orphaned features homes: palette `ask @a @b <text>`, `answered today`, `conversations`; panel filters `is:answered` and `is:needs`; health and settings as palette overlays; the footer and help follow the focused zone.
- Rewrite, not delete, the tests that pin edge cases of the removed screens, and regenerate the key table and help.

### Out of Scope
- The stacked layout under 100 columns - phase 006.
- CLI verbs and the four /bots:* commands - phase 007.
- Docs and pictures - phase 008.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/ids.rs`, `$C/src/state/mod.rs`, `$C/src/state/rows.rs` | Modify, Delete | No `Tab`, `DrillOrigin`, `RowFilters`; `focus_zone` stays |
| `$C/src/screens/activity.rs`, `inbox.rs`, `routines.rs`, `body.rs` | Delete | The three list screens and the tab body |
| `$C/src/components/tab_bar.rs`, `detail_block.rs`, `picker_row.rs`, `inbox_row.rs`, `overlay_panel.rs` | Delete | Parts no screen draws any more |
| `$C/src/keys/lists.rs`, `shell.rs`, `chat.rs`, `overlay.rs`, `mod.rs`; `$C/src/event.rs` | Delete, Modify | New contexts, `Key::Tab`, Ctrl+P and `/` palette rows, the Esc ladder |
| `$C/src/state/context.rs`, `palette.rs`, `help.rs`; `$C/src/update/shell.rs`, `lists.rs`, `mod.rs` | Modify | Contexts, palette homes, panel filters, click routing |
| `$C/tests/render_keys.rs`, `panes/*.rs`, `pty_smoke.rs`, `end_to_end.rs`, `architecture.rs`, `gallery.rs`, `golden/*.txt` | Modify | Rewritten for the one screen |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `rg -c 'Tab::'` over `$C/src` and `$C/tests` prints nothing, and the deleted files no longer exist. |
| REQ-002 | Tab and Shift+Tab toggle focus between the panel and the page, mapped in `event.rs` without breaking paste-burst detection. |
| REQ-003 | Ctrl+P opens the palette in every context, the composer included. `/` opens it while the panel or the page has focus, and types a slash in the composer and any other field that takes text. Ctrl+K opens no palette and keeps deleting to the end of the line while typing (parent D010, amending D005). |
| REQ-004 | Every feature only a removed tab reached has a home: the answered history (`is:answered`, `answered today`), multi-bot asks (`ask @a @b <text>`), the conversation list (`conversations`), health and settings (palette overlays). |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | Digits pick answers on a card and never switch anything else; Alt+1..4, `[` and `]` are gone from the key table. |
| REQ-006 | Esc undoes the nearest thing in one order: typing, an armed card, a filter, focus back to the panel; it never quits. |
| REQ-007 | The footer and help name the keys of the focused zone, and every row kind's Enter does something the footer names. |
| REQ-008 | Edge-case tests of removed screens (clip, sanitize, budget, states, size breakpoints) are rewritten against the panel and page, not deleted. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `rg -c 'Tab::' $C/src $C/tests` prints nothing.
- **SC-002**: `cargo test --locked --no-fail-fast` reports 0 failed and the regenerated key table holds no Alt+digit row.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 004's inline card | Removing the Inbox tab first would leave no way to answer | 005 starts only after 004's handoff row is met. |
| Risk | Coverage lost when tests of removed screens are deleted | High | REQ-008: each removed test is mapped to a rewritten one or named as covered elsewhere in the summary. |
<!-- /ANCHOR:risks -->

---

## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A cold start draws the first frame no slower than the baseline's, measured with the PTY smoke timing before and after.

### Security
- **NFR-S01**: The palette's `ask @a @b` sends one chat message per named bot through the same send path; no new write path.

### Reliability
- **NFR-R01**: Removing contexts leaves no key that reaches a deleted handler: the key table test fails on an orphan row.

---

## 8. EDGE CASES

- Empty input: No bots: the first-run body; Tab does nothing and the footer says so.
- Maximum input: Every group folded and 60 bots: Tab still lands on the page of the selected bot.
- Failure path: A palette command naming an unknown bot: it refuses inline and sends nothing.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 24/25 | About 6,500 LOC removed and 1,000 added over about 60 files |
| Risk | 16/25 | 691 references, the largest test diff |
| Research | 6/20 | The keymap is drawn in the reviews |
| Multi-Agent | 5/15 | One builder, serial |
| Coordination | 8/15 | Depends on 002 to 004 |
| **Total** | **59/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | Coverage lost with deleted tests | H | M | REQ-008 mapping table in the summary |
| R-002 | Tab key breaks paste detection (`paste_burst.rs:46` sees `KeyCode::Tab`) | M | M | A paste test with a tab character in the burst |
| R-003 | A light path returns with the deleted tab code | L | L | 002's light sweep (AC-003) prints nothing |

---

## 11. USER STORIES

### US-001: Move between bots and the page without Alt (Priority: P0)

**As an** operator on macOS Terminal, **I want** Tab to move between the bots and the page, **so that** I do not depend on Option sending Meta.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Find what the tabs used to show (Priority: P1)

**As an** operator, **I want** the answered history, multi-bot asks and health from the palette, **so that** nothing I used before is gone.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- None. Decision 5 as amended by D010 (2026-12-12) settles the palette keys; decision 8 settles the homes.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
