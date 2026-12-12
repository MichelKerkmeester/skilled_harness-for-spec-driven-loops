---
title: "Acceptance Criteria: Phase 10: cli-contracts-and-status-reads"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cli contracts and status reads acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-010"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: cli-contracts-and-status-reads

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-cli-contracts-and-status-reads
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given bots inbox --json --bogus, When it runs, Then stdout is one JSON object with refusal usage and the exit is 2 | `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'usage'` prints 0 failed | Unmet | - |
| AC-002 | REQ-001 | Given bots inbox --bogus without --json, When it runs, Then the output is unchanged from the snapshot | The snapshot diff prints nothing | Unmet | - |
| AC-003 | REQ-002 | Given an error thrown inside a verb, When it reaches the top, Then the exit is the internal-error code, not 1 | `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'internal'` prints 0 failed | Unmet | - |
| AC-004 | REQ-003 | Given the survey, When the code changes, Then each listed reader is updated or shown unaffected | `test -s $P/scratch/exit-readers.md`; `cargo test --locked` and the command asset tests pass | Unmet | - |
| AC-005 | REQ-004 | Given bots help run, When it runs, Then it prints run's help and exits 0 | `npx vitest run --no-coverage tests/cli-logic.vitest.ts -t 'verb help'` prints 0 failed | Unmet | - |
| AC-006 | REQ-005 | Given each of the five write verbs with --json, When it runs, Then stdout is one JSON document | `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'json'` prints 0 failed | Unmet | - |
| AC-007 | REQ-006 | Given the /bots:status mode, When its allowlist is read, Then it holds runs, grants list, channel list, remember --list, workflow check and help | `npx vitest run --no-coverage tests/hub-routing.vitest.ts` prints 0 failed | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
