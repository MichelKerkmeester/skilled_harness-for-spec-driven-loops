---
title: "Feature Specification: Phase 6: narrow-layout"
description: "Under 100 columns the screen hides the bots column today, so on an 80x24 terminal the operator loses the list. This phase stacks the panel above the page under 100 columns, with height rules that keep at least 8 panel rows and a usable page."
trigger_phrases:
  - "narrow layout"
  - "phase 6 narrow layout"
  - "narrow stacked layout"
  - "bots height rules"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: narrow-layout

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 8 |
| **Predecessor** | 005-remove-tabs-keymap |
| **Successor** | 007-cli-commands |
| **Handoff Criteria** | The stacked layout draws at every size from 24x8 up, the geometry tests are rewritten at the new breakpoint, and the suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The split between panel and page by width and height, and its click map. No new content.

**Dependencies**:
- 005: one screen with Panel and Page focus

**Deliverables**:
- Side by side from 100 columns; stacked under 100
- At least 8 panel rows when stacked; Enter on a bot gives the page most of the height; Esc brings the list back
- Click hit-tests from the same split
- Geometry tests rewritten at 99 and 100 columns
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Below `RULED_SIDEBAR_FROM` (100 columns) the bots column is hidden, so an 80x24 terminal shows only the page and the operator cannot see which bots need them. The approved mockups stack the list above the page at 80x24 and 60x30, and no height rule says how the two share rows.

### Purpose
On a narrow terminal the operator sees the grouped list above the page and can give either most of the height.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -n 'pub const RULED_SIDEBAR_FROM\|pub const MIN_COLS\|pub const MIN_ROWS' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
12:pub const MIN_COLS: u16 = 24;
15:pub const MIN_ROWS: u16 = 8;
36:pub const RULED_SIDEBAR_FROM: u16 = 100;
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a stacked mode to `layout/frame.rs` `split_body` under 100 columns: panel on top, a rule, the page below.
- Set the height rules: the panel keeps at least 8 rows with quiet groups folded; Enter on a bot gives the page all but 3 panel rows; Esc returns the list.
- Route clicks through the same split function the draw uses.
- Rewrite the column and budget tests at 99 and 100 columns and re-record the tiers and the size sweep.

### Out of Scope
- New content in the panel or page.
- The too-small screen: 24x8 stays the minimum and draws as today.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/layout/frame.rs`, `$C/src/style/metrics.rs` | Modify | The stacked split and its row constants |
| `$C/src/screens/mod.rs`, `$C/src/screens/bot_panel.rs` | Modify | Draw in either arrangement |
| `$C/src/update/mod.rs`, `$C/src/state/mod.rs` | Modify | Click hit-tests from the split; the page-expanded flag |
| `$C/tests/panes/column.rs`, `budget.rs`, `wide.rs`, `$C/tests/pty_smoke.rs` | Modify | Breakpoint and height cases |
| `$C/tests/golden/tiers.txt`, `lists.txt` | Modify | Re-recorded stacked frames and size sweep |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | From 100 columns the panel and page sit side by side; at 99 columns and below they stack, panel on top. |
| REQ-002 | Stacked, the panel keeps at least 8 rows whenever the terminal has 20 rows or more, and the page keeps at least the composer plus 5 timeline rows. |
| REQ-003 | Enter on a bot in the stacked panel gives the page all but 3 panel rows; Esc gives the list its rows back; Tab moves focus between the two. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Clicks land on the item drawn under the pointer in both arrangements, using the draw's own split. |
| REQ-005 | The column tests that pinned the old breakpoints are rewritten at 99 and 100 columns, not deleted. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked --test panes -- column budget` prints 0 failed.
- **SC-002**: `cargo test --locked --test golden` prints 0 failed after the size sweep re-record.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 005's Panel and Page focus | Tab cannot move between stacked parts | 006 starts after 005's handoff row. |
| Risk | The compact column changes with the shared split | Med | The size sweep and the column tests; the light theme is gone since 002, so only dark frames move. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A resize redraws in one frame with no extra read.

### Security
- **NFR-S01**: N/A: layout only, no data path changes.

### Reliability
- **NFR-R01**: Every size from 24x8 to 200x60 draws without a panic, checked by the size sweep.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: 24x8: the too-small screen as today.
- Maximum input: 200x60: side by side, panel width capped at 40 columns.
- Failure path: A resize from 120 to 80 columns while the page is expanded: the page stays expanded and the selection stays.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 600 LOC over about 14 files |
| Risk | 6/25 | Shared split with the compact column |
| Research | 4/20 | Mockups give the arrangement |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
