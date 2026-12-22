---
title: "Acceptance Criteria: Phase 7: withdrawn-and-success-line"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "withdrawn and success line acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/007-withdrawn-and-success-line"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-withdrawn-and-success-line"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: withdrawn-and-success-line

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-withdrawn-and-success-line
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`R`, `T` and `C` are the runtime, its tests and the screen crate, as `tasks.md` defines them. Every named case must fail on the code before the change, and its failing line is logged in `goal.md` before the fix lands. `Pending` means not yet built, and it blocks closure like `Unmet`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given three open decision items, one per bot, where one bot's BOT.md is deleted from a temp checkout, one bot is disabled and one was re-approved after a BOT.md edit, When the items are listed with the checkout root, Then they read `withdrawn` with `bot-removed`, `bot-disabled` and `approval-changed`, and a fourth untouched item reads `open` | `$T/needs-you.vitest.ts` case `derives withdrawn from a removed, a disabled and a re-approved bot` prints 0 failed. Before the change all three read `open` | Met | `tests/needs-you.vitest.ts` `derives withdrawn from a removed, a disabled and a re-approved bot` passed in the 14-file run (396 passed). Red first logged in `goal.md`. |
| AC-002 | REQ-002 | Given a withdrawn open item, When `answer()` is called with a valid answer, Then it refuses `item-withdrawn` with the cause as detail, and the item file, the grants and the request folder are byte-identical afterwards | `$T/answer.vitest.ts` case `refuses an answer to a withdrawn item and writes nothing` prints 0 failed. Before the change the answer lands | Met | `tests/answer.vitest.ts` `refuses an answer to a withdrawn item and writes nothing` passed; the test fingerprints item, grants and requests and sees `item-withdrawn` with detail `bot-disabled`; expired also wins. Red first logged in `goal.md`. |
| AC-003 | REQ-003 | Given an answered item whose bot was edited and approved again before its resume drains, When the drain runs the resume with a stub executor, Then the run is refused `item-withdrawn` with class null, no executor is spawned and the request is quarantined | `$T/resume.vitest.ts` case `refuses the resume of an item whose approval changed` prints 0 failed. Before the change the stub executor is spawned | Met | `tests/resume.vitest.ts` `refuses the resume of an item whose approval changed` passed; drain line quarantined `item-withdrawn`, record refusal cause `item-withdrawn` class `null`, stub count unchanged. Red first logged in `goal.md`. |
| AC-004 | REQ-004 | Given a bot whose only open item is withdrawn, When `holdForBot` and `openItemForBot` run and `buildBoard` folds a removed bot's withdrawn item, Then nothing holds the bot and the board has no row for the removed bot | `$T/needs-you.vitest.ts` case `a withdrawn item holds no bot` and `$T/board.vitest.ts` case `draws no row for a removed bot whose only item is withdrawn` print 0 failed. Before the change both hold and the row appears | Met | `tests/needs-you.vitest.ts` `a withdrawn item holds no bot` and `tests/board.vitest.ts` `draws no row for a removed bot whose only item is withdrawn` passed. Red first logged in `goal.md`. |
| AC-005 | REQ-005 | Given an approved bot, When an unattended run and a manual run over unchanged files complete, Then both records carry the same `identity.approvalKey` as `approvalKeyOf(readApproval())`, the summary carries it, and a record without the field still reads | `$T/approval.vitest.ts` case `approval key ignores approvedAt and changes with any pinned digest` and `$T/status-index.vitest.ts` case `summary carries the run's approval key` print 0 failed. Before the change the key is absent | Met | `tests/approval.vitest.ts` `approval key ignores approvedAt and changes with any pinned digest` and `stamps the same approval key on an unattended run and a manual run over unchanged files`, plus `tests/status-index.vitest.ts` `summary carries the run's approval key`, passed. Red first logged in `goal.md`. |
| AC-006 | REQ-006 | Given two done runs and one failed run under the current approval key, one done run under an older key and one stopped run, When `statusReport` and `formatStatus` run, Then `sinceApproval` is `{ approvedAt, done: 2, failed: 1 }` and the text row ends with `since approval <approvedAt>: 2 of 3 runs done`, every earlier part unmoved | `$T/status.vitest.ts` case `bot row reads the success line since the approval` prints 0 failed. Before the change the field is undefined | Met | `tests/status.vitest.ts` `bot row reads the success line since the approval` passed; JSON `{approvedAt, done:2, failed:1}`, text ends `since approval <approvedAt>: 2 of 3 runs done`, earlier parts unchanged, no `approvalKey` in text or JSON. Red first logged in `goal.md`. |
| AC-007 | REQ-007 | Given one open, one expired and one withdrawn item, When `bots status --json`, `bots inbox --json` and `bots show --json` run against the temp state root, Then the status item row reads `withdrawn` with its cause, and the inbox and show JSON list it after the expired item with `withdrawnCause` | `$T/cli-logic.vitest.ts` case `inbox and show list a withdrawn item after expired ones` and `$T/status.vitest.ts` case `item row reads withdrawn with its cause` print 0 failed. Before the change the JSON drops the item and status reads `needs-you` | Met | `tests/cli-logic.vitest.ts` `inbox and show list a withdrawn item after expired ones` and `tests/status.vitest.ts` `item row reads withdrawn with its cause` passed; inbox/show JSON order and `withdrawnCause` verified, status text ends `withdrawn bot-disabled`. Red first logged in `goal.md`. |
| AC-008 | REQ-008 | Given a page with two expired and one withdrawn question, When the page draws folded at 80x24, 70x16 and 60x14 and then after the `expired` palette command, Then the group line reads `2 expired, 1 withdrawn` and draws the `Ctrl+P expired` hint only when the chat pane can hold it: the 80x24 frame shows the short `· Ctrl+P expired` hint and the 70x16 and 60x14 frames draw the heading alone, and the opened group shows all three cards | `$C/tests/panes/timeline.rs` test `withdrawn_questions_fold_beside_expired_with_both_counts` and `$C/src/model.rs` unit `item_state_reads_withdrawn` pass. Before the change the word parses as `Unknown` and the withdrawn item draws nowhere | Met | `tests/panes/timeline.rs` `withdrawn_questions_fold_beside_expired_with_both_counts`, `components/timeline_event.rs` `timeline_event_names_the_expired_group` and `src/model.rs` `item_state_reads_withdrawn` passed; folded line reads `2 expired, 1 withdrawn` with the short `· Ctrl+P expired` hint at 80x24 and the heading alone at 70x16 and 60x14; `expired` command opens all three cards at 80x24, 70x16 and 60x14. Red first logged in `goal.md`. |
| AC-009 | REQ-009 | Given the cursor on a withdrawn question card, When Enter is pressed twice and an `item-withdrawn` refusal arrives, Then nothing arms or sends, the card reads `Withdrawn` and `approval changed`, its hint row names only `Esc leaves the card`, and the refusal takes the card to gone | `$C/tests/answer_flow/card.rs` test `a_withdrawn_item_never_arms` passes. Before the change the card arms | Met | `tests/answer_flow/card.rs` `a_withdrawn_item_never_arms` passed; both card and refusal flows draw `Withdrawn` and `approval changed`, offer only `Esc leaves the card`, send nothing after going gone. Red first logged in `goal.md`. |
| AC-010 | REQ-010 | Given the fold, the withdrawn card and the sheet with a success line, When each draws at 80x24, 70x16 and 60x14 in the dark, 16-colour and mono tiers, Then no row ends in the ellipsis glyph and each frame equals its reviewed golden | `(cd $C && cargo test --locked --test golden withdrawn)` prints no FAILED line, with the frame names logged in `goal.md`, before the change the frames do not exist | Met | `cargo test --locked --test golden withdrawn` passed (and full `cargo test --locked` 1191 passed across targets, 0 failed). Reviewed frames are the 36 withdrawn blocks in `tests/golden/withdrawn.txt` at 80x24, 70x16, 60x14 in color/c256/rgb/mono; `rg -n '…' tests/golden/withdrawn.txt` prints nothing. Named in `goal.md`. |
| AC-011 | REQ-011 | Given a run of a bot with two done runs under its current approval, When `runs show --json` runs and the screen opens that run's detail, Then `run.sinceApproval` is `{ approvedAt, done: 2, failed: 0 }` and the sheet draws a `since approval` row reading `2 of 2 runs done` | `$T/run-history.vitest.ts` case `run detail carries the success line since the approval` and `$C/tests/panes/timeline.rs` test `run_detail_draws_the_success_line_since_approval` pass. Before the change the field and row are absent | Met | `tests/run-history.vitest.ts` `run detail carries the success line since the approval` and `tests/panes/timeline.rs` `run_detail_draws_the_success_line_since_approval` passed; `run.sinceApproval = {approvedAt, done:2, failed:0}`, text/JSON and sheet row `since approval` / `2 of 2 runs done`. Red first logged in `goal.md`. |
| AC-012 | REQ-012 | Given the copied capture harness, When it runs with `--no-window` for both sets, Then every retaken shot of the fold, a card or the run-detail sheet is regenerated, the index and contact sheet are bumped, and the user guide and DESIGN.md name the withdrawn state, its three causes and the success line | Both capture runs exit 0, `git status --short .skilled/skills/system-skilled-bots/assets/screenshots` lists the shots, and `rg -n 'withdrawn' .skilled/skills/system-skilled-bots/USER-GUIDE.md $C/design/DESIGN.md` prints lines in both, where on HEAD it prints nothing and exits 1 | Met | Both headless capture runs exited 0 (`--set desktop --no-window`, `--set phone --no-window`) from `scratch/capture/`; `git status --short .skilled/skills/system-skilled-bots/assets/screenshots` lists desktop 118/119/127/128, mobile 05/12, `index.md` and `contact-sheet.html`; `rg -n withdrawn` prints lines in `USER-GUIDE.md` and `DESIGN.md`, including the three causes and `since approval`. |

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

Every row is Met on the built worktree; red-first failures were observed before the fixes and logged in `goal.md`.
<!-- /ANCHOR:closure -->
