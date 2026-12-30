---
title: "Acceptance Criteria: Phase 1: conversation-and-start"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "conversation and start acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start"
    last_updated_at: "2026-12-30T01:00:00Z"
    last_updated_by: "deepseek"
    recent_action: "Authored the acceptance criteria for phase 1"
    next_safe_action: "Meet the open criteria by building the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e07eca7-2fef-4ba0-87bb-d1c2af08826c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: conversation-and-start

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-conversation-and-start
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the done screen at 120 and 80, When it is drawn from the fixture, Then no run row or left clock stands, the diff ends on line 12, the reply bullets are `◉` in accent and one quiet closing line `✻ Turn took 21s (8 steps · 22:42)` follows the reply | Seen in the frames `done-120.txt` and `done-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/golden/chat.txt`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-002 | REQ-002 | Given the command screen at 120 and 80, When it is drawn, Then the finished turn closes with `✻ Turn took 1m (5 steps · 22:27)`, its Read, Edit and Run rows stand and the working line shows tokens out and drops the step count at 80 | Seen in the frames `command-120.txt` and `command-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/chat/working_line.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-003 | REQ-003 | Given the queued screen at 120 and 80, When it is drawn, Then `Queued: <line>` and `↳ Sends when this reply is in · Alt+Up takes it back` stand above the working line, the working line counts 4 steps with tokens out and the footer shows no tokens or cost before a first run ends | Seen in the frames `queued-120.txt` and `queued-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/chat/queued.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-004 | REQ-004 | Given the failed screen at 120 and 80, When it is drawn, Then the red closing line reads `✻ Turn failed after 21s` with the dim `(8 steps · 22:42) · /ask why for the reason`, the input box stays empty and the lint error names a file outside the diff | Seen in the frames `failed-120.txt` and `failed-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/chat.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-005 | REQ-005 | Given the group screen at 120 and 80, When it is drawn, Then the failed call stays in the group line as `· 1 failed`, the Edit and green Run stand as rows under it, the closing line counts 9 steps and at 80 the group line drops the Ctrl+O hint and last blank row | Seen in the frames `group-120.txt` and `group-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/chat/quiet.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-006 | REQ-006 | Given the group-open screen at 120 and 80, When it is drawn, Then the failed test run, the Edit, the passing run and the answer stand in order, the second search finds `discount.active` at line 8 and the 80 frame shows `▸ N lines above` under each run and `↓ 15 lines below · PgDn` | Seen in the frames `group-open-120.txt` and `group-open-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/chat/transcript.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-007 | REQ-007 | Given the run screen at 120 and 80, When it is drawn, Then no page header or key legend bar stands, the red closing line reads `✻ Run failed after 4m 12s` with the dim `(24 Nov 21:50 · 2 of 3 runs done since approval)`, the run id line and the plain word rows stand and the dim hint line names `/ask why`, `Ctrl+T` and `Esc` | Seen in the frames `run-120.txt` and `run-80.txt` in `../004-picture-check-and-docs/scratch/frames-001` and `tests/panes/timeline.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-008 | REQ-008 | Given the start screen at 120 and 80 with 0, 1 and many bots, When it is drawn, Then the bare `bots` header and five key rows stand for 1 and many bots, the `/bots` row counts the bots, the dim notice has no mark and with 0 bots the first-run page stands | Seen in the six `start` frames in `../004-picture-check-and-docs/scratch/frames-001` and `tests/panes/first_run.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-009 | REQ-009 | Given any screen in this phase, When it is drawn, Then marks stand in column 1, text stands in column 3, one blank row parts blocks, no run row or left clock stands and the closing line, two footer rows and two accent rules round the input draw and the model `x/deepseek-v4.1-flash#high` reads `deepseek-v4.1-flash · high` while an id without a suffix reads as its name alone | Seen in `tests/chat.rs`, `tests/golden.rs` and the `model-no-effort` frames. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-010 | REQ-010 | Given a run with a missing step count, a missing clock, no length, a running state or an operator stop, When its closing line is drawn, Then the missing items drop with their separators, no brackets draw when both drop, `ended` stands when the length is missing, no line draws while running and a stop draws quiet with no `/ask why` hint | Seen in the eight `closing` frames and `tests/chat.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-011 | REQ-011 | Given a failed command whose output holds cross marks and a `failed` count, When it is drawn, Then a line opening on `✗` or `×` turns red in full, only the `<n> failed` phrase turns red on a summary line, `0 failed` stays dim and every other output line stays plain or dim | Seen in `tests/chat/quiet.rs` and `tests/live.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-012 | REQ-012 | Given the phase diff, When the screens and the safety rules are checked, Then no invented fact draws, yellow stands only on waiting, no side panel draws and no question or permission check changes | Seen in `tests/chat/quiet.rs`, and the diff touches neither `src/state/card.rs` nor `src/update/permissions.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-013 | REQ-013 | Given the working line at 120 and 80, When it is drawn, Then it shows the star, the work name, elapsed time, tokens out and step count at 120 and drops the step count at 80 | Seen in `tests/chat/working_line.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-014 | REQ-014 | Given a queued line, When the working line counts steps, Then the queued block is two rows above and adds no step, so one thought, two reads and one command count 4 steps | Seen in `tests/chat/queued.rs` and `tests/chat/working_line.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-015 | REQ-015 | Given a group line with a failed call, When it is drawn, Then the dot takes failed ink, the failed count takes error ink, a denied call reads `· 1 denied`, an ended call reads `· 1 stopped`, Edit and Run keep their own rows and the failed count stays whole while it fits | Seen in `tests/chat/quiet.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-016 | REQ-016 | Given the page, the bots panel, a card or the run detail, When Ctrl+T, Ctrl+O, Alt+Up, Esc or a mouse click lands, Then the steps view opens, output toggles, the queued line comes back, Esc goes back and the group, working line and queued line clicks act as named | Seen in `tests/live.rs`, `tests/full_page.rs` and `tests/chat/queued.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-017 | REQ-017 | Given each of the eight screens at 80 by 24, When it is drawn, Then every row fits 80 columns, no word is cut in the middle, no needed key hint is lost, the working line drops the step count and long output folds under `▸ N lines above` with `↓ N lines below · PgDn` | Seen in `tests/golden.rs`, `tests/panes/timeline.rs` and the fifteen frames at 80 columns. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |
| AC-018 | REQ-018 | Given the eight screens under mono and ASCII, When they are drawn, Then mono keeps the same symbols as colour, every new glyph uses its ASCII stand-in and no screen needs colour to name failed, stopped, done or waiting | Seen in the mono and ASCII checks of `tests/golden.rs`, and `tests/chat.rs`. The whole suite passed: 2083 passed, 0 failed | Met | - | bcd4eb14382 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All 18 rows are Met. The approved picture of the open group at 80 columns said 13 lines below, but it names 8 lines and draws 7, so AC-006 carries the count the app gives, which is 15.
<!-- /ANCHOR:closure -->
