---
title: "Acceptance Criteria: Phase 23: vibe-plan-login"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vibe plan login acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/023-vibe-plan-login"
    last_updated_at: "2026-12-29T17:02:18Z"
    last_updated_by: "claude"
    recent_action: "Recorded the green whole suites for T007"
    next_safe_action: "Meet AC-001 to AC-003 after the operator logged in to Vibe"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-023-vibe-plan-login"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 23: vibe-plan-login

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 023-vibe-plan-login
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
| AC-001 | REQ-001 | Given Linux with a token file and no `MISTRAL_API_KEY`, When a Vibe bot runs, Then it completes on the plan | `scratch/server.txt` | Unmet | - | - |
| AC-002 | REQ-002 | Given a finished run, When its folder, its receipt and the changed code are read, Then no token and no copy or link of the token file is there | `scratch/server.txt`, `scratch/review.md` | Unmet | - | - |
| AC-003 | REQ-003 | Given two runs at once and one renewal, When a third run starts, Then it completes too | `scratch/server.txt` | Unmet | - | - |
| AC-004 | REQ-004 | Given the new path, When a run starts, Then the hooks stand in its run folder, and a missing hooks file refuses the run | The Vibe cases of `fanout-run.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-005 | REQ-005 | Given no token file, When a Vibe run is asked for, Then it is refused with the login command | `vibe-account-home.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-006 | REQ-006 | Given macOS or `metered: true`, When the command is built, Then it equals the one from before | The Vibe cases of `fanout-run.vitest.ts` | Met | - | 77eb9cb0175 |
| AC-007 | REQ-007 | Given the guides, When a reader looks for the Vibe login on Linux, Then they find the plan login and the limit of the metered check | `docker/README.md` section Logins, `INSTALL-GUIDE.md` section 3.10 | Met | - | 77eb9cb0175 |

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

The live runs on the server decide closure.
<!-- /ANCHOR:closure -->
