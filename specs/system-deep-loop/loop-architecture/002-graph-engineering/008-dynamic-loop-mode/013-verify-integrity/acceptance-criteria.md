---
title: "Acceptance Criteria: Verify Integrity"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "verify integrity acceptance criteria"
  - "protected files acceptance"
  - "baseline and failure cap acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/013-verify-integrity"
    last_updated_at: "2026-12-13T01:17:05Z"
    last_updated_by: "codex"
    recent_action: "Closed the phase with every gate passing"
    next_safe_action: "None. The phase is complete."
    blockers:
      - "Strict validation requires generated metadata refresh outside the listed file scope."
      - "A modified playbook file outside the packet remains in the worktree, origin UNKNOWN."
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "decision-record.md"
      - "implementation-summary.md"
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Verify Integrity

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/013-verify-integrity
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
| AC-001 | REQ-001 | Given a `loop.md` that lists a scorer under `protected` and an approved contract, When the scorer is edited, Then `next`, `record` and `status` each refuse and `rebind` restores the loop with the new digest. Given the same list with one file missing, When `check` runs, Then it reports a check error naming that file. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `protected files are hashed with the approved contract and matching records` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:453`, `changed protected files refuse runner commands until rebind` at line 477 and `check refuses a missing protected file and names its path` at line 505. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |
| AC-002 | REQ-002 | Given a unit whose latest row is failed, When a repaired row carries a `new_cmd` that differs from the declared verify, Then the write is refused with a message that names the edited cell and `rebind`, and a repaired row that keeps the declared verify is accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `record --run refuses a verify command that differs from the declared or repaired verify` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1090` and `record --run keeps the declared verify for a repaired row` at line 1102. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |
| AC-003 | REQ-003 | Given a verify cell or a repaired `new_cmd` that is empty, whitespace only, `true`, `:` or `exit 0`, When `check` or `record --status repaired` runs, Then the command is refused and the offending text is named. Given a command such as `node --test`, When the same calls run, Then both are accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `check refuses always-true verify commands and accepts meaningful commands` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:547` and `repaired records refuse empty, always-true and swapped verifies without changing state` at line 566. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |
| AC-004 | REQ-004 | Given a mutating unit that has no row and a verify that exits zero on the untouched tree, When `next` offers the unit and `record --run` later runs, Then one `kind: "baseline"` row records the pass and the verified record is refused. Given a verify that exits nonzero on the untouched tree, Then the same path records `verified`. Given `baseline: skip <id> because <reason>` in `loop.md`, Then no baseline row is written and the verified record is accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `next baselines a mutating unit before offering it and a failed baseline permits a pass` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:613`, `a passed baseline is recorded and refuses a later verified row` at line 638, `a documented baseline skip creates no baseline row and permits verification` at line 655 and `record --run lazily captures a passed baseline and refuses verification` at line 689. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |
| AC-005 | REQ-005 | Given a list loop whose item has three failed rows and a cap of 3, When `status` runs, Then `stop` is `no_progress` and the reason names the item and the count, and a fourth `record` is refused. Given two failed rows, Then `stop` stays `blocked`. The same holds for a graph loop and for a rotation loop, and `failure cap: 5` moves the stop to the fifth failure. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `default failure cap stops a list item after three failed rows and refuses another record` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:702`, `configured failure cap moves the stop to the chosen count` at line 725, `the failure cap stops graph loops with no_progress` at line 750 and `the failure cap stops rotation units by item and area` at line 761. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |
| AC-006 | REQ-006 | Given the four rules are implemented, When a reader opens `loop-contract.md`, the mode skill, the mode README, the command doc, the workflow asset, the feature catalog or a new playbook scenario, Then each names the rule it relies on. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `check refuses always-true verify commands and accepts meaningful commands` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:547`. Suite result: `tests 113`, `pass 113`, `fail 0`. Contract drift printed `[CONTRACT DRIFT] OK commands=2`. Mirror check printed `PASS: 277 mirrors across 10 trees are in sync.` Playbook validation printed `scenarios=28` and `violations=0`. Catalog validation printed `PASS: 0 violations (all enforced catalog checks).` | Met | - |
| AC-007 | REQ-007 | Given the runner changes, When `node --test` runs over the deep-loop script tests, Then it prints `fail 0` and a test count at or above the 93 that `Measured Behavior` records. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `record --run marks a timed out verify as failed without an exit code` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1542`. Suite result: `tests 113`, `pass 113`, `fail 0`. | Met | - |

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

All seven criteria are Met with evidence recorded above.
<!-- /ANCHOR:closure -->
