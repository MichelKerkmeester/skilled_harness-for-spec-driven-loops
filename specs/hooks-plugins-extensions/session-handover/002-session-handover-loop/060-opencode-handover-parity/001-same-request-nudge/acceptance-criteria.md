---
title: "Acceptance Criteria: Phase 1: same-request-nudge"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "same request nudge acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/001-same-request-nudge"
    last_updated_at: "2026-12-16T09:59:43Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-same-request-nudge"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: same-request-nudge

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `060-opencode-handover-parity/001-same-request-nudge`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given usage of 90 in a 100-token window reaches the plugin only through `readLatestUsage()`, When the first transform after the step runs, Then it returns the nudge | Transform-first case `.opencode/plugins/tests/session-handover.test.cjs:2232` passed (82/0), and the probe gives 1 system entry for request 1 with `--latest-usage` (`implementation-summary.md:112`) | Met | - |
| AC-002 | REQ-002 | Given the transform already applied a `readLatestUsage()` result for a message id, When `message.updated` for that id arrives, Then no second nudge is queued, and the reverse order queues none either | Event-after-transform case `.opencode/plugins/tests/session-handover.test.cjs:2243` and event-first case `.opencode/plugins/tests/session-handover.test.cjs:2256` passed | Met | - |
| AC-003 | REQ-003 | Given stored messages with an assistant usage before a completed compaction and none after it, When the bridge `context` hook runs, Then `readLatestUsage()` resolves to `null`; with a usage after the compaction it resolves to that message's id and v1 tokens | Selection case `.opencode/plugins/tests/v2-bridge.test.cjs:1709` and compaction case `.opencode/plugins/tests/v2-bridge.test.cjs:1738` passed (56/0). Removing the stop at `.opencode/plugins/lib/v2-bridge.js:194` fails the compaction case | Met | - |
| AC-004 | REQ-004 | Given `ctx.session.context` rejects, When the `context` hook runs, Then `readLatestUsage()` resolves to `null`, the transform still runs and the hook resolves | Failing-read case `.opencode/plugins/tests/v2-bridge.test.cjs:1765` passed, and the catch sits in `.opencode/plugins/lib/v2-bridge.js:187` | Met | - |
| AC-005 | REQ-005 | Given no plugin state and a persisted nudge level of 1, When a transform carries usage above the threshold, Then it returns the nudge | Restart case `.opencode/plugins/tests/session-handover.test.cjs:2270` passed | Met | - |
| AC-006 | REQ-006 | Given OpenCode 2.5.1 with the plugin enabled, When `opencode run` sends one prompt, Then it prints a model answer and exits 0 | Two live `opencode run` turns on 2.5.1 exited 0 and answered OK (`implementation-summary.md:115`) | Met | - |
| AC-007 | SC-002 | Given the baseline of 76, 53 and 11 passing tests, When the three test files run after the change, Then each prints `fail 0` with a higher or equal pass count | 82/0, 56/0 and 11/0 against the baseline of 76, 53 and 11, all exit 0 (`implementation-summary.md:109`) | Met | - |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is met with observed test, probe or live-run evidence.
<!-- /ANCHOR:closure -->
