---
title: "Acceptance Criteria: Phase 3: quota-pool-registry-and-account-switch"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "quota pool registry and account switch acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/003-quota-pool-registry-and-account-switch"
    last_updated_at: "2026-12-17T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-quota-pool-registry-and-account-switch"
      parent_session_id: null
    completion_pct: 0
    open_questions:
      - "How does the operator switch OpenCode Go accounts today?"
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: quota-pool-registry-and-account-switch

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/003-quota-pool-registry-and-account-switch
**Level:** 2
**Status:** Draft
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the change, When `rg -l 'resolveFallback\|createFallbackRouter' .skilled .opencode` runs, Then it lists a file under `runtime/scripts/` | Pasted output in `implementation-summary.md` | Unmet | - |
| AC-002 | REQ-002 | Given a `quota` failure on pool A and pool B configured, When the reroute runs, Then the lineage requeues on pool B and its dispatch env holds pool B's key and not pool A's | Grant case in `tests/unit/quota-pool-registry.vitest.ts` | Unmet | - |
| AC-003 | REQ-003 | Given only pool A configured, When a `quota` failure is decided, Then the lineage fails with a `no separate-pool fallback` reason | Single-pool case in the same file | Unmet | - |
| AC-004 | REQ-004 | Given the doc corrections, When `rg -n 'shipped behavior' feature-catalog/executor/fallback-router.md` runs, Then it prints nothing, and `README.md` names the runtime caller | Command output in `implementation-summary.md` | Unmet | - |
| AC-005 | REQ-005 | Given a reroute, When its ledger row is written, Then it names both pools and the grant id and holds no credential value | Ledger case in the test file | Unmet | - |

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

**Closeable:** No

This is a plan only, and the account-switch question blocks the real grant names.
<!-- /ANCHOR:closure -->
