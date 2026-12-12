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
    last_updated_at: "2026-12-12T00:00:00Z"
    last_updated_by: "vibe-worker"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a `loop.md` that lists a scorer under `protected` and an approved contract, When the scorer is edited, Then `next`, `record` and `status` each refuse and `rebind` restores the loop with the new digest. Given the same list with one file missing, When `check` runs, Then it reports a check error naming that file. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` covers the matching file, the changed file and the missing file. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387 and .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994. | Unmet | - |
| AC-002 | REQ-002 | Given a unit whose latest row is failed, When a repaired row carries a `new_cmd` that differs from the declared verify, Then the write is refused with a message that names the edited cell and `rebind`, and a repaired row that keeps the declared verify is accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` covers the refusal and the accepted recovery. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:942 and .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:901. | Unmet | - |
| AC-003 | REQ-003 | Given a verify cell or a repaired `new_cmd` that is empty, whitespace only, `true`, `:` or `exit 0`, When `check` or `record --status repaired` runs, Then the command is refused and the offending text is named. Given a command such as `node --test`, When the same calls run, Then both are accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop-verify-command.test.cjs` covers each form, and `loop.test.cjs` covers the check and repair refusals. Citation: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:963. | Unmet | - |
| AC-004 | REQ-004 | Given a mutating unit that has no row and a verify that exits zero on the untouched tree, When `next` offers the unit and `record --run` later runs, Then one `kind: "baseline"` row records the pass and the verified record is refused. Given a verify that exits nonzero on the untouched tree, Then the same path records `verified`. Given `baseline: skip <id> because <reason>` in `loop.md`, Then no baseline row is written and the verified record is accepted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` covers the passed baseline, the failed baseline, the skip and the lazy capture. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1037 and .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699. | Unmet | - |
| AC-005 | REQ-005 | Given a list loop whose item has three failed rows and a cap of 3, When `status` runs, Then `stop` is `no_progress` and the reason names the item and the count, and a fourth `record` is refused. Given two failed rows, Then `stop` stays `blocked`. The same holds for a graph loop and for a rotation loop, and `failure cap: 5` moves the stop to the fifth failure. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` covers each shape at the cap, below it and at a configured cap. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699 and .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:897. | Unmet | - |
| AC-006 | REQ-006 | Given the four rules are implemented, When a reader opens `loop-contract.md`, the mode skill, the mode README, the command doc, the workflow asset, the feature catalog or a new playbook scenario, Then each names the rule it relies on. | `rg -c 'protected|baseline: skip|failure cap' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 4 or more, `check-contract-drift.cjs` prints `OK`, `sync-runtime-mirrors.cjs --check` prints `PASS` and the playbook package validator prints `violations=0`. | Unmet | - |
| AC-007 | REQ-007 | Given the runner changes, When `node --test` runs over the deep-loop script tests, Then it prints `fail 0` and a test count at or above the 93 that `Measured Behavior` records. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ fail 0`. The one test this phase rewrites is named in `plan.md` with its line reference. | Unmet | - |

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

**Closeable:** No

No rule is implemented yet. AC-001 is unmet and every later row follows it.
<!-- /ANCHOR:closure -->
