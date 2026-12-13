---
title: "Acceptance Criteria: Phase 10: cross-run-spend-window"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cross run spend window acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window"
    last_updated_at: "2026-12-13T08:27:44Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-cross-run-spend-window"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: cross-run-spend-window

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-cross-run-spend-window
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`$R` is `.skilled/skills/system-skilled-bots/runtime`. Every named case must fail on the code before the change: at HEAD the two keys are refused `unknown-key` (`runtime/lib/definition.ts:373`), `spend-window.ts` does not exist, and no row state reads `paused` (`runtime/lib/status.ts:74-86`).

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given BOT.md budgets with `maxWindowCostUsd: 5`, then `0`, `-1`, `"5"`, `windowHours: 0`, `721` and `windowHours: 24` alone, When each parses, Then the first parses with `windowHours` 24 and the rest refuse with the three named causes | `(cd $R && npx vitest run tests/definition.vitest.ts -t 'spend window')` prints 0 failed. Fails before the change on `unknown-key` | Pending | - |
| AC-002 | REQ-002 | Given $3 of subscription records, $2 of `@unknown` records, one null-cost metered record, $1 of `@metered` records and one $2 gateway request with two attempt records, When `windowSpend` runs, Then it returns exactly 3 | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'sums')` prints 0 failed, and `tests/run-cost.vitest.ts -t 'basis of a cost source'` prints 0 failed. Fails before the change because the module and the reader do not exist | Pending | - |
| AC-003 | REQ-003 | Given a bot with a $1 window and $1.20 of metered spend, When a run record is written through the runner seam, Then one `failure-notice` item names the bot, $1.20, $1, 24 hours and `bots resume <bot>`, the state record holds `pausedAt` and that item id, the `paused` switch is set, and the next run is refused `paused` | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'pauses')` and `-t 'runner'` each print 0 failed. Fails before the change because no run is paused by spend | Pending | - |
| AC-004 | REQ-004 | Given a bot already paused by its window, When the evaluation runs twice more, and once more after its switch file is deleted, Then one notice exists with the first item id and the switch is set again | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'idempotent')` prints 0 failed | Pending | - |
| AC-005 | REQ-005 | Given a window-paused bot with $1.20 inside the window, When `bots resume <bot>` runs and a $0.10 metered run follows, Then the CLI prints `no longer paused`, the notice reads answered, `floorAt` is set, and the bot is not paused again | `(cd $R && npx vitest run tests/cli-run.vitest.ts -t 'resume after a spend window')` prints 0 failed. Fails before the change because resume writes no floor and the next run re-pauses | Pending | - |
| AC-006 | REQ-006 | Given one bot paused by its window and one paused by `bots pause`, When `bots status --json` is read, Then their states are `spend-paused` and `paused` and both words are in `flags` | `(cd $R && npx vitest run tests/status.vitest.ts -t 'paused')` prints 0 failed. Fails before the change because both rows read `held` or `ok` | Pending | - |
| AC-007 | REQ-007 | Given a bot with no window and $100 of metered spend, and a bot with a $5 window and $1 of spend, When each run's record is written, Then neither is paused and the no-window bot's run reads no ledger and writes no state file | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'no window')` prints 0 failed | Pending | - |
| AC-008 | REQ-008 | Given an unreadable fake ledger, and separately a damaged state record, When the evaluation runs, Then the bot is paused and the notice says the spend could not be read | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'fails closed')` prints 0 failed | Pending | - |
| AC-009 | REQ-009 | Given a fake key `sk-fake-window-0001` in the run env and the fake ledger, When the bot is paused and resumed, Then no file under the state root that the window wrote contains it, nor any prompt text | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'secret')` prints 0 failed | Pending | - |
| AC-010 | REQ-010 | Given the guide, When it is grepped, Then it names both keys, the subscription rule, the one-run overshoot, `spend-paused` and `bots resume` | `rg -n 'maxWindowCostUsd' .skilled/skills/system-skilled-bots/USER-GUIDE.md` and `rg -n 'spend-paused' .skilled/skills/system-skilled-bots/USER-GUIDE.md` each print at least one line. Fails before the change with exit 1 | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Pending` | Not built yet. The builder turns it to `Met` or `Unmet`. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Unmet` or `Pending`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The phase is not built. It starts after gate-022-010, and every row stays Pending until its command prints the stated result in the build worktree.
<!-- /ANCHOR:closure -->
