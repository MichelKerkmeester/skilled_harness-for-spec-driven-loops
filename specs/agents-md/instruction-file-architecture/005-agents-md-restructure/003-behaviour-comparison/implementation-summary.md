---
title: "Implementation Summary"
description: "Not started. No one has measured whether agents follow the shorter AGENTS.md at least as well as the current one."
trigger_phrases:
  - "behaviour comparison implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/003-behaviour-comparison"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Wait for phase 002 and the operator choice of model, then start Setup in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-behaviour-comparison"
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
|---|---|
| **Spec Folder** | 003-behaviour-comparison |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing yet. This phase is planned.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| The documents of this folder | Created | The phase plan |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not started. `tasks.md` holds the ordered steps and the check for each one.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Use the existing runner | It already isolates the texts, shuffles the runs and resumes after a quota stop |
| Six scenarios | Each one probes a rule the rewrite changed: completion, the folder question, content as data, both sides of the confidence table and the rank of the repository block |
| Repeat before repair | Ten runs vary by chance. A repeat costs less than a wrong rewrite |
| A line fixed in advance | A line chosen after the numbers are known proves nothing |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Planning documents: `validate.sh <this folder> --strict` | Recorded in the parent `goal.md` log. Phase work not started |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Planned, not built.** Every line in `tasks.md` is still open.
2. **No live hook.** The fixture has no spec-gate hook, so the comparison shows that the text adds no question of its own. It does not test the hook.
<!-- /ANCHOR:limitations -->

---
