---
title: "Goal: Phase 5: live-command-output"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "live command output goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/005-live-command-output"
    last_updated_at: "2026-12-23T14:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 5: live-command-output

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show the last output lines of a command while it runs, under the same secret rule as a live thought.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A runtime that sends no output shows the clock alone. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The hold-back test covers output and passes.
- [x] 50 MB of output leaves at most 16 KB in its live records.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/005-live-command-output/acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/005-live-command-output --strict` prints `RESULT: PASSED`.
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
| Goal authored | Done | Before the build |
| Build and review | Done | Commit `5b58ef7d4c3`. Two code reviews by `mistral-5-flash` workers approved it with no finding |
| Suites | Done | vitest: 6,103 passed against 6,082 before this phase, 0 failed, 10 skipped in both. App: 1,662 passed against 1,659, 0 failed |

### Deviations and findings

| Item | Note |
|------|------|
| Three rows of `acceptance-criteria.md` named another test file | The rows now name the test that proves them, and say so |
<!-- /ANCHOR:log -->
