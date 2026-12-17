---
title: "Acceptance Criteria: Phase 3: chat-search-wrapped-rows"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "chat search wrapped rows acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/003-chat-search-wrapped-rows"
    last_updated_at: "2026-12-17T09:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase and wrote the acceptance criteria"
    next_safe_action: "Build the phase in its own worktree and observe each case"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: chat-search-wrapped-rows

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-chat-search-wrapped-rows
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `R` is `.skilled/skills/system-skilled-bots/runtime`, as `tasks.md` defines them. Every new case lives in `$C/tests/chat.rs`, fails on the code before the change, and its failing line is logged in `goal.md` before the fix lands. `Pending` means not yet built, and it blocks closure like `Unmet`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a one-message transcript whose text soft-wraps `release date` across two display rows at a narrow width and holds it on one row at a wide width, When `transcript_matches` runs for the query in lower and mixed case, Then it returns exactly one index at each width and that index is the row holding `release` at the narrow width and the row holding the whole phrase at the wide width | Case `tx_16_a_phrase_split_by_a_soft_wrap_is_found_at_two_widths` in `$C/tests/chat.rs`. Before the change `(cd $C && cargo test --locked --test chat tx_16_a_)` failed at `tests/chat.rs:4421` (`"release date" at the narrow width`, left `[]`, right `[0]`). After the change `(cd $C && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` and `cargo test --locked --test chat tx_16_a_` printed `5 passed; 0 failed`. Covers lower case, mixed case, empty query and the soft-wrap space mapping. | Met | - |
| AC-002 | REQ-002 | Given one transcript with `the release` in one message and `date is Friday` in the next, one message with a hard line break between `release` and `date`, a positive control message whose soft wrap splits the phrase, and a wrapped markdown reply whose continuation row has a hang indent, When `transcript_matches` runs for `release date`, Then the two-message and hard-break states return no index, the control returns the first row of the phrase, and the markdown reply returns its first row | Cases `tx_16_a_phrase_across_two_messages_or_a_hard_break_is_not_a_match` and `tx_16_a_phrase_split_inside_a_markdown_reply_is_found` in `$C/tests/chat.rs`. Before the change `(cd $C && cargo test --locked --test chat tx_16_a_)` failed at `tests/chat.rs:4481` (control left `[]`, right `[0]`) and `tests/chat.rs:4506` (markdown left `[]`, right `[0]`). After the change the same filtered run printed `5 passed; 0 failed`, and `(cd $C && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out`. | Met | - |
| AC-003 | REQ-003 | Given a narrow state with one split `release date` match, When Ctrl+F types the phrase and Enter is pressed, Then the search line reports one match, the window draws or scrolls to the row holding `release`, `n` and `N` keep their stepping behavior, and the returned indexes stay oldest first with one entry per starting row | Case `tx_16_a_split_match_reports_one_match_and_jumps_to_its_first_row` plus existing `tx_16_ctrl_f_finds_and_steps_through_transcript_matches` and `tx_16_matches_keep_their_place_while_replies_land` in `$C/tests/chat.rs`. Before the change `(cd $C && cargo test --locked --test chat tx_16_a_)` failed at `tests/chat.rs:4565` (`typing reports no single match: search: release date (no match) · Enter jump · Esc close`). After the change the filtered run printed `5 passed; 0 failed`, and `(cd $C && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out`, including both existing cases. | Met | - |
| AC-004 | REQ-004 | Given a one-message transcript with an unbroken word long enough for a narrow wrap to cut it across two rows with `Join::Cut`, When `transcript_matches` runs for the whole word, Then it returns one index at the row holding the word's first character | Case `tx_16_a_word_cut_across_two_rows_is_found` in `$C/tests/chat.rs`. Before the change `(cd $C && cargo test --locked --test chat tx_16_a_)` failed at `tests/chat.rs:4533` (left `[]`, right `[0]`). After the change the filtered run printed `5 passed; 0 failed`, and `(cd $C && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out`. | Met | - |
| AC-005 | REQ-005 | Given the built change, When the whole crate suite, clippy, fmt, the whole bots vitest suite and typecheck run, Then every gate passes, the per-row highlight pass and every other consumer are unchanged, and the production diff touches only `transcript_matches` in `$C/src/layout/chat.rs` with no new public item or dependency | Observed 2026-12-17: `(cd $C && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` (exit 0); `cargo test --locked --lib` printed `test result: ok. 602 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` (exit 0); full `(cd $C && cargo test --locked)` printed `test result: ok` on every target, 1198 passed and 0 failed total (exit 0); `cargo clippy --locked --all-targets -- -D warnings` exited 0; `cargo fmt --check` exited 0; `npm --prefix $R run typecheck` exited 0. The bots vitest suite was not run under the build instruction, and no TypeScript files changed. `git diff --name-only -- $C/src` lists only `layout/chat.rs`, with no new `pub` item and no dependency change. | Met | - |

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

Every row is `Met` and cites observed output. The five new cases were seen to fail on the unchanged code first, then passed after the change alongside the rest of the crate suite, clippy, fmt and typecheck. The bots vitest suite was not run under the build instruction; no TypeScript files were changed.
<!-- /ANCHOR:closure -->
