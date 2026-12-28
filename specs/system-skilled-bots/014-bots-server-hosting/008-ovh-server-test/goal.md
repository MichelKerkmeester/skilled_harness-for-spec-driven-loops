---
title: "Goal: Test on a rented server"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/008-ovh-server-test"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-008-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Test on a rented server

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One pass on the server that matters, after all else is right, shows that an operator can really host bots there.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The operator rents, pays for and ends the server, a Contabo Cloud VPS 8 in the European Union. |
| D2 | A fault is repaired in the repository and never on the server alone. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `scratch/server-report.md` shows phases 001 to 007 as complete with a date before the day of renting.
- [x] The report has a run from the empty server to a scheduled bot by the guide alone, once with the image and once without it.
- [x] A port scan from another network finds no bots port and, after the Tailscale step, no SSH port.
- [x] After a reboot and a hard kill the run records show no missed and no double run.
- [x] Stub bots run for 24 hours and the number of runs equals the number in the schedule.
- [x] `rg -c 'not run here' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` counts only steps that did not run. Evidence: 5, each for a step that did not run on the server.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/008-ovh-server-test --strict` prints `RESULT: PASSED`.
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
| Check before renting and size advice | Done | `scratch/server-report.md`: seven phases complete, 4 cores with 8 GB and 75 GB advised, from a build measured on 2026-12-27 |
| Encrypted disk | Decided | An encrypted folder that the MacBook unlocks, phase 013. The operator said "Lets go for this plan yes" on 2026-12-27 |
| Server rented | Reported by the operator | "ive setup contabu, use aside browser use to access control panel and do your thing there" on 2026-12-27 |
| Control panel read | Done | The server runs in the EU and has a VNC console, `scratch/server-report.md`. The operator copied the key of this Mac over |
| Server closed and in the tailnet | In progress | Key-only SSH, firewall, updates, Docker, Tailscale and a healthy bots container, `scratch/server-report.md` |
| Scheduled stub bot | Passed both ways | With the image and without it on 2026-12-27, three faults repaired in the repository, `scratch/server-report.md` |
| Way in when Tailscale fails | Changed | The operator could not use the VNC console and said "i wont use it like this" on 2026-12-27. The Contabo firewall closes SSH instead, and its panel opens port 22 again when needed. The operator answered "do for me, use aside if needed". The firewall `skilled-bots` is assigned since 14:12 and holds one accept rule, UDP 41641. Opening and closing port 22 through the panel was tried |
| Reboot and hard kill | Passed | Two hard resets, a clean reboot and a hard kill, no double run, `scratch/server-report.md` |
| Pictures on the server | Approved, not run | The operator chose "Design checks too" on 2026-12-27: the AppArmor profile for `/usr/bin/bwrap` is loaded after the 24 hours and stays there. `scratch/picture-lock.sh` holds it with its way back. An automatic check refused the script before that answer |
| Unlock job on the Mac | Approved, not installed | The operator chose "Yes, install and keep (Recommended)" on 2026-12-28, for the job of install guide 3.16. It goes in with T013, after the 24 hours |
| Work on the server | Asked for | "Can we run remaining work in the cloud on that server to test it? Using same external agents opencode go agents orchestrated by a opus", and "Cli claude code is started, from there it can use cli mistral, pi, opencode. We install and setup all but use only cli opencode external orchestration for the work", 2026-12-28. It starts after T013, so each login lies in the encrypted folder |
| Public address | Removed | The operator chose "Remove the line (Recommended)" on 2026-12-28. Older commits still hold it |

### Deviations and findings

| Item | Note |
|------|------|
| Another provider | OVH was the plan and is sold out in Europe. The operator chose Contabo on 2026-12-27. The folder keeps its old name, because other documents point to it |
<!-- /ANCHOR:log -->
