---
title: "Acceptance Criteria: Phase 8: vendor-sandbox-delegate"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vendor sandbox delegate acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-008"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: vendor-sandbox-delegate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-vendor-sandbox-delegate
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the claude fake, When the delegated bot runs, Then the record holds the id and URL and ends finished | `(cd $R && npx vitest run tests/delegate.vitest.ts)` prints 0 failed, the claude case included | Unmet | - |
| AC-002 | REQ-002 | Given the codex fake, When the delegated bot runs, Then the record holds the task id and ends finished | The codex case prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given a fake stuck in running, When the bound passes, Then the run ends timeout and the lease is free | The timeout case prints 0 failed with a fake clock | Unmet | - |
| AC-004 | REQ-004 | Given a recorded delegated run, When a matching and an unmatched event arrive, Then only the match updates | `(cd $R && npx vitest run tests/event-intake.vitest.ts)` prints 0 failed, both cases included | Unmet | - |
| AC-005 | REQ-005 | Given each vendor argv, When asserted, Then no bypass flag and no foreign provider appear | The argv case prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given no switch, When the bot runs, Then it is refused and the fake records no call | The disabled case prints 0 failed | Unmet | - |
| AC-007 | REQ-007 | Given an existing fixture bot, When it runs, Then the dispatch suite is unchanged | `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed unchanged | Unmet | - |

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

Every row is Unmet until the phase is built in its own worktree and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
