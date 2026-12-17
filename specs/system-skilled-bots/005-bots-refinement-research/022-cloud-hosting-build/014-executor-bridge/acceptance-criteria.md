---
title: "Acceptance Criteria: Phase 14: executor-bridge"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "executor bridge acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/014-executor-bridge"
    last_updated_at: "2026-12-17T07:35:00Z"
    last_updated_by: "build-022-014"
    recent_action: "Built and verified the executor bridge; all acceptance rows Met"
    next_safe_action: "Conductor runs the whole suites, then dispatch review"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: executor-bridge

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-executor-bridge
**Level:** 2
**Status:** Implemented
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a pairing token, When it registers twice, Then the first succeeds and the second is refused | `(cd $R && npx vitest run --no-coverage tests/bridge.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 15 passed (15)`, 0 failed, exit 0; cases `registers a simulated second machine once and refuses a reused pairing token` and `names each bridge refusal cause` observe the CLI registration, vault token, single use and `pairing-token-used` refusal; `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:127` | Met | - |
| AC-002 | REQ-002 | Given a ready run and a bridge, When the bridge polls, Then it runs the work and the record is reported | The 15-test run printed 0 failed, exit 0; case `turns a shared-mode fire for runOn: any into a ready run, then claims, runs with the fake executor and reports the record` observes the VM fire queued with 0 local stub runs, the bridge claim running the stub once, the record stored by the service and the run marked done; `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:255` | Met | - |
| AC-003 | REQ-003 | Given a silent bridge, When the term lapses and it reports late, Then the report is refused | The 15-test run printed 0 failed, exit 0; case `reoffers a claim after the lease term and refuses a lost bridge late report lease-fenced` uses the fake clock, observes the re-claim with a higher token, the lost bridge's renew and late report refused `lease-fenced`, no stale record stored, and the new holder's report stored; `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:406` | Met | - |
| AC-004 | REQ-004 | Given an ordinary bot, When it fires, Then it runs locally as today | `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0; the 15-test bridge run passed `runs a bot with runOn: any locally in local mode exactly as before` and `routes a shared-mode fire for a bot without runOn locally`; `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:232` and `:241` | Met | - |
| AC-005 | REQ-005 | Given the seams, When the job installs, Then the units equal the goldens | `(cd $R && npx vitest run --no-coverage tests/systemd-backend.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 20 passed (20)`, 0 failed, exit 0; the 15-test bridge run passed `renders the kept-alive bridge job as golden launchd and systemd units` (byte-for-byte `fixtures/systemd/bridge.plist` and `bridge.service`) and `installs and uninstalls the kept-alive bridge job through the installer seams`; the bridge golden lives in `bridge.vitest.ts` because `tests/systemd-backend.vitest.ts` is outside the allowed write paths; `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:456` and `:472` | Met | - |

Observed 2026-12-17 in the assigned worktree: `npx vitest run --no-coverage tests/bridge.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 15 passed (15)`, 0 failed, exit 0. `npx vitest run --no-coverage tests/bridge.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` printed `Test Files 3 passed (3)`, `Tests 27 passed (27)`, 0 failed, exit 0. `npx vitest run --no-coverage tests/runner.vitest.ts` printed `Tests 109 passed (109)`, 0 failed, exit 0. `npm run typecheck` in `.skilled/skills/system-skilled-bots/runtime` exited 0 with no diagnostics. The whole bots vitest suite was not run because the dispatched worker bans whole-suite runs; the conductor's gate runs it.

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

Every row is `Met` with the command's observed output recorded on 2026-12-17 in the assigned worktree.
<!-- /ANCHOR:closure -->
