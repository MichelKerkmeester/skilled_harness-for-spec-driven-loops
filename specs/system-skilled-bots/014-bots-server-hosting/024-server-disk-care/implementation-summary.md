---
title: "Implementation Summary"
description: "Planned, nothing is built. One script will show, limit and check the disk use of a bots server."
trigger_phrases:
  - "server disk care implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/024-server-disk-care"
    last_updated_at: "2026-12-29T11:29:53Z"
    last_updated_by: "generate-context"
    recent_action: "Repaired the findings of both review rounds"
    next_safe_action: "Verify the copy on Linux, then run review round 3"
    packet_purpose: "Purpose: Any user can keep the disk of a bots server free with one script, limits of their own choice and a warning in time."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-024-server-disk-care"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "9e134758-3672-4e4d-95ad-699eedd2411a"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T11:29:53Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 65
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
| **Spec Folder** | 024-server-disk-care |
| **Completed** | Open, planned only |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing yet. The change will land in `server-space.sh`, `server-vault.sh` and `mac-unlock.sh`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None | - | The build has not started |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered yet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The server decides, the Mac only shows | A user without a Mac gets the same check |
| A share of the disk as default | A fixed size warns each day on a small server |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `df -Pk / /srv/bots-vault` and `docker system df` on the server | 165 GB and 69 GB free, 17.4 GB of build cache |
| Everything else | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The Mac has to be awake.** A Mac that sleeps for days shows no warning in that time.
<!-- /ANCHOR:limitations -->

---


