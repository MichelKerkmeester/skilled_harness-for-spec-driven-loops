---
title: "Tasks: Make the bots screen look like the four approved Astra mockups"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "astra mockup fidelity tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Make the bots screen look like the four approved Astra mockups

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]`.

Every command runs from the worktree root. `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. `G` is `specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh`. `P` is the picture check: `BOTS_MOCKUP_HTML=<file> cargo test --locked --manifest-path $C/Cargo.toml --test golden mockup_pictures -- --ignored`, screenshotted beside the generator's Claude-palette render.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline gate on worktree 786. Verify: `bash $G` prints `passed N failed 0`. Evidence: `passed 1241 failed 0 test_rc=0`, exit 0. [VERIFIED_AT:4473e6ea463]
- [x] T002 Add the `mockup_pictures` picture page (`$C/tests/golden.rs`). Verify: `P` writes a page holding four sections. Evidence: the ignored test passes and the page holds Mockup 1 to 4. [VERIFIED_AT:4473e6ea463]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Cap the decision card at 64 columns and paint `CardSurface` across it (`$C/src/components/question_card.rs`). Verify: `P` shows the card on its surface, and capture 118 shows a card no wider than 64 columns. Evidence: the picture page card spans 492 px, the same as the approved mockup, and samples `#211e1d` inside and `#1f1f1f` outside in both renders. Capture 118 is rechecked at T013. [VERIFIED_AT:b733a5f561a]
- [x] T004 Extend the run detail failure band over the whole diagnosis block, draw the delivery value in the done ink and the sheet rules in the rule ink (`$C/src/state/health.rs`). Verify: `P` Mockup 4 band covers six rows. Evidence: the band samples solid `#221a1a` from the padding row above `FAILED` through the padding row below `Delivery sent`, the delivery value is green and both rules grey; gate `passed 1243 failed 0`.
- [x] T005 Fill the bot page timeline from the top under the schedule line (`$C/src/screens/bot_page.rs`). Verify: capture 118 shows no empty band above the first entry. Evidence: the mockup golden draws `Today` on the row under the schedule line with no page chip, the reserved blank row above the composer rule is gone, and a page down now mirrors the page up from rest; gate `passed 1243 failed 0`. Capture 118 is rechecked at T013.
- [x] T006 Draw a group heading's count in the group ink and drop the open `▾` (`$C/src/components/group_heading.rs`). Verify: `P` Mockup 1 counts are orange, red, green. Evidence: an RGB unit test pins every count to its title's ink, the open `DONE` heading starts in the `NEEDS YOU` column in the mockup golden and frames, and a folded group keeps `▸`; gate `passed 1245 failed 0`. The picture page recheck runs at T012.
- [x] T007 Draw footer keys in the text ink and schedule values in the secondary ink (`$C/src/components/footer_keys.rs`, `$C/src/components/schedule_line.rs`). Verify: `P` Mockup 1 footer and schedule match. Evidence: `render_keys` pins the later keys to the text ink without bold and the first key bold, and a unit test pins both schedule values to the secondary ink; gate `passed 1245 failed 0`. The picture page recheck runs at T012.
- [x] T008 Word a finished run event as a sentence with trigger and duration (`$C/src/components/timeline_event.rs`). Verify: `rg -n 'Scheduled run finished in 12s' $C/tests/golden/mockups.txt` prints a row. Evidence: `rg` prints row 11 `09:00  ✓ Scheduled run finished in 12s`; the run record now keeps `endedAt` and the activity and timeline payloads carry `trigger` and `durationMs`; runtime vitest 3533 passed with only the existing `channel-list-alignment` docs failure, same as the baseline; gate `passed 1246 failed 0`.
- [x] T009 Word the run detail steps as short sentences in event order and show the raw exit reason in Reason (`$C/src/state/health.rs`). Verify: `rg -n 'Reason +postcheck-failed \(environment\)' $C/tests/golden/mockups.txt` prints a row, the headline reads a readable phrase and no step row ends in `…`. Evidence: Mockup 4 reads `× FAILED    Postcheck failed`, four one-row steps with the failure before the kept tree, and `Reason   postcheck-failed (environment)`; built inline after Astra hit its usage limit; gate `passed 1247 failed 0`.
- [x] T010 Give the capture world mockup-like data (`005/019/008-docs-and-pictures/scratch/capture/payloads/`, `$C/tests/fixtures/`). Verify: capture 05 shows ages in minutes or hours and no `error` or `disabled` preview. Evidence: the capture shim shifts every served timestamp to now and serves world payloads for the archive bot and the failed nightly run, so capture 05 reads ages 8m, 1m, 3m and 59m with previews `timeout` and `18 files archived`, capture 118 reads `Expires in 40m` and capture 128 reads `Postcheck failed` with Reason `postcheck-failed (environment)`. Each shot now starts in the harness folder so the `@` list no longer depends on the launch folder, and the four 24x8 shots wait for `Message archive`, since the banner they waited for draws only on an empty timeline. Full desktop set 129 rows with no failed shot, phone set 16 rows with none.
- [x] T011 Add 100-column shots for the four mockup states to the capture list. Verify: four new pictures at 100 columns exist. Evidence: shots 130 to 133 (`mockup-1-main-screen` 100x28, `mockup-2-pinned-question` 100x28, `mockup-3-bots-panel` 100x26, `mockup-4-run-detail` 100x27) captured settled.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run the crate gate from the final code state. Verify: `bash $G` prints `failed 0` with at least the baseline count and exits 0. Evidence: Crate gate from the final code state `passed 1251 failed 0 test_rc=0`, exit 0, against baseline 1241. A later commit touched only DESIGN.md in the crate, and `design_md` passed 4 of 4. [VERIFIED_AT:c8e2ce98cae]
- [x] T013 Retake every published picture. Verify: `014/scratch/verify/retake.sh` prints `0 older than the last crate commit`. Evidence: Both sets retaken from the final commit, desktop 129 and phone 16, each exit 0. `retake.sh` prints `0 older than the last crate commit` and exits 0. [VERIFIED_AT:ef7adeef131]
- [x] T014 Show the operator the side-by-side pairs at the mockup size. Verify: the pairs page is published and linked. Evidence: Pairs page shown at https://claude.ai/artifact/CwJD8ruVXB1mbvSbjmnddR with the three open gaps listed. [VERIFIED_AT:ef7adeef131]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the operator has the side-by-side pairs
- [x] Every row of `acceptance-criteria.md` is Met
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

