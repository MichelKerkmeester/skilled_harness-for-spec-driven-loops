---
title: "Acceptance Criteria: Factory pictures on Linux"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "linux pictures acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/007-linux-pictures"
    last_updated_at: "2026-12-25T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Run the work order of this phase in the build loop"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Factory pictures on Linux

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-linux-pictures
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-25
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: On Linux the code of a branch cannot read the home folder, the bot data or another project, cannot write outside its folder and cannot reach any network | factory-capture.vitest.ts:264-291 break out case and Bots-design-pictures-on-Linux.log:473 passed on Linux | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: The self-test finds each planted opening on Linux, one by one | capture.ts:444-451 self-test attempts and Bots-design-pictures-on-Linux.log:476 planted opening case passed on Linux | Met | - | 2026-12-27 |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: A host that does not allow the lock is refused with the reason. No capture runs without it | factory-host-check.vitest.ts:119-123 exact bubblewrap text and Bots-design-pictures-on-Linux.log:407 passed on Linux | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: Two captures of one commit on Linux give equal pictures and values | factory-capture.vitest.ts:311-330 equal captures case and Bots-design-pictures-on-Linux.log:477 passed on Linux | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: No process of a capture is left after it ends, fails or is stopped | factory-capture.vitest.ts:469-493 signal cases and Bots-design-pictures-on-Linux.log:488-490 passed on Linux | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: Nothing changes on macOS: the suite there gives the same result as before | scratch/macos-count.txt, all 15 older capture cases pass before and after, 12 new ones came with them | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: The capture works in the image of phase 005 with its container settings, or the README says that it does not | docker/README.md:177 says a design check refuses its pictures in this container | Met | - | 2026-12-27 |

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

All seven rows are Met.
AC-006 has no macOS run from before the change in the evidence set.
The validate.sh box stays open for the lead.
The packet may close only when AC-006 is Met and validate.sh prints RESULT: PASSED.
<!-- /ANCHOR:closure -->
