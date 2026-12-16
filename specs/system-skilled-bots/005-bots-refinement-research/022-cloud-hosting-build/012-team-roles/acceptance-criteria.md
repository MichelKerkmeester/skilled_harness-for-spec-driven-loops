---
title: "Acceptance Criteria: Phase 12: team-roles"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "team roles acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles"
    last_updated_at: "2026-12-16T21:50:00Z"
    last_updated_by: "build-022-012"
    recent_action: "Built and verified the phase; all acceptance rows Met"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/answer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/secrets.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: team-roles

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-team-roles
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
| AC-001 | REQ-001 | Given per-kind approvers, When bob and alice answer, Then bob is refused and alice accepted | `(cd $R && npx vitest run tests/team-roles.vitest.ts)` prints 0 failed, both cases included; `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts:59` | Met | - |
| AC-002 | REQ-002 | Given a schema 1 roster, When any member answers any kind, Then it is accepted | The schema 1 case and `(cd $R && npx vitest run tests/channel-link.vitest.ts)` print 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts:88` | Met | - |
| AC-003 | REQ-003 | Given each act, When it writes an approval, Then the actor is recorded; an old file still loads | The actor cases and `(cd $R && npx vitest run tests/approval.vitest.ts)` print 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts:241`, `:279`, `:301` | Met | - |
| AC-004 | REQ-004 | Given two owners, When alice's bot runs, Then only her namespace is read | The owner key cases print 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts:319`, `:353`, `:364`, `:377`, `:406`, `:430` | Met | - |
| AC-005 | REQ-005 | Given the guide, When grepped, Then the roles section exists | `rg -n -i 'approvers' $S/USER-GUIDE.md` prints at least one line; `.skilled/skills/system-skilled-bots/USER-GUIDE.md:1641`, `:1643`, `:1653` | Met | - |

Observed 2026-12-16 in the assigned worktree: `npx vitest run --no-coverage tests/team-roles.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 15 passed (15)`, 0 failed, exit 0 (AC-001, AC-002 schema 1 case, AC-003 actor cases, AC-004 owner key cases, all three edge cases, torn-roster refusal, owner-namespace secret scanning, host-key stripping and unmapped-kind refusal). `npx vitest run tests/channel-link.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0 (AC-002). `npx vitest run tests/approval.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 13 passed (13)`, 0 failed, exit 0 (AC-003). `rg -n -i 'approvers' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed 3 matching lines at 1641, 1643 and 1653, exit 0 (AC-005).

The combined gate `npx vitest run --no-coverage tests/team-roles.vitest.ts tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/runner.vitest.ts tests/dispatch.vitest.ts tests/secrets.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts` printed `Test Files 9 passed (9)`, `Tests 350 passed | 1 skipped (351)`, 0 failed, exit 0; `npm run typecheck` in `.skilled/skills/system-skilled-bots/runtime` exited 0 with no diagnostics. The golden output file was not changed because no existing verb output changed. The whole bots vitest suite was not run because the dispatched worker bans whole-suite runs; the coordinator's merge gate runs it.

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

Every row is `Met` with the command's observed output recorded on 2026-12-16 in the assigned worktree.
<!-- /ANCHOR:closure -->
