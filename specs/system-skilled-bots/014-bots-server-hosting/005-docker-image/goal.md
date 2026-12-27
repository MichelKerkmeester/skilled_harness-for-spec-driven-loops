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

- [x] `docker/check-image.sh` exits 0: build, start, five versions, sandbox, stub bot, recreate, rebuild and stop. Evidence: Image-on-amd64.log:2540-2550 and Image-on-arm64.log:2508-2518 show ok build and ok start and ok versions and ok sandbox and ok stub bot and ok recreate and ok rebuild and ok stop on both processors.
- [x] `docker inspect` of the running container shows all capabilities dropped, `no-new-privileges`, no socket, no port and a user that is not root. Evidence: scratch/inspect.txt.
- [x] `scratch/sandbox-trial.md` has a row for each tool with the setting and the printed result. Evidence: scratch/sandbox-trial.md:91-95 holds one row per tool with its setting and its printed result.
- [x] A search for a planted secret in `docker history` and in the layers prints nothing. Evidence: scratch/image-secrets.txt.
- [x] The README leads to a first run in ten steps or fewer. Evidence: docker/README.md:7-67 numbers steps 1 to 10 and step 10 installs and enables the first bot at docker/README.md:62-67.
- [x] The job `bots-image` is green on Intel and ARM. Open until the operator approves a push. Evidence: Image-on-amd64.log:2540-2550 and Image-on-arm64.log:2508-2518 pass the full check on amd64 and arm64.
- [x] `acceptance-criteria.md` in this phase has 19 rows with status `Met`. Evidence: all 19 rows are Met.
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
| Build | Done | Commits 005d4ab9ef1, 34daf3a1c5c and 5dbde905bcb, image jobs green in GitHub run 52014112674 |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
