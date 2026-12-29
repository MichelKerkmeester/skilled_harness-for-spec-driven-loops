---
title: "Implementation Summary: Nightly backup to the Mac"
description: "The state of the phase nightly backup to the mac: built and tested with stand-ins, not yet tried on the real server."
trigger_phrases:
  - "nightly backup to the mac implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/015-nightly-backup"
    last_updated_at: "2026-12-29T19:33:18Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Built the command, the door word, the Mac job and the guide"
    next_safe_action: "Set it up on the real server and measure the pause"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-nightly-backup"
      parent_session_id: null
    completion_pct: 60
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
| `backend/lib/host-hold.ts` | New. The mark and the one rename that gives the role back |
| `backend/lib/host-backup.ts` | `createNightlyBackup`: hold, lower, wait, pack, give back, send |
| `backend/lib/serve.ts` | Holds the jobs during a backup and ends the marks of dead ones |
| `backend/lib/state-root.ts` | A role set by hand removes the marks first |
| `backend/lib/request-drain.ts`, `backend/lib/installer.ts` | A drain pass stops on a host that went to standby and opens no waiting time |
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
| A backup is dropped when bot data changed during the packing | A person can still answer a question by hand, and half of it could be in the file |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| `tests/host-nightly-backup.vitest.ts` | 23 passed |
| `tests/server-vault.vitest.ts` | 52 passed, 1 skipped, with a stand-in for `ssh-keygen` |
| `tests/mac-backup.vitest.ts` | 13 passed |
| `tests/serve.vitest.ts`, `tests/host-backup.vitest.ts` | 52 and 46 passed |
| `tests/host-deploy.vitest.ts`, `request-queue`, `retry`, `import-closure` | 139 passed |
| Type check of `backend` | No error |
| Trial with the real age and a live `bots host serve` on Linux | Stream, SIGKILL and restore worked in throwaway folders |
| Golden output of the command line | Cannot pass under an account named `bots`, because the test masks that name. The text was compared line by line and fits |
| Both whole suites, the real server, a real Mac | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not tried live.** No Mac and no server ran it yet. The seconds of the pause are not measured.
2. **Webhooks.** An event that arrives while the intake is stopped is not received.
3. **bash 3.2.** `mac-backup.sh` avoids newer features, but no bash 3.2 was there to run it.
<!-- /ANCHOR:limitations -->
