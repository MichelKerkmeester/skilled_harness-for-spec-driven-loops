---
title: "Feature Specification: Phase 3: bot-page-timeline"
description: "The right side shows whichever tab is active, so one bot's messages, runs, schedule and questions sit on four tabs. This phase draws the selected bot's page as one timeline: schedule line on top, messages, replies, run events and read-only question cards, composer at the bottom."
trigger_phrases:
  - "bot page timeline"
  - "phase 3 bot page timeline"
  - "one bot timeline page"
  - "bot schedule line"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: bot-page-timeline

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
| **Phase** | 3 of 8 |
| **Predecessor** | 002-grouped-panel |
| **Successor** | 004-inline-answer |
| **Handoff Criteria** | The page draws one timeline from `bots show`, the composer sends as before, and the suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The right-side page for the selected bot, drawn on the Chat tab's place. Answering stays where it is until 004.

**Dependencies**:
- 001: `bots show --json` and `TimelinePayload`
- 002: the panel that selects the bot

**Deliverables**:
- A schedule line at the top of the page
- One timeline, newest at the bottom: your messages, bot replies, run events, open questions as read-only cards
- The composer at the bottom, unchanged
- Separate inks for the selection band and the operator's turn band
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot's messages live on the Chat tab, its runs on Activity, its schedule on Routines and its questions on Inbox, so reading what one bot did means visiting four tabs. Routines are read only when the Routines tab is open (`update/reads.rs:55`). The operator's own turn and the selected row both use a band, so a turn on the selection ink would read as selected.

### Purpose
The selected bot's page tells its whole story in one timeline, with the schedule on top and the composer at the bottom.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -c '^=== ' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt
141
$ grep -n 'Tab::Routines =>' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs
55:            Tab::Routines => {
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read `bots show <bot> --json` for the shown bot on selection and on each refresh, and store `TimelinePayload` per bot.
- Rework `chat.rs` into `screens/bot_page.rs`: schedule line, day separators, turns, run events and read-only question cards, newest at the bottom.
- Add `components/schedule_line.rs` (from `routine_row`), `timeline_event.rs` (from `activity_row` plus the salvaged run-reason text of `detail_block`) and a read-only `question_card.rs`.
- Split the shared band ink into a selection band and a turn band, so the operator's turn never reads as selected.
- Give a failed run entry its actions as text on the entry: `r retry` and `a ask why`.

### Out of Scope
- Arming and sending answers from the card - phase 004.
- Deleting the tabs and the bot picker - phase 005.
- Sub-tabs on the page: decision 2 rejects them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/screens/bot_page.rs` (from `chat.rs`) | Create, Modify | The page: schedule line, timeline window, composer |
| `$C/src/state/timeline.rs` | Create | Timeline window, scroll and stale marking per source |
| `$C/src/components/schedule_line.rs`, `timeline_event.rs`, `question_card.rs` | Create | The three new parts, read-only card |
| `$C/src/components/routine_row.rs`, `activity_row.rs`, `detail_block.rs` | Modify | Salvaged into the new parts; removal waits for 005 |
| `$C/src/style/sheet.rs` | Modify | `row_band` and `turn_band` inks; the timeline glyphs with ASCII stand-ins |
| `$C/src/update/reads.rs` | Modify | `show` read for the shown bot |
| `$C/tests/chat.rs`, `$C/tests/chat/*.rs`, `$C/tests/golden/chat.txt`, `$C/tests/gallery.rs` | Modify | Page expectations and re-recorded frames |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The page draws the selected bot's schedule line first, then one timeline ordered oldest to newest with the newest entry just above the composer, holding turns, replies, run events and open questions. |
| REQ-002 | An open question draws once as a read-only card with its kind, question, options and expiry, whether it came from a chat or a run. |
| REQ-003 | The composer sends to the shown bot exactly as today: every chat send, queue and failure test in `tests/chat` passes. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The selection band and the operator's turn band are separate inks, and a test fails if they are made equal. |
| REQ-005 | A failed source marks the page instead of blanking it: a failed transcript shows the error body, a failed run read shows a muted `runs unavailable` line. |
| REQ-006 | Every new glyph lives in the sheet with an ASCII stand-in, and goldens draw the static working glyph. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked --test chat` prints 0 failed.
- **SC-002**: `cargo test --locked --test golden -- golden_chat` prints 0 failed after the eye review.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001's `show` read | No single source for the page | 003 starts after 001's handoff row is met. |
| Risk | Clock skew between `at` strings of different sources orders entries wrongly | Med | Sort on parsed UTC times with the source order as a tie-break, pinned by a case with equal times. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Switching the shown bot draws the cached page in the same frame and the fresh `show` read lands without blocking input.

### Security
- **NFR-S01**: Text from bots and transcripts goes through the existing sanitizer before drawing.

### Reliability
- **NFR-R01**: A slow or failed `show` keeps the last good page, marked stale in the page title.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A bot with no events: the welcome body plus the schedule line.
- Maximum input: A timeline longer than the page: the window starts at the newest entry and PgUp scrolls back, with a scroll marker.
- Failure path: A failed `show` read: the error body when no rows were ever read, else the stale mark.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | About 1,100 LOC over about 14 files; chat goldens re-recorded |
| Risk | 9/25 | Chat send paths must not change |
| Research | 5/20 | Ordering and dedup come from 001 |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The timeline depth follows 001's measured snapshot depth.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
