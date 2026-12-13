---
title: "Acceptance Criteria: Phase 4: linux-host-move"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "linux host move acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/004-linux-host-move"
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met every criterion in the build worktree"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: linux-host-move

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-linux-host-move
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a linux stub, When a desktop-target run delivers, Then it goes to the chat or records local-only | Observed: `tests/delivery.vitest.ts` passed inside the 19-file run (756 passed, 0 failed after the golden rewrite). With `platform: 'linux'` and telegram linked first, the record reads `{channel: telegram, target: telegram:81234567, state: queued}` and the telegram queue holds the notice; with no link it reads `{channel: local-only, state: not-attempted, evidence: desktop unavailable on linux}`, and an unreadable links file adds `: channel-links-invalid`. The desktop sender is called zero times in both | Met | - |
| AC-002 | REQ-002 | Given the systemd seams, When tunnel:intake installs, Then the rendered unit equals the golden | Observed: 18 passed, 0 failed. The rendered unit equals `tests/fixtures/systemd/tunnel-intake.service`, whose ExecStart is `cloudflared tunnel --url http://127.0.0.1:47800 run skilled-bots-intake`, and an install through the fake `systemctl` with `--port 48123` writes and enables a unit sending to 127.0.0.1:48123 | Met | - |
| AC-003 | REQ-003 | Given fake loginctl and filesystem probes, When the host check runs, Then each item is reported and a failure exits nonzero | Observed: 10 passed, 0 failed. Linger, state root, loopback and unit environment each fail alone with `fix: <command>` and `checkExit` 1; a linux-stub `checkFirstRun` with `Linger=no` returns exit 1, the code `bots setup --check` returns | Met | - |
| AC-004 | REQ-004 | Given a darwin stub, When a desktop run delivers, Then osascript is called | Observed: every existing desktop case passed unchanged in the 19-file run, and the new darwin-stub case with a chat linked still calls the desktop sender once and records `attempted` | Met | - |
| AC-005 | REQ-005 | Given the guide, When grepped, Then the soak, the drill and the fallback are present | Observed: the command prints 8 lines, from section 3.9 and the new section 3.11 | Met | - |
| AC-006 | REQ-006 | Given the golden folder, When the CI glob runs, Then the new unit is included | Observed: prints 1 (`tunnel-intake.service`). The CI verify loop globs `*.service` and finds a unit's service by the label in its header line, which this golden carries. The CI job itself runs only on GitHub, so its run on this file is the merge's | Met | - |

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

Every row is Met in worktree `735-r022-004`. The live soak, the reboot drill and the CI `systemd-analyze` run on the new golden stay with the operator and the merge, as the spec scopes them.
<!-- /ANCHOR:closure -->
