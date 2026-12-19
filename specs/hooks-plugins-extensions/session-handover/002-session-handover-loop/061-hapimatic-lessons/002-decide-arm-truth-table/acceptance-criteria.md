---
title: "Acceptance Criteria: Phase 2: decide-arm-truth-table"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "decide arm truth table acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table"
    last_updated_at: "2026-12-17T11:58:00Z"
    last_updated_by: "implementer"
    recent_action: "Built decideArm, called it from prepare and met every criterion"
    next_safe_action: "Close the packet; the sibling phases own the remaining facts"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-002-decide-arm-truth-table"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: decide-arm-truth-table

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-decide-arm-truth-table
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the four arm-time gate facts, When `decideArm(facts)` is called, Then it returns `armed` or one named refusal reason for runtime conflict, live shell child, running workers, an invalid hop count or hop cap | Met (`lib/relaunch-core.cjs:2143`, truth table at `tests/relaunch-core.test.cjs:1174`): `decideArm` returns `runtime-conflict`, `running-workers` (with `problem`), `shell-child` (with `child`), `hop-count-invalid` or `hop-cap` (with `hops`), or `armed`. `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` prints 189 tests, 189 pass, 0 fail, including the truth table `decideArm reports the arm decision as a truth table` with 11 rows: six refusal rows covering the five reasons (two for `running-workers`), three armed rows and two precedence rows | Met | - |
| AC-002 | REQ-002 | Given a gate that trips, When `prepare` runs, Then it exits with the same code and writes the same stderr reason as before the change | Met (`bin/session-handover.cjs:615`, `bin/session-handover.cjs:628` and `bin/session-handover.cjs:650`, rendered by `armRefusal` at `bin/session-handover.cjs:547` and `declineAtHopCap` at `bin/session-handover.cjs:571`): `prepare` gathers the facts and consults `core.decideArm` three times, at the two points where they become known. Nine `prepare` invocations (armed, runtime conflict, shell child, two running-workers shapes, malformed hop count, hop cap, manual claim, manual claim with a bad worker line) were captured before the edit and again after it, and the two captures are byte-identical in exit code, stdout and stderr: refusals exit 2, the hop cap prints the hop-limit line and the claim and exits 3. `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` prints 208 tests, 208 pass, 0 fail | Met | - |
| AC-003 | REQ-003 | Given the truth-table test runs, When each refusal reason and the armed row are exercised, Then one row per reason passes and the existing session-handover suites pass | Met (truth table at `tests/relaunch-core.test.cjs:1174`): `node --test .skilled/hooks/session-handover/tests/*.test.cjs` prints 1080 tests, 1080 pass, 0 fail, against an operator-shell baseline of 1067 pass and 0 fail before the edit | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not yet built or not yet verified. Blocks closure. |
| `Unmet` | Checked and not satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion above is `Met` with observed evidence. `RESULT: PASSED` came from
`bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict`.
The whole suite passes with no failure, and `implementation-summary.md` records the baseline and the delta.
<!-- /ANCHOR:closure -->

---
