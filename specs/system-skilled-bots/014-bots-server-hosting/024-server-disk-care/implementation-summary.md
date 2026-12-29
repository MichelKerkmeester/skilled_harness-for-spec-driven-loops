---
title: "Implementation Summary"
description: "One script shows, limits and checks the disk use of a bots server, and the Mac warns once a day. Built, reviewed and set up on the server. Every row is met."
trigger_phrases:
  - "server disk care implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/024-server-disk-care"
    last_updated_at: "2026-12-29T17:03:43Z"
    last_updated_by: "claude"
    recent_action: "Marked the phase complete"
    next_safe_action: "None, the phase is complete"
    packet_purpose: "Purpose: Any user can keep the disk of a bots server free with one script, limits of their own choice and a warning in time."
    blockers: []
    key_files:
      - "scratch/server.txt"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-024-server-disk-care"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "ff1aed36-493b-4f8e-a87c-2e5508374b6b"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T16:57:20Z"
      locatorKind: "transcript_path"
      version: 1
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
| **Spec Folder** | 024-server-disk-care |
| **Completed** | 2026-12-29 |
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

Built by a worker in a copy, reviewed in three rounds and committed on `main` as 4b0c6bd2bf0. The server got it on 2026-12-29 with the build of 3f4f7d54b6e.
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
| Whole bots suite on the final commit | GitHub run 52562227889 (Bots Runtime Tests) on 3f4f7d54b6e: the three macos-latest shards 6965 passed, 40 skipped, 0 failed, the three ubuntu-latest shards 6957 passed, 48 skipped, 0 failed |
| GitHub | All 22 GitHub runs passed on 3f4f7d54b6e, `Bots Image` (52562227937, amd64 and arm64) included. |
| Limits on the server | Cache limit of 10 GB active, both containers healthy, `server-space check` exits 0, `scratch/server.txt` |
| Warning on the Mac | One log line for a low disk, still one after the next pass, limit set back to 40 GB, `scratch/server.txt` |
| Change after the review | 56188c38ff4 changed four lines of `mac-unlock.sh`, so that the clock ends the disk question instead of a count of naps. No second model reviewed this change. The lead read the diff on 2026-12-29 and the 45 cases of `mac-unlock.vitest.ts` passed on macOS and Linux in run 52562227889. The stamps of T002 to T006 stay at 77eb9cb0175 |
| Ticked rows | Tasks 9 of 9, acceptance criteria 8 of 8, checklist P0 7 of 7 and P1 8 of 8 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The Mac has to be awake.** A Mac that sleeps for days shows no warning in that time.
2. **A hung disk question can delay an unlock typed by hand.** The question holds the unlock lock until it ends after 20 seconds. This P2 of the review stays open on purpose, `scratch/review.md`.
<!-- /ANCHOR:limitations -->

---


