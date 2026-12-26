---
title: "Acceptance Criteria: Jobs without systemd"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "jobs without systemd acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/004-jobs-without-systemd"
    last_updated_at: "2026-12-25T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Run the work order of this phase in the build loop"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Jobs without systemd

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-jobs-without-systemd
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
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: All ten job kinds of the installer install, start, stop, hold and remove under this form | The table of ten kinds in `tests/serve.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: A calendar job runs at the same minutes as its systemd timer, over a clock change of summer time included | The times beside each fixture | Unmet | - | - |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: Fires missed while the process was down lead to one run per job, as `Persistent=true` gives on systemd | The catch up case | Unmet | - | - |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: A job starts with its document's environment, the time zone and one owner-only host settings file, and nothing else from the process. The metered key check reads that file too, so an unwanted key still refuses the install and the run | The environment case prints only the document's names | Unmet | - | - |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: Two of these processes on one account cannot run together, and one job never runs twice at once | The two process case | Unmet | - | - |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: On SIGTERM every job is asked to stop and has ended before the process ends | The stop case, and an empty process list after `docker stop` | Unmet | - | - |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: `bots host serve --check` exits 0 only while the process lives, keeps its time and can write its state. Otherwise it names which of the three failed | `--check` with and without a process | Unmet | - | - |
| AC-008 | REQ-008 | Given the finished phase, When the check in the next cell runs, Then this holds: Without the setting nothing changes on macOS or on a server with systemd | The launchd and systemd suites, unchanged | Unmet | - | - |
| AC-009 | REQ-009 | Given the finished phase, When the check in the next cell runs, Then this holds: After a hard kill every listener, run and chain starts again without a hand, also when a new process has the number of the old one | The reused number case, and ten hard kills in a container | Unmet | - | - |
| AC-010 | REQ-010 | Given the finished phase, When the check in the next cell runs, Then this holds: A calendar job follows the time zone set for the host, `bots host serve` prints that zone at the start and a zone that does not exist is refused | The time zone cases in `tests/serve.vitest.ts` | Unmet | - | - |
| AC-011 | REQ-011 | Given the finished phase, When the check in the next cell runs, Then this holds: When the process can no longer keep its time it ends with an error, so whatever started it can start it again | The case with a stopped clock ends with an error | Unmet | - | - |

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

The build has not started.
<!-- /ANCHOR:closure -->
