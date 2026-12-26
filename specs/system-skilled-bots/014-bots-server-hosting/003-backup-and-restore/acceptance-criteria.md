---
title: "Acceptance Criteria: Backup and restore"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "backup and restore acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/003-backup-and-restore"
    last_updated_at: "2026-12-25T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Run the work order of this phase in the build loop"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Backup and restore

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-backup-and-restore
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
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup is encrypted on its way to the disk, and no readable copy is ever written | The planted secret is found in no file while the backup runs | Unmet | - | - |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup refuses while the host is `active`, while a run holds a lease or while a listener runs, and names the command that stops it. It never copies a database file that a program still writes: the status index stays out and is built again after a restore | Three cases in `tests/host-backup.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: A restored host is `standby`, whatever role the backup held, and becoming `active` asks for a typed yes that the old host is off | The role case and the typed yes case | Unmet | - | - |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: After a restore no waiting request runs and no waiting message is sent. Each is shown to the operator, who can start it again | The waiting work case, and ten quiet minutes in a container | Unmet | - | - |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: A restore brings back no standing permission, no bypass and no lease | The permission case | Unmet | - | - |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: A restore refuses a state root that holds bot data, a path outside of it, a link and a backup from a newer version. Empty folders and the host role that setup makes do not count as data | One case per bad archive | Unmet | - | - |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: The restore report lists every secret, login and schedule that must be set again, by name and never by value | The report case | Unmet | - | - |
| AC-008 | REQ-008 | Given the finished phase, When the check in the next cell runs, Then this holds: Both verbs refuse inside a bot run | The child run case | Unmet | - | - |
| AC-009 | REQ-009 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup takes the public key as an argument and refuses without one. A restore reads the private key from a file the operator names, and never copies, stores or prints it | The missing key case, and a search for the private key in the state root and all output | Unmet | - | - |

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
