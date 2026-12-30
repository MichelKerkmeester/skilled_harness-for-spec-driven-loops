---
title: "Acceptance Criteria: Phase 10: self-undoing-update"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "self undoing update acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-010-self-undoing-update"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: self-undoing-update

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-self-undoing-update
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given no tty or an answer other than yes, When `server-update apply` runs, Then it exits 4 with `update-not-confirmed` and writes no `host-update.lock`. Given the manual compose steps, When the timer was not started by `server-update apply`, Then the timer does not start and the manual steps arm nothing | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "typed yes"` | Unmet | - | - |
| AC-002 | REQ-002 | Given the new version runs, host status is healthy and the heartbeat moves before the deadline, When `server-update check` runs, Then the record is confirmed and removed with no rollback. Given the `bots` container is absent, Then the version proof fails | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "proof"` | Unmet | - | - |
| AC-003 | REQ-003 | Given a pending record and a restart of the container host, When the boot timer runs, Then the check runs and the unit holds `OnBootSec` and `OnUnitActiveSec`. The default window is 600 seconds and the check runs every 30 seconds | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "reboot"` | Unmet | - | - |
| AC-004 | REQ-004 | Given a live backup mark, a restore staging folder, standby role, locked vault, pause file or a `bots` container in state `exited`, When `server-update check` runs past the deadline, Then no rollback runs and the deadline is extended. A `restarting` container does not pause | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "pause"` | Unmet | - | - |
| AC-005 | REQ-005 | Given a missing proof at the deadline, When `server-update check` runs, Then `host-update-report.json` names the failed proof, the old and new versions and the restore command results | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "rollback report"` | Unmet | - | - |
| AC-006 | REQ-006 | Given state data changed in a newer format, When rollback runs, Then state data is unchanged, never put back by itself, and the report names the newer format and the way by hand to restore a pre-update copy | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "state data untouched"` | Unmet | - | - |
| AC-007 | REQ-007 | Given all pauses together pass 24 hours, When `server-update check` runs, Then the timer stops, changes nothing and `host-update-report.json` says that the update was never proved | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "pause cap"` | Unmet | - | - |
| AC-008 | REQ-008 | Given a host where the update command never ran, When the timer check runs, Then no rollback starts and no record or report exists with mode other than 0600 or with a secret value. `server-update status --json` is the only place to read the update status and report | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts -t "off by default"` | Unmet | - | - |
| AC-009 | REQ-009 | Given the phase build, When the new suite runs on macOS and Linux, Then it exits 0 and the user guide, feature catalog, manual testing playbook and changelog describe the feature | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` | Unmet | - | - |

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

AC-001 is unmet.

<!-- /ANCHOR:closure -->
