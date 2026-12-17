---
title: "Acceptance Criteria: Phase 5: retry-loop-stall-detector"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "retry loop stall detector acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector"
    last_updated_at: "2026-12-17T06:18:24Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-retry-loop-stall-detector"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: retry-loop-stall-detector

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `005-retry-loop-stall-detector`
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
| AC-001 | REQ-001 | Given a session with no recorded failure for a tool, When that tool fails three times in a row, Then the core returns one advisory naming the tool and the count | `.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`, threshold case prints `fail 0`. Observed: threshold test passes, `pass 16` `fail 0` | Met | - |
| AC-002 | REQ-002 | Given a tool that has failed once or twice, When the core is asked for an advisory, Then it returns an empty answer, and the third failure returns exactly one line | `.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`, count-one and count-two cases print `fail 0`. Observed: threshold test asserts silence at one and two and one advisory at three | Met | - |
| AC-003 | REQ-003 | Given a tool that failed twice and then succeeded, When it fails once more, Then no advisory is returned and the count starts again from one | `.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`, reset case prints `fail 0`. Observed: reset test passes | Met | - |
| AC-004 | REQ-004 | Given a session id, When a failure is recorded, Then one file exists at `.skilled/skills/.state/retry-loop-stall/<16 hex>.json` and no file carries the raw session id | `ls .skilled/skills/.state/retry-loop-stall` after a recorded failure, and `rg -c 'createHash' .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs` prints 1. Observed: digest-name test asserts `^[0-9a-f]{16}\.json$`, and `rg -c createHash` prints 1 | Met | - |
| AC-005 | REQ-005 | Given `SYSTEM_RETRY_LOOP_STALL_DISABLED=1`, When a tool fails three times, Then no state file is created and nothing is printed | `node -e "const f=require('./.skilled/hooks/shared/hook-flags.cjs'); console.log(f.isHookEnabled('retry-loop-stall',{SYSTEM_RETRY_LOOP_STALL_DISABLED:'1'}))"` prints `false`. Observed: prints `false`, and the switch tests spawn the adapter with no output and no state file | Met | - |
| AC-006 | REQ-006 | Given a payload with no session id or a state file holding invalid JSON, When the hook runs, Then it exits 0 and prints nothing | `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`, fail-open cases print `fail 0`. Observed: corrupt-state and missing-session tests pass | Met | - |
| AC-007 | REQ-007 | Given any of the five adapters, When it answers, Then its output carries context only and no deny field | `rg -n 'deny\|permissionDecision' .skilled/hooks/retry-loop-stall/*/retry-loop-stall.*` prints nothing. Observed: the `rg` over all four adapters prints nothing | Met | - |
| AC-008 | REQ-008 | Given a runtime that registers a post-tool-result event, When the packet is complete, Then one adapter exists for it and the concern README names its failure marker | `ls .skilled/hooks/retry-loop-stall/claude .skilled/hooks/retry-loop-stall/codex .skilled/hooks/retry-loop-stall/pi .skilled/hooks/retry-loop-stall/opencode .skilled/hooks/retry-loop-stall/vibe` lists one adapter file in each | Superseded | ADR-001, under goal.md D7 (no adapter for a runtime with no failure marker). Four adapters ship, and Codex is recorded in `.skilled/hooks/coverage-rationale.md` |
| AC-009 | REQ-009 | Given the finished packet, When the hook index is read, Then it carries the kill-switch row, the tree line and the coverage-matrix row | `rg -c 'retry-loop-stall' .skilled/hooks/README.md` prints 4. Observed: prints 4 | Met | - |
| AC-010 | REQ-010 | Given the finished packet, When the switch template is read, Then it carries one commented `SYSTEM_RETRY_LOOP_STALL_DISABLED` line inside the alphabetical block | `rg -n 'SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/hook-flags.env.example` prints one line between lines 21 and 55. Observed: one line, at line 45 | Met | - |
| AC-011 | REQ-011 | Given the finished packet, When both folders are listed, Then the concern folder and the state folder each hold a README | `ls .skilled/hooks/retry-loop-stall/README.md .skilled/skills/.state/retry-loop-stall/README.md` prints both paths. Observed: both paths print | Met | - |
| AC-012 | REQ-012 | Given the suite, When it runs, Then it covers the threshold, the reset, the disabled switch and the fail-open path in one file | `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0` and a pass count of at least 8. Observed: `pass 16` `fail 0` | Met | - |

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

AC-001 is unmet, and every criterion behind it waits on the core this packet has not built yet.
<!-- /ANCHOR:closure -->
