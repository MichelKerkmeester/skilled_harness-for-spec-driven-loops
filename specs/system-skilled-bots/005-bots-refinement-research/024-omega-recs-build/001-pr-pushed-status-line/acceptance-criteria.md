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
    last_updated_at: "2026-12-13T09:46:06Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Verified every criterion against a passing run and closed the rows"
    next_safe_action: "Commit the phase and let a continuity save refresh the derived graph metadata"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-pr-pushed-status-line"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given pushed, failed evidence with `pr-api-failed` and `HTTP 422: Validation Failed`, When `pullRequestLine` renders it, Then it returns `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed` | The pinned case at `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts:618`. It failed on HEAD, reading `pr-failed: pr-api-failed: ...` as `goal.md` records. Now `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 46 passed (46)`, exit 0 | Met | - |
| AC-002 | REQ-002 | Given every state with `pushed` true and false, a null and an empty detail, When each is rendered, Then only `failed`, `refused` and `skipped` with `pushed: true` carry ` (branch pushed)`, and every other row equals today's text | The 15-row table the case at `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts:718` drives. The pushed rows failed on HEAD. The same run as AC-001 printed 46 passed of 46, exit 0 | Met | - |
| AC-003 | REQ-003 | Given a record holding the AC-001 evidence, When `deliveryMessage` builds the run message, Then its body holds the AC-001 line and `delivery.ts` is unchanged | The case `names the pushed branch in the run message` at `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts:723`. It found no such line on HEAD. The same run as AC-001 printed 46 passed, exit 0, and `git diff --stat -- $L/delivery.ts` printed nothing | Met | - |
| AC-004 | REQ-004 | Given one record with the AC-001 evidence and one with none, When `runDetail` and `formatRunDetail` read them, Then the first gets both keys and one `pr` line after the delivery lines, and the second gets two nulls and no `pr` line | The cases at `.skilled/skills/system-skilled-bots/runtime/tests/run-history.vitest.ts:201` and `:217`. They failed on HEAD on the missing `pullRequest` key. Now `(cd $R && npx vitest run --no-coverage tests/run-history.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 11 passed (11)`, exit 0 | Met | - |
| AC-005 | REQ-005 | Given a fake run whose record is rewritten to hold the AC-001 evidence, When `bots runs show <run-id>` runs plain and with `--json`, Then both exit 0, the plain output holds the AC-001 line and the JSON has `run.pullRequest.pushed` true and `run.pullRequestLine` equal to it | The case `prints the pull request line and carries the evidence as JSON` at `.skilled/skills/system-skilled-bots/runtime/tests/cli-logic.vitest.ts:136`. It printed no `pr` line on HEAD. Now `(cd $R && npx vitest run --no-coverage tests/cli-logic.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 12 passed (12)`, exit 0 | Met | - |
| AC-006 | REQ-006 | Given the USER-GUIDE pull request table and the `bots runs show` paragraph, When the docs are read, Then the `pr-api-failed` row reads `pr-failed (branch pushed): pr-api-failed: HTTP <status>: <message>` and the paragraph names `pullRequest` and `pullRequestLine` | `rg -c "pr-failed \(branch pushed\)" $S/USER-GUIDE.md` printed 0 at HEAD (exit 1) and 2 now, the row at `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2837`. `rg -n "pullRequestLine" $S/USER-GUIDE.md` printed `.skilled/skills/system-skilled-bots/USER-GUIDE.md:884` and exit 0 | Met | - |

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

**Closeable:** Yes

Every row is `Met`. Each criterion's test failed on HEAD first, then passed here, and the two document rows were checked with `rg` against the file the operator reads. The evidence for each row is the command and its pass count in its own Verification cell.

`R` is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `T` is `$R/tests` and `S` is `.skilled/skills/system-skilled-bots`, all from the worktree root.
<!-- /ANCHOR:closure -->
