---
title: "Acceptance Criteria: Phase 5: host-deploy-routine"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "host deploy routine acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/005-host-deploy-routine"
    last_updated_at: "2026-12-16T08:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Met every criterion in the build worktree"
    next_safe_action: "Coordinator review, whole-suite gate and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: host-deploy-routine

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-host-deploy-routine
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given two drifted bots and one clean bot, When redeploy runs with --dry-run, Then exactly the two are listed with their reasons | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:180` passed 9 of 9, 0 failed. The listing case names exactly `def-bot` (`definition-drifted`) and `skill-bot` (`skill-changed`), omits `clean-bot`, and both the library and CLI `host redeploy --dry-run --json` return the two rows; the prose form names both ids and reasons and no clean bot | Met | - |
| AC-002 | REQ-002 | Given the same world, When redeploy runs, Then the drifted bots fire and the clean bot's record bytes match | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:225` passed 0 failed. Before redeploy `def-bot`'s scheduled fire is refused `definition-drifted` with 0 stub runs; after `redeploy` both drifted bots reinstall, their next scheduled fires complete (2 stub runs), and `clean-bot`'s install record bytes compare equal | Met | - |
| AC-003 | REQ-003 | Given a standby host, When a schedule fires and a manual run starts, Then the fire is refused and the manual run runs | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:317` passed 0 failed. The scheduled run is refused `host-not-active`, its record exit refusal cause is `host-not-active` and the stub executor count stays 0; the direct drain and CLI drain return `host-not-active` with the request still in the inbox, and the CLI scheduled fire exits 4 with `host-not-active`; the manual run completes with 1 stub run | Met | - |
| AC-004 | REQ-004 | Given a fixture checkout, When `bots host role standby` runs, Then git sees no change | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:367` passed 0 failed. The host file is at `<stateRoot>/host.json`, outside the checkout, at mode 0600, and `git -C <fixture checkout> status --short` prints nothing after the role command | Met | - |
| AC-005 | REQ-005 | Given a host file, When status runs, Then name and role print | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:367` passed 0 failed. `bots host status --json` prints `{"version":1,"name":"<hostname>","role":"active"}` before the role write and `role:"standby"` after it; the prose form prints both the hostname and standby | Met | - |
| AC-006 | REQ-006 | Given the CLI, When the drift test runs, Then `host` is recorded | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts:87` passed 10 of 10, 0 failed with `host` in the CLI-only record; `.skilled/skills/system-skilled-bots/runtime/tests/cli-golden-output.vitest.ts:156` passed 1 of 1 after the golden rewrite added 11 `host` help lines to the `help all` block and left every existing block unchanged | Met | - |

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

Every row is Met in worktree `749-r022-005`. The named files `host-deploy.vitest.ts`, `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` passed 20 of 20, 0 failed, and `npm run typecheck` exited 0. The whole-suite gate stays with the coordinator at merge, per the dispatched brief.
<!-- /ANCHOR:closure -->
