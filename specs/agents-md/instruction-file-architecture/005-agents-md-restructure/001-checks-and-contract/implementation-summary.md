---
title: "Implementation Summary"
description: "Not started. The checks that guard AGENTS.md skip half their tests, enforce a byte limit nobody needs and cannot describe a repository that edits the shipped text on purpose."
trigger_phrases:
  - "checks and contract implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/001-checks-and-contract"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Start Setup in tasks.md after the operator approves the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-checks-and-contract"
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
| **Spec Folder** | 001-checks-and-contract |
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
| Checks before text | A red test after this phase can only come from the new text |
| Retired state goes first | The rewrite removes six sections. Without this state every updating project would keep them, above the new text in precedence |
| Presence instead of position | The clause has to be in the file. Where it stands no longer matters |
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
2. **Old copies.** The recorded history covers six release tags. An older project copy still has to be cleaned by hand.
<!-- /ANCHOR:limitations -->

---
