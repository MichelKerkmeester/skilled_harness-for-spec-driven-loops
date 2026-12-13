---
title: "Acceptance Criteria: Phase 1: pr-pushed-status-line"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "pr pushed status line acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/001-pr-pushed-status-line"
    last_updated_at: "2026-12-13T08:27:17Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-pr-pushed-status-line"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: pr-pushed-status-line

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-pr-pushed-status-line
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given pushed, failed evidence with `pr-api-failed` and `HTTP 422: Validation Failed`, When `pullRequestLine` renders it, Then it returns `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed` | The changed 422 case in `$T/pull-request.vitest.ts` fails on HEAD (it gets `pr-failed: pr-api-failed: ...`), then `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts)` prints 0 failed | Pending | - |
| AC-002 | REQ-002 | Given every state with `pushed` true and false, a null and an empty detail, When each is rendered, Then only `failed`, `refused` and `skipped` with `pushed: true` carry ` (branch pushed)`, and every other row equals today's text | The new table case in `$T/pull-request.vitest.ts` fails on HEAD on its pushed rows, then prints 0 failed | Pending | - |
| AC-003 | REQ-003 | Given a record holding the AC-001 evidence, When `deliveryMessage` builds the run message, Then its body holds the AC-001 line and `delivery.ts` is unchanged | The new run message case in `$T/pull-request.vitest.ts` fails on HEAD, then prints 0 failed, and `git diff --stat -- $L/delivery.ts` prints nothing | Pending | - |
| AC-004 | REQ-004 | Given one record with the AC-001 evidence and one with none, When `runDetail` and `formatRunDetail` read them, Then the first gets both keys and one `pr` line after the delivery lines, and the second gets two nulls and no `pr` line | The new detail cases in `$T/run-history.vitest.ts` fail on HEAD (no `pullRequest` key), then `(cd $R && npx vitest run --no-coverage tests/run-history.vitest.ts)` prints 0 failed | Pending | - |
| AC-005 | REQ-005 | Given a fake run whose record is rewritten to hold the AC-001 evidence, When `bots runs show <run-id>` runs plain and with `--json`, Then both exit 0, the plain output holds the AC-001 line and the JSON has `run.pullRequest.pushed` true and `run.pullRequestLine` equal to it | The new case under `bots runs show` in `$T/cli-logic.vitest.ts` fails on HEAD, then `(cd $R && npx vitest run --no-coverage tests/cli-logic.vitest.ts)` prints 0 failed | Pending | - |
| AC-006 | REQ-006 | Given the USER-GUIDE pull request table and the `bots runs show` paragraph, When the docs are read, Then the `pr-api-failed` row reads `pr-failed (branch pushed): pr-api-failed: HTTP <status>: <message>` and the paragraph names `pullRequest` and `pullRequestLine` | `rg -c "pr-failed \(branch pushed\)" $S/USER-GUIDE.md` prints 0 on HEAD and at least 1 after, and `rg -n "pullRequestLine" $S/USER-GUIDE.md` prints at least one line | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Pending` | Planned and not yet built. Read as `Unmet`: it blocks closure. |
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

Every row is Pending until the phase is built in its own worktree and each criterion's test fails on HEAD first, then passes there.

`R` is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `T` is `$R/tests` and `S` is `.skilled/skills/system-skilled-bots`, all from the worktree root.
<!-- /ANCHOR:closure -->
