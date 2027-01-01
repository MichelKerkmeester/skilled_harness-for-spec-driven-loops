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
    recent_action: "Closed the phase"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close"
      parent_session_id: null
    completion_pct: 100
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
| **Completed** | 2027-01-01 |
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
| 88 detail files in the six other systems | Renamed | The same rule |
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
| The five evidence files of phase 007 have hyphens in their names now | Michel asked for it after the close. The loop contract is pinned again and still counts 23 verified steps |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `gate.sh` and `gate2.sh` | passed before the landing |
| `same.py` on nine repositories | 0 differences |
| Vocabulary test in CI | red on ae9eb4877b8, fixed in 6b91c36aa1b |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. The Moneybird job skill-health is red on 3a7e952, because that commit changes three SKILL.md files without a `Regression-Test:` trailer. Every other step of the job passed, and the next push gets its own range.
2. Changelogs, specs and run reports keep the old names, because they record the past.
<!-- /ANCHOR:limitations -->
