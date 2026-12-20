---
title: "Acceptance Criteria: Phase 13: review-redesign-build"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "review redesign build acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build"
    last_updated_at: "2026-12-19T09:25:15Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-review-redesign-build"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: review-redesign-build

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `013-review-redesign-build`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a freshly opened decision card, When the operator presses Enter twice, Then no answer is written | `a_fresh_card_ignores_two_enters` in `$C/tests/render_keys.rs`, run through `bash $L "$PWD" cargo test --locked --manifest-path $C/Cargo.toml --test render_keys`. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:3962 | Met | - | f245e30ed02 |
| AC-002 | REQ-002 | Given an open card, When the operator presses a digit, `y`, `n` or arrows plus Enter, Then the review line names the answer and the bot and says nothing was sent, and only the next Enter writes exactly that answer | `card_*` review tests in `$C/tests/render_keys.rs` for pick then Enter, `y` alone, Esc in review and double Enter while sending. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:3875 | Met | - | f245e30ed02 |
| AC-003 | REQ-003 | Given a bot with a draft, When its card takes the keys and the answer lands, Then the composer shows the draft-kept notice meanwhile and the draft text is back afterwards | `chat` test that types a draft, opens a card, answers it and asserts the restored draft. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs:799 | Met | - | f245e30ed02 |
| AC-004 | REQ-004 | Given a page whose read failed, When it draws and the operator sends, Then it shows `Could not load <bot>` with the cause and the `r` and `d` keys, and the send is refused with a note and writes nothing | `rg -c 'No messages yet. The last read failed' $C/src` prints nothing, and a `chat` test asserts the refused send writes no message. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs:1574 | Met | - | f245e30ed02 |
| AC-005 | REQ-005 | Given the final state of the worktree, When the crate gate runs, Then fmt and clippy `-D warnings` exit 0, every test target passes through `$L` with a summed count of at least 1,199 and 0 failed, and the release `pty_smoke` exits 0 | `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `bash $L "$PWD" cargo test --locked` and `cargo test --release --locked --test pty_smoke`. Evidence: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh:10 | Met | - | f245e30ed02 |
| AC-006 | REQ-006 | Given the panel and page golden frames, When each is read, Then `❯` with bold primary ink marks exactly one element, the selected row and picked answer sit on the selected-row band and the open tab keeps reverse video | Golden frames in `$C/tests/golden/` plus the style snapshot test that asserts the focus treatment. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:3766 | Met | - | f245e30ed02 |
| AC-007 | REQ-007 | Given each mode, When the footer draws, Then it starts with the `WRITE`, `REVIEW`, `BOTS` or `RUN` chip on its band, then at most five keys with the primary bold, then `? help` | Footer golden lines compared with the last line of each mockup in `$M`, and a unit test counting keys per mode. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:572 | Met | - | f245e30ed02 |
| AC-008 | REQ-008 | Given needs-you and failed bots, When the panel draws them selected and unselected, Then each is two lines with glyph, name and right-aligned age, then the question or reason, and an 80-column frame keeps every age | Panel golden rows against mockup 1 in `$M` and an 80-column golden frame. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:573 | Met | - | f245e30ed02 |
| AC-009 | REQ-009 | Given a waiting question, When the header and welcome page draw, Then the header shows `Alt+N Next question` and `N need you` in the question ink and the welcome page shows the last run instead of the key list | Header golden line against mockup 1 and a `panes` test for the last-run line. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/dl_17.rs:272 | Met | - | f245e30ed02 |
| AC-010 | REQ-010 | Given 60 transcript lines in a 20-row window, When the page draws, Then no row is blank padding and the earlier marker equals the hidden line count | `chat` backfill test. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs:2405 | Met | - | f245e30ed02 |
| AC-011 | REQ-011 | Given a failed run, When its detail sheet and the health and settings sheets draw, Then the run detail leads with the outcome and consequence before what happened, where to look and the run record, and health and settings fill the page height | Run detail golden frame against mockup 4 in `$M` and a `panes` test with no welcome row under health or settings. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/timeline.rs:672 | Met | - | f245e30ed02 |
| AC-012 | REQ-012 | Given deadlines 26 days, 23 hours and 12 minutes away, When the card labels them, Then the first reads as a date in faint ink, the second as a relative time without stale ink and the third in stale ink | Unit tests in `$C/src/text/age.rs`. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/age.rs:261 | Met | - | f245e30ed02 |
| AC-013 | REQ-013 | Given the changed behaviours, When the build closes, Then each has a snapshot or unit test, and `design/mockups.md`, `design/chat-mockups.md`, `tests/golden/` and `terminal-screen.md` match the new screen | `$C/design/write-frames.sh` and `BOTS_GOLDEN_WRITE=1` leave no diff, and `rg -c 'REVIEW\|Draft saved\|Could not load\|PREVIEW'` on `terminal-screen.md` prints at least 4. Evidence: .skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md:290 | Met | - | f245e30ed02 |
| AC-014 | REQ-014 | Given the panel holds the keys on a failed or waiting bot, When the page draws, Then its title reads `PREVIEW <bot>` with `Enter Open tab`, the panel heading reads `SELECT`, and the outcome block leads on its surface before schedule, last run, delivery and the `a` line | Preview golden frame against mockup 3's page column in `$M`. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs:3041 | Met | - | f245e30ed02 |
| AC-015 | REQ-015 | Given the four mockup golden frames at 100 columns, When each is diffed against its frame in `$M`, Then layout, labels, glyphs and ink roles match except for the differences the implementation summary lists with reasons | Text diff of each `=== Mockup` frame against `$M`, and the difference list in `implementation-summary.md`. Evidence: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/implementation-summary.md:129 | Met | - | f245e30ed02 |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion was observed on head `f245e30ed02`: the crate gate passed 1,238 tests with 0 failed, the release `pty_smoke` exited 0, the frame writer and golden rewrite left no diff, and the difference list cites every differing mockup row.
<!-- /ANCHOR:closure -->