A blocked task is marked `[B]` with the reason beside it, and after three failed fixes for the same symptom it goes to the operator with options.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-009 exist
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture names each changed component
- [x] CHK-003 [P1] Dependencies identified and available: the Astra probe answered READY
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo fmt --check` and clippy with `-D warnings` exit 0 (inside `$G`) [EVIDENCE: the crate gate runs fmt and clippy with -D warnings and exits 0]
- [x] CHK-011 [P0] No test target prints a failed test [EVIDENCE: crate gate `passed 1251 failed 0`]
- [x] CHK-012 [P1] The fill sweep stays green with the new surfaces [EVIDENCE: the fill sweep runs inside the crate gate, which printed failed 0]
- [x] CHK-013 [P1] No code comment names a spec path, packet number or task id [EVIDENCE: the pre-commit comment hygiene gate passed on every commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: every row of acceptance-criteria.md is Met]
- [x] CHK-021 [P0] Manual testing complete: side-by-side pairs read [EVIDENCE: the operator has the pairs page at https://claude.ai/artifact/CwJD8ruVXB1mbvSbjmnddR]
- [x] CHK-022 [P1] Edge cases tested: a 200-column card, a bot with no conversation [EVIDENCE: `card_surface_stops_at_the_frame_and_respects_the_colour_tier` draws a 200-column card that stops at column 63, and capture 122 shows digest with no conversation drawn under the schedule line (a picture, not a test)]
- [x] CHK-023 [P1] Error scenarios validated: N/A, no error path changed [EVIDENCE: N/A, no error path changed]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each measured gap maps to a requirement (spec Measured Behavior to REQ-001 to REQ-009). [EVIDENCE: each Measured Behavior row maps to REQ-001 to REQ-009]
- [x] CHK-FIX-002 [P0] Same-class producers: every surface-painting component checked against the picture page. [EVIDENCE: the card, run detail, bot page, group heading, footer and schedule line were each checked against the picture page]
- [x] CHK-FIX-003 [P0] Consumer inventory: goldens, gallery and sweep re-read. [EVIDENCE: goldens, gallery and fill sweep re-read and green in the crate gate]
- [x] CHK-FIX-004 [P0] N/A: no security, path, parser or redaction change. [EVIDENCE: N/A, no security, path, parser or redaction change]
- [x] CHK-FIX-005 [P1] Matrix axes: truecolor, 256, 16 colours, mono, ASCII. [EVIDENCE: the card surface test covers truecolor, 256, 16 colours, mono and ASCII; the tiers golden is green]
- [x] CHK-FIX-006 [P1] N/A: no change reads process-wide state. [EVIDENCE: N/A, no change reads process-wide state]
- [x] CHK-FIX-007 [P1] Evidence pinned to commits. [EVIDENCE: each AC row names the commit its evidence was observed at]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: drawing and fixture data only [EVIDENCE: drawing and fixture data only]
- [x] CHK-031 [P0] Input validation: N/A, no new input [EVIDENCE: N/A, no new input]
- [x] CHK-032 [P1] N/A: no auth surface [EVIDENCE: N/A, no auth surface]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same nine requirements [EVIDENCE: spec, plan and tasks name REQ-001 to REQ-009]
- [x] CHK-041 [P1] `DESIGN.md` describes the card width and surfaces [EVIDENCE: DESIGN.md names the `#211e1d` card surface, the `#221a1a` error surface and the 64-column card cap]
- [x] CHK-042 [P2] `terminal-screen.md` index lists the 100-column shots [EVIDENCE: index.md lists shots 130 to 133 at 100 columns]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in the session scratchpad only [EVIDENCE: temp output stayed in the session scratchpad and the capture temp roots]
- [x] CHK-051 [P1] `scratch/` holds only the briefs and reports [EVIDENCE: `scratch/` holds only briefs and reports]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 14 | 14/14 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->
