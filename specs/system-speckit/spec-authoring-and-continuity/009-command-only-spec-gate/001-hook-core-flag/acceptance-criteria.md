---
title: "Acceptance Criteria: Phase 1: hook-core-flag"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "hook core flag acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag"
    last_updated_at: "2026-12-16T07:57:43Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-hook-core-flag"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: hook-core-flag

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/001-hook-core-flag`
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
| AC-001 | REQ-001 | Given `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in the passed env, When `classifyIntent()` runs on `Add a line to notes.txt saying hello.`, Then it returns `{ status: 'closed', question: null }` and the session's state dir holds no file | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` command-only classify case passes, and the Measured Behavior probe prints `status=closed`. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4444` | Met | - |
| AC-002 | REQ-002 | Given an open gate state for the session and `SYSTEM_SPEC_GATE_ENFORCE=1`, When the switch is set and `evaluateMutation()` sees a Write, Then it returns `decision: 'allow'` with `detail: null` | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` seeded-open-state case passes. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4470` | Met | - |
| AC-003 | REQ-003 | Given the switch unset, When the full core suite runs, Then every pre-existing case passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 with the baseline pass count plus the new cases and `# fail 0`. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4440` | Met | - |
| AC-004 | REQ-004 | Given a temp `hook-flags.env` holding `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` and no env key, When a child process with `HOOK_FLAGS_CONFIG` pointing at it classifies a write prompt, Then the result is closed | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` file-only child-process case passes. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4577` | Met | - |
| AC-005 | REQ-005 | Given the env key `0` and the file value `1`, When a child process classifies a write prompt, Then the result is open | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` precedence child-process case passes. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4587` | Met | - |
| AC-006 | REQ-006 | Given the switch on, When `shouldDeliverGate3Deferral`, `recordGate3NoticeDelivered` and `rearmGate3NoticeDelivery` run, Then they return `{ deliver: false }`, `false` and `false` | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` delivery-helper case passes, and `rg -c 'commandOnlyMode\(environment\)' spec-gate-core.mjs` prints 5. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4493` | Met | - |
| AC-007 | REQ-007 | Given the switch on, When `bindGate3Answer()` and `bindQuestionToolAnswer()` receive a valid answer, Then both return `accepted: true` | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` binder cases pass. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:4508` | Met | - |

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

Yes. Every row is Met. The core suite passed 187 of 187 with module mocks, and the probe printed `status=closed` with the switch on.
<!-- /ANCHOR:closure -->
