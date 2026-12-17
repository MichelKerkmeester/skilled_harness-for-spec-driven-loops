---
title: "Implementation Summary"
description: "Planning stub for the hop-0 operator instruction carry. Not started: the packet records the design, the planned files and the pending acceptance criteria only."
trigger_phrases:
  - "carry operator instruction implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction"
    last_updated_at: "2026-12-17T06:16:26Z"
    last_updated_by: "planner"
    recent_action: "Filled the planned packet docs from the 061 facts"
    next_safe_action: "Implement the hop-0 instruction carry and its hop-2 claim test"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-001-carry-operator-instruction"
      parent_session_id: null
    completion_pct: 0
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
| **Spec Folder** | 001-carry-operator-instruction |
| **Status** | Planned — not started |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Not started. This planned packet records how to capture the operator's hop-0 instruction once, carry it unchanged in the relaunch record across every hop, and print it verbatim at claim inside a boundary that is random per render under a history preamble, bounded by a character budget.

### Phase 1: carry-operator-instruction

Today the operator's original instruction survives after one or more hops only as the agent's paraphrase in the handoff note, and History Lookup works only for 30 minutes after a claim. When built, every hop's claim will show the operator's own first instruction verbatim, labelled as history from the first session and not a standing instruction.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| _None yet_ | — | Not started; the planned change set is in `spec.md` section 3 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not started. The planned delivery captures the hop-0 instruction at the first `prepare` when `SKILLED_LOOP_HOPS=0` into the relaunch record that `core.preparePending` writes, carries it unchanged across later hops, renders it at claim behind the history preamble and per-render random boundary within the character budget, and proves a hop-2 claim prints the hop-0 text exactly.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Store the instruction in the relaunch record that `core.preparePending` writes, not in the handoff note | The note holds the sending agent's paraphrase, while the relaunch record is created by `prepare` and carried unchanged across hops |
| Capture only at the first `prepare` when `SKILLED_LOOP_HOPS=0` | After hop 1 a session's first message is the claim seed, and transcripts mix seeds and hook text into the user role |
| Print the text at claim under a preamble and a boundary random per render | `.skilled/commands/speckit/handoff.md:156` warns that old answers are read as standing instructions, so the text must be framed as history and delimited unpredictably |
| Borrow the design only from Hapimatic | Hapimatic is AGPL-3.0, so no code is copied |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Strict spec validation (`validate.sh --strict`) | Pending — this is a planned packet and implementation has not started |
| Hop-2 carry test (`node --test .skilled/hooks/session-handover/tests/`) | Pending — not started |
| Existing handover suite baseline | Pending — not started |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not started.** The design, planned files and acceptance criteria are recorded, but no code or test has been written. Workaround: implement the tasks in `tasks.md` before relying on the carry behavior.
2. **Character budget value is open.** The facts require a character budget but name no number. Workaround: choose one fixed limit at implementation and assert it in the hop-2 test.
3. **Hapimatic is AGPL-3.0.** Only the design model is borrowed from `server/src/contextReset/render.ts`; no code may be copied. Workaround: implement from the described behavior and the cited Skilled files.
<!-- /ANCHOR:limitations -->
