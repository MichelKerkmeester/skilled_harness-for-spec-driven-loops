---
title: "Acceptance Criteria: Phase 6: github-app-tokens"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "github app tokens acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/006-github-app-tokens"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-006"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: github-app-tokens

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-github-app-tokens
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
| AC-001 | REQ-001 | Given the fake API and a test key, When a token is minted, Then the request carries the right claims and one repository | `(cd $R && npx vitest run tests/github-app.vitest.ts)` prints 0 failed, the claims and scope case included | Unmet | - |
| AC-002 | REQ-002 | Given a run token file, When git asks for the run repo and for another repo, Then only the first is answered | The helper cases print 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given a fixture world after a mint, When every written file is grepped for the token, Then only the 0600 token file holds it | The leak case prints 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given each failure from the fake, When minting runs, Then the named refusal returns and no token file exists | The three refusal cases print 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given a run that fails, When it ends, Then the token file is gone | The cleanup case prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given a block without appId, When config loads, Then it is refused with a named cause | The config case prints 0 failed | Unmet | - |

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
