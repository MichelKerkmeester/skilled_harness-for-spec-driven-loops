---
title: "Goal: Bladebro with Chromium on Linux"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/010-bladebro-linux-test"
    last_updated_at: "2026-12-26T12:15:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with every criterion met"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-010-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Bladebro with Chromium on Linux

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator knows from measured rows whether bots on a Linux server can use a browser through Bladebro and what that costs in safety.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Every run happens in a throwaway container with test pages. No login, no real profile and no paid run. |
| D2 | A looser setting exists only in a test copy. The shipped container and the bots runtime stay as they are. |
| D3 | A row counts as working only with the sandbox of Chromium on. |
| D4 | Bladebro is 4.11.0 in every row. The 4.8.2 on this Mac stays. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `scratch/report.md` has a row for Chromium and for the capture suite in each of the four settings: shipped, `chroot` allowed, open `/proc` and both.
- [x] `scratch/report.md` has a row per step of the Bladebro walk on arm64 and on amd64: open, read, click, fill, picture and state after a restart.
- [x] `scratch/report.md` names the start flags of Chromium and what a page reached: a file, a service on the machine and another container.
- [x] `scratch/report.md` says whether Bladebro runs inside the capture lock and starts with a recommendation on the setting and on a later build.
- [x] `docker ps -a --filter name=sw-blade- -q` prints nothing.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/010-bladebro-linux-test --strict` prints `RESULT: PASSED`.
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
| Approval | Done | The operator answered "yes make phase for bladebro testing" on 2026-12-26, to the question whether to run the `chroot` test and then plan the browser item |
| Test | Done | The setting rows, the walk, the reach rows and the `agent-browser` rows stand in `scratch/report.md` |
| Report reviewed | Done | scratch/review.md ends with P0: 0 P1: 0 P2: 0 in round 3, scratch/hidden.txt explains the failed case |

### Deviations and findings

| Item | Note |
|------|------|
| Plain Linux host | The row without a container needs the server of the operator and stays open until then |
| Bladebro switches the sandbox off by itself | In the shipped setting it starts Chromium again with `--no-sandbox` and exits 0, so an exit code alone does not prove a safe run |
| Automatic updates | The operator asked on 2026-12-26 to keep Bladebro updated automatically on this Mac and in the cloud. That differs from D4 here and from the pin in the Bladebro skill. The test keeps 4.11.0, the updates are work of their own |
| Answer on `chroot` | The operator answered "2: yes" on 2026-12-26 to "May the server container allow the `chroot` call?", asked with the recommendation to allow it only once a browser for bots is built. The open `/proc` was not asked and stays closed |
| Answer on the updates | The operator answered "3: yes" on 2026-12-26 to "May the automatic Bladebro update go live on this Mac?", asked with a trial in a throwaway folder first. The choice of the browser for bots is still open |
| Wish for the browser of bots | The operator said on 2026-12-26: "we want a browser like aside where the agent can use browser use skill like we have for aside so it can not only use cli and stuff but also clicking manually". Measured in `scratch/agent-browser-hands.txt`. The build has to add a lane for it to the skill `mcp-browser-use` |
<!-- /ANCHOR:log -->
