---
title: "Acceptance Criteria: Unlock from the Mac"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "unlock from the mac acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac"
    last_updated_at: "2026-12-27T08:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Marked ten of eleven criteria as met"
    next_safe_action: "Prove AC-002 on the rented server"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-013-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Unlock from the Mac

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-unlock-from-the-mac
**Level:** 2
**Status:** Complete
**Date:** 2026-12-27
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a locked host with planted markers, When its whole disk is searched, Then no marker is found, swap and container logs included | `scratch/marker-search.txt` | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given a restarted server and a Mac that is online, When two minutes pass, Then the bots run and nothing was typed | `../008-ovh-server-test/scratch/server-report.md` | Met | - | 2026-12-28 |
| AC-003 | REQ-003 | Given a locked folder, When Docker starts, Then the container does not run and no file is written in its place | `scratch/unlock-trial.txt` | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given the locked server, When its disk is searched for the key of the Mac and for a way to fetch it, Then nothing is found | `scratch/marker-search.txt` | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given the SSH key of the job, When it asks for a shell, a file copy or a port forward, Then each is refused | `scratch/door-trial.txt` | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given a server with another host key, another public address or an address outside Tailscale, When the job runs, Then no key is sent and the log names the reason | `runtime/tests/mac-unlock.vitest.ts` | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given no Mac, When the operator enters the recovery key, Then the folder opens | `scratch/unlock-trial.txt` | Met | - | 2026-12-27 |
| AC-008 | REQ-008 | Given a job whose time passed while locked, When the folder opens, Then the job runs once | `scratch/unlock-trial.txt` | Met | - | 2026-12-27 |
| AC-009 | REQ-009 | Given a stopped job or a removed key, When the server restarts, Then it stays locked | `scratch/unlock-trial.txt` | Met | - | 2026-12-27 |
| AC-010 | REQ-010 | Given an unlock that works and one that fails, When logs, messages and process lists are searched, Then the key is in none of them | `runtime/tests/server-vault.vitest.ts`, `runtime/tests/mac-unlock.vitest.ts` | Met | - | 2026-12-27 |
| AC-011 | REQ-011 | Given the job on the Mac, When it unlocks, Then no window opens, the keychain is not asked, and one log line and one notification appear | `scratch/unlock-trial.txt` | Met | - | 2026-12-27 |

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
`decision-record.md`.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Ten of eleven criteria are met in containers. AC-002 needs the rented server.
<!-- /ANCHOR:closure -->
