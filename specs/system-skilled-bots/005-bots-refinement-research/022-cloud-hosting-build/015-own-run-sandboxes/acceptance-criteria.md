---
title: "Acceptance Criteria: Phase 15: own-run-sandboxes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "own run sandboxes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/015-own-run-sandboxes"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: own-run-sandboxes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-own-run-sandboxes
**Level:** 3
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the fake provider, When the bot runs, Then the commit is pushed and the sandbox is destroyed | `(cd $R && npx vitest run tests/sandbox.vitest.ts)` prints 0 failed, the end-to-end case included | Unmet | - |
| AC-002 | REQ-002 | Given a sandboxed run, When its files and env are listed, Then no state root path, vault file or real key appears | The isolation case prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given each failure, When the run ends, Then destroy was called | The destroy cases print 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given an ordinary bot, When it runs, Then the runner suite is unchanged | `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed unchanged | Unmet | - |
| AC-005 | REQ-005 | Given each fake API, When the adapter runs a fixture, Then the recorded requests match the documented shapes | `(cd $R && npx vitest run tests/sandbox-adapters.vitest.ts)` prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given a hung fake executor, When the bound passes, Then the sandbox is destroyed | The bound case prints 0 failed with a fake clock | Unmet | - |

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
