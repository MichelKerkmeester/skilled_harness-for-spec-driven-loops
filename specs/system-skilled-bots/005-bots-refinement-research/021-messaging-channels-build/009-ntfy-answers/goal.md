---
title: "Goal: Phase 9: ntfy-answers"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "ntfy answers goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/009-ntfy-answers"
    last_updated_at: "2026-12-13T06:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded its evidence"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: ntfy-answers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can answer a prompt from an ntfy notification, and nothing in the notification can be reused.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No long-lived token in any notification; actions post single-use HMAC tokens to an anonymous write-only reply topic. |
| D2 | ntfy answers only: the tier d policy forbids start and chat. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the answer, replay, forged and no-credential cases.
- [x] `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t ntfy` exits 0.
- [x] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`. The builder ran the type check and the 15 affected test files, as the build brief requires; the whole suite runs once on the integration branch at merge.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | `BASE` = `4507185e285`. The baseline is the affected files, not the whole suite, because the build brief forbids a whole-suite run per builder: 14 files, 651 passed, exit 0, before any change. `import-closure.vitest.ts` joined the gate after the change and has no base figure; it read 33 passed on the final state |
| Measured lines re-run | Done | The measured commands re-ran 2026-12-13 on `BASE`: drift, because phase 008 merged first. `ntfy` now appears in `lib/channel.ts` (4 lines), `lib/delivery.ts` (1) and `bots.cjs` (2), and `lib/channel-ntfy.ts` exists. `createHmac` is still absent from `channel-approval.ts` and `channel-link.ts`, which this phase changes |
| Build | Done | Answer buttons, the reply-topic reader, the host link and the holder rule. 15 affected files, 700 passed, exit 0; `npm run typecheck` exit 0 |
| Review fixes | Done | F1 to F7 from `review/review.md`. 18 files, 727 passed, exit 0 (the review read 723 on the same files, +4 new cases); `npm run typecheck` exit 0 |
| Re-check fixes | Done | N1 and N2 from `review/review.md`. 19 files, 767 passed, exit 0 (766 before, +1 new case); `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | Not run by the builder. The build brief replaced it with the affected test files and the type check, because whole runs filled the shared disk; the coordinator runs it once at merge |
| The link needs no code | The actor is bound to the reply topic on the host by `bots channel link ntfy`, which checks the roster itself, because no code can travel back through a write-only topic. This replaces the six-digit code flow and changes two CLI tests that expected ntfy to refuse a link |
| Token design shared with web push | The HMAC issue and verify moved into `channel-approval.ts` with a purpose label, and web push now calls them with its old label, so its tokens are byte for byte what they were |
<!-- /ANCHOR:log -->
