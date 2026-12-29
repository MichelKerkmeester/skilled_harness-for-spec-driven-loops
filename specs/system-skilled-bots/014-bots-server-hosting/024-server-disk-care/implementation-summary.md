---
title: "Implementation Summary"
description: "One script shows, limits and checks the disk use of a bots server, and the Mac warns once a day. Built and reviewed, the server gets it next."
trigger_phrases:
  - "server disk care implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/024-server-disk-care"
    last_updated_at: "2026-12-29T12:52:51Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the phase on local main after review round 3"
    next_safe_action: "Verify the Linux suites of 77eb9cb0175, push, then set the limits on the server"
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
    completion_pct: 80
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

A bots server now tells its owner when a disk gets full. `server-space.sh setup` limits the Docker build cache and stores the warning limits. `check` compares the free space with them, and `show` names what can be cleaned. The Mac that unlocks the server asks once a day over the same SSH door and shows a notification while the space is low. Nothing is ever deleted, and Docker is never restarted by the script.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `backend/scripts/server-space.sh` | Added | Setup, check and overview of the disk |
| `backend/scripts/server-vault.sh` | Modified | The third door word `space` and the verb `update-door` |
| `backend/scripts/mac-unlock.sh` | Modified | One question a day and its notification |
| Three test files | Added, modified | Cases for each rule and each refusal |
| `INSTALL-GUIDE.md` section 3.18, `docker/README.md` and the other guides | Modified | Sizes, setup, warning and clean-up for any server |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built by a worker in a copy, reviewed in three rounds and committed on `main` as 4b0c6bd2bf0. The server gets it with the update of phase 022.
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
| Review | Round 3 ends with 0 P0 and 0 P1 open. Three of its four P2 are repaired, one stays open on purpose, `scratch/review.md` |
| `shellcheck` and `bash -n` on the three scripts | Exit 0 |
| Three test files on Linux before round 3 | 126 passed, 1 skipped |
| Whole suites on the final commit | Not run yet |
| Limits on the server and the warning on the Mac | Not run yet |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The Mac has to be awake.** A Mac that sleeps for days shows no warning in that time.
<!-- /ANCHOR:limitations -->

---


