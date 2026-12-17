---
title: "Acceptance Criteria: Phase 9: approval-narrowing"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "approval narrowing acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing"
    last_updated_at: "2026-12-16T11:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Marked every criterion Met with the observed test result"
    next_safe_action: "Review and merge into the integration branch, then run the coordinator's full gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: approval-narrowing

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-approval-narrowing
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an approved external send used once, When the same approval is used again, Then it is refused approval-reused | End-to-end and library. Observed 2026-12-16: `tests/approval-run-path.vitest.ts:118` `refuses a second resume of the same item approval-reused with no child started` and `tests/approval-narrowing.vitest.ts:395` passed; 382 passed (382) across 11 files | Met | - |
| AC-002 | REQ-002 | Given an approval for message A, When the action runs with message B, Then it is refused approval-args-mismatch | Observed 2026-12-16: `tests/approval-run-path.vitest.ts:135` `refuses a tampered stored approvedArgs approval-args-mismatch with no child started`, `tests/approval-narrowing.vitest.ts:413` and `tests/approval-narrowing.vitest.ts:430` passed; `tests/approval-narrowing.vitest.ts:176` and `:185` prove distinct digests or refusal for `__proto__`, undefined, non-finite, non-plain values and cycles | Met | - |
| AC-003 | REQ-003 | Given an ungated item, When answered always from a channel and from the terminal, Then the first is refused and the second granted | The surface cases print 0 failed. Observed: `tests/approval-narrowing.vitest.ts:326` `refuses always from channel surfaces for an ungated kind and grants it from the terminal` passed: `channel` and `channel:telegram` were refused `grant-terminal-only` with item and grants folder untouched, then `terminal` wrote the grant; `tests/approval-narrowing.vitest.ts:371` `keeps always from a channel working for a gated kind` also passed | Met | - |
| AC-004 | REQ-004 | Given a gated kind, When it is asked and answered, Then it classifies and answers as before, except that a standing grant no longer auto-answers a question that also names merge or deploy | Observed 2026-12-16: `tests/approval-narrowing.vitest.ts:519` `sends pay-with-deployment and send-with-deploy questions to the operator despite a live grant` passed; `tests/answer.vitest.ts` 79 passed and `tests/channel-approval.vitest.ts` 52 passed unchanged | Met | - |
| AC-005 | REQ-005 | Given an ungated item, When it is rendered for chat, Then the arguments appear | Observed 2026-12-16: `tests/approval-run-path.vitest.ts:60` `binds a parked send question to the arguments its ARGS line declared and shows them` passed through a real parked run; `tests/approval-narrowing.vitest.ts:260` and `:277` cover the 2 KB preview, multibyte included | Met | - |
| AC-006 | REQ-006 | Given a run whose final answer parks an ungated question with an `[ARGS]` line, When the runner writes the item, Then the item carries the digest and nonce of those arguments and shows them, and a malformed line fails the run args-invalid | Observed 2026-12-16: `tests/approval-run-path.vitest.ts:60`, `:74` (no `[ARGS]` line binds `{}`) and `:84` (malformed line fails `args-invalid`, no item) passed with a fake executor | Met | - |
| AC-007 | REQ-007 | Given an answered ungated item, When it is resumed twice, Then the first resume spends the nonce before the child starts and the second is refused approval-reused with no child started, and a tampered stored argument is refused approval-args-mismatch | Observed 2026-12-16: `tests/approval-run-path.vitest.ts:95` (nonce spent before the child starts, resumed prompt carries the approved arguments), `:118` (second resume `approval-reused`, no child) and `:135` (tampered stored arguments `approval-args-mismatch`, no child) passed with a fake executor | Met | - |

Observed 2026-12-16 after both review fix rounds: `approval-run-path`, `approval-narrowing`, `dispatch`, `runner`, `needs-you`, `answer`, `channel-approval`, `resume`, `session-resume`, `approval-ladder` and `action-kind` printed `Test Files 11 passed (11)`, `Tests 382 passed (382)`; `npm run typecheck` exited 0. With the pre-fix library, 17 of 59 tests in `approval-run-path` and `dispatch` failed, every new run-path case except the gated pass-through among them.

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

Every row is Met in worktree `754-r022-009`. The whole bots vitest suite and `channel-approval.vitest.ts` are reserved for the coordinator's gate under the builder brief, which restricted this run to the named files.
<!-- /ANCHOR:closure -->
