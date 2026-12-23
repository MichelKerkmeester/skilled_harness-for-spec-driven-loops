---
title: "Goal: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record"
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
    packet_pointer: "system-skilled-bots/009-tsconfig-load-hole"
    last_updated_at: "2026-12-23T00:20:00Z"
    last_updated_by: "claude"
    recent_action: "Closed the packet after the whole gate"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-tsconfig-load-hole"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Skilled tools load only their own settings, a refused run says why and no agent runtime accepts a kill by pattern.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Every tsx load names the tsconfig of its own runtime and a started executor keeps the settings of its project |
| D2 | A run refused with `executor-command-invalid` keeps cleaned text of at most 1,000 characters and `executor-unavailable` stays as it is |
| D3 | The kill rule lives in the shared dispatch preflight |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Both `tsx-own-tsconfig.vitest.ts` files and `runtime-bootstrap.test.cjs` exit 0
- [x] `node --test .skilled/hooks/cli-dispatch/lib/process-kill-pattern.test.mjs` exits 0
- [x] `runner.vitest.ts` of system-skilled-bots exits 0 with the cases for a refused command
- [x] Every full suite and type check of the worktree exits 0
- [x] The commit with the three repairs is on `origin/main`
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
| tsconfig repair | Done | Tests in `implementation-summary.md` |
| Lost reason | Done | 123 passed and 1 skipped |
| Kill guard | Done | 9 passed |
| Gate, commit and merge | Done | `acceptance-criteria.md` AC-005 and AC-006 |

### Deviations and findings

| Item | Note |
|------|------|
| Parallel work | Other agents changed the hook folder and the tsx loaders while the documents were written |
<!-- /ANCHOR:log -->
