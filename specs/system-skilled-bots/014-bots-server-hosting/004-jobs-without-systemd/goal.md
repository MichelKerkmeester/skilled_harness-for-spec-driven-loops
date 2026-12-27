---
title: "Goal: Jobs without systemd"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/004-jobs-without-systemd"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-004-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Jobs without systemd

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The same bots, installed with the same commands, run in a container that has no systemd and no extra rights.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only `SKILLED_BOTS_SCHEDULER=serve` picks this form. Nothing guesses it. |
| D2 | launchd and systemd stay as they are. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/serve.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes with ten job kinds, the times of `systemd-analyze` and both clock changes. Evidence: the times case at `tests/serve.vitest.ts:227` passes in `Bots-runtime-vitest-suites--macos-latest--1-.log:578` and in `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:536`.
- [x] A bot with a five minute schedule and the stub executor has twelve runs in one hour in a plain container, each within its minute. Evidence: `scratch/hour.txt` ends with `RUNS 12 LATE 0`, each run started within 2 seconds of its minute. The install refuses a schedule below 15 minutes, so the calendar of the installed job was changed to 5 by hand.
- [x] After ten hard kills of a container the listener is back ten times without a hand. Evidence: `scratch/hard-kills.txt`, ten of ten rounds.
- [x] `bots host serve --check` exits 1 without a process and 0 with one. Evidence: the check case at `tests/serve.vitest.ts:662` passes in both serve log lines cited above.
- [x] `npx vitest run tests/systemd-backend.vitest.ts tests/installer.vitest.ts` passes with no case changed. Evidence: `Bots-runtime-vitest-suites--macos-latest--3-.log:514` and `Bots-runtime-vitest-suites--ubuntu-latest--3-.log:462` show the installer test file passing with the systemd file passing.
- [x] `acceptance-criteria.md` in this phase has 11 rows with status `Met`. Evidence: eleven rows read `Met` on 2026-12-27.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/004-jobs-without-systemd --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Build | Done | Code landed on main in commits `203a460f5f0` and `150f896ff95` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
