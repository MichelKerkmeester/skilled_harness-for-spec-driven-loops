---
title: "Acceptance Criteria: Phase 7: step-search-and-depth"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "step search and depth acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/007-step-search-and-depth"
    last_updated_at: "2026-12-23T01:05:00Z"
    last_updated_by: "evidence-collector"
    recent_action: "Filled the rows with the evidence that was seen"
    next_safe_action: "Run the last gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-step-search-and-depth"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: step-search-and-depth

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/007-step-search-and-depth`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Codex run with its own tree that changed one file and added one, When the recorder writes the edit step, Then both files carry a patch that starts with `# all changes so far` | `cd .skilled/skills/system-skilled-bots/runtime && npm test -- tests/run-steps-diff.vitest.ts`, case (a). Seen: `compares the base commit with the file on disk` and the recorder case of the secret test. The file was in the run of 2 files with 18 tests passed on 2026-12-23 at 00:24 and did not fail in the whole run at 01:41 | Met | - | - |
| AC-002 | REQ-002 | Given a stored secret of three lines written into a new file, When the step is recorded, Then no line of the secret is in `events.jsonl` | `cd .skilled/skills/system-skilled-bots/runtime && npm test -- tests/run-steps-diff.vitest.ts`, secret case. Seen: `puts no line of a stored secret into the steps of a run`, in the same two runs | Met | - | - |
| AC-003 | REQ-003 | Given a link out of the tree, an ignored file and a repository config that names a textconv and a filter, When `fileDiff` runs, Then the first two give paths only and no configured program ran | `cd .skilled/skills/system-skilled-bots/runtime && npm test -- tests/run-steps-diff.vitest.ts`, cases (b) and (c). Seen: `shows nothing of a file that leaves the tree, is ignored, is binary or is too large` and `starts no program the repository names and leaves no copy behind`, in the same two runs | Met | - | - |
| AC-004 | REQ-004 | Given a live view with a match inside a folded step, When the operator presses `Ctrl+F`, types, then `Enter`, Then the step opens and the line is in view | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib live_find_jumps`. Seen: `live_find_jumps_and_opens_folded_step` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-005 | REQ-005 | Given a search text that no step holds, When the operator presses `Enter`, Then the view shows `no match` and does not move | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib live_find_without`. Seen: `live_find_without_match_moves_nothing` passed on 2026-12-23 at 01:14, and `find_line_reads_as_drawn` for the words `no match` | Met | - | - |
| AC-006 | REQ-006 | Given a picked folded step, and then an empty view, When the operator presses `c`, Then the whole step is copied, and on the empty view nothing is | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib live_copy_`. Seen: `live_copy_takes_whole_step` and `live_copy_on_empty_view_does_nothing` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-007 | REQ-007 | Given a step whose patch starts with the label, When it is drawn folded and open, Then `all changes so far` shows both times | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib live_label_`. Seen: `live_label_shows_folded_and_open` passed on 2026-12-23 at 01:14 | Met | - | - |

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

Every row is met on the uncommitted tree. The phase is not closed: task T020 is open.
<!-- /ANCHOR:closure -->
