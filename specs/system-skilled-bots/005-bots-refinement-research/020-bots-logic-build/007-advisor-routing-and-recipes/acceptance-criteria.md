---
title: "Acceptance Criteria: Phase 7: advisor-routing-and-recipes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "advisor routing and recipes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked each row with the evidence observed in the build"
    next_safe_action: "Decide the nightly probe: a scorer rule or a waiver"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-007"
      parent_session_id: null
    completion_pct: 85
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: advisor-routing-and-recipes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-advisor-routing-and-recipes
**Level:** 1
**Status:** In Progress
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the golden fixture, When the routing test runs, Then the three bots probes pass with system-skilled-bots first | `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 0 failed (42 passed). The post-to-slack and standing-approval cases lead with the bots command at top1. The nightly deep review case passes only as top3, with `command-bots-schedule` second behind system-deep-loop, so the Then clause holds for two of three probes | Unmet | - |
| AC-002 | REQ-001 | Given a rebuilt advisor, When "schedule a nightly bot to run the deep review" is probed, Then system-skilled-bots ranks first with /bots:schedule | Live probe after `npm run build`: `system-deep-loop /deep:review 0.95`, `command-bots-schedule /bots:schedule 0.8368`, `sk-code - 0.8463`. Bots ranks second, not first. A command row reaches at most 0.70 minus the 0.08 command handicap, below system-deep-loop's 0.728, so vocabulary alone cannot lead here | Unmet | - |
| AC-003 | REQ-002 | Given projection.ts, When searched, Then no /bots:* hand row remains | `rg -c "name: '/bots:" $A/lib/scorer/projection.ts` prints nothing (exit 1); the four rows are named `command-bots-*` and generated from `command-metadata.json` | Met | - |
| AC-004 | REQ-003 | Given the two recipes, When read, Then each declares isolation: worktree | `rg -c 'isolation: shared'` over both bot.txt files prints nothing (exit 1); both read `isolation: worktree`, and `recipe-instantiate.cjs --check` prints PASS for both | Met | - |
| AC-005 | REQ-004 | Given the new recipe, When the recipe gate runs, Then it passes and its text names the 3,600 s ceiling | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 26 passed, 0 failed; `rg -n '3,600|3600' $K/assets/recipes/scheduled-deep-review` prints `bot.txt:6` (`timeoutSeconds: 3600`) and `bot.txt:11` (the 3,600 s ceiling) and the `recipe.json` prompt | Met | - |
| AC-006 | REQ-005 | Given metadata-generated bots bridges, When the drift guard runs, Then it passes | `npx vitest run tests/command-bridges-drift-guard.vitest.ts` in `$A` prints 8 passed, 0 failed (50 passed with the golden file), including the no-hand-row and refusal cases | Met | - |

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

AC-003 to AC-006 are met. AC-001 and AC-002 are unmet for one of the three probes: "schedule a nightly bot to run the deep review" still ranks system-deep-loop first and `/bots:schedule` second. Closing them needs either a scorer rule, which this phase's spec puts out of scope, or a waiver recorded in a decision record. That choice is the coordinator's or the operator's.
<!-- /ANCHOR:closure -->
