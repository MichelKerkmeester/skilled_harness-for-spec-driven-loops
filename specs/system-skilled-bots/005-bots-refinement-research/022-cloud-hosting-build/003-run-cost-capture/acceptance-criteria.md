---
title: "Acceptance Criteria: Phase 3: run-cost-capture"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "run cost capture acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Re-verified every criterion after the review fixes"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: run-cost-capture

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-run-cost-capture
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the claude fixture, When a fixture run records, Then costUsd is 0.0421 and costSource is executor | Observed: `tests/run-cost.vitest.ts` 11 passed, 0 failed; the claude case returns `{costUsd: 0.0421, costSource: executor@subscription}`, and the runner case writes that record and `bots runs` prints `cost $0.0421 executor@subscription`. The review asked for the `@<basis>` suffix, so the source starts `executor` and then names who pays | Met | - |
| AC-002 | REQ-002 | Given the codex fixture, When it is priced, Then the cost equals the hand-computed figure | Observed: the codex case prices 16,000 fresh, 8,000 cached and 1,200 output tokens of `gpt-6-sol` at 0.0456, the hand-computed figure, source `tokens@2026-12-12@subscription`; 0 failed. An unpinned codex bot run through the real builder prices at its default `gpt-6-luna` (0.00228) | Met | - |
| AC-003 | REQ-003 | Given output with no usage, When the record is written, Then costUsd is null and costSource is unreported | Observed: the unreported cases (cursor text, native, empty, plain codex text) and the runner unreported case pass. A zero printed beside real tokens is never kept: the recorded OpenCode run reads `unpriced:openai/gpt-5.6-sol-fast` (it read `costUsd: 0` before the fix), a Claude Code zero beside usage reads `unreported`, and the recorded Vibe record reads `unpriced:deepseek-flash`. `rg -n 'costUsd: 0' $L` prints nothing | Met | - |
| AC-004 | REQ-004 | Given an old record with null cost, When `bots runs` reads it, Then it prints cost - | Observed: the old-record case in `tests/runner.vitest.ts` passes: the null/null record reads and `bots runs` ends its line with `cost -` | Met | - |
| AC-005 | REQ-005 | Given tokens for an unknown model, When priced, Then the source names the model | Observed: the unpriced case returns `unpriced:deepseek-v4.1-flash-1017` for the recorded harness stream and `unpriced:unknown` with no model; 0 failed | Met | - |
| AC-006 | REQ-006 | Given the table, When read, Then it carries a URL and a date | Observed: `rg -n 'pricedAt'` prints `68:  pricedAt: '2026-12-12',` and line 80, the label that reads it; `sourceUrl` names the OpenAI pricing page, and `goal.md` section 4 lists the eight rows as read, marked as read by fetch and not checked against an invoice | Met | - |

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

Every row is Met, each from a command run in worktree `699-r022-003`.
<!-- /ANCHOR:closure -->
