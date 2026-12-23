---
title: "Feature Specification: Recover deep-loop fan-out workers from provider quota and rate-limit stops"
description: "A fan-out lineage that hits a provider 429 or a used-up allowance is classed QUOTA and never retried, so a run loses that worker for good even when the limit resets minutes later. Four planning phases split rate limits from hard quota, parse the reset time, decide retry, reroute or wait, wire the unused fallback router to a real pool registry and check whether the stall watchdog's warnings warrant action."
trigger_phrases:
  - "quota and stall recovery phase parent spec"
  - "fan-out quota recovery"
  - "rate limit retry ladder"
  - "quota pool registry"
  - "stall watchdog evidence"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery"
    last_updated_at: "2026-12-17T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built phases 001 to 003; 004 closed No-go"
    next_safe_action: "Await operator login of the second Go account"
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/lib/deep-loop/fallback-router.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "bea9f87c-16e4-46b2-bc4e-f1f0b0f3bd4f"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Accounts switch by a manual login swap today; build a faster way"
      - "Build all four phases"
      - "Plan lives in omega child 017"
      - "Phases are the core three plus the stall check"
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Recover deep-loop fan-out workers from provider quota and rate-limit stops

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | 010-omega-recs-build |
| **Predecessor** | [016-calibration-isolation-rerun](../016-calibration-isolation-rerun/spec.md) |
| **Successor** | None |
| **Handoff Criteria** | Each child passes `validate.sh --strict` as a plan. The build starts only after the operator approves it, and each built child then closes through its own `acceptance-criteria.md` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When a fan-out lineage dies on a provider refusal, `detectQuotaExhaustion` in `cli-guards.cjs` matches plain "Too Many Requests" lines as well as real allowance exhaustion, and `classifyLineageFailure` then marks every such lineage `quota` with `retryable: false`. A short rate-limit burst therefore costs the run that worker for good, even when the limit resets in a minute. The pool's retry path requeues retryable failures with no delay, the reset time a provider prints is never read, and the quota-pool fallback router has no runtime caller. Separately, the per-lineage stall watchdog writes `stall_detected` warnings that nothing acts on, and nobody has checked whether those warnings mark real hangs.

### Purpose
Plan how a deep-loop fan-out run keeps a worker that hit a temporary provider limit, by retrying it after a delay, rerouting it to a separate quota pool or waiting for the reset, while hard failures stay final.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Split rate-limit refusals from hard quota exhaustion and parse an optional reset time from the lineage output (phase 001).
- Add one pure recovery decider with a delayed retry ladder, reroute, bounded wait-until-reset and final-fail rows, wired into the pool's retry path (phase 002).
- Add a quota-pool registry, give `resolveFallback` its first runtime caller and model the two OpenCode Go subscriptions as separate pools with an audited credential grant (phase 003).
- Check the recorded `stall_detected` warnings read-only and decide whether a kill-and-requeue follow-up is warranted (phase 004).

### Out of Scope
- Acting on stalls (killing or requeuing a stalled lineage). Phase 004 decides first whether the warnings mark real hangs, and acting before that evidence risks killing slow but healthy workers.
- A Stop-hook nudge that resumes a stopped interactive session. It targets the interactive runtime, not fan-out lineages, and needs its own design.
- Hardening scheduled runs against quota stops. Scheduled runs reuse the fan-out path, so they gain the recovery once it ships; a separate schedule change is not needed yet.
- Release attestation of the recovery behavior. Nothing in the release flow checks executor recovery today, and adding that is a separate change.
- Any central server or shared quota service. Every decision here is local to one run, and a shared service adds a deployment the hub does not have.

### Files to Change

