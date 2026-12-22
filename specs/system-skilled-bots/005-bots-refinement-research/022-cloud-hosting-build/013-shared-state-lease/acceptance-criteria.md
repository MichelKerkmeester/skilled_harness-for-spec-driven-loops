---
title: "Acceptance Criteria: Phase 13: shared-state-lease"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "shared state lease acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/state-service/server.ts"
      - ".skilled/skills/system-skilled-bots/runtime/state-service/schema.sql"
      - ".skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: shared-state-lease

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-shared-state-lease
**Level:** 3
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given two clients, When both acquire at once, Then one wins and one is refused | `(cd $R && npx vitest run --no-coverage tests/shared-lease.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0; race case `lets exactly one of two hosts win each of 100 races and names the holder on lease-held` ran 100 races; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:153` | Met | - |
| AC-002 | REQ-002 | Given a lapsed holder, When host B acquires and host A writes, Then A is fenced | The 17-test run printed 0 failed, exit 0; case `after a 90 s lapse gives host B a higher token and refuses host A lease-fenced` uses the fake clock and observes host A's write and renew refused `lease-fenced`; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:175` | Met | - |
| AC-003 | REQ-003 | Given local mode, When the runner suite runs, Then it passes unchanged | `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0, matching the pre-edit baseline of 109 passed; `tests/host-deploy.vitest.ts` also printed `Tests 22 passed (22)`, 0 failed, exit 0; host file state-mode case at `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:337` confirms absent and `local` keep the pid lease | Met | - |
| AC-004 | REQ-004 | Given held leases, When the service restarts, Then the same holders and counters are read back | The 17-test run printed 0 failed, exit 0; case `keeps every held lease and fence counter across a service restart` closed and reopened the same SQLite file and read back the holder, token, persisted state write and higher next token; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:241` | Met | - |
| AC-005 | REQ-005 | Given no token, When a client calls, Then 401 | The 17-test run printed 0 failed, exit 0; case `refuses a request without a valid host bearer token with 401` observes 401 for missing and wrong tokens and the client's `unauthorized` refusal; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:215` | Met | - |
| AC-006 | REQ-006 | Given no service, When a fire starts, Then it is refused | The 17-test run printed 0 failed, exit 0; case `refuses a fire state-service-unavailable when the shared service is unreachable and runs nothing` observes `kind: refused`, `cause: state-service-unavailable`, no local lease and zero stub runs; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:366` | Met | - |

Observed 2026-12-17 in the assigned worktree: `npx vitest run --no-coverage tests/shared-lease.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0. `npx vitest run --no-coverage tests/runner.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0 before and after the edits. `npx vitest run --no-coverage tests/host-deploy.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 22 passed (22)`, 0 failed, exit 0. `npm run typecheck` in `.skilled/skills/system-skilled-bots/runtime` exited 0 with no diagnostics. The whole bots vitest suite and the deep-loop vitest suite were not run because the dispatched worker bans whole-suite runs; the conductor's merge gate runs them.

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
