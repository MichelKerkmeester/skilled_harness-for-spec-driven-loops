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
    last_updated_at: "2026-12-16T09:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Fixed review findings F-01 to F-07 and re-met every criterion"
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
| AC-001 | REQ-001 | Given two drifted bots and one clean bot, When redeploy runs with --dry-run, Then exactly the two are listed with their reasons | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:219` passed 22 of 22 in the file, 0 failed. The listing case names exactly `def-bot` (`definition-drifted`) and `skill-bot` (`skill-changed`), omits `clean-bot`, and both the library and CLI `host redeploy --dry-run --json` return the two rows; the prose form names both ids and reasons and no clean bot | Met | - |
| AC-002 | REQ-002 | Given the same world, When redeploy runs, Then the drifted bots fire and the clean bot's record bytes match | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:264` plus grant/consent/checker/failure cases at `:358-:514` passed 22 of 22, 0 failed. Before redeploy `def-bot`'s scheduled fire is refused `definition-drifted` with 0 stub runs; after `redeploy` both drifted bots reinstall, their next scheduled fires complete (2 stub runs), and `clean-bot`'s install record bytes compare equal. Full-access and metered consent survive, the checker is scoped per bot so `good-bot` still reinstalls when the checker fails naming `bad-bot`, and a failed post-bootout reinstall reports `old job stopped, new job not loaded` with `bots schedule install half-bot` | Met | - |
| AC-003 | REQ-003 | Given a standby host, When a schedule fires and a manual run starts, Then the fire is refused and the manual run runs | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:522` plus standby cases at `:570-:682` passed 22 of 22, 0 failed. The scheduled run is refused `host-not-active`, its record exit refusal cause is `host-not-active` and the stub executor count stays 0; direct drain, CLI drain, CLI scheduled drain (`--scheduled`, exit 4, no backoff window), a claimed recovery request, chat/listener requests and an intake-enqueued request all refuse `host-not-active`, leave requests in place and create no lease/executor side file; the CLI scheduled fire exits 4 with `host-not-active`; the manual run completes with 1 stub run. An invalid host file refuses `host-file-invalid` at `:738` | Met | - |
| AC-004 | REQ-004 | Given a fixture checkout, When `bots host role standby` runs, Then git sees no change | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:687` passed 0 failed, with placement cases at `:793-:812` passed. The host file is at `<stateRoot>/host.json`, outside the checkout, at mode 0600, and `git -C <fixture checkout> status --short` prints nothing after the role command; a config `stateRoot` or env pin resolving inside the checkout refuses `host-file-in-checkout` and writes no host file | Met | - |
| AC-005 | REQ-005 | Given a host file, When status runs, Then name and role print | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts:687` and invalid-file status case at `:738` passed 0 failed. `bots host status --json` prints `{"version":1,"name":"<hostname>","role":"active"}` before the role write and `role:"standby"` after it; the prose form prints both the hostname and standby; an invalid file exits 4 reporting `host-file-invalid` and `host role` rewrites it | Met | - |
| AC-006 | REQ-006 | Given the CLI, When the drift test runs, Then `host` is recorded | Observed: `.skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts:87` and `.skilled/skills/system-skilled-bots/runtime/tests/cli-golden-output.vitest.ts:156` passed in the four-file gate (100 tests, 0 failed). `host` is in the CLI-only record; `help all` added 11 `host` lines plus the `host-file-invalid` mention on the host role line and existing blocks are unchanged | Met | - |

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

Every row is Met in worktree `749-r022-005`. The named gate `host-deploy.vitest.ts`, `request-queue.vitest.ts`, `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` passed 4 files, 100 tests, 0 failed, and `npm run typecheck` exited 0; `tests/install.vitest.ts` named by the brief does not exist in the runtime (`tests/installer.vitest.ts` does) and was not run. The whole-suite gate stays with the coordinator at merge, per the dispatched brief.
<!-- /ANCHOR:closure -->
