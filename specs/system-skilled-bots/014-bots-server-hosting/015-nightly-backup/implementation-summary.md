---
title: "Implementation Summary: Nightly backup to the Mac"
description: "The state of the phase nightly backup to the mac: built, tested and set up on the real server, with the seven nights still to count."
trigger_phrases:
  - "nightly backup to the mac implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/015-nightly-backup"
    last_updated_at: "2026-12-29T20:35:14Z"
    last_updated_by: "generate-context"
    recent_action: "Set the backup up live, measured the pause and restored a fetched file"
    next_safe_action: "Verify the first night on 2026-12-30 with mac-backup.sh status and fill nights.txt"
    packet_purpose: "Purpose: A lost server costs at most one day of bot data, and nobody has to think of the backup."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/014-bots-server-hosting/015-nightly-backup/scratch/standstill.txt"
      - "specs/system-skilled-bots/014-bots-server-hosting/015-nightly-backup/scratch/restore.txt"
      - "specs/system-skilled-bots/014-bots-server-hosting/015-nightly-backup/scratch/nights.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-nightly-backup"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "113edbba-8d3e-4258-b464-7e0f6ee64c23"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T20:35:14Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 85
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|---|---|
| **Spec Folder** | 015-nightly-backup |
| **Completed** | Not completed |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The Mac can fetch one encrypted backup a night, and the bots stand down and up again by themselves for it. A mark in the state root names the backup and holds the old role. The serve process holds its jobs while the mark stands and gives the role back when the backup died.

### Files Changed

| File | Change |
|------|--------|
| `backend/lib/host-hold.ts` | New. The mark, the one rename that lowers the role and the one that gives it back |
| `backend/lib/bridge.ts`, `backend/state-service/server.ts` | A standby host asks the service for manual runs only, since 1.18.2.0. A scheduled run that is claimed all the same goes back to the service |
| `backend/lib/host-backup.ts` | `createNightlyBackup`: hold, lower, wait, pack, give back, send |
| `backend/lib/serve.ts` | Holds the jobs during a backup and ends the marks of dead ones |
| `backend/lib/state-root.ts` | A role set by hand removes the marks and the files that lower the role first |
| `backend/lib/request-drain.ts`, `backend/lib/installer.ts` | A drain pass stops on a host that went to standby and opens no waiting time. A chat message that was claimed just before goes back to the inbox |
| `.skilled/bin/bots.cjs` | `--give-role-back`, a dash for standard output and exit code 7 |
| `backend/scripts/server-vault.sh` | The verbs `backup` and `backup-key` and the fourth door word |
| `backend/scripts/mac-backup.sh` | New. The nightly job on the Mac |
| `INSTALL-GUIDE.md`, `docker/README.md`, `ARCHITECTURE.md`, three backend READMEs | Setup, test restore, removal and the module rows |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

In small commits on the branch `cloud/nightly-backup`. It is not pushed and not on the server.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| The Mac pulls the file | A server that is taken over then cannot reach the Mac or delete old backups |
| The jobs are held, not only the role lowered | A due job on a standby host loses its fire |
| Setting a role by hand ends the backup | The mark is gone, so nothing raises that role later |
| The standby host file is written at the start and renamed into place | `bots host role` removes it first, so the role cannot go down after a person set it |
| The bridge waits longer after each run it has to give back | The run is ready again at once, and the bridge would claim it over and over |
| A backup is dropped when bot data changed during the packing | A person can still answer a question by hand, and half of it could be in the file |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| `tests/host-nightly-backup.vitest.ts` | 31 passed |
| `tests/server-vault.vitest.ts` | 54 passed, 1 skipped, with a stand-in for `ssh-keygen` |
| `tests/mac-backup.vitest.ts` | 17 passed |
| `tests/bridge.vitest.ts` | 24 passed |
| `tests/drain-hold.vitest.ts` and `drain-lanes` | 14 passed |
| `tests/serve.vitest.ts`, `tests/host-backup.vitest.ts` | 52 and 46 passed |
| `tests/host-deploy.vitest.ts`, `request-queue`, `retry`, `import-closure` | 139 passed |
| Type check of `backend` | No error |
| Cases of the review | The case of each fault failed on the code before its repair. The case of the kept-alive job failed when its exemption was taken away |
| Trial with the real age and a live `bots host serve` on Linux | Stream, SIGKILL and restore worked in throwaway folders |
| Golden output of the command line | Cannot pass under an account named `bots`, because the test masks that name. The text was compared line by line and fits |
| Linux suite on 550a2de2278 | 7025 passed, 41 skipped, 0 failed. macOS runs on GitHub |
| The real server and a real Mac, 2026-12-29 | Two backups fetched, pause about 1.1 seconds, `scratch/standstill.txt`. Restored on the Mac and in a fresh Linux container, `scratch/restore.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The nights are not counted yet.** The job runs on the Mac since 2026-12-29, and seven nights have to give seven files.
2. **Webhooks.** An event that arrives while the intake is stopped is not received.
3. **Edits by hand.** An edit of the host file, or a mark deleted by hand, in the few microseconds in which a role changes can still be lost.
4. **bash 3.2.** `mac-backup.sh` avoids newer features, but no bash 3.2 was there to run it.
<!-- /ANCHOR:limitations -->
