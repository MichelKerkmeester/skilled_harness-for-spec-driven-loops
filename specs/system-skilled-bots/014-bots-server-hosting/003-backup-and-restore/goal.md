---
title: "Goal: Backup and restore"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/003-backup-and-restore"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-003-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Backup and restore

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An operator can lose a server and be back on another one, with the data intact and nothing done twice.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Encryption is `age` with a public key, so a server can make backups and cannot open them. |
| D2 | A restored host is always `standby`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/host-backup.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes with cases for the round trip, waiting work, permissions, bad archives and the key. Evidence: host-backup.vitest.ts holds 34 cases for the round trip and waiting work and permissions and bad archives and the key and the shard 3 logs pass the file on both platforms.
- [x] A backup made in one Linux container restores in another, and in ten minutes no request runs and no message leaves. Evidence: `scratch/two-hosts.txt` lines 419 to 463, eleven samples over ten minutes.
- [x] A search for a planted secret in the backup file and the temp folder prints nothing. Evidence: host-backup.vitest.ts:428 searches the backup file and the files around the source and finds no planted secret in either place.
- [x] `bots host backup` and `bots host restore` without a file or a key exit 2 and name the missing argument. Evidence: bots.cjs:1046 refuses a missing file for both verbs and host-backup.vitest.ts:504 to 512 checks exit 2 for missing file and key arguments.
- [x] `acceptance-criteria.md` in this phase has 9 rows with status `Met`. Evidence: nine rows read `Met` on 2026-12-27.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Done | Landed in the loop step land-backup. The container trial of 2026-12-27 found that a restore failed on the state volume of our own image, repaired and proven in `scratch/mount-restore.txt` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
