---
title: "Acceptance Criteria: Phase 1: executor-runtime-code"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "executor runtime code acceptance criteria"
  - "phase 1 executor runtime code acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "001-executor-runtime-code"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: executor-runtime-code

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-executor-runtime-code
**Level:** 2
**Status:** Planned
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the deep-loop kind registry, When it is read, Then it lists six kinds and no table, branch, model allowlist or flag check names a removed kind | `rg -n "'cli-(devin|cursor|deepseek-harness)'" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` prints no line, and `sed -n 11,18p` of the same file lists six kinds; planned, spec.md Measured Behavior records the before state | Unmet | - |
| AC-002 | REQ-002 | Given the bots, advisor and cli-dispatch surfaces, When they are searched, Then no path routes to, scores, audits or documents a removed kind, and no adapter folder for one remains | `residue-check.cjs --area bots-advisor-dispatch` prints no hit that names an executor kind outside `command-bridges.generated.json`, and `ls .skilled/hooks/cli-dispatch` prints no `cursor`, `devin` or `dsh` folder; planned | Unmet | - |
| AC-003 | REQ-003 | Given the deep-loop and deep command sources, When they are searched, Then no test, fixture, golden default, catalog page or skill doc names a removed kind | `residue-check.cjs --area deep-loop` prints no hit that names an executor kind outside `.skilled/commands/deep/assets/compiled/`; planned, the two compiled copies keep the 17 lines phase 004 rebuilds | Unmet | - |
| AC-004 | REQ-004 | Given the four recorded baselines, When each suite reruns, Then it reports no failure its baseline lacked and the six remaining kinds keep their dispatch behavior | `suite-gate.cjs deep-loop`, `bots`, `advisor` and `cli-dispatch` each print `new_failures=0`; planned, the baselines are recorded at T001 and the parent | Unmet | - |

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

AC-001 is unmet, and no ticket in this phase has run yet.
<!-- /ANCHOR:closure -->
