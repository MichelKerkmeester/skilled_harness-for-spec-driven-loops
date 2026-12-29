---
title: "Acceptance Criteria: Normal agent work on the server"
description: "The criteria this phase must satisfy before it may be closed."
trigger_phrases:
  - "cloud agent work acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work"
    last_updated_at: "2026-12-28T19:13:14Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-020-cloud-agent-work"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Normal agent work on the server

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-28
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given both containers run, When a process in `agents` looks for the state, secrets, logins and checkout of the bots, Then it finds none of them | `docker/check-image.sh` | Met | - | 180a49624ce |
| AC-002 | REQ-002 | Given the shipped Compose files, When `docker compose config` prints the service `agents`, Then it shows no port, no added capability, the call filter and no Docker socket | `docker/check-image.sh` | Met | - | 180a49624ce |
| AC-003 | REQ-003 | Given a working session, When the connection from the Mac is closed for 10 minutes, Then the session made progress in that time | `scratch/closed-connection.txt` | Met | - | dac5192a2a7 |
| AC-004 | REQ-004 | Given one repository, When two jobs start at the same moment, Then each has its own copy and its own session | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |
| AC-005 | REQ-005 | Given a job with commits, When `bots cloud fetch` runs, Then the commits lie under `refs/cloud/`, and `git status` and `git branch` print the same as before | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |
| AC-006 | REQ-006 | Given a job with commits the Mac does not have, When `bots cloud remove` runs without a yes, Then it refuses and the copy is still there | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |
| AC-007 | REQ-007 | Given one job in each state, When `bots cloud list` runs, Then each job shows its own state | `backend/tests/cloud.vitest.ts` | Met | - | c08e682dab3 |
| AC-008 | REQ-008 | Given a stopped job after a restart of the container, When `bots cloud tell` sends a message, Then the session answers with knowledge from before the restart | `scratch/session-trial.txt` | Met | - | dac5192a2a7 |
| AC-009 | REQ-009 | Given a locked encrypted folder, When any `bots cloud` command runs, Then it says that the folder is locked and names the unlock step | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |
| AC-010 | REQ-010 | Given a checkout with uncommitted changes, When `bots cloud start` runs, Then it says that they do not go along | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |
| AC-011 | REQ-011 | Given a list of real requests, When they go through both routing stages, Then server requests reach the new mode and bot requests keep theirs | `scratch/routing.txt` | Met | - | 180a49624ce |
| AC-012 | REQ-012 | Given a fresh setup, When `bots cloud app on` and `bots cloud app off` run, Then the switch follows, it was off before and no port opens | `backend/tests/cloud.vitest.ts` | Met | - | 180a49624ce |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

Every criterion is met. The phase stays open for T011, because `bots cloud open` was not run yet and the switch for the Claude app starts no process on the real server, `scratch/docs-trial.txt`.
<!-- /ANCHOR:closure -->
