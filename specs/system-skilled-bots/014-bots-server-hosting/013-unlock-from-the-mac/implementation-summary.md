---
title: "Implementation Summary: Unlock from the Mac"
description: "The lock, the Mac part and the guide are built and proven in containers. The proof on a real server is open."
trigger_phrases:
  - "unlock from the mac implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac"
    last_updated_at: "2026-12-27T10:27:01Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the unlock on local main after both suites passed"
    next_safe_action: "Ask for the push, then prove the unlock on the rented server"
    packet_purpose: "Purpose: A copied disk of the server shows no login and no bot data, and after a restart the bots come back without a word typed by the operator."
    blockers: []
    key_files:
      - "scratch/unlock-trial.txt"
      - "scratch/marker-search.txt"
      - "scratch/review.md"
      - "scratch/lead-findings.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-013-014"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "052e0b0c-9772-416e-9e30-9f3ff294f69d"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T10:27:01Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 90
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

Everything the bots keep on a Docker host can sit in one encrypted file. After a restart the Mac of the operator opens it, and nobody types anything. A copied disk shows no login and no bot data.

The first full trial also found a fault that hits every host that runs `bots host serve`. A scheduled job that had never run was forgotten over a restart. A missed job now runs once afterwards.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with a dot.

| File | Action | Purpose |
|------|--------|---------|
| `scripts/server-vault.sh` | Created | Makes, opens and closes the encrypted file on the server |
| `scripts/mac-unlock.sh` | Created | Keeps the key on the Mac and hands it over after its checks |
| `docker/compose.vault.yaml` | Created | Puts every folder and log of the container into the file |
| `runtime/lib/serve.ts`, `runtime/lib/serve-seams.ts` | Changed | Remember from when on a job is owed a run |
| `runtime/tests/server-vault.vitest.ts`, `runtime/tests/mac-unlock.vitest.ts` | Created | The cases of both scripts |
| `runtime/tests/serve.vitest.ts` | Changed | The cases of the missed job |
| `.github/workflows/bots-runtime.yml` | Changed | A job with the real cryptsetup on Ubuntu |
| `INSTALL-GUIDE.md`, `docker/README.md`, `scripts/README.md`, `README.md` | Changed | Setup, recovery, lost Mac, lost server and limits |
| `changelog/v1.5.0.0.md` | Created | The release note of the skill |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Three workers built the parts in copies. A second model reviewed them in three whole rounds and two narrow checks. Six full trials ran with a server, a Mac and a private network in containers, the last one on the final code. The build landed on local `main` as 05e206f4bfc. Nothing was pushed and nothing was installed on the Mac.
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
| Whole disk of the locked server searched | 0 hits for five markers and both keys, `scratch/marker-search.txt` |
| Unlock from the Mac in the trial | Passed with nothing typed, `scratch/unlock-trial.txt` |
| Job missed while locked | Ran once and stayed at one through two more restarts |
| Removed key and recovery key | The first was refused, the second opened the file |
| Whole suite on the Mac, b75c3eb8631 | 6641 passed, 0 failed |
| Whole suite on Linux, b75c3eb8631 | 6625 passed, 0 failed |
| Second model | `COUNTS p0=0 p1=0`, `scratch/review.md` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A running server is open.** Somebody who controls it can read the logins. Separate logins that can be revoked limit the harm.
2. **The Mac must be awake.** After a restart of the server the bots wait until the Mac is online.
3. **Not proven on a real server.** All trials ran on arm64 in containers. The rented server and the Ubuntu job on GitHub are open.
4. **The job is not on the Mac yet.** Its install needs its own yes.
5. **A job file edited by hand while the process is down** can start once for a time from before. No command makes that edit.
<!-- /ANCHOR:limitations -->
