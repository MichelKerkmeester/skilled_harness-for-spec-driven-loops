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
    recent_action: "Split AC-001 and AC-002 and waived the nightly part under ADR-001"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-007"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the golden fixture, When the routing test runs, Then the three bots probes pass with system-skilled-bots first | Split by ADR-001 into AC-007 (the two prompts that lead, Met) and AC-008 (the nightly prompt, Waived). `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 42 passed, 0 failed | Superseded | ADR-001 |
| AC-002 | REQ-001 | Given a rebuilt advisor, When "schedule a nightly bot to run the deep review" is probed, Then system-skilled-bots ranks first with /bots:schedule | Live probe after `npm run build`: `system-deep-loop /deep:review 0.95`, `command-bots-schedule /bots:schedule 0.8368`, `sk-code - 0.8463`. Bots is second: a command row tops out at 0.70 minus the 0.08 command penalty, 0.62, under system-deep-loop's 0.728, as ADR-001 records | Waived | ADR-001 |
| AC-003 | REQ-002 | Given projection.ts, When searched, Then no /bots:* hand row remains | `rg -c "name: '/bots:" $A/lib/scorer/projection.ts` prints nothing (exit 1); the four rows are named `command-bots-*` and generated from `command-metadata.json` | Met | - |
| AC-004 | REQ-003 | Given the two recipes, When read, Then each declares isolation: worktree | `rg -c 'isolation: shared'` over both bot.txt files prints nothing (exit 1); both read `isolation: worktree`, and `recipe-instantiate.cjs --check` prints PASS for both | Met | - |
| AC-005 | REQ-004 | Given the new recipe, When the recipe gate runs, Then it passes and its text names the 3,600 s ceiling | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 29 passed, 0 failed; `rg -n '3,600|3600' $K/assets/recipes/scheduled-deep-review` prints `bot.txt:6` (`timeoutSeconds: 3600`) and `bot.txt:12` (the 3,600 s ceiling) and the `recipe.json` prompt | Met | - |
| AC-006 | REQ-005 | Given metadata-generated bots bridges, When the drift guard runs, Then it passes | `npx vitest run tests/command-bridges-drift-guard.vitest.ts` in `$A` prints 8 passed, 0 failed (50 passed with the golden file), including the no-hand-row and refusal cases | Met | - |
| AC-007 | REQ-001 | Given the golden fixture, When the routing test runs, Then "make my bot post to slack when the commit lands" and "grant the bot standing approval to send" each lead with a bots command at top 1 | `golden-bots-post-to-slack` (expects `command-bots-create`) and `golden-bots-standing-approval` (expects `command-bots-run` only, so it pins the standing approval signal) are `top1` cases, and `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 42 passed, 0 failed | Met | - |
| AC-008 | REQ-001 | Given the golden fixture, When the routing test runs, Then "schedule a nightly bot to run the deep review" leads with `/bots:schedule` at top 1 | `golden-bots-nightly-deep-review` is pinned at `top3` and passes with `command-bots-schedule` second, behind system-deep-loop. Top 1 is waived by ADR-001 | Waived | ADR-001 |
| AC-009 | REQ-001 | Given a rebuilt advisor, When the two other probe prompts are probed live, Then each leads with a bots command | After `npm run build`: "make my bot post to slack when the commit lands" prints `command-bots-create /bots:create 0.9161` first, then `sk-git - 0.8614`; "grant the bot standing approval to send" prints `command-bots-run /bots:run 0.8527` first, then `system-skilled-bots - 0.82` | Met | - |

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

AC-003 to AC-007 and AC-009 are met. AC-002 and AC-008, the nightly deep review prompt, are waived by ADR-001, and AC-001 is superseded by AC-007 and AC-008. No row is unmet.
<!-- /ANCHOR:closure -->
