---
title: "Goal: Phase 24: server-disk-care"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "server disk care goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/024-server-disk-care"
    last_updated_at: "2026-12-29T17:03:43Z"
    last_updated_by: "claude"
    recent_action: "Marked the phase complete"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-023"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 24: server-disk-care

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Any user keeps the disk of a bots server free with one script, limits of their own choice and a warning in time.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The limits live on the server. Without own limits the check warns below 15 percent free. |
| D2 | The script deletes nothing and never restarts Docker. It prints the line instead. |
| D3 | The key of the Mac gains one word that only reads sizes. |
| D4 | Everything works without a Mac and without the encrypted folder. |
| D5 | The server of the operator warns below 40 GB on its disk and 15 GB in the encrypted folder, with a cache limit of 10 GB. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run` in the bots backend prints no failed test, on macOS and on Linux.
- [x] `scratch/review.md` ends with no open P0 and no open P1.
- [x] `scratch/server.txt` shows the active cache limit, both disks and one warning on the Mac.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/024-server-disk-care --strict` prints `RESULT: PASSED`.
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
| Request | Decided | Operator, 2026-12-29: "yes to both", then "also make all this server optimization part of skilled bots and not just a local thing" |
| Design | Written | `plan.md` section 3 |
| Server limits and live warning | Done | scratch/server.txt, cache limit active and one warning on the Mac on 2026-12-29 |
| Phase | Complete | 2026-12-29: every row met, whole bots suite green on macOS and Linux in run 52562227889 |

### Deviations and findings

| Item | Note |
|------|------|
| Reading of the request | "All this server optimization" is taken as the cache limit, the warning, the sizes and the clean-up. The daily tool updates and the encrypted folder were already part of the skill |
<!-- /ANCHOR:log -->
