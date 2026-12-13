---
title: "Goal: Phase 2: retry-after-ceiling"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "retry after ceiling goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/002-retry-after-ceiling"
    last_updated_at: "2026-12-13T08:27:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: retry-after-ceiling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Stop a messaging provider from parking a bots delivery queue entry, and the chat behind it, for longer than one named ceiling.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Above the ceiling the send ends `failed` with kind `retry-after-too-long` and becomes an ordinary dead letter. It is never clamped to wait the ceiling instead. |
| D2 | The ceiling is one exported constant, `RETRY_AFTER_CEILING_MS`, set to one hour. The value is an operator assumption that the operator may change, and no config key or per-channel value is added. |
| D3 | The change lives only in `channel-queue.ts` at the constant block, the dead-letter kind block and the one retry branch of `drainQueue`. No adapter file changes, and the tests go in a new file. |
| D4 | The kept-dead-letter fields `dismissedAt` and `resentAs` are already built and are not re-planned. |
| D5 | Every test uses fake transports only: no paid API, no real credential, no real message and no real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts)` prints 0 failed, and the same file failed against the code before the change.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts)` prints 0 failed with the baseline passed count.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] `rg -c 'retry-after-too-long' .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` prints 2.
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
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| Baseline | Pending | Recorded by T001 before any edit |
| Failing first | Pending | Recorded by T002 against the unchanged code |
| Build | Pending | Built in its own numbered worktree off this branch |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research proposed a new 021 child for this item. It is planned here as the 024 parent's second child instead, with the same scope |
| Ceiling value | One hour is a judgment. No adapter cites a numeric maximum from its provider's docs, so the operator may change the constant |
<!-- /ANCHOR:log -->
