---
title: "Acceptance Criteria: Vibe account pools with automatic quota failover"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vibe account pools acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/006-vibe-account-pools"
    last_updated_at: "2026-12-18T11:55:00Z"
    last_updated_by: "claude"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Commit and choose the finish method"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-vibe-account-pools"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Vibe account pools with automatic quota failover

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 017/006-vibe-account-pools
**Level:** 2
**Status:** Complete
**Date:** 2026-12-18
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Vibe lineage on two `vibeHome` pools, When the first account writes a `usage_limit` export and exits 2, Then a `quota_reroute` row names grant id `vibe-home:vibe-b` and the second attempt runs on the second account | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:6361` passes | Met | - | worktrees/782-vibe-account-pools |
| AC-002 | REQ-002 | Given a pooled Vibe attempt, When the child starts, Then it runs with the file token store and no `MISTRAL_API_KEY` | The same test asserts `TOKEN_STORE=file`, no `SEES_MISTRAL_API_KEY=yes` and no planted key in the ledger; env at `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs:27` | Met | - | worktrees/782-vibe-account-pools |
| AC-003 | REQ-003 | Given a run that refreshed its sign-in, When the attempt ends, Then its pool holds the later `expires_at` and the spent pool keeps its own | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:6361` asserts `expires_at` 2000; it fails with the copy-back removed; live call left vibe-a's file at mode 0600 with a later expiry | Met | - | worktrees/782-vibe-account-pools |
| AC-004 | REQ-004 | Given `quota-failover-run.cjs vibe`, When the first account reports a usage limit or a 402 body, Then the call moves, a non-limit failure stays final and a call without its own `VIBE_HOME` is refused | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts:214`, `:233`, `:245` and `:253` pass | Met | - | worktrees/782-vibe-account-pools |
| AC-005 | REQ-005 | Given a pool home with no `oidc_tokens.json`, When the registry builds, Then it refuses and prints the sign-in command | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts:250` passes; message at `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs:192` | Met | - | worktrees/782-vibe-account-pools |
| AC-006 | REQ-006 | Given a rerouted attempt that crashes without writing an export, When the runner classifies it, Then the first attempt's usage-limit record does not count and vibe-b is never marked | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:6436` passes and fails with the attempt gate removed | Met | - | worktrees/782-vibe-account-pools |
| AC-007 | REQ-007 | Given a session reading the cli-mistral-vibe docs, When pools are set up on the machine, Then the docs name the pooled route and carry the setup steps, and the deep-loop docs describe the `vibeHome` source | `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:103`, `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/providers-and-models.md:159` and `:175`, `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md:31`; `check-documentation-drift.cjs` prints `"errors": []` | Met | - | worktrees/782-vibe-account-pools |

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

Every criterion is Met. The live pools file gets its Vibe entries once this change is merged, because the registry on main refuses them.
<!-- /ANCHOR:closure -->
