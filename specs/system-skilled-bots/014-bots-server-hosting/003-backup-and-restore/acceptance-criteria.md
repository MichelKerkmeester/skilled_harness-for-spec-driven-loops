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
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup is encrypted on its way to the disk, and no readable copy is ever written | host-backup.vitest.ts:428 checks the backup file and files around the source hold no planted secret and shard 3 logs pass the file on ubuntu-latest and macos-latest | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup refuses while the host is `active`, while a run holds a lease or while a listener runs, and names the command that stops it. It never copies a database file that a program still writes: the status index stays out and is built again after a restore | host-backup.vitest.ts:447 and 461 and 475 cover the three quiet refusals and line 418 shows no status index after a restore and status-index.vitest.ts:143 rebuilds the same rows after a delete | Met | - | 2026-12-27 |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: A restored host is `standby`, whatever role the backup held, and becoming `active` asks for a typed yes that the old host is off | host-backup.vitest.ts:546 covers standby after a restore from active and line 943 covers the typed yes at the role verb | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: After a restore no waiting request runs and no waiting message is sent. Each is shown to the operator, who can start it again | The waiting work case, and ten quiet minutes in a container in `scratch/two-hosts.txt` lines 419 to 463 | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: A restore brings back no standing permission, no bypass and no lease | host-backup.vitest.ts:603 covers dropped standing permissions and bypass files and line 419 shows an empty leases folder after a round trip | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: A restore refuses a state root that holds bot data, a path outside of it, a link and a backup from a newer version. Empty folders and the host role that setup makes do not count as data | host-backup.vitest.ts:621 and 635 and 658 and 675 cover a non-empty target and outside paths and a link and a newer version | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: The restore report lists every secret, login and schedule that must be set again, by name and never by value | host-backup.vitest.ts:692 lists reset secrets and executor logins and schedules and rosters by name with no secret value in the report | Met | - | 2026-12-27 |
| AC-008 | REQ-008 | Given the finished phase, When the check in the next cell runs, Then this holds: Both verbs refuse inside a bot run | host-backup.vitest.ts:923 refuses both verbs inside a bot run with child-write-refused | Met | - | 2026-12-27 |
| AC-009 | REQ-009 | Given the finished phase, When the check in the next cell runs, Then this holds: A backup takes the public key as an argument and refuses without one. A restore reads the private key from a file the operator names, and never copies, stores or prints it | host-backup.vitest.ts:491 covers missing keys and line 711 checks the private key value stays out of the restored tree and the result | Met | - | 2026-12-27 |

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

**Closeable:** Yes

Nine of nine rows are Met.
<!-- /ANCHOR:closure -->
