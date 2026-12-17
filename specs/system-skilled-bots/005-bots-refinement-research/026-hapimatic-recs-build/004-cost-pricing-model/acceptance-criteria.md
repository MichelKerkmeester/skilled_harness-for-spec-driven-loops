---
title: "Acceptance Criteria: Phase 4: cost-pricing-model"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cost pricing model acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/004-cost-pricing-model"
    last_updated_at: "2026-12-17T09:00:00Z"
    last_updated_by: "planning-author"
    recent_action: "Authored acceptance criteria for the planned phase, build pending"
    next_safe_action: "Meet, waive or supersede the open criteria during the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: cost-pricing-model

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-cost-pricing-model
**Level:** 2
**Status:** Draft
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every Verification cell names the test case or command that will prove the row, because the build has not started yet. `$R` is `.skilled/skills/system-skilled-bots/runtime`, `$L` is `$R/lib`, `$T` is `$R/tests` and `$S` is `.skilled/skills/system-skilled-bots`. No case calls a real provider, credential or paid API.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the codex fixture with passed model `gpt-6-sol`, when `costFor` prices it, then the result equals `{ costUsd: 0.0456, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-sol' }`. Given the opencode unpriced fixture with `openai/gpt-5.6-sol#high`, then `pricingModel` is `openai/gpt-5.6-sol#high`. Given a Vibe token record whose `config.active_model` is `gpt-6-luna`, then the usage model wins and `pricingModel` is `gpt-6-luna` | Cases in `tests/run-cost.vitest.ts` at the token-priced describe block, including lines 58 and 100 updated and one usage-model case. Planned command: `(cd $R && npx vitest run tests/run-cost.vitest.ts)` prints 0 failed | Unmet | - |
| AC-002 | REQ-002 | Given an executor-reported Claude result, a gateway `RunCost`, and each null cost (`unreported`, `parse-error`, `unpriced:<model>`), when the cost is produced, then the result has no `pricingModel` key | Existing exact `toEqual` cases in `tests/run-cost.vitest.ts:34-48`, `:109`, `:133-163`, the gateway case in `tests/gateway.vitest.ts:604` and the Claude absence assertion in `tests/runner.vitest.ts`. Planned command: `(cd $R && npx vitest run tests/run-cost.vitest.ts tests/gateway.vitest.ts tests/runner.vitest.ts)` prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given an unpinned codex run, when `runBot` writes its record, then `posture.model` is null and `budget.measured` matches `{ costUsd: 0.00228, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-luna' }`. Given a Claude run whose executor reports `$0.0421`, then `budget.measured` has `costSource: 'executor@subscription'` and no `pricingModel` property | Cases `prices an unpinned codex run at the default model the real builder resolved` and `records the cost a claude run reported, and bots runs prints it` in `tests/runner.vitest.ts:356-367` and `:338-354`. Planned command: `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given an old record whose `budget.measured` has no `pricingModel`, when `validateRunRecord` and `readRunRecord` run, then it stays valid and unchanged, and the optional field type accepts a record with it | Existing `tests/run-record.vitest.ts` full record fixture at line 68 and read path at line 110, plus `rg -n 'pricingModel\?: string' $L/run-record.ts` prints one line. Planned command: `(cd $R && npx vitest run tests/run-record.vitest.ts)` prints 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given `USER-GUIDE.md` after the edit, when `pricingModel` is searched, then one line in section 4.6 states that the run record keeps `budget.measured.pricingModel` only for a token-priced cost and that the `--json` reads do not print it | `rg -n 'pricingModel' $S/USER-GUIDE.md` prints one line. Planned command, not yet run | Unmet | - |
| AC-006 | REQ-006 | Given the finished change, when the whole bots runtime suite and typecheck run, then both pass, the changed files stay inside the six named in spec.md, and no bots-tui Rust file changes so the cargo gates remain on the parent integration | `(cd $R && npx vitest run --no-coverage)` prints 0 failed, `npm --prefix $R run typecheck` exits 0, `git diff --name-only -- $R/bots-tui` prints nothing. Planned commands, not yet run | Unmet | - |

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

AC-001 is unmet because the build has not started, and every other row is also `Unmet` until the phase is implemented and its verification commands are observed.
<!-- /ANCHOR:closure -->
