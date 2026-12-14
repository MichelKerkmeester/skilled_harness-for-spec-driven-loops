---
title: "Acceptance Criteria: Claude Code dark theme for the bots terminal screen"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "claude dark theme acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme"
    last_updated_at: "2026-12-12T11:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Reopened for the Claude Code 2.1.346 dark layout match and met all thirteen criteria"
    next_safe_action: "Operator merges the 679 branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/look.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-claude-dark-theme"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Should the Orca entry in THIRD-PARTY-NOTICES.md change now that its hues and tile colour are gone?"
    answered_questions:
      - "Which commit carries this change? The first pass is a61d1246690; the reopened scope is committed on worktrees/679-bots-claude-code-dark-match."
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Claude Code dark theme for the bots terminal screen

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-claude-dark-theme
**Level:** 2
**Status:** Complete
**Date:** 2026-12-11, reopened 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the bots terminal screen on the Dark theme or System on a dark page, When the dark sheet is read, Then the accent and needs-you inks draw `#b1b9f9`, the working ink draws `#d77757`, the error and failed inks draw `#ff6b80`, and the quiet inks draw `#999999` | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:25` prints `hex("#b1b9f9")` on the dark accent line, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:29` prints `hex("#b1b9f9")` on the dark needs-you line, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:32` prints `hex("#d77757")` on the dark working line. Observed in the reopened pass. Amended in place by the reopened scope: the first pass drew working in the periwinkle and needs-you in the orange, at lines 21, 26 and 28 of the committed sheet. | Met | - |
| AC-002 | REQ-002 | Given the bots terminal screen on the Light theme or System on a light page, When the light sheet is read, Then the accent draws `#121212`, the needs-you ink draws `#a8502c`, and the panel fills draw `#efeeeb`, `#e7e6e1` and `#dcdad3` | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:267` prints `hex("#121212")` on the light accent line, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:269` prints `hex("#a8502c")` on the light needs-you line. Both observed in the reopened pass; the reopened scope moved them from lines 239 and 241 without changing a value. | Met | - |
| AC-003 | REQ-003, REQ-004 | Given the change is complete, When the full suite, format check and lint run, Then the suite prints 0 failed (1323 passed at the first pass, 1340 at the reopened one), `cargo fmt --check` exits 0, `cargo clippy --locked --all-targets -- -D warnings` exits 0, and the colour pins enforce the contrast floors | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/look.rs:932` holds the contrast floor guard (1.05 for fills at line 932, 4.5 for text at line 933, 3.0 for state inks at line 936), and `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs:3122` checks the tier golden file. The first-pass run is operator-recorded from the 2026-12-11 capture session: 1323 passed and 0 failed, the same as its baseline. The reopened run was observed by the lead on 2026-12-12: 1340 passed, 0 failed and 1 ignored against a 1323 baseline, and fmt and clippy exited 0. | Met | - |
| AC-004 | REQ-005 | Given the terminal-screen screenshots, When the capture runs, Then all 132 PNGs are retaken (116 desktop, 16 mobile), the contact sheet holds 168 images, and the index header reads version 1.4.0.0, raised to 1.5.0.0 by the reopened retake | `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md:10` reads `version: 1.5.0.0` after the reopened retake, and `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/contact-sheet.html:53` opens the image grid, which holds 168 image tags in all. The desktop folder holds 116 PNG files and the mobile folder holds 16, counted in the reopened pass. | Met | - |
| AC-005 | REQ-006 | Given the five docs that named the old colours, When they are searched for `#afd7ff`, `#d78787` and `#1d6fb8`, Then no line matches | `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:410` names the accent `#b1b9f9`. The grep for `#afd7ff`, `#d78787` and `#1d6fb8` over the five doc files returned no line and exit status 1, observed again in the reopened pass. | Met | - |
| AC-006 | REQ-007 | Given twelve captured frames, When each frame is reviewed visually, Then focus, needs-you, failed and quiet ink are distinct in the frames | `specs/system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme/implementation-summary.md:145` records the visual review of the twelve frames and the verdict that focus, needs-you, failed and quiet ink are distinct. | Met | - |
| AC-007 | REQ-008 | Given the dark page, When a list and its detail pane draw, Then no pane draws a corner or a side, the screen and pane rules draw in `#888888`, and a grey `│` parts the two panes | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:182` sets `Structure::Ruled`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:51` sets the rule ink `#888888`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/rule.rs:144` draws the ruled rule, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs:253` lays the two screen rules, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/pane_frame.rs:762` tests the column between the rules. `cargo test --locked --lib -- ruled` passed with the rule, pane and composer tests, observed in the reopened pass. | Met | - |
| AC-008 | REQ-009 | Given the dark page, When a row is picked and a tab is active, Then both draw in the periwinkle accent with no band or chip, done draws `#999999`, and footer keys draw grey | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:67` sets the active tab to the accent, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:128` sets the picked row to the accent, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:34` sets done to `#999999`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:75` sets footer keys to the grey `Dim` role, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:782` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs:816` test the picked ink with no band. Both tests passed, observed in the reopened pass. | Met | - |
| AC-009 | REQ-010 | Given the dark page, When the composer and the user's message draw, Then the composer stands between two grey rules with `❯` and the message stands on a `#373737` band | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:56` sets the band `#373737`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:474` tests the composer between two plain rules, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:477` tests the user's turn on the band. Both tests passed, observed in the reopened pass. | Met | - |
| AC-010 | REQ-011 | Given the light theme, When its sheet is read, Then it stays boxed and the dark change does not reach it | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:314` sets `Structure::Boxed` on the light sheet, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:770` tests that the dark page is ruled and the light page boxed. The test passed, observed in the reopened pass. | Met | - |
| AC-011 | REQ-012 | Given `design/DESIGN.md` and the dark sheet, When one side changes an ink alone, Then the `design_md` test fails and names the ink | `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:33` opens the token table, `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/design_md.rs:158` compares every dark ink, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/design_md.rs:182` keeps the `#d77758` working change as a case that must be named. `cargo test --locked --test design_md` printed 2 passed and 0 failed in the reopened pass, and the lead observed the live sheet edit to `#d77758` fail naming `working`. | Met | - |
| AC-012 | REQ-013 | Given an approval prompt on the dark page, When it opens, Then it draws a periwinkle rule and bold title and dashed `╌` rules in `#505050` around the asked text | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:53` sets the dash ink `#505050`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:112` sets the prompt rule to the bold accent, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/overlay_panel.rs:107` draws the dashed rule, and `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/panels.txt:19` records it in the decision prompt. `golden_panels` passed, observed in the reopened pass. | Met | - |
| AC-013 | REQ-014 | Given the swept docs and the retaken pictures, When the doc validator, the runtime suite and the screenshot index are checked, Then the 54 changed docs report 0 failures, vitest passes and the index reads 1.5.0.0 | `python3 .skilled/skills/sk-doc/scripts/validate_document.py` exited 0 on each of the 54 changed docs in the reopened pass. `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md:10` reads `version: 1.5.0.0`, and git lists 130 terminal-screen and 27 component PNGs as modified. The runtime vitest run of 1975 passed was observed by the lead, not rerun here. | Met | - |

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

Every row is Met with the evidence named in it. AC-001 was amended in place by the reopened scope, which swapped the working and needs-you inks to match Claude Code 2.1.346. AC-003 rests on the operator-recorded 2026-12-11 run for the first pass and on the lead's 2026-12-12 run for the reopened one, and AC-013's vitest count is the lead's run.
<!-- /ANCHOR:closure -->
