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
    last_updated_at: "2026-12-16T21:50:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Marked every acceptance criterion Met with observed evidence"
    next_safe_action: "Review the diff and let the coordinator commit the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-cross-run-spend-window"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`$R` is `.skilled/skills/system-skilled-bots/runtime`. Every named case must fail on the code before the change: at HEAD the two keys are refused `unknown-key` (`runtime/lib/definition.ts:373`), `spend-window.ts` does not exist, and no row state reads `paused` (`runtime/lib/status.ts:74-86`).

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given BOT.md budgets with `maxWindowCostUsd: 5`, then `0`, `-1`, `"5"`, `windowHours: 0`, `721` and `windowHours: 24` alone, When each parses, Then the first parses with `windowHours` 24 and the rest refuse with the three named causes | `(cd $R && npx vitest run tests/definition.vitest.ts -t 'spend window')` prints 0 failed. Fails before the change on `unknown-key`. Observed 2026-12-16: before the change 2 failed with `unknown-key`; after the parser change `Test Files 1 passed (1)`, `Tests 2 passed, 59 skipped (61)`, 0 failed, exit 0; the two cases cover `maxWindowCostUsd-invalid`, `windowHours-invalid` and `windowHours-without-window` (`.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts:197`). | Met | - |
| AC-002 | REQ-002 | Given $3 of subscription records, $2 of `@unknown` records, one null-cost metered record, $1 of `@metered` records and one $2 gateway request with two attempt records, When `windowSpend` runs, Then it returns exactly 3 | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'sums')` prints 0 failed, and `tests/run-cost.vitest.ts -t 'basis of a cost source'` prints 0 failed. Fails before the change because the module and the reader do not exist. Observed 2026-12-16: before the change the module was missing and `costSourceBasis is not a function`; after the change the sums filter printed `Test Files 1 passed (1)`, `Tests 3 passed, 14 skipped (17)`, 0 failed, exit 0, and the basis filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 23 skipped (24)`, 0 failed, exit 0; `windowSpend` returned exactly 3 (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:124`). | Met | - |
| AC-003 | REQ-003 | Given a bot with a $1 window and $1.20 of metered spend, When a run record is written through the runner seam, Then one `failure-notice` item names the bot, $1.20, $1, 24 hours and `bots resume <bot>`, the state record holds `pausedAt` and that item id, the `paused` switch is set, and the next run is refused `paused` | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'pauses')` and `-t 'runner'` each print 0 failed. Fails before the change because no run is paused by spend. Observed 2026-12-16: both filters printed `Test Files 1 passed (1)` with `3 passed, 14 skipped (17)` and `1 passed, 16 skipped (17)` for runner, exit 0; the notice named the bot, $1.20, $1, 24 hours and `bots resume`, the state record held `pausedAt` and item id, the switch was set, and the next run was refused `paused` with stub run count 1 (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:202` and `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:560`). | Met | - |
| AC-004 | REQ-004 | Given a bot already paused by its window, When the evaluation runs twice more, and once more after its switch file is deleted, Then one notice exists with the first item id and the switch is set again | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'idempotent')` prints 0 failed. Observed 2026-12-16: before the change the module was missing; after the change the filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0, with one notice at the first item id and the switch set again after deletion (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:269`). | Met | - |
| AC-005 | REQ-005 | Given a window-paused bot with $1.20 inside the window, When `bots resume <bot>` runs and a $0.10 metered run follows, Then the CLI prints `no longer paused`, the notice reads answered, `floorAt` is set, and the bot is not paused again | `(cd $R && npx vitest run tests/cli-run.vitest.ts -t 'resume after a spend window')` prints 0 failed. Fails before the change because resume writes no floor and the next run re-pauses. Observed 2026-12-16: before the change the spend-window import was missing; after the change the filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 72 skipped (73)`, 0 failed, exit 0; the CLI printed `bots: spender no longer paused`, the notice answer text was `dismiss`, `floorAt` was set, `pausedAt` was null, and the next $0.10 run did not re-pause (`.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts:2149`). | Met | - |
| AC-006 | REQ-006 | Given one bot paused by its window and one paused by `bots pause`, When `bots status --json` is read, Then their states are `spend-paused` and `paused` and both words are in `flags` | `(cd $R && npx vitest run tests/status.vitest.ts -t 'paused')` prints 0 failed. Fails before the change because both rows read `held` or `ok`. Observed 2026-12-16: before the change the filter failed with `spendWindows` undefined; after the change it printed `Test Files 1 passed (1)`, `Tests 3 passed, 53 skipped (56)`, 0 failed, exit 0; the window row read state `spend-paused` with `spend-paused` and `paused` in flags (and `held` when a notice was open), the operator row read state `paused` with `paused` in flags, and the expired-notice row stayed `spend-paused` (`.skilled/skills/system-skilled-bots/runtime/tests/status.vitest.ts:174`). | Met | - |
| AC-007 | REQ-007 | Given a bot with no window and $100 of metered spend, and a bot with a $5 window and $1 of spend, When each run's record is written, Then neither is paused and the no-window bot's run reads no ledger and writes no state file | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'no window')` prints 0 failed. Observed 2026-12-16: before the change the module was missing; after the change the filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; with a damaged ledger present the no-window bot read no ledger, wrote no state file and raised no notice, and the under-cap bot stayed unpaused with no state file (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:384`). | Met | - |
| AC-008 | REQ-008 | Given an unreadable fake ledger, and separately a damaged state record, When the evaluation runs, Then the bot is paused and the notice says the spend could not be read | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'fails closed')` prints 0 failed. Observed 2026-12-16: before the change the module was missing; after the change the filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0, both for a malformed ledger and for a damaged state record, with the notice question containing `spend could not be read` and the switch set (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:327`). | Met | - |
| AC-009 | REQ-009 | Given a fake key `sk-fake-window-0001` in the run env and the fake ledger, When the bot is paused and resumed, Then no file under the state root that the window wrote contains it, nor any prompt text | `(cd $R && npx vitest run tests/spend-window.vitest.ts -t 'secret')` prints 0 failed. Observed 2026-12-16: before the change the module was missing; after the change the filter printed `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; the notice, state record and switch files before and after resume contained neither the fake key, the fake ledger marker nor the prompt marker (`.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:597`). | Met | - |
| AC-010 | REQ-010 | Given the guide, When it is grepped, Then it names both keys, the subscription rule, the one-run overshoot, `spend-paused` and `bots resume` | `rg -n 'maxWindowCostUsd' .skilled/skills/system-skilled-bots/USER-GUIDE.md` and `rg -n 'spend-paused' .skilled/skills/system-skilled-bots/USER-GUIDE.md` each print at least one line. Fails before the change with exit 1. Observed 2026-12-16: before the change both greps exited 1 with no line; after the change `maxWindowCostUsd` printed lines 1082, 1083, 1087 and 1091 and `spend-paused` printed lines 1050, 1087, 1091 and 2954, exit 0; section 5.3.1 records both keys, that subscription runs never count, the one-run overshoot, `spend-paused` and `bots resume` (`.skilled/skills/system-skilled-bots/USER-GUIDE.md:1082`). | Met | - |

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

**Closeable:** Yes

Every row is `Met` with its observed command result from the final tree. The spend-window suite passed 17 tests, the five-file combined run passed 231 tests, typecheck exited 0, and `validate.sh --strict` printed `RESULT: PASSED`. The finished work ships the two budget keys, the basis reader, the gateway spend read, the spend-window module, the runner seam, the resume floor step, the two status row states and the guide section.
<!-- /ANCHOR:closure -->
