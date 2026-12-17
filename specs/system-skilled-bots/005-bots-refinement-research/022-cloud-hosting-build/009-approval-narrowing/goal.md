---
title: "Goal: Phase 9: approval-narrowing"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "approval narrowing goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing"
    last_updated_at: "2026-12-16T11:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Built approval narrowing and recorded the baseline and evidence"
    next_safe_action: "Review and merge into the integration branch, then run the coordinator's full gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: approval-narrowing

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Bind every approval for an action with no later gate to the exact arguments shown and to a single use.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only external send, merge, deploy and secret use are hardened; gated kinds keep today's behaviour. |
| D2 | Chat answers stay once-only; a standing grant for an ungated kind comes only from the terminal. |
| D3 | The nonce is spent in the same atomic write as the use. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/approval-narrowing.vitest.ts)` prints 0 failed.
- [x] A reused approval is refused `approval-reused` and a mismatched one `approval-args-mismatch`, each pinned by a passing test.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/answer.vitest.ts tests/channel-approval.vitest.ts)` prints 0 failed.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Baseline | Done | Baseline before any edit, named files only per the builder brief: `answer`, `needs-you`, `approval-ladder` and `action-kind` vitest files 140 passed (140); `approval-narrowing.vitest.ts` did not exist yet |
| Ungated kinds | Done | Ungated kinds: `send` (external send), `merge`, `deploy`, `credentials` (secret use); `UNGATED_ACTION_KINDS` in `lib/action-kind.ts` |
| Build | Done | Built in worktree `754-r022-009`; `tests/approval-narrowing.vitest.ts` 12 passed (12); named five-file run 152 passed (152) and `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The builder brief bars the whole vitest suite and `channel-approval.vitest.ts`, so the baseline and final run cover the named files (`approval-narrowing`, `answer`, `needs-you`, `approval-ladder`, `action-kind`); the whole suite and the channel approval suite are left to the coordinator's merge gate |
| User guide | `CHK-041` asks for a `USER-GUIDE.md` line, but the dispatch's allowed write paths exclude it and `spec.md`'s Files to Change does not name it, so the guide was left untouched |
| Merge and deploy kinds | The six classification kinds stay in `ACTION_KINDS`; `merge` and `deploy` are added as extra kinds in `ALL_ACTION_KINDS` with words for classification, and `send` and `credentials` cover external send and secret use |
| Binding fields | Items carry `argsDigest` and `nonce`; a spent nonce is marked by `nonceSpentAt` in the same atomic item write |
| Use-time seam | `useApproval` in `needs-you.ts` holds the item lock and writes the spent item atomically through `checkApprovalUse` in `approval-ladder.ts`; the runner does not call it yet because `runner.ts` is outside this phase's Files to Change |
<!-- /ANCHOR:log -->
