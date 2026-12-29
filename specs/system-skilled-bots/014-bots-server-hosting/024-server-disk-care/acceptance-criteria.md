---
title: "Acceptance Criteria: Phase 24: server-disk-care"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "server disk care acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/024-server-disk-care"
    last_updated_at: "2026-12-29T17:03:43Z"
    last_updated_by: "claude"
    recent_action: "Marked the phase complete"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-024-server-disk-care"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 24: server-disk-care

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 024-server-disk-care
**Level:** 2
**Status:** Complete
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given free space above and then below the limit, When `check` runs, Then it exits 0 and then 3 with the disk, the free space and the limit | `server-space.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-002 | REQ-002 | Given a Docker settings file with other settings, When the cache limit is set, Then they are all kept, a copy of the old file stands beside it and an invalid result changes nothing | `server-space.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-003 | REQ-003 | Given the key of the Mac, When it sends a word, Then only `status`, `unlock` and `space` work | `server-vault.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-004 | REQ-004 | Given a server without the new word, When the job runs, Then it exits 0 and shows nothing | `mac-unlock.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-005 | REQ-005 | Given a low disk, When the job runs twice in one day, Then one notification appears | The case "a low disk notifies and logs once in two passes and the time stands" of `mac-unlock.vitest.ts`, green in run 52562227889, and `scratch/server.txt`: one log line, still one after the next pass | Met | - | 3f4f7d54b6e |
| AC-006 | REQ-006 | Given no settings file, When `check` runs, Then the limit is 15 percent of each disk | `server-space.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-007 | REQ-007 | Given a server without the encrypted folder, When `check` runs, Then it reads the disk of Docker and exits by its limit | `server-space.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-008 | REQ-008 | Given the guide, When a user with or without a Mac looks for a full disk, Then one section gives the sizes, the setup and the clean-up | `INSTALL-GUIDE.md`, `scratch/review.md` | Met | - | 77eb9cb0175 |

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

**Closeable:** Yes

Every row is met and the phase is complete.
<!-- /ANCHOR:closure -->
