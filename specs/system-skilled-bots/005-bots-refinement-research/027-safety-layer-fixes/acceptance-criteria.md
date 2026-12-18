---
title: "Acceptance Criteria: Phase 27: safety-layer-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "safety layer fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/027-safety-layer-fixes"
    last_updated_at: "2026-12-18T06:34:55Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met every criterion with its test evidence"
    next_safe_action: "Finish the branch through sk-git"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-027-safety-layer-fixes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 27: safety-layer-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `027-safety-layer-fixes`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-18
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given an E2B or Daytona dispatch, When the sandbox issues its first command, Then the runner sees the start report and keeps the spent approval | .skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:418. `npx vitest run tests/sandbox.vitest.ts -t "reports the start"`: 1 passed | Met | - | 46e4e824de3:c458e5a1fa5c |
| AC-002 | REQ-002 | Given settled spend near the cap, When concurrent calls ask for holds, Then no hold passes the room left under the cap | .skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:302. `npx vitest run tests/gateway.vitest.ts -t "settled spend"`: 1 passed | Met | - | 46e4e824de3:1b5a48ef6ad5 |
| AC-003 | REQ-003 | Given a capped call, When it ends with no usage figure, Then it is charged the amount it held and the hold is released | .skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:359. `npx vitest run tests/gateway.vitest.ts -t "cut off"`: 1 passed | Met | - | 46e4e824de3:22fed9cba053 |
| AC-004 | REQ-004 | Given a run tree whose `bots/config.json` differs from the approved one or cannot be read, When dispatch decides the sandbox, Then it uses the approved config or refuses the run | .skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:508. `npx vitest run tests/sandbox.vitest.ts -t "approved config"`: 1 passed | Met | - | 46e4e824de3:34dab5df07d4 |
| AC-005 | REQ-005 | Given a sandbox bundle, When the host moved or the bundle is not a fast-forward of the start commit, Then the run fails and the host is untouched | .skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:472. `npx vitest run tests/sandbox.vitest.ts -t "fast-forward"`: 1 passed | Met | - | 46e4e824de3:a65ad5b9cc56 |
| AC-006 | REQ-006 | Given a shared-mode run, When its lease renewal is refused, Then it ends `lease-fenced` without waiting for the child and opens no pull request | .skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:488. `npx vitest run tests/shared-lease.vitest.ts -t "lease is lost"`: 1 passed | Met | - | 46e4e824de3:0db6aab41930 |
| AC-007 | REQ-007 | Given a bridged run, When its claim renewal is fenced, Then the run is aborted `lease-fenced` | .skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:559. `npx vitest run tests/bridge.vitest.ts -t "claim renewal is fenced"`: 1 passed | Met | - | 46e4e824de3:b55379ced7ca |
| AC-008 | REQ-008 | Given a bridged manual request on a drifted checkout, When the bridge picks it up, Then it refuses before the runner starts and writes no approval | .skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:375. `npx vitest run tests/bridge.vitest.ts -t "drifted checkout"`: 1 passed | Met | - | 46e4e824de3:17fe4d416a29 |
| AC-009 | REQ-009 | Given a `gateway: true` definition, When its `secrets` names `anthropic-api-key` or `openai-api-key`, Then parsing refuses it | .skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts:176. `npx vitest run tests/definition.vitest.ts -t "gateway key"`: 1 passed | Met | - | 46e4e824de3:354e48357831 |
| AC-010 | REQ-010 | Given shared mode, When the first lease-side write fails for a reason other than fencing, Then the run is refused `state-service-unavailable` before dispatch | .skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:530. `npx vitest run tests/shared-lease.vitest.ts -t "first fenced write"`: 1 passed | Met | - | 46e4e824de3:6280f93cc372 |
| AC-011 | REQ-011 | Given shared mode with spend recorded by another host, When the rolling window sums spend, Then it adds that spend and fails closed on an unreadable shared list | .skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:655. `npx vitest run tests/spend-window.vitest.ts -t "other hosts"`: 1 passed | Met | - | 46e4e824de3:3b50475a2a56 |
| AC-012 | SC-002 | Given the final tree, When the bots suite, the deep-loop suite and the bots typecheck run, Then all pass with zero failures | .skilled/skills/system-skilled-bots/runtime/package.json:12. bots `npm test`: 148 files, 3531 passed, 1 skipped, exit 0. Deep-loop vitest: 4580 passed, 9 skipped, exit 0. `npm run typecheck`: exit 0 | Met | - | 46e4e824de3:093f9ad7a208 |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is met with a passing test observed at the commit in its row.
<!-- /ANCHOR:closure -->
