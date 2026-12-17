---
title: "Acceptance Criteria: Phase 1: quota-error-classes-and-reset-parse"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "quota error classes and reset parse acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/001-quota-error-classes-and-reset-parse"
    last_updated_at: "2026-12-17T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-quota-error-classes-and-reset-parse"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: quota-error-classes-and-reset-parse

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/001-quota-error-classes-and-reset-parse
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given stderr "Error: 429 Too Many Requests", When `classifyLineageFailure` runs on the failure `fanout-run.cjs` builds, Then it returns `failure_class: rate_limit` and `retryable: true` | `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts:30` rate-limit rows, including `Error: 429 Too Many Requests` | Met | - |
| AC-002 | REQ-002 | Given stderr "quota exceeded", "insufficient credits" or "RESOURCE_EXHAUSTED", When it classifies, Then each returns `failure_class: quota` and `retryable: false` | `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts:43` quota rows, one per line | Met | - |
| AC-003 | REQ-003 | Given the measured command in `spec.md`, When it reruns after the change, Then it prints `"failure_class":"rate_limit"` and `"retryable":true` | `implementation-summary.md:95` holds the pasted output | Met | - |
| AC-004 | REQ-004 | Given a `retry-after: 60` value, an epoch value and "resets 12:50pm (Europe/Amsterdam)" with a fixed `nowMs`, When `parseQuotaResetAt` runs, Then each returns the expected epoch ms, and text with no reset returns null | `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts:72` parser rows and `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts:85` null rows | Met | - |
| AC-005 | REQ-005 | Given the existing suites, When `npx vitest run tests/unit/cli-guards-needs-input.vitest.ts tests/unit/fanout-run.vitest.ts` runs, Then it exits 0 with no fewer passes than the T001 baseline | `implementation-summary.md:97`: exit 0, 261 passed | Met | - |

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

Every criterion is met by the cited tests and command output.
<!-- /ANCHOR:closure -->
