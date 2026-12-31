---
title: "Goal: A resumed bot reads newer memory"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "resumed bot reads newer memory goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread/003-resumed-bot-reads-newer-memory"
    last_updated_at: "2026-12-30T07:40:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "c5c1c243-cff1-416b-b3ac-485dde27d3d6"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: A resumed bot reads newer memory

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A fact the operator stores, corrects or removes while a bot waits holds for the run that goes on after the answer.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only the memory blocks before the decision marker line are swapped, found by position. |
| D2 | The stored item keeps its first prompt as it was written. |
| D3 | When the newer facts do not fit, the run goes on with the stored ones and its record says so. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/resume.vitest.ts tests/memory.vitest.ts tests/needs-you.vitest.ts` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and on Linux.
- [x] A test stores one fact and removes another after the question, and the resumed prompt holds the first and not the second.
- [x] A test with unchanged memory files finds the resumed prompt equal to the one of today, byte for byte.
- [x] A test changes AGENTS.md after the question and reads the cause `approval-changed`.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/017-bots-keep-the-thread/003-resumed-bot-reads-newer-memory --strict` prints `RESULT: PASSED`.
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
| Spec, plan and tasks | Done | Validated on 2026-12-30 |
| Build | Complete, on main as `fe516c618ed` | GitHub run 52928444616 is green on macOS and Linux, and BOT-368 ran |

### Deviations and findings

| Item | Note |
|------|------|
| AGENTS.md | Not part of this phase, see the log of the parent goal |
<!-- /ANCHOR:log -->
