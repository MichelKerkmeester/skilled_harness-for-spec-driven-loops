---
title: "Feature Specification: Close the four mockup gaps the review redesign left open"
description: "The redesigned bots screen still starts its right pane one row high, draws no WRITE chip in the composer, marks a stale working tab Done, and its design note and user guide describe a run detail row that is gone."
trigger_phrases:
  - "mockup gap followups"
  - "right pane divider row"
  - "composer write chip"
  - "stale open tab mark"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Close the four mockup gaps the review redesign left open

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-20 |
| **Branch** | `worktrees/785-bots-tui-review-redesign` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The review redesign in `013-review-redesign-build` closed with four gaps it named and left for a follow-up. The right pane starts on the divider row, so its first line takes the place of the divider's right half and every page line sits one row higher than the mockups. The composer row opens on a bare `❯` where the mockups show `WRITE  <bot> ❯`. A bot whose run is still going shows the previous run's Done mark on its open tab once the Activity read is more than 30 seconds old. The crate's design note and the user guide still describe a `since approval` row the diagnosis-first run detail sheet no longer draws.

### Purpose
The screen matches the mockups on those rows, a running bot never reads as done, and the docs describe the screen that ships.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ awk '/^=== Mockup 1/{f=1;n=0} f{n++; if(n>=3&&n<=5 || n==26) printf "row %d: %s\n", n-1, $0} /^style/{f=0}' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt
row 2: ────────────────────────────────────────────────────────────────────────────────────────────────────
row 3:  BOTS  4                      │  ✓ archive ×    hello ×   digest ×
row 4:  ─────────────────────────────┼ Schedule   Weekdays 09:00 UTC   Next Mon 09:00      e Edit  p Pause
row 25:                               │ ───────────────────────────────────────────────────────────────────

$ git grep -n "since approval" -- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md .skilled/skills/system-skilled-bots/USER-GUIDE.md
.skilled/skills/system-skilled-bots/USER-GUIDE.md:177 (the overview success line, still drawn)
.skilled/skills/system-skilled-bots/USER-GUIDE.md:1281 (the run detail sheet's since approval line, no longer drawn)
.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:130 (the run detail sheet's since approval row, no longer drawn)
```
The mockup frames put row 4 as one rule across both panes with a `┼` junction, the schedule line on row 5, and the composer row as `WRITE  archive ❯ Summarize the canary results when ready.`
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Carry the divider row across the right pane on a titled frame, so the page starts one row lower and the left rule starts at the body's first column.
- Open the composer's first row on a `WRITE  <bot>` chip in front of the prompt where the width holds it.
- Keep a working row from a stale Activity read while its run is newer than the last run the status payload records.
- Rewrite the run detail lines in `DESIGN.md` and `USER-GUIDE.md` to describe the diagnosis-first sheet, and record every golden, frame document and screenshot those changes move.

### Out of Scope
- The outer border and the two-column offsets the four mockup frames draw - the app has no outer border by design, and 013 lists those rows as accepted.
- Run event wording and the `PgUp  N earlier` count - they come from fixture data and the run log, not from layout.
- The `▾` caret before an open Done heading - it marks an openable group and is the app's documented fold glyph.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | Modify | The titled frame's divider row runs across the right pane |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | The page geometry starts under the divider row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Modify | The composer's first row opens on the `WRITE  <bot>` chip |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs` | Modify | A stale working row stands while its run is unfinished |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/*.txt` | Modify | Rerecorded goldens |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modify | Composer and run detail lines |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Run detail line |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/` | Modify | Retaken pictures, contact sheet and index |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On the recorded `Mockup 1 Main screen` frame, row 4 is one rule from column 0 across both panes with a `┼` at the divider column, and the schedule line stands on row 5. |
| REQ-002 | A bot whose stale Activity read holds a working row with a run id newer than the status payload's last run groups as Working, and a test proves it; the same row with an equal or older run id still drops after 30 seconds. |
| REQ-003 | The whole crate gate passes: fmt, clippy with warnings denied and every test target, with no fewer tests than the 1,238 before the change. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | On the recorded `Mockup 1 Main screen` frame, the composer row reads `WRITE  archive ❯` in front of its words. |
| REQ-005 | `DESIGN.md` and `USER-GUIDE.md` describe the diagnosis-first run detail sheet and the composer chip, and neither names a run detail `since approval` row. |
| REQ-006 | Every published terminal screen picture is retaken after the last crate commit, and the retake verify reports 0 older files. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --test golden golden_mockups` passes on frames whose rows 4, 5 and 26 read as REQ-001 and REQ-004 state.
- **SC-002**: `crate-gate.sh` prints `passed N failed 0` with N at least 1,238 and exits 0.
- **SC-003**: `014/scratch/verify/retake.sh` reports 0 published files older than the last crate commit.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The capture harness in `005/019/008-docs-and-pictures/scratch/capture/` | Without it the pictures cannot be retaken | It ran clean for the 013 retake; rerun the same `capture.sh` sets |
| Risk | The divider row costs the page one row, which can push a card or composer off a short frame | Med | The divider row draws only on a titled frame of 24 rows or more; the short-frame goldens must stay unchanged |
| Risk | A stale working row could keep a dead run reading Working forever | Med | It stands only while its run id is newer than the status payload's last run, which the status read advances when the run ends |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a stale working row with no run id never stands, so an older payload keeps today's 30-second rule.
- Maximum input: a bot name wider than the composer leaves the chip out rather than cut the prompt.
- Failure path: a frame under 24 rows keeps the title on the rule and draws no separate divider row, so its goldens do not move.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Four source files plus goldens, two docs and the screenshot set |
| Risk | 8/25 | Layout change across every titled frame, no data or API change |
| Research | 4/20 | Causes already located |
| **Total** | **22/70** | **Level 2** |

The level helper printed Level 1 for this size. The packet keeps Level 2 so its acceptance criteria close it the way its siblings 013 and 014 close.
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator asked for every open item to be fixed on 2026-12-20 and chose this folder.
<!-- /ANCHOR:questions -->

---
