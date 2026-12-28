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
    last_updated_at: "2026-12-27T11:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Wait for the server test and a yes to the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-015-014"
      parent_session_id: null
    completion_pct: 0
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

- [ ] The cases that kill the backup at each step pass, and the host is active after its next start.
- [ ] A restore from a fetched file lists the open questions, `scratch/restore.txt`.
- [ ] Seven nights give seven files on the Mac and no missed run, `scratch/nights.txt`.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and on Linux.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/015-nightly-backup --strict` prints `RESULT: PASSED`.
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

### Deviations and findings

| Item | Note |
|---|---|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
