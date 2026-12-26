---
title: "Acceptance Criteria: Build a message to a running bot"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "build message to running bot acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/009-build-message-to-running-bot"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Build the first version after phase 008 lands"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-build-message-ac"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Build a message to a running bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-build-message-to-running-bot
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Pi print command, When dispatch rewrites it, Then the receipt arguments carry `--mode rpc` once and no trailing prompt | Case one of the plan in `tests/dispatch.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given the RPC transform, When the stand-in reads stdin, Then the first line parses as a prompt command with the initial text | Case one recorded stdin file in `tests/dispatch.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a live Pi run, When the verb writes a steer line during the run, Then the final answer equals the steer text and one delivered record stands | Case two and case nine in `tests/dispatch.vitest.ts` and `tests/runner.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a steer after the settled line, When the run ends, Then exactly one chat request with the message id key stands in the inbox | Case four and case thirteen in `tests/runner.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a steer line with a stored value, When the runner reads it, Then no send happens and no fallback stands and the record names no value | Case twelve in `tests/runner.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a bot child environment, When the verb runs, Then stderr prints `child-write-refused` with no line and no steer file | The CLI child case in `tests/cli-logic.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given two live leases for one bot, When the verb runs with no run id, Then it lists both ids and writes nothing | The selection case in `tests/cli-logic.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given a run with no steer, When the stand-in settles, Then stdin closes and the outcome and final answer read as a print run | Case five in `tests/dispatch.vitest.ts` | Unmet | - | - |
| AC-009 | REQ-009 | Given a Pi command outside the known print shape, When dispatch sees it, Then the command stays unchanged and the holder write returns false | Case eight in `tests/dispatch.vitest.ts` | Unmet | - | - |
| AC-010 | REQ-010 | Given the verb table with `steer`, When the help loops and owner check run, Then both pass with the golden fixture refreshed | `tests/cli-verb-aliases.vitest.ts` and `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts` | Unmet | - | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is `Waived` or `Superseded`, naming a decision record that exists in `decision-record.md`.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The code is built and merged in a copy, not tested and not landed. Tests run once at the end on the merged tree.
<!-- /ANCHOR:closure -->