Audit trail only. Each child's `plan.md` holds the detail.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs` | Modify | 001 | New `rate_limit` class, retryable, and a reset-time parser |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs` | Create | 002 | Pure `decideQuotaAction` decider and retry ladder |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modify | 002 | Delay the requeue by the decider's verdict |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | 002, 003 | Wait-until-reset through the wait checkpoint, reroute through the registry |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Create | 003 | Quota-pool registry built from executor config |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md` | Modify | 003 | Correct the shipped-behavior claim |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/README.md` | Modify | 003 | Correct the fallback-router row |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs`, `scripts/fanout-pool.cjs` | Modify | 003 | Router-worded single-pool reason and a refusing reroute hook's reason kept on the terminal row |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-quota-error-classes-and-reset-parse/ | Retryable `rate_limit` class split out of `quota`, plus an optional `resetAt` parsed from stderr and the stdout tail | Complete |
| 2 | 002-recovery-decider-and-retry-ladder/ | Pure decider returning retry-after-delay, reroute, wait-until-reset or fail, wired into the pool's retry path | Complete |
| 3 | 003-quota-pool-registry-and-account-switch/ | Quota-pool registry, first runtime caller for `resolveFallback`, one OpenCode data home per Go account with a one-source grant | Complete |
| 4 | 004-stall-watchdog-evidence-check/ | Read-only check of recorded `stall_detected` warnings. Result: No-go on kill-and-requeue, 160 of 264 warned lineages later completed | Complete |
| 5 | 005-account-failover-dispatch/ | Shared exhausted-account marks and a single-dispatch failover helper, so opencode, pi and fan-out calls move to the next OpenCode Go account with quota left | Complete |
| 6 | 006-vibe-account-pools/ | Vibe accounts in the quota pools: each pool home holds one file-mode sign-in, seeded into a run's own home per attempt, so fan-out and single Vibe calls move to the next signed-in account on a usage limit | Superseded by 007 |
| 7 | 007-vibe-native-sign-in/ | Replace Vibe account pools with the native file-mode sign-in: seed every Vibe run home from `~/.vibe`, copy a newer token back under the writer lock, end a usage limit with no rotation and remove Vibe from the quota pools | Complete |
| 8 | 008-pool-removal/ | Remove the last Vibe pool, second account and rotation wording from the cli-mistral-vibe docs and one stale registry comment | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit
- Phase 004 is read-only and depends on no other phase, so it may run at any time

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-quota-error-classes-and-reset-parse | 002-recovery-decider-and-retry-ladder | `classifyLineageFailure` returns `rate_limit` with `retryable: true` for a plain 429 and carries `reset_at` when the output names one | The 001 vitest file passes and a 429 line prints `"failure_class":"rate_limit"` |
| 002-recovery-decider-and-retry-ladder | 003-quota-pool-registry-and-account-switch | `decideQuotaAction` returns a `reroute` verdict the pool can act on, and the pool delays retries by the verdict | The 002 decision-table tests and `fanout-pool.vitest.ts` pass |
| 003-quota-pool-registry-and-account-switch | 004-stall-watchdog-evidence-check | None. Phase 004 reads ledgers only and does not need 003 | Not applicable |
| 004-stall-watchdog-evidence-check | 005-account-failover-dispatch | None. Phase 005 builds on 003's registry, not on 004 | Not applicable |
| 005-account-failover-dispatch | 006-vibe-account-pools | The shared marks and `quota-failover-run.cjs` take a third executor | The 005 quota suites still pass beside the new Vibe cases |
| 006-vibe-account-pools | 007-vibe-native-sign-in | The Vibe pool source is removed and every Vibe run seeds from the one native sign-in in `~/.vibe` | The Vibe native sign-in suites pass and a usage limit ends the run with no rotation |
| 007-vibe-native-sign-in | 008-pool-removal | Phase 007 removed the Vibe pool source, so only wording is left | The search in 008 prints nothing |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- How does the operator switch between the two OpenCode Go accounts today? Phase 003 cannot name the credential grant until this is answered.
- Should the plan be built once it validates? The operator has not approved implementation.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
