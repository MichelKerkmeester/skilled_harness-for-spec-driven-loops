---
title: "Goal: Nightly backup to the Mac"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "nightly backup to the mac goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/015-nightly-backup"
    last_updated_at: "2026-12-29T19:54:29Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Repaired the twelve faults of the review"
    next_safe_action: "Set it up on the real server and measure the pause"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-015-014"
      parent_session_id: null
    completion_pct: 60
    open_questions: []
    answered_questions: []
---
# Goal: Nightly backup to the Mac

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A lost server costs at most one day of bot data, and nobody has to think of the backup.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The Mac fetches. The server never reaches the Mac and never holds the private key. |
| D2 | The host is active again after each backup, also after a crash. |
| D3 | The build waits for its own yes after the server test. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The cases that kill the backup at each step pass, and the host is active after its next start.
- [x] A restore from a fetched file lists the open questions, `scratch/restore.txt`.
- [ ] Seven nights give seven files on the Mac and no missed run, `scratch/nights.txt`.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and on Linux.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/015-nightly-backup --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Approval of the plan | Done | The operator chose "Yes, plan it (Recommended)" on 2026-12-27 |
| Build | Approved | The operator said "Night backup approved" on 2026-12-28. Both open questions take the proposed answers. It is built on the server, after the encrypted folder tests |
| Code | On main as 1.18.0.0 | `tasks.md` T003 to T006, 2026-12-29. The Linux suite passed on 550a2de2278, 7025 passed and 0 failed |
| Live setup | Done | 2026-12-29: door renewed, public key stored, two backups fetched by hand, the job on the Mac installed at 21:32, `scratch/standstill.txt` and `scratch/nights.txt` |
| Test restore | Passed | On the Mac and in a fresh Linux container, `scratch/restore.txt`. The server had no open question then |
| Review | Twelve faults found and repaired | The new cases in the four test files, 2026-12-29 |

### Deviations and findings

| Item | Note |
|---|---|
| Jobs are held before the role goes down | A due job on a standby host records a refusal and loses its fire, and a drain pass set a waiting chat message aside for good. The serve process now holds the jobs, and a held job runs after the backup |
| Three jobs run on during the packing | The credential gateway, the Signal daemon and the tunnel write no bot data by themselves. All other kept-alive jobs stop |
| The bytes leave after the role is back | They are encrypted into the temp folder of the container first, so a slow connection does not hold the bots up. The open file has no name by then |
| The command needs the serve process | Under launchd or systemd nothing could give the role back after a crash, so it refuses there with `backup-needs-serve` |
| The job looks every 15 minutes | It acts once a night from 03:00. A calendar time of launchd is not made up after a shutdown |
| The proof is a trailer | It belongs to the bytes before it and the server keeps nothing between two calls |
| A given back run blocked the queue | The service hands out the oldest run first, so a scheduled run in front kept manual runs from starting on a standby host. Since 1.18.2.0 a standby host asks for manual runs only, `tests/bridge.vitest.ts` |
<!-- /ANCHOR:log -->
