---
title: "Acceptance Criteria: Phase 11: egress-allowlist"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "egress allowlist acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/011-egress-allowlist"
    last_updated_at: "2026-12-16T12:00:00Z"
    last_updated_by: "build-753-r022-011"
    recent_action: "Built and verified the phase; all ACL rows Met"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/egress.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: egress-allowlist

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-egress-allowlist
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
| AC-001 | REQ-001 | Given an allowlisted fake host, When the child connects through the proxy, Then the reply arrives | `(cd $R && npx vitest run tests/egress.vitest.ts)` prints 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts:326` | Met | - |
| AC-002 | REQ-002 | Given a non-listed host, When the child connects, Then it gets 403 and the record names the host | The refused case prints 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts:341` | Met | - |
| AC-003 | REQ-003 | Given enforce on and off, When a local child is built, Then the variables follow the switch, and Given a delegated run with enforce on, Then no egress token is minted | The env cases and the delegated no-mint case print 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts:555`, `:960` | Met | - |
| AC-004 | REQ-004 | Given a run that edits its BOT.md allowlist, When the next fire runs, Then it is refused definition-drifted | The drift case and the end-to-end runBot refusal print 0 failed; `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts:497`, `:932` | Met | - |
| AC-005 | REQ-005 | Given the guide, When grepped, Then the recipe and the caveat are present | `rg -n -e 'nftables' -e 'ignore' $S/INSTALL-GUIDE.md` prints at least two lines; `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:588` | Met | - |

Observed 2026-12-16: `npx vitest run tests/egress.vitest.ts --no-coverage` printed `Test Files 1 passed (1)`, `Tests 19 passed (19)`, 0 failed (exit 0), covering the allowed tunnel (AC-001), 403 refusal plus run-record evidence (AC-002), enforce on/off child environment (AC-003), and approval drift after a BOT.md allowlist edit (AC-004). `rg -n -e 'nftables' -e 'ignore' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` printed 3 matching lines (AC-005).

Observed 2026-12-16 after the review fix round: the six files `egress`, `gateway`, `dispatch`, `repo-config`, `definition` and `run-record` printed `Test Files 6 passed (6)`, `Tests 210 passed (210)` (exit 0), and `npm run typecheck` exited 0. On the pre-fix library, 11 of the 13 new egress tests failed and the client-reset test's run exited 1 with three unhandled `write EPIPE` errors; the end-to-end drift test passes on both, because that refusal already existed.

Observed 2026-12-16 after the second review round: `egress`, `gateway`, `dispatch`, `run-record`, `runner`, `repo-config` and `definition` printed `Test Files 7 passed (7)`, `Tests 312 passed (312)`; typecheck exited 0. On the pre-round library, the four new tests and the augmented end-to-end refusal test failed.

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

Every row is `Met` with the command's observed output recorded on 2026-12-16 in the worktree.
<!-- /ANCHOR:closure -->
