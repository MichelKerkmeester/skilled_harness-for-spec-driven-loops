---
title: "Acceptance Criteria: Phase 5: live-command-output"
description: "The criteria that decide whether phase 5 may close."
trigger_phrases:
  - "live command output acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/005-live-command-output"
    last_updated_at: "2026-12-23T11:51:15Z"
    last_updated_by: "scaffold"
    recent_action: "Met all 6 criteria on the final code"
    next_safe_action: "Land the branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-live-command-output"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: live-command-output

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-live-command-output
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given output with an invented secret broken over two pieces and over two lines, When it arrives, Then the shown text is a beginning of the finished text | `shows only finished lines of the output of a command that holds %s` in `hold-back.vitest.ts` passes for 14 kinds with 40 rounds each. `holds back a secret broken over two lines` in `run-steps-live.vitest.ts` passes | Met | - | 5b58ef7d4c3 |
| AC-002 | REQ-002 | Given lines with carriage returns and colour codes, When they arrive, Then only the last state of a finished line is shown | `shows the last state of a line that is written over, and no colour code` in `run-steps-live.vitest.ts` passes. The row first named `run-steps.vitest.ts` | Met | - | 5b58ef7d4c3 |
| AC-003 | REQ-003 | Given 50 MB of output, When the command runs, Then its live records hold 16 KB at most and the step says that more came | `stops at 16 KB of a very long output, at the end of a line, and says that more came` in `run-steps-live.vitest.ts` passes. The row first named `run-steps.vitest.ts` | Met | - | 5b58ef7d4c3 |
| AC-004 | REQ-004 | Given a running step with 30 lines, When it is drawn, Then five lines and `Elapsed` stand there | `a_running_box_ends_on_the_last_lines_and_the_clock` in `src/layout/live.rs` passes, and `pictures/c120-3-output-longer.png` shows it | Met | - | 5b58ef7d4c3 |
| AC-005 | REQ-005 | Given a running command of Claude Code, When it is drawn, Then no empty output rows stand there | `step_lines_count_the_clock_of_a_running_box` in `src/components/step_row.rs` passes, and `pictures/c120-4-silent-command.png` shows it. The row first named `tests/live.rs` | Met | - | 5b58ef7d4c3 |
| AC-006 | REQ-006 | Given live lines and a result, When the result arrives, Then the step holds the result once | `a_command_at_work_grows_until_its_result` in `src/state/live.rs` passes | Met | - | 5b58ef7d4c3 |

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

All 6 criteria are `Met` with evidence from the final code. None is waived or superseded.
<!-- /ANCHOR:closure -->
