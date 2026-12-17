---
title: "Acceptance Criteria: Automatic OpenCode Go account failover for single dispatches and fan-out"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "account failover dispatch acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/005-account-failover-dispatch"
    last_updated_at: "2026-12-17T15:35:57Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-account-failover-dispatch"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Automatic OpenCode Go account failover for single dispatches and fan-out

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 017/005-account-failover-dispatch
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a pooled model whose first account replies with a usage limit, When the helper runs `opencode run`, Then it exits 0 with the second account's answer and the next call starts on the second account | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts:77`; live call in tasks T008 | Met | - | worktrees/726-omega-recs-build |
| AC-002 | REQ-002 | Given a data-home pool, When the helper builds an opencode attempt, Then the child has `--standalone`, that `XDG_DATA_HOME` and no `OPENCODE_API_KEY` | The stub exits 3 or 4 otherwise, `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts:77` passes; `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs:87` and `:92` | Met | - | worktrees/726-omega-recs-build |
| AC-003 | REQ-003 | Given a fan-out lineage on go-a that fails on `quota`, When the runner recovers, Then it marks go-a, writes `quota_account_exhausted` and still reroutes from go-a to go-b | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:6270`; hook order at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:1687` | Met | - | worktrees/726-omega-recs-build |
| AC-004 | REQ-004 | Given an account whose data home holds `pi-agent/auth.json`, When a pi call or `cli-pi` lineage runs on it, Then `PI_CODING_AGENT_DIR` names that folder, and a limit on stderr fails over even on exit 0 | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts:116` and `:130`; `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts:194` | Met | - | worktrees/726-omega-recs-build |
| AC-005 | REQ-005 | Given a non-limit failure, an unpooled model or a test run, When the helper or runner starts, Then it does not retry, runs the model unchanged and never touches the operator's state file | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts:92` and `:108`; `.skilled/skills/system-deep-loop/runtime/tests/_support/no-default-quota-pools.ts` | Met | - | worktrees/726-omega-recs-build |
| AC-006 | REQ-006 | Given a session reading the dispatch docs, When it dispatches an `opencode-go` model, Then the docs name the helper and the catalog describes the shared marks | `.skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:74`, `.skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md:156`, `.skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md:191`, `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md:35` | Met | - | worktrees/726-omega-recs-build |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion is Met; pi failover reaches a second account once the operator writes that account's `pi-agent/auth.json`.
<!-- /ANCHOR:closure -->
