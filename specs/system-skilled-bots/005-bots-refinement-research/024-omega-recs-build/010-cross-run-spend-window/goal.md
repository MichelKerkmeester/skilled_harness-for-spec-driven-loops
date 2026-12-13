---
title: "Goal: Phase 10: cross-run-spend-window"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cross run spend window goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window"
    last_updated_at: "2026-12-13T08:27:44Z"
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
# Goal: Phase 10: cross-run-spend-window

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Pause a bot once its real spend across runs inside a declared window reaches the amount the operator chose, and keep it paused until the operator resumes it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only metered run records and the credential gateway's ledger count. A subscription or unknown basis and a null cost never count. |
| D2 | No second ledger. The window reads run records and the gateway ledger, and its own state record holds no dollar figure. |
| D3 | The pause is the existing `paused` switch. No new switch kind. |
| D4 | The window is rolling hours keyed on dispatch time, and a resume sets a floor so spend before it no longer counts. |
| D5 | Only `bots resume` lifts the pause. Dismissing the notice does not, the same as fatigue. |
| D6 | An unreadable ledger or state record fails closed to paused. |
| D7 | The build waits for the merge of the credential gateway with its amendment, and uses fakes only. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/spend-window.vitest.ts)` prints 0 failed.
- [ ] A bot over a $1 window is paused with one notice, and a subscription-billed bot is never paused, each pinned by a passing case.
- [ ] `bots resume` on a window-paused bot prints `no longer paused` and the next run under the cap is not paused, pinned by a passing case.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] Every row of `acceptance-criteria.md` reads `Met`.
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
| Phase planned | Done | Spec docs written 2026-12-13 |
| Gate | Pending | gate-022-010: the credential gateway merge, recorded verified in the 022 loop state |
| Baseline | Pending | Recorded by the first setup task before any edit |
| Ledger read | Pending | The merged gateway read the window uses, named by the second setup task |
| Build | Pending | Built in worktree `*-r024-010` |

### Deviations and findings

| Item | Note |
|------|------|
| Credential gateway spec at planning time | Its spec.md did not yet carry the coordinator's amendment text. The amendment is recorded in the parent decision record as D003. The builder confirms it in the merged code before T002 |
<!-- /ANCHOR:log -->
