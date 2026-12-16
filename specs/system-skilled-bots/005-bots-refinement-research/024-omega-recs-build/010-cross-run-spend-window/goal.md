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
    last_updated_at: "2026-12-16T21:45:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built and verified the phase; all criteria Met"
    next_safe_action: "Review the diff and let the coordinator commit the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/spend-window.vitest.ts)` prints 0 failed.
- [x] A bot over a $1 window is paused with one notice, and a subscription-billed bot is never paused, each pinned by a passing case.
- [x] `bots resume` on a window-paused bot prints `no longer paused` and the next run under the cap is not paused, pinned by a passing case.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [x] Every row of `acceptance-criteria.md` reads `Met`.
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
| Gate | Done | `grep -q -F '"item":"merge-010","area":null,"status":"verified"' specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop-state.jsonl` exits 0 |
| Baseline | Done | Before any edit, the eight existing targeted files (definition, run-cost, status, cli-run, request-queue, routine-state, command-assets, cli-golden-output) printed `Test Files 8 passed (8)`, `Tests 310 passed (310)`, 0 failed, exit 0; typecheck exited 0. The whole suite was not run because the conductor brief forbids it |
| Ledger read | Done | Merged `runtime/lib/gateway.ts` exposed only `readLedger(paths, key)` with no list of entries. Added one read export, `readGatewaySpend(stateRoot, identity, ownerOf?): Result<GatewaySpendEntry[]>`, returning `{ botId, requestId, runId, usd, at }` per ledger file with no write-path change |
| Build | Done | Built in worktree `760-r024-010`: spend-window suite 16 passed, eight non-spend targeted files 317 passed, typecheck exit 0, validate strict `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| Credential gateway spec at planning time | Its spec.md did not yet carry the coordinator's amendment text. The amendment is recorded in the parent decision record as D003. The builder confirms it in the merged code before T002 |
| LOGIC-SYNC REQUIRED: merged gateway ledger shape | The merged 022/010 ledger is keyed by request id or run id and stores `key`, `spentUsd`, `runs`, `inflight`, `capped` and `updatedAt`; it stores no bot id and no per-entry time. Rather than invent a ledger field, `readGatewaySpend` derives `botId` and the dispatch time `at` from the run records that name the request or run, leaves an unattributable entry with `botId: null`, and never changes how the ledger is written. The window counts a gateway entry once for the matching bot by its request id |
| Whole-suite baseline | T001 names the whole suite in tasks.md; the conductor brief forbids running it. The baseline recorded above is the eight targeted files that already existed before the change |
| Gateway ledger time | The window keys on the owning run's `dispatch.dispatchedAt`, so a run dispatched before a resume floor never counts from its ledger settlement after it; an entry with no owning record falls back to `updatedAt` and stays unattributed |
<!-- /ANCHOR:log -->
