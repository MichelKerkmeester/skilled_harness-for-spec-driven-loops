---
title: "Goal: Automatic Bladebro update"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update"
    last_updated_at: "2026-12-26T14:50:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Installed the job and closed the phase"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-011-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Automatic Bladebro update

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Bladebro on this Mac stays on the newest release that passed its checks, without a window on the screen and without a broken install.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A new version runs only after the digest file of its release and the npm signatures passed. |
| D2 | No browser start may show a window or take the focus, in the trials as well as in the job. |
| D3 | The job goes live on this Mac only after a second model found no P0 and no P1 and the trial cases passed with that same script. |
| D4 | The first install stays a step by hand at the pinned 4.8.2. The job only moves an existing install forward. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `scratch/review.md` ends with `COUNTS p0=0 p1=0`.
- [x] `scratch/` holds the output of the trial cases, each with the version and the exit code its case expects.
- [x] `auto-update.sh status` on this Mac names the job, and `bladebro --version` prints the newest release on npm.
- [x] `bash .skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` exits 0 on the updated install.
- [x] The documents of the skill say what the job does, how to go back and how to stop it.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update --strict` prints `RESULT: PASSED`.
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
| Approval | Done | The operator wrote on 2026-12-26 "we sdhould also keep bladeebro updaetd automatically on this mac and cloud" and answered "yes" to "May the automatic Bladebro update go live on this Mac? It is not built yet, and I'll ask only after it has been tried in a throwaway folder." |
| Script | Reviewed and committed | Review 3 found no P0 and no P1, twelve cases on macOS and six on Linux passed with that same script, commit `60c9925085a` |
| First run of the job | Done | `scratch/job.txt`: 4.8.2 to 4.11.0, exit 0, health check exit 0, no window |

### Deviations and findings

| Item | Note |
|------|------|
| No window | The operator wrote on 2026-12-26 "stop spamming browserts while im working only headless not impacting my view". A trial had opened Chrome. The test now starts it through a script that always adds the switch for no window |
| Trial cases | The plan named five. The three reviews found more ways a run can be killed, so there are twelve |
| Cloud | A job in the cloud waits for the browser phase for Linux, because the bots container has no browser yet |
<!-- /ANCHOR:log -->
