---
title: "Acceptance Criteria: Phase 5: live-view-screen"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "live view screen acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/005-live-view-screen"
    last_updated_at: "2026-12-22T14:06:36Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Build the phase from T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-live-view-screen"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: live-view-screen

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/005-live-view-screen`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

The `cargo` commands run with `--locked` and the crate's `--manifest-path`, as `tasks.md` says. One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bot is shown, once with the panel, once with the page and once with a half-typed message holding the keys, When `Ctrl+T` is pressed, or `live` runs from the menu, and then `Esc`, `Ctrl+T` or `Ctrl+C`, Then the view opens and closes, and the draft, caret, chat position and zone are unchanged | `cargo test --test live open_and_close` and `--lib palette` | Unmet | - | - |
| AC-002 | REQ-002 | Given the sample run with a call and its later result, two parallel calls, an unknown field and an unknown type, When the records are added, Then each call is one step with both parts, and the unknown parts change nothing | `cargo test --lib state::live` and `--lib step_record` | Unmet | - | - |
| AC-003 | REQ-003 | Given a fake CLI that stays open and logs its process id, When the view closes, the shown bot changes or the app quits, Then that process is gone within 1 second, and the log never shows two at once. After `end` no child is left | `cargo test --test live child` | Unmet | - | - |
| AC-004 | REQ-004 | Given a view with more steps than fit, When `Up` is pressed and 14 steps arrive, then `End`, Then the rows stay the same and the status line says `14 new steps`, then the newest step is in view | `cargo test --test live hold` | Unmet | - | - |
| AC-005 | REQ-005 | Given the working view, When it is drawn at 24, 32, 40, 60, 80, 100, 120 and 160 columns, at 24x8, in ASCII and in mono, Then each recorded frame fits, names `Esc` and has the bots panel only from 100 columns | `cargo test --test golden` and the new frames in `tests/golden/panels.txt` | Unmet | - | - |
| AC-006 | REQ-006 | Given an open question, and a view opened while a question waits, When `Ctrl+T` is pressed on the card, or `Alt+N` in the view, Then the card keeps the keys, or the view closes and the card opens. Before that the status line names `Alt+N` at 24 and at 80 columns | `cargo test --test live question` | Unmet | - | - |
| AC-007 | REQ-007 | Given a step with color codes, an OSC link, U+202E and markdown, When it is drawn, Then no such character is in a cell and the markdown marks are plain characters | `cargo test --test gallery` and `--lib plain_output` | Unmet | - | - |
| AC-008 | REQ-008 | Given runs with no shared thinking, a late reporter, cut output, a `gap`, nothing kept, no `end` and 2,001 steps, When each is drawn, Then each shows its sentence from `plan.md` section 3 | `cargo test --test live gaps` and `--test golden` | Unmet | - | - |
| AC-009 | REQ-009 | Given a failed command with 26 lines and an edit with 10 changed lines, When they are drawn folded at 80 and 40 columns, then `Enter` is pressed, Then the command shows its last 3 lines and a count, the edit shows 4 and 2 changed lines and the picked step opens whole | `cargo test --lib layout::live` and `--test live fold` | Unmet | - | - |
| AC-010 | REQ-010 | Given a CLI without `--follow`, a record with `v` 2 and a reader that breaks while the run works, When the view is open, Then the first says there is no live view yet and is called once, the second asks for a rebuild, the third is called again with `--after` | `cargo test --test live reader` | Unmet | - | - |
| AC-011 | REQ-011 | Given 2,000 steps at 160x50 in a release build, When 10 records are added and one frame is drawn, 200 times, Then the slowest round takes at most 100 ms | `cargo test --release --test live speed_check -- --ignored --nocapture` | Unmet | - | - |
| AC-012 | REQ-012 | Given an open view and a run detail of an older run, When `i` is pressed in the view, and `Ctrl+T` in the run detail, Then the detail of the followed run opens and `Esc` returns to the view. The older run is read with `--run <id>` | `cargo test --test live run_detail` | Unmet | - | - |
| AC-013 | REQ-013 | Given an open view at 80 columns with the mouse on, When the operator clicks, drags and turns the wheel over the hidden page, Then only the steps scroll, and no bot, draft or selection changes | `cargo test --test live mouse` | Unmet | - | - |
| AC-014 | REQ-014 | Given a finished run in view, When a page read names a new working run, Then a following view reads the new run, and a held view stays and says a new run started until `End` | `cargo test --test live new_run` | Unmet | - | - |
| AC-015 | REQ-015 | Given the finished code, When the documents are read, Then `DESIGN.md`, `terminal-screen.md`, the README files and the help panel name the view and its keys | `cargo test --test design_md`, `tests/golden/keys.txt` and T032 to T035 | Unmet | - | - |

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

**Closeable:** No

Nothing is built yet, so every criterion is unmet.
<!-- /ANCHOR:closure -->
