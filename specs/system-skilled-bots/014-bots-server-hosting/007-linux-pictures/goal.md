---
title: "Goal: Factory pictures on Linux"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/007-linux-pictures"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-007-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Factory pictures on Linux

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A factory on a Linux server checks designs as on a Mac, with a lock that is at least as tight.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No capture ever runs without the lock. |
| D2 | A comparison uses pictures of one system only. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/factory-capture.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes in a Linux container with no case skipped for macOS. Evidence: scratch/lock-trial.md:15 records both suites passing in the Debian capture image with no case skipped and Bots-design-pictures-on-Linux.log:503-504 shows 119 passed on Linux.
- [x] A planted page and build script reach no file, no network and no process outside the lock. Evidence: scratch/linux-run.txt:2 and :3 show both cases passed on Linux.
- [x] Two captures of one commit on Linux are equal byte for byte. Evidence: factory-capture.vitest.ts:327-330 compares picture bytes and page values and Bots-design-pictures-on-Linux.log:477 shows that case passed on Linux.
- [x] Without `bubblewrap` the capture refuses and names the package. Evidence: capture-lock-linux.ts:130 returns the exact bubblewrap package text and Bots-design-pictures-on-Linux.log:407 shows the missing bubblewrap case passed on Linux.
- [x] On macOS the suite passes the same number of cases as before. Evidence: scratch/macos-count.txt, all 15 older cases still pass and 12 new ones came with them.
- [x] `acceptance-criteria.md` in this phase has 7 rows with status `Met`. Evidence: all 7 rows are Met.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/007-linux-pictures --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Build | Done | Landed on `main` in commit bb196d2b96e, repaired on 2026-12-27 |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
