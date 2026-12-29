---
title: "Goal: Phase 22: bots-tool-updates"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots tool updates goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates"
    last_updated_at: "2026-12-29T07:57:38Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Run the image check and the review"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-022"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 22: bots-tool-updates

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A scheduled bot runs on the newest release of its AI tool without a person building an image.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Claude Code, Codex and OpenCode update each day. Pi and Vibe keep the version of the image. |
| D2 | A service of its own fetches the releases. `bots` can only read them. |
| D3 | A tool keeps its path, so an installed schedule needs no reinstall. |
| D4 | A replaced release stays for two days, longer than any bot run. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `docker/check-image.sh` of the bots skill exits 0 and prints `ok: newer tools`.
- [x] `scratch/trial.txt` shows a real update that `bots` uses and cannot write.
- [x] `scratch/review.md` ends with no open P0 and no open P1.
- [ ] `scratch/server.txt` shows the newest releases in `bots` on the server and a scheduled bot that completed.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates --strict` prints `RESULT: PASSED`.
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
| Request | Decided | Operator, 2026-12-29, to whether the container of the scheduled bots must update its AI tools every day: "Yes, update daily" |
| Code and cases | Done | Image check, trial and review passed. Whole suites on a24b05d234a: 6846 tests on d357c77769a, then the 48 connection cases on a24b27e17e3 on the Mac and 6901 tests on d357c77769a in four parts, then the 48 connection cases on a24b27e17e3 and the capture case eight times on a24b05d234a on Linux, 0 failed |
| Server | Open | Needs the new image and one scheduled run |
| Logins of the scheduled bots | Decided, not done | Operator, 2026-12-29: "we need logins for scheduled too all cli runtimes", "We do want normal subscription non api plans", for Vibe and "Also others", then "But add mistral api to cli opencode and pi bolt". Vibe needs a code change on Linux, planned as phase 023 |
| Last Linux check | Moved to the server | Operator, 2026-12-29, "On the server (Recommended)", after "Kill container now" for the test container on the Mac |

### Deviations and findings

| Item | Note |
|------|------|
| Writer | The lead wrote the code, not a worker as D4 of the parent says. A second model reviews it |
| D2 of the parent | It says that both containers update their own tools. A third service does it for `bots`, because a bot could otherwise replace the program of the next run |
| Schedule on the server | The installed schedule of `tick` runs a stand-in for Codex, the bots container has no login and `tick` is switched off. AC-004 needs a schedule with a real tool |
<!-- /ANCHOR:log -->
