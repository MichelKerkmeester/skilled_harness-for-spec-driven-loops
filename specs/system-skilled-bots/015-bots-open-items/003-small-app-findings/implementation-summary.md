---
title: "Implementation Summary: Small app findings"
description: "The state of the phase small app findings: built and landed with lead checks open."
trigger_phrases:
  - "small app findings implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/003-small-app-findings"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-small-app-findings"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-small-app-findings |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Six tests now guard the six limits from the two picture reviews. Five limits still happened on the code before this phase. One limit was already gone.

An edit at 80 by 24 keeps its changed lines. A reply between a thought and the boxes now stands in more than one line. The steps view no longer opens on a coloured row without words. The kept end of a long thought now starts at the start of a source line. The bots list now names the newest stored step of a working run. The day line now puts the count before PgUp in the same form as the other two hints.

| Finding | State before repair | Test | Repair code |
|---------|---------------------|------|-------------|
| Edit shows only its head at 80 by 24 | Already gone (green) | `edit_keeps_its_lines_at_80_by_24` at line 53 | No source change for this finding |
| Reply cut to one line beside blank rows | Still happened (red) | `reply_uses_blank_rows_inside_boxes` at line 104 | `block.rs` lines 387 to 410 |
| Coloured row without words at the top of the steps view | Still happened (red) | `no_coloured_row_without_words_on_top` at line 141 | `live.rs` lines 496 to 512 |
| Thought starts in the middle of a sentence | Still happened (red) | `kept_thought_starts_at_a_sentence` at line 178 | `block.rs` lines 507 to 519 |
| List lags behind the chat | Still happened (red) | `list_names_the_step_of_now` at line 211 | `sidebar.rs` lines 264 to 269 |
| Three wordings for the hint about rows above | Still happened (red) | `one_form_for_the_hint_about_rows` at line 279 | `timeline_event.rs` lines 698 to 702 |

The state column rests on the probe report in `run2.jsonl` line 150 and on the repair code named in each row. The test file is `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/small_findings.rs`.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/small_findings.rs` | Six tests at lines 53 and 104 and 141 and 178 and 211 and 279 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/block.rs` | The reply reclaim at lines 387 to 410 and the thought cut at lines 507 to 519 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs` | The steps window starts at the first row with words at lines 496 to 512 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | The list reads the stored step at lines 264 to 269 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs` | The day line marker order at lines 698 to 702 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A probe run dumped frames for the six limits before any repair. A second run wrote the six tests and the first four repairs. The first run of the six tests passed four tests. The edit test needed a corrected assertion. The reply test still failed at that point. A reply reclaim then followed in `block.rs`. The combined run with the library tests and the golden tests followed in the same run report.

The landed commit `38e579d8ded` holds the test file and the four source files. The same commit also carried other bots work in the same source files. The copy at commit `359c7b07da2` holds the same bots code as the GitHub run on commit `dd2a3cf713b`. This closing pass read the landed code and the logs and ticked only the proven boxes.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The edit finding keeps its test with no repair | The probe showed the changed lines on the screen at 80 by 24 |
| Blank rows inside boxes after a reply give their rows to the reply | A reply cut to one line says almost nothing while blank rows stand |
| The kept end of a thought moves to the next source line start | A wrapped row gives the place to the next row that opens a line of its own |
| The steps window skips blank edge rows at its top | A coloured row without words carries no information for the operator |
| The list reads a stored step that began at or after the reported step | Stored steps update more often than the activity read |
| The day line puts the count before PgUp | The hint about rows above then reads in one form everywhere |
| The run on the old source counts apart from the probe | The probe judged frames by eye and named five limits. Today's six tests fail for three of them on commit `ea4ad581efd` |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Six tests in `small_findings.rs` | Test functions stand at lines 53 and 104 and 141 and 178 and 211 and 279 |
| Six tests on the landed code | `Bots-terminal-screen-crate.log` lines 2635 to 2645 show 6 passed with 0 failed |
| Whole crate suite | The same log shows the cargo test command at line 489 and result lines sum to 2000 passed with 0 failed |
| Golden suite | The same log lines 2174 to 2190 show 11 passed with 0 failed and 1 ignored |
| Rows per finding in this summary | The table under What Was Built names each finding as still happened or already gone |
| Old source run | Three of the six tests fail on commit `ea4ad581efd` and three pass, `scratch/red-run.txt`. The failing ones are the list step, the hint form and the reply rows |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
| Manual verification | The six tests were started by hand on the old source and on the new one |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A one line thought can still start mid sentence.** The thought cut falls back to the wrapped rows where no later source line exists. The code states this fallback at `block.rs` lines 524 to 528.
2. **Each test covers the shape named in its code.** The edit test covers 80 by 24. The reply test covers 160 by 36. The thought test covers 46 by 24. The list test covers 120 by 40.
<!-- /ANCHOR:limitations -->

---
