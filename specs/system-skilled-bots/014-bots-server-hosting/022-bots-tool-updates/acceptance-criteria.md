---
title: "Acceptance Criteria: Phase 22: bots-tool-updates"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bots tool updates acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates"
    last_updated_at: "2026-12-29T17:02:18Z"
    last_updated_by: "claude"
    recent_action: "Updated the server, AC-004 waits for the logins"
    next_safe_action: "Meet AC-004 after the operator logged in"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-022-bots-tool-updates"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 22: bots-tool-updates

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 022-bots-tool-updates
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the `tools` service looked once, When a bot calls `claude`, `codex` or `opencode`, Then the newest release answers, and the one of the image when the volume is empty | `scratch/trial.txt`, `ok: newer tools` of `check-image.sh` | Met | - | a24b05d234a |
| AC-002 | REQ-002 | Given a running `bots` container, When a process there writes the tools volume, Then the write is refused | `ok: newer tools` of `check-image.sh` | Met | - | a24b05d234a |
| AC-003 | REQ-003 | Given three releases within two days, When the updater runs, Then all three stay, and one that was replaced three days ago goes | The case "installs a newer release beside the running one and keeps what was replaced lately" | Met | - | a24b05d234a |
| AC-004 | REQ-004 | Given a schedule from before this change, When it fires on the server, Then it runs the newest release and completes | `scratch/server.txt` | Unmet | - | - |
| AC-005 | REQ-005 | Given both compose forms, When the `tools` service is read, Then it has one volume, no port, no added capability and its own network | The cases of "docker compose tools service" | Met | - | a24b05d234a |
| AC-006 | REQ-006 | Given the Docker guide, When a reader looks for the updates, Then it says what updates, how to look at once and how to go back | `docker/README.md`, the part on daily tool updates | Met | - | a24b05d234a |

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

The server has the update. AC-004 waits for the logins of the operator.
<!-- /ANCHOR:closure -->
