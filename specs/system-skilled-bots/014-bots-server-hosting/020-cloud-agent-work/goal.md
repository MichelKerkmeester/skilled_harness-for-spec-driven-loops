---
title: "Goal: Normal agent work on the server"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cloud agent work goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work"
    last_updated_at: "2026-12-28T19:13:14Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Normal agent work on the server

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator hands a normal task to an agent on the server from the Mac, closes the connection and later fetches finished commits.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Agent work runs in its own container and never sees a folder, login or secret of the bots. |
| D2 | Claude Code leads. It may start OpenCode Go workers itself. |
| D3 | The server gets no GitHub login. The Mac fetches the commits, and landing and pushing happen on the Mac. |
| D4 | The background sessions of Claude Code are used as they are. No session manager of our own is built. |
| D5 | Sessions run in the permission mode `auto`. A session never starts without checks. |
| D6 | Following sessions from the Claude app is a switch that is off until the operator turns it on. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `docker/check-image.sh` exits 0 with the step that proves the wall between the two containers.
- [ ] `scratch/live-job.txt` shows one real job from start to landed commit, with the connection closed in between.
- [ ] `scratch/suites.txt` shows the whole Mac suite and the whole Linux suite with 0 failed on one commit.
- [ ] `scratch/review.md` ends with no open P0 and no open P1.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work --strict` prints `RESULT: PASSED`.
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
| Request | Recorded | "Upgrade skilled bots with skill or update nested skills so it also properly supports just using it to run normal agent workflows in cloud", 2026-12-28 |
| Plan | Approved | The operator answered on 2026-12-28 to "Is this what you meant, and may I build it?": "Yes, build it (Recommended)". The option covers building and testing on the Mac, landing on Skilled main and setting up the second container on the server |
| Freedom of an agent | Decided | "Automatic check (Recommended)", 2026-12-28 |
| Claude app | Decided | "Yes, as a switch (Recommended)", 2026-12-28 |
| Memory | Chosen by the lead | 12 GB for agent work, as proposed in `spec.md`. One line in the Compose file changes it |
| Build contract | Written | scratch/build-contract.md freezes the names of the container, the verbs and the parts. No code yet, both logins on the server are absent |
| First reviews | Done | One review for each part, 4 P0 and 18 P1 in all, `scratch/review.md`. The repairs of parts 1 and 3 are written, part 2 needs one more |
| Trial with the real Claude Code | Done without a login | `scratch/session-trial-no-login.txt` and `scratch/cloud-trial-local.txt`, in local containers on the Mac, not on the server |
| Image check of the repaired container | Passed on arm64 | `scratch/image-check.txt`, six broken setups are refused. The profile of AppArmor was not tried, the Mac has none |
| Container and skill mode | Reviews finished | Three rounds each, nothing open in the container, three points of the mode wait for the verb, `scratch/review.md`. Not on main |
| Module and verb | Third review running | The second repair is joined with the other parts. The second trial found six more faults, all repaired there, `scratch/cloud-trial-second.txt` |
| Routing | Passed on the joined copy | 20 requests through both stages, `scratch/routing.txt`, and the vocabulary check of all hubs |
| Guides and changelog | Written in the joined copy | Setup, daily use, removal and v1.10.0.0. The removal commands were tried on throwaway containers, the login steps were not |
| Second container on the server | Running, waits for the logins | Both containers are healthy on image 1.1.0 since 23:33 on 2026-12-28, `scratch/server-setup.txt` |
| Old volumes and GitHub | Done | The operator chose "Yes, delete all three (Recommended)" on 2026-12-28, scratch/server-setup.txt. Every GitHub job is green after commit fada61a85ef and one repeat of two parts of the bots tests |
| Live trials | In progress | Both logins stand in agents since 2026-12-29. Three starts at once showed three faults, scratch/session-trial.txt, none repaired yet |
| Repairs of the live faults | Reviewed | Four repairs with cases, one review with 0 P0 and 2 P1, both repaired, scratch/review-live-repairs.md |
| Logins on the server | Done | "I did all terminal logins", 2026-12-29. Codex, Mistral and OpenAI in OpenCode and Vibe are each checked in the container |
| Pi-Bolt on the server | Done | "I also want pi bolt on the server and login to mistral, opencode and codex in there", 2026-12-29 |
| Automatic updates | Running in agents since 07:18 on 2026-12-29 | "Also make sure all cli's claude code, codex, opencode and pi bolt get automatically updated to their latest versions on server", 2026-12-29. It changes D2 of the parent, which fixes the versions |
| List on a cold disk | Repaired, reviewed | `scratch/list-cold-disk.txt`, 0 P0, 1 P1 repaired, the list answers in 72 seconds cold and 6 warm |
| Setup of a job copy | Measured, not built | `scratch/job-setup-trial.txt`, all packages, the Pi packages and the Claude plugin install without a question |
| Same extensions | Asked, not built | "And thst they have same extensions, plugins, etc installed as we have on this mac inside skilled repo", 2026-12-29 |
| Documented commands | Two open | scratch/docs-trial.txt, the Claude app switch starts no process and open needs a terminal of the operator |
| Claude app switch | Repaired, not tried live | c033c54eccb, `app on` waits for a steady process and goes off again with the next step. The one-time yes to Remote Control needs a person at a terminal, as the Claude Code documentation says |
| Removal commands | Proven | scratch/docs-trial.txt, on a throwaway project |

### Deviations and findings

| Item | Note |
|------|------|
| Facts from the documentation of Claude Code | Read on 2026-12-28: background sessions go on after the terminal closes, a restart of the machine stops them and keeps the conversation, and a permission question is answered by opening the session. Containers, and a message to a session that still works, are not described |
| One file more than planned | `backend/scripts/cloud-server.cjs` holds what runs in the container. It keeps the task and the package out of every shell line, which NFR-S02 asks for |
| One commit without history goes to the server | All of HEAD is 2.6 GB, one commit 694 MB and a later one 0.6 MB. An agent there sees no older commits |
| Jobs run without the MCP servers of a project | Claude Code asks for a yes for them that nobody on the server can give, and the job would wait for ever |
| The app switch serves one session | The Claude app gets one session at a time, in the reserved job `app`, so its commits come back through the same `fetch`. Several at once would share one folder, which REQ-004 forbids |
| An open vault was reported as locked | The setup check on the real server showed it on 2026-12-28. It tested only whether the mount point exists. Repaired in a6881610793 with a case that runs the shell line |
| Five GitHub jobs failed on b14ac2e6d50 | The new mode changed counts, a folder list, the skill graph and a Vibe link that nobody had refreshed. Repaired in 550f107963d |
<!-- /ANCHOR:log -->
