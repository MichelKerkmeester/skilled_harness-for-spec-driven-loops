---
title: "Implementation Summary: Unlock from the Mac"
description: "The phase is planned and nothing of it is built. A trial showed that the lock works with two keys."
trigger_phrases:
  - "unlock from the mac implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac"
    last_updated_at: "2026-12-27T09:01:13Z"
    last_updated_by: "generate-context"
    recent_action: "Proved the narrow door and the copied server, wrote the contract and started three builders"
    next_safe_action: "Fix the findings in scratch/lead-findings.md, then merge the three copies"
    packet_purpose: "Purpose: A copied disk of the server shows no login and no bot data, and after a restart the bots come back without a word typed by the operator."
    blockers: []
    key_files:
      - "scratch/contract.md"
      - "scratch/lead-findings.md"
      - "scratch/copy-trial.txt"
      - "scratch/door-trial.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-013-014"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "0d2bf0a7-4ef5-4ccb-9616-0a8ba600af17"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T09:01:13Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 35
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
| **Spec Folder** | 013-unlock-from-the-mac |
| **Completed** | Not complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. The plan stands, and one trial in a throwaway container showed that the lock at its core works.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `scratch/lock-trial.sh` | Created | The trial, to run again |
| `scratch/lock-trial.txt` | Created | Its output |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The trial ran on 2026-12-27 on arm64 in a container that was removed after it. Nothing was installed on the Mac.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The Mac hands the key over | The server then holds nothing that could open the folder |
| An encrypted file and not a whole encrypted disk | It works on a normal OVH server without a new install |
| A key file and not the keychain | The keychain can ask in a window, and the file lies on an encrypted disk |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `scratch/lock-trial.sh`, marker search in the locked file | 0 hits, `scratch/lock-trial.txt` |
| Wrong key and removed key | Both refused with exit 2 |
| Recovery key | Opened the folder |
| Container with the folder missing | Did not start, exit 127 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A running server is open.** Somebody who controls it can read the logins. Separate logins that can be revoked limit the harm.
2. **The Mac must be awake.** After a restart of the server the bots wait until the Mac is online.
3. **A started copy may pose as the server.** T003 tries this before the build.
<!-- /ANCHOR:limitations -->
