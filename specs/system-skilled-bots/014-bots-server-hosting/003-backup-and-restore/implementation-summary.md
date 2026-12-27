---
title: "Implementation Summary: Backup and restore"
description: "The state of the phase backup and restore: complete."
trigger_phrases:
  - "backup and restore implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/003-backup-and-restore"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "template-author"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-backup-and-restore"
      parent_session_id: null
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
| **Spec Folder** | 003-backup-and-restore |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots host backup` packs one state root and encrypts the pack with an age public key. The pack streams from tar into age. No readable copy lands on disk. The manifest holds counts and the source role and the format version only. A backup leaves out the status index. A backup also leaves out leases and locks and claims and per-run tokens and the registered roots file. A backup also leaves out request tmp files and stale channel session files and the drain backoff file.

A backup refuses on an active host. A backup also refuses on a held lease and on a running listener. A backup also refuses on a link in the source. A backup also refuses on low free space. Each quiet refusal names the command that stops the blocker.

`bots host restore` opens the backup into a staging folder beside the target. It checks both archive listings before it extracts a file. It refuses outside paths and links and a newer format version and a bad manifest. It refuses a wrong key and a malformed archive shape. It refuses a target that holds bot data. Empty folders and the setup host file and a built status index and the registered roots file do not count as bot data. An install record in the target still refuses a restore. The restore checks the target again before the swap.

A restored host reads standby. Waiting requests move to quarantine with the reason restored-waiting. Waiting messages become dead letters in the dead letter list. A queued message reads failed after a restore. A sending message reads unknown after a restore. Standing permissions and bypass files do not come back. Leases and locks and tmp files and claims and stale channel files do not come back from a crafted archive either. The report lists waiting work by id. The report also lists keychain secret names and executor kinds and schedule ids and rosters. The report holds names and counts only. The private key stays in the file the operator named. Bots never copies that key and never prints that key.

Becoming active stays a separate verb. `bots host role active` asks for a typed yes that the old host is off. Both backup verbs refuse inside a bot run. Both verbs take a missing file or a missing key as an exit 2 usage refusal. Both verbs print one json document with the --json flag.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts` | New module for the pack and the restore rules and the report |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | The backup leave-out rule beside the shared paths |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | One module row for the new module |
| `.skilled/skills/system-skilled-bots/runtime/tests/host-backup.vitest.ts` | 44 cases for the backup and the restore and the CLI verbs |
| `.skilled/skills/system-skilled-bots/runtime/tests/README.md` | One row for the new test file |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Help lines for both verbs |
| `.skilled/bin/bots.cjs` | The two verbs and the typed yes and the help text |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Section 3.14 and the first upgrade step |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/host-backup-restore.md` | Scenario BOT-208 for a lost host |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Index links for BOT-208 |
| `scratch/state-inventory.md` | The keep drop change list and the standby job table |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built tasks T001 to T008. A second model reviewed the build and found two P1 faults. A repair run fixed the faults from the first review. A second review found no P0 fault and no P1 fault. That review left one P2 fault for lock files from a crafted archive. The landed code holds a sweep for excluded paths and a case for that sweep. The lead landed the build as commit 5a556fb6a03 on main. GitHub ran the bots jobs on commit dd2a3cf713b with the same bots code. The six vitest shards passed on ubuntu-latest and macos-latest. Later trials with the real image found that a restore onto the state volume failed. The repair followed on 2026-12-27 and was reviewed by a second model.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Age with a public key | The server can make a backup and cannot open that backup. A stolen server gives away no old backup. |
| Tar streams into age | No readable copy of the state lands on disk. |
| Backup refuses active and leased and listening hosts | A live writer can change files during the pack. The refusal names the stop command. |
| Status index stays out of a backup | A live program writes that database. The first status read builds the index again from run records. |
| Restore always reads standby | Two servers must never run the same bot as active. Becoming active needs a typed yes that the old host is off. |
| Waiting work moves aside on a restore | A waiting request must not run by itself on a new host. A waiting message must not send by itself on a new host. The operator can start each item again. |
| Crafted archives get the same drop sweep | A backup leave-out list alone does not stop a crafted archive. The restore removes each excluded path from the staging tree. |
| Derived target files do not count as bot data | A built status index and the registered roots file rebuild by themselves. An install record still refuses a restore. |
| Free space guard floors at the encrypted size | A crafted manifest can claim a tiny size. The guard uses the larger of the manifest total and the encrypted file size. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| host-backup cases | `tests/host-backup.vitest.ts` passes 44 tests on the Mac on 2026-12-27. GitHub passed the first 34 of them on both systems |
| Whole bots suite | Six shard logs end with passed counts and no failed count in any shard tail |
| Typecheck | Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325 starts the typecheck step and line 331 shows the tsc command |
| Guide search | rg -n 'host backup' on INSTALL-GUIDE.md prints line 780 in section 3.14 and line 1070 as the first upgrade step |
| Playbook validator | REVIEW.md:7 records exit 0 for the validator run |
| Container round trip | Two containers with real age 1.4.0 move a host over in `scratch/two-hosts.txt`. Eleven samples over ten minutes show no request run and no message sent by the restored host |
| Backup with the app open | `scratch/ui-open.txt` makes a backup while `bots ui` runs, and the restored host builds its index and shows the same bots |
| Playbook scenario BOT-208 | The command block of the playbook ran with no word changed, `scratch/bot-208.txt` |
| Restore onto a volume | The first trial failed with `EBUSY`, because a mounted state root cannot be renamed. The restore now moves the entries into such a root, `scratch/mount-restore.txt` and `scratch/nested-mount.txt` |
| Acceptance rows | All nine rows read Met |
| Final batch | Commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A real macOS keychain secret has no trial record.** The report case reads names and backends from a vault index file.
2. **Inventory line numbers have moved.** scratch/state-inventory.md gives runner and drain lines from the build day. Current code holds those checks at later lines.
<!-- /ANCHOR:limitations -->

---
