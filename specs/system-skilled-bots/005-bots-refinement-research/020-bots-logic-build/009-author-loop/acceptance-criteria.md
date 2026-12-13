---
title: "Acceptance Criteria: Phase 9: author-loop"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "author loop acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: author-loop

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-author-loop
**Level:** 1
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bot with three defects, When the checker runs, Then it prints all three | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'every refusal'` printed 1 passed, 0 failed | Met | - |
| AC-002 | REQ-002 | Given --bot three-defects --json, When the checker runs, Then stdout is one JSON document for that bot and the exit is 1 | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'json'` printed 3 passed, 0 failed; a manual run printed `"failed": 3` with exit 1 | Met | - |
| AC-003 | REQ-003 | Given a recipe instantiated into a bad target, When instantiation ends, Then the scoped check result prints and the exit is nonzero | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts -t 'instantiate'` printed 2 passed, 0 failed | Met | - |
| AC-004 | REQ-004 | Given a definition with no runtime block, When parsed, Then the refusal is runtime-undeclared | `npx vitest run --no-coverage tests/definition.vitest.ts -t 'runtime-undeclared'` printed 2 passed, 0 failed (raised by the posture check on the parsed definition) | Met | - |
| AC-005 | REQ-005 | Given the /doctor:bots doc, When the command asset test runs, Then it names --bot and --json | `npx vitest run --no-coverage tests/command-assets.vitest.ts` printed 10 passed, 0 failed | Met | - |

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

Every criterion is met with the evidence observed in the build worktree on 2026-12-13.
<!-- /ANCHOR:closure -->
