---
title: "Goal: Phase 25: pi-bolt-for-bots"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi bolt for bots goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/025-pi-bolt-for-bots"
    last_updated_at: "2026-12-29T07:57:38Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the change of the image"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-025"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 25: pi-bolt-for-bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Pi-Bolt is the only Pi in the bots containers, and every `cli-pi` bot runs on it without a change to the bot.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Pi-Bolt answers to the name `pi`. Plain Pi leaves the image. |
| D2 | The image holds one fixed Pi-Bolt with a checksum. The `tools` service brings newer ones each day. |
| D3 | In `agents`, `pi` starts the Pi-Bolt that updates itself there. |
| D4 | The bot kind `cli-pi`, its command and its login place stay as they are. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `docker/check-image.sh` of the bots skill exits 0 and checks that `pi` is Pi-Bolt.
- [x] `scratch/review.md` ends with no open P0 and no open P1.
- [ ] `scratch/server.txt` shows Pi-Bolt under `pi` in both containers and one `cli-pi` bot that completed.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/025-pi-bolt-for-bots --strict` prints `RESULT: PASSED`.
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
| Request | Decided | Operator, 2026-12-29: "uninstall normal pi cli, only keep pi-bolt installed", then "its more performant and fitting" |
| Trial | Done | `spec.md`, Measured Behavior |
| Plan | Written | spec.md, plan.md and tasks.md pass the strict validation of 2026-12-29 |
| Build and review | Done | 2026-12-29: two review rounds in scratch/review.md, no open P0 or P1. The image check exits 0 on 6e7f1a06bb2 |
| Server | Open | The update of the server and one `cli-pi` bot after its login |
| Repairs and image check | Done | 2026-12-29: committed as 6e7f1a06bb2 without a push, the whole suite runs on the server |

### Deviations and findings

| Item | Note |
|------|------|
| Reading of the request | It answered a question about the scheduled bots, so it is taken as the containers of the server. The Mac of the operator is asked about on its own |
<!-- /ANCHOR:log -->
