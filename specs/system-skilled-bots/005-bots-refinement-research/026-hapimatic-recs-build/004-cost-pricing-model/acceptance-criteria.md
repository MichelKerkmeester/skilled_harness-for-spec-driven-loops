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
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every Verification cell names the test case or command that will prove the row, because the build has not started yet. `$R` is `.skilled/skills/system-skilled-bots/runtime`, `$L` is `$R/lib`, `$T` is `$R/tests` and `$S` is `.skilled/skills/system-skilled-bots`. No case calls a real provider, credential or paid API.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the codex fixture with passed model `gpt-6-sol`, when `costFor` prices it, then the result equals `{ costUsd: 0.0456, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-sol' }`. Given the opencode unpriced fixture with `openai/gpt-5.6-sol#high`, then `pricingModel` is `openai/gpt-5.6-sol#high`. Given a Vibe token record whose `config.active_model` is `gpt-6-luna`, then the usage model wins and `pricingModel` is `gpt-6-luna` | Observed 2026-12-18: `npx vitest run --no-coverage tests/run-cost.vitest.ts tests/runner.vitest.ts` 134 passed, 0 failed. The two updated `toEqual` cases and the parser-named case failed first on the missing key. The parser-named case passes `gpt-6-luna` and its record names `gpt-6-sol`, which wins | Met | - |
| AC-002 | REQ-002 | Given an executor-reported Claude result, a gateway `RunCost`, and each null cost (`unreported`, `parse-error`, `unpriced:<model>`), when the cost is produced, then the result has no `pricingModel` key | Observed: run-cost and runner 134 passed, gateway and run-record 50 passed, all exact non-token `toEqual` cases unchanged, and the Claude record has no `pricingModel` property | Met | - |
| AC-003 | REQ-003 | Given an unpinned codex run, when `runBot` writes its record, then `posture.model` is null and `budget.measured` matches `{ costUsd: 0.00228, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-luna' }`. Given a Claude run whose executor reports `$0.0421`, then `budget.measured` has `costSource: 'executor@subscription'` and no `pricingModel` property | Observed: runner.vitest.ts passed with `pricingModel: gpt-6-luna` beside `posture.model` null. That case failed first | Met | - |
| AC-004 | REQ-004 | Given an old record whose `budget.measured` has no `pricingModel`, when `validateRunRecord` and `readRunRecord` run, then it stays valid and unchanged, and the optional field type accepts a record with it | Observed: run-record.vitest.ts passed unchanged, and `rg` prints one `pricingModel?: string` line in run-record.ts | Met | - |
| AC-005 | REQ-005 | Given `USER-GUIDE.md` after the edit, when `pricingModel` is searched, then one line in section 4.6 states that the run record keeps `budget.measured.pricingModel` only for a token-priced cost and that the `--json` reads do not print it | Observed: one line in section 4.6, saying the `--json` reads do not print it | Met | - |
| AC-006 | REQ-006 | Given the finished change, when the whole bots runtime suite and typecheck run, then both pass, the changed files stay inside the six named in spec.md, and no bots-tui Rust file changes so the cargo gates remain on the parent integration | Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0. Typecheck exit 0, and `git diff --name-only` on the merged change lists no bots-tui file | Met | - |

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

Every row is met. AC-001 to AC-005 were observed on worktree `776-r026-004` and AC-006 on the integration branch after all four phases merged.
<!-- /ANCHOR:closure -->
