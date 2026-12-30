---
title: "Tasks: Phase 1: conversation-and-start"
description: "The ordered tasks of phase 1 with one file and one check for each."
trigger_phrases:
  - "conversation and start tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: conversation-and-start

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. Every command runs from the repository root. The whole app suite is `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and runs once at the end of the phase. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the eight proposals, the notes and the safety rules (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/notes-conversation.md`). Verify: `rg -n '^## (done|command|queued|failed|group|group-open|run|start)$' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/notes-conversation.md` prints 8 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T002 Record the changed lines of today's frames as the baseline (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt`). Verify: `rg -n '22:42  ✓ done in 21s · 8 steps' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt` prints 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T003 Confirm the file that draws the run detail page today (`src/components/health_page.rs`). Verify: `rg -n 'pub fn draw_health' .skilled/skills/system-skilled-bots/app/src/components/health_page.rs` prints 1 line. [VERIFIED_AT:bcd4eb14382]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the closing line words and the missing fact cases (`src/state/timeline.rs`). Verify: `rg -n 'Turn took|Turn failed|Turn stopped' .skilled/skills/system-skilled-bots/app/src/state/timeline.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T005 Add the closing line row, one blank row between blocks and the mark and text columns (`src/layout/chat.rs`). Verify: `rg -n 'Closing|closing' .skilled/skills/system-skilled-bots/app/src/layout/chat.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T006 Remove the run head row and add the closing row draw hook (`src/components/timeline_event.rs`). Verify: `rg -n 'Closing|closing' .skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T007 Keep the mark in column 1 and the text in column 3 with the quiet stopped reply (`src/components/turn.rs`). Verify: `rg -n 'stopped by you' .skilled/skills/system-skilled-bots/app/src/components/turn.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T008 Draw the two quiet footer rows with place on the first and tokens, cost and model on the second (`src/components/footer_keys.rs`). Verify: `rg -n 'pub fn page_footer|fn footer_place_line|fn footer_run_line' .skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` prints 3 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T009 Draw the input between two accent rules with the accent prompt (`src/components/composer.rs`). Verify: `rg -n 'composer_rule|page_footer' .skilled/skills/system-skilled-bots/app/src/components/composer.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T010 Move the composer and frame roles to the accent ink (`src/style/sheet.rs`). Verify: `rg -n 'composer_frame: role\(Accent|composer_rule: role\(Accent' .skilled/skills/system-skilled-bots/app/src/style/sheet.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T011 Add glyph fields for the queued arrow and the accent reply bullet (`src/style/look.rs`). Verify: `rg -n 'queued_arrow|accent_bullet' .skilled/skills/system-skilled-bots/app/src/style/look.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T012 Add the Unicode and ASCII values for the two new glyphs (`src/style/sheet.rs`). Verify: `rg -n 'queued_arrow: glyph|accent_bullet: glyph' .skilled/skills/system-skilled-bots/app/src/style/sheet.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T013 Update the exported tokens for the changed roles and glyphs (`design-system/tokens/tokens.json`). Verify: `rg -n 'queued_arrow|accent_bullet' .skilled/skills/system-skilled-bots/app/design-system/tokens/tokens.json` prints at least 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T014 Add tokens out and the step count to the working line with the 80 column wording (`src/components/working_line.rs`). Verify: `rg -n 'tokens_out|step_count' .skilled/skills/system-skilled-bots/app/src/components/working_line.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T015 Draw the queued block above the working line and the closing line on the page (`src/screens/bot_page.rs`). Verify: `rg -n 'Queued:|Sends when this reply is in|closing' .skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` prints at least 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T016 Build the start header with the five key rows and the dim notice for 0, 1 and many bots (`src/components/welcome.rs`). Verify: `rg -n 'to see all|to see 1 bot|has no conversation yet' .skilled/skills/system-skilled-bots/app/src/components/welcome.rs` prints at least 3 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T017 Fold long tool output in the transcript with the lines above marker (`src/layout/live.rs`). Verify: `rg -n 'lines_above|earlier_lines' .skilled/skills/system-skilled-bots/app/src/layout/live.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T018 Draw kept transcript rows through the fold and keep Edit and Run as their own rows (`src/layout/chat/kept.rs`). Verify: `rg -n 'step_rows_within|call_rows' .skilled/skills/system-skilled-bots/app/src/layout/chat/kept.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T019 Add the narrow red rule helper `failed_output_ink` for failed output lines and keep the failed count red (`src/components/step_row.rs`). Verify: `rg -n 'fn failed_output_ink' .skilled/skills/system-skilled-bots/app/src/components/step_row.rs` prints 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T020 Draw the run detail as a conversation page with no page header or key legend bar (`src/screens/mod.rs`). Verify: `rg -n 'run_sheet' .skilled/skills/system-skilled-bots/app/src/screens/mod.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T021 Write the run detail rows in plain words with the red closing line and the hint row (`src/state/health.rs`). Verify: `rg -n 'Check after the run|lines added|Run failed after' .skilled/skills/system-skilled-bots/app/src/state/health.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T022 Draw the run detail page rows with the two footer rows and accent rules (`src/components/health_page.rs`). Verify: `rg -n 'draw_health|run_title' .skilled/skills/system-skilled-bots/app/src/components/health_page.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T023 Keep Esc, Ctrl+T and the failed run why route on the run page (`src/keys/health.rs`). Verify: `rg -n "Esc Back|Ctrl\('t'\)|AskFailed" .skilled/skills/system-skilled-bots/app/src/keys/health.rs` prints at least 3 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T024 Treat the run detail as a conversation for drawing and title rows (`src/state/mod.rs`). Verify: `rg -n 'fn conversation|pub fn run_sheet' .skilled/skills/system-skilled-bots/app/src/state/mod.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
- [x] T025 Keep the run detail geometry beside the health sheet (`src/layout/palette.rs`). Verify: `rg -n 'pub fn health\(' .skilled/skills/system-skilled-bots/app/src/layout/palette.rs` prints 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T026 Keep the run context open flag for the steps view key (`src/state/context.rs`). Verify: `rg -n 'run_open' .skilled/skills/system-skilled-bots/app/src/state/context.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T027 Keep the steps view drawn by the live run screen (`src/screens/live_run.rs`). Verify: `rg -n 'pub fn draw\(|^fn title\(' .skilled/skills/system-skilled-bots/app/src/screens/live_run.rs` prints 2 lines. [VERIFIED_AT:bcd4eb14382]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T028 Add the closing line and missing fact cases to the chat tests (`tests/chat.rs`). Verify: `rg -n 'Turn took|Turn stopped|Turn failed' .skilled/skills/system-skilled-bots/app/tests/chat.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T029 Add the queued block cases to the queued tests (`tests/chat/queued.rs`). Verify: `rg -n 'Queued:|Sends when this reply is in' .skilled/skills/system-skilled-bots/app/tests/chat/queued.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T030 Add tokens, step count and 80 column working line cases (`tests/chat/working_line.rs`). Verify: `rg -n 'tokens|Ctrl\+T steps|4 steps' .skilled/skills/system-skilled-bots/app/tests/chat/working_line.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T031 Add group line and failed count cases to the quiet page tests (`tests/chat/quiet.rs`). Verify: `rg -n '1 failed' .skilled/skills/system-skilled-bots/app/tests/chat/quiet.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T032 Add kept step and lines above cases to the transcript tests (`tests/chat/transcript.rs`). Verify: `rg -n 'lines above|fold' .skilled/skills/system-skilled-bots/app/tests/chat/transcript.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T033 Update the run detail cases for the transcript page (`tests/panes/timeline.rs`). Verify: `rg -n 'Run failed after|Check after the run|Ctrl\+T shows the steps' .skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T034 Update the start header cases for 0, 1 and many bots (`tests/panes/first_run.rs`). Verify: `rg -n 'to see all|to see 1 bot|has no conversation yet' .skilled/skills/system-skilled-bots/app/tests/panes/first_run.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T035 Add the new states to the gallery (`tests/gallery.rs`). Verify: `rg -n 'closing|queued|start' .skilled/skills/system-skilled-bots/app/tests/gallery.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T036 Update the golden case list for the changed screens (`tests/golden.rs`). Verify: `rg -n 'Turn took|queued|start header' .skilled/skills/system-skilled-bots/app/tests/golden.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T037 Rewrite the chat golden frame text (`tests/golden/chat.txt`). Verify: `rg -n 'Turn ended|Turn failed' .skilled/skills/system-skilled-bots/app/tests/golden/chat.txt` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T038 Rewrite the mockup golden frame text (`tests/golden/mockups.txt`). Verify: `rg -n 'Turn took|Queued:' .skilled/skills/system-skilled-bots/app/tests/golden/mockups.txt` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T039 Update the run detail and steps view cases (`tests/live.rs`). Verify: `rg -n 'run detail|Ctrl' .skilled/skills/system-skilled-bots/app/tests/live.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T040 Update the full page key and mouse cases (`tests/full_page.rs`). Verify: `rg -n 'run_sheet|run detail|Ctrl' .skilled/skills/system-skilled-bots/app/tests/full_page.rs` prints at least 1 line. [VERIFIED_AT:bcd4eb14382]
- [x] T041 Run the whole app suite once from the final state (`tests/golden.rs`). Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test. Evidence: 2083 passed, 0 failed. [VERIFIED_AT:bcd4eb14382]
- [x] T042 Mark every row of the criteria with observed evidence (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start/acceptance-criteria.md` prints nothing. Evidence: all 18 rows are Met. [VERIFIED_AT:bcd4eb14382]
- [x] T043 Run strict validation on the packet (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start --strict --quiet` prints `RESULT: PASSED`. [VERIFIED_AT:bcd4eb14382]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The whole app suite passed once from the final state
- [x] Every criterion in `acceptance-criteria.md` is Met with evidence
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in `spec.md` section 4. Evidence: REQ-001 to REQ-018 in `spec.md`
- [x] CHK-002 [P0] Technical approach and work packages defined in `plan.md` sections 3 and 4. Evidence: sections 3 and 4 of `plan.md`
- [x] CHK-003 [P1] Dependencies identified in `plan.md` section 6. Evidence: section 6 of `plan.md`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0. Evidence: exit 0 on 5eb4a8f54f1 of the work copy, whose code is the same
- [x] CHK-011 [P0] Every task line ends with a `Verify:` clause and names one file in parentheses. Evidence: T001 to T043
- [x] CHK-012 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added lines of bcd4eb14382 finds none
- [x] CHK-013 [P1] Code follows project patterns and adds no new module. Evidence: the diff of bcd4eb14382 adds no file under `src`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met with observed evidence. Evidence: AC-001 to AC-018
- [x] CHK-021 [P0] The whole app suite ran once from the final state and its numbers are written in `implementation-summary.md`. Evidence: the table in `implementation-summary.md`
- [x] CHK-022 [P1] The eight screens draw as their proposals at 120 by 40 and 80 by 24. Evidence: `../004-picture-check-and-docs/scratch/frames-001`, read beside the proposals
- [x] CHK-023 [P1] The missing fact cases, the still running case, the stopped case and the 0, 1 and many bot cases are tested. Evidence: the `closing` and `start` frames and `tests/chat.rs`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet builds the conversation and start screens, it fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No screen draws a fact the state does not hold and no context or percentage field and no effort outside the model id is drawn. Evidence: the review found none, and `tests/chat/quiet.rs`
- [x] CHK-031 [P0] No check of a question or a permission changes and no runtime field is added. Evidence: bcd4eb14382 changes neither `src/state/card.rs` nor the backend
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` agree on the closing line wording and the file list. Evidence: the three name the same words and files
- [x] CHK-041 [P1] `design-system/tokens/tokens.json` matches `src/style/sheet.rs`. Evidence: `tests/design_md.rs` compares the two and passes
- [x] CHK-042 [P2] Phase 004 pages and pictures will show the new shared look. Evidence: phase 004 owns them and its spec names each page
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files live in the session scratch folder only. Evidence: the work stood in copies outside the repository
- [x] CHK-051 [P1] No temporary file is left in the repository. Evidence: the diff of bcd4eb14382 holds none
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 8 | 8/8 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
