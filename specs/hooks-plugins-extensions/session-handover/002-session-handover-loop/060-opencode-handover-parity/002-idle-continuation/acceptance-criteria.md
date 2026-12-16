---
title: "Acceptance Criteria: Phase 2: idle-continuation"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "idle continuation acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/002-idle-continuation"
    last_updated_at: "2026-12-16T09:59:44Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-idle-continuation"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: idle-continuation

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `060-opencode-handover-parity/002-idle-continuation`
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
| AC-001 | REQ-001 | Given the last step at 90 of a 100-token window known only through `readLatestUsage()`, When the first idle runs, Then `continueSession` is called once and the next transform returns the nudge | Admission case `.opencode/plugins/tests/session-handover.test.cjs:2328` passed (91/0), and the probe prints `1 continuations` (`implementation-summary.md:100`) | Met | - |
| AC-002 | REQ-002 | Given one continuation already admitted for a nudge, When another idle runs before or after the transform delivers it, Then `continueSession` is not called again | Once-per-nudge cases `.opencode/plugins/tests/session-handover.test.cjs:2341` and `.opencode/plugins/tests/session-handover.test.cjs:2355` passed. Removing the guard at `.opencode/plugins/session-handover.js:694` fails both | Met | - |
| AC-003 | REQ-003 | Given usage below the threshold, a child session, a non-empty `background` or a disabled plugin, When the idle runs, Then `continueSession` is not called | Below-threshold case `.opencode/plugins/tests/session-handover.test.cjs:2368`, background case `.opencode/plugins/tests/session-handover.test.cjs:2378` and child or disabled case `.opencode/plugins/tests/session-handover.test.cjs:2391` passed | Met | - |
| AC-004 | REQ-004 | Given a plugin with `experimental.session.idle`, When the host fires `experimental.idle`, Then the plugin gets `sessionID` and `background`, and `continueSession` calls `synthetic` with `delivery: "queue"` and `resume: true`; a plugin without the hook registers no idle hook | Mapping case `.opencode/plugins/tests/v2-bridge.test.cjs:1787` and absent-hook case `.opencode/plugins/tests/v2-bridge.test.cjs:1822` passed (59/0). The call sits at `.opencode/plugins/lib/v2-bridge.js:591` | Met | - |
| AC-005 | REQ-005 | Given a rejecting `continueSession` or `readLatestUsage`, or a host that throws on the idle registration, When the idle runs or setup completes, Then the handler resolves and the other hooks stay registered | Failing continuation and read case `.opencode/plugins/tests/session-handover.test.cjs:2424` and refused registration case `.opencode/plugins/tests/v2-bridge.test.cjs:1838` passed | Met | - |
| AC-006 | REQ-006 | Given a pending handoff record for the session, When the idle runs with a held nudge, Then `continueSession` is not called | Prepared hand-over case `.opencode/plugins/tests/session-handover.test.cjs:2405` passed. Removing the check at `.opencode/plugins/session-handover.js:695` fails it | Met | - |
| AC-007 | REQ-007 | Given OpenCode 2.5.1 with the plugin enabled, When `opencode run` sends one prompt, Then it prints a model answer and exits 0 | Plain and forced-crossing live runs on 2.5.1 both exited 0 (`implementation-summary.md:105`, `implementation-summary.md:106`) | Met | - |
| AC-008 | SC-002 | Given the phase 001 counts of 82, 56 and 11, When the three test files run after the change, Then each prints `fail 0` with a higher or equal pass count | 91/0, 59/0 and 11/0 against 82, 56 and 11, all exit 0 (`implementation-summary.md:97`) | Met | - |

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

Every criterion is met with observed test, probe, mutation or live-run evidence.
<!-- /ANCHOR:closure -->
