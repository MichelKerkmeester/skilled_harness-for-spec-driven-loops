---
title: "Goal: Docker image"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/005-docker-image"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-005-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Docker image

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One build and one start command give the same working bots host on every Linux server, without wider rights than bots have today.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The image holds tools and not the repository. |
| D2 | A tool whose sandbox cannot start under a safe filter is refused in the image. |
| D3 | A Vibe sign-in with a token file is tried only after a yes of the operator. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `docker/check-image.sh` exits 0: build, start, five versions, sandbox, stub bot, recreate, rebuild and stop.
- [ ] `docker inspect` of the running container shows all capabilities dropped, `no-new-privileges`, no socket, no port and a user that is not root.
- [ ] `scratch/sandbox-trial.md` has a row for each tool with the setting and the printed result.
- [ ] A search for a planted secret in `docker history` and in the layers prints nothing.
- [ ] The README leads to a first run in ten steps or fewer.
- [ ] The job `bots-image` is green on Intel and ARM. Open until the operator approves a push.
- [ ] `acceptance-criteria.md` in this phase has 19 rows with status `Met`.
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
| Build | Pending | No work order of this goal has landed |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
