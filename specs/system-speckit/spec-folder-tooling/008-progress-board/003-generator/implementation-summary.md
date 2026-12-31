---
title: "Implementation Summary: Generator"
description: "The generator reads the records, keeps the notes and writes the board pages."
trigger_phrases:
  - "progress board generator implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/003-generator"
    last_updated_at: "2026-12-31T00:57:48Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Phase closed with evidence"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-sum-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-generator |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`board.cjs` has eight commands: `ask`, `set`, `note`, `build`, `published`, `todo`, `check` and `status`. Its libraries read the records, keep the notes, scan for private text, join the page and check it. Any doubt in a record means not Done.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers built it in a staging clone, and the lead moved it into the branch item by item with the loop runner. The code stands in commit `6d280357935`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One rule for each kind of record | Review rounds showed that special cases for ties, boxes and tables left gaps |
| A phase without a ticked box or a verdict is in review | A record without evidence proves nothing. 33 old phases changed from Done to review |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `check.cjs generator` | 284 passed, 0 faults |
| Own cases | 114 pass: board 81, guard 19, records 14 |
| 829 real boards before and after the last repairs | 37 phases changed from Done to review, each checked: 33 without a box, 4 with a row that says both Met and Unmet |
| Second model | `../008-loop-board-build/reviews/generator.md`, last look 0 P0 and 0 P1 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. A table that follows another one without a blank line is read with its header as a data row. A self-hosted GitLab without "gitlab" in its host gets a link in the GitHub form.
<!-- /ANCHOR:limitations -->

