---
title: "Implementation Summary"
description: "The focus walk reads pages with smooth scrolling right, and two recorder tests no longer depend on the speed of the computer."
trigger_phrases:
  - "bots timing tests implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/013-bots-timing-tests"
    last_updated_at: "2026-12-23T21:13:45Z"
    last_updated_by: "claude-code"
    recent_action: "Landed on main, Bots Runtime Tests is green"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-bots-timing-tests"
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
| **Spec Folder** | 013-bots-timing-tests |
| **Completed** | 2026-12-23 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The factory now tells the truth about keyboard focus on a page that scrolls smoothly. Before, it took the picture with focus while the page still moved, so an element without any visible focus passed as fine. Two tests of the step recorder no longer fail because a runner is busy.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/factory/capture.ts` | Modified | Ends smooth scrolling before the focus walk |
| `runtime/tests/run-steps-runner.vitest.ts` | Modified | Measures only the recorder, waits for the recorded piece and keeps the whole-run comparison in the stress run |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Processes that compete for the slow cores of the computer brought the CI failures back. The old and the new focus walk then ran at the same time under the same load. The stop test ran once with a broken limit, and the whole bots suite ran last.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Leave the step recorder alone | Under load the runner waited 608 to 857 ms for it, and the rest of the lost time lay outside the recorder |
| Measure from the ended child to the gap record | That is the only part the limit covers, so the rest of a busy computer cannot fail the test |
| Keep the comparison of whole runs in the stress run | The suite already keeps its wall-clock limits there |
| Switch smooth scrolling off instead of waiting longer | A longer wait would fail again on a slower computer |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Focus walk under load, ten pages, old and new code together | Old code misread 8 of 9 pages, new code 0 of 9, both refused the first page |
| Recorder tests under load | 4 passed in each of three rounds |
| Stop test with the limit at 4,000 ms | 1 failed, as it must |
| Stress case | 2 passed |
| Whole bots suite and type check | 6,105 passed, 0 failed, 11 skipped, exit 0 in every part |
| Bots Runtime Tests on `main` at `b3690e5e316` | Success on the first attempt, run 51436090804 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Some smooth scrolling stays.** A script that scrolls smoothly by itself, or a style inside a shadow root, is not switched off. The walk can still misread such a page.
2. **Very slow computers.** With 14 competing processes and two Chromes at once the capture test ran into its limit of 120 seconds. CI has not shown that.
<!-- /ANCHOR:limitations -->

---
