---
title: "Implementation Summary: 009-file-names"
description: "Skilled names its catalog files by one rule, and the validator refuses any other name."
trigger_phrases:
  - "009-file-names implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/009-file-names"
    last_updated_at: "2027-01-01T11:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Renamed the files in Skilled"
    next_safe_action: "Rename the files in the other systems"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close"
      parent_session_id: null
    completion_pct: 50
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 009-file-names |
| **Completed** | In progress |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Skilled names its catalog files by one rule, and the validator refuses any other name. The index stays `feature-catalog.md`. A single detail file is `features.md`. Several are `features--<subject>.md`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| 80 detail files in `.skilled/skills/` | Renamed | One rule for every name |
| `validate_catalog_package.py`, `consolidate_catalog.py` | Modified | Check and write the names |
| `check_authored_name_kebab.py` | Modified | Accept the double hyphen for catalog files only |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

One script resolved each path on disk before it changed a name. Ten places it could not resolve were changed by hand.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The Transcriber app catalog follows the same names | One rule for every catalog. It is the lead's reading of Michel's answer |
| The old evidence files of phase 007 keep their underscores | The closed loop contract names them as protected |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `gate.sh` and `gate2.sh` | passed before the landing |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. The other systems follow in the next landings.
<!-- /ANCHOR:limitations -->
