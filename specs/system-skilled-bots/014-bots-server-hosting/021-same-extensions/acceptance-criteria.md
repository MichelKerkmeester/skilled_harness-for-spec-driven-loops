---
title: "Acceptance Criteria: Phase 21: same-extensions"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "same extensions acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/021-same-extensions"
    last_updated_at: "2026-12-29T06:55:16Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-021-same-extensions"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 21: same-extensions

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 021-same-extensions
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
| AC-001 | REQ-001 | Given a project that tracks `.bots-cloud-setup.sh`, When `bots cloud start` runs, Then the file runs in the copy before the session starts, and a project without it starts as before | The case "runs the script in the copy before the session and lets the project servers in", and the older start cases | Met | - | a24b05d234a |
| AC-002 | REQ-002 | Given a setup that fails or passes its limit, When the job starts, Then it runs and `start`, `list` and `show` name the setup | The cases "starts the session after a failed setup and names the failure everywhere" and "stops a setup that runs past its limit with all it started" | Met | - | a24b05d234a |
| AC-003 | REQ-003 | Given a copy with a setup, When an ignored file came later, Then `remove` names it and nothing of the setup | The first case of "the setup of a job copy" | Met | - | a24b05d234a |
| AC-004 | REQ-004 | Given a fresh copy of this repository, When its setup file ran, Then each part prints `ok`, `git status` is empty and a commit runs the hooks | `scratch/setup-script-trial.txt` and `scratch/live-setup.txt` | Met | - | a24b05d234a |
| AC-005 | REQ-005 | Given a live job after a setup that passed, When the agent calls the Code Mode server, Then it answers without a question, also after `tell` | `scratch/live-setup.txt` | Met | - | a24b05d234a |
| AC-006 | REQ-006 | Given two copies in one home, When both setups run at once, Then both exit 0 and the shared files are valid | `scratch/setup-script-trial.txt` | Met | - | a24b05d234a |
| AC-007 | REQ-007 | Given the guides, When a reader looks for the setup, Then they name the opt-in, the removal rule and the Codex limit | `USER-GUIDE.md` section 4.7, `INSTALL-GUIDE.md` limits of the agent work | Met | - | a24b05d234a |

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

The last live job on the server passed on 2026-12-29.
<!-- /ANCHOR:closure -->
