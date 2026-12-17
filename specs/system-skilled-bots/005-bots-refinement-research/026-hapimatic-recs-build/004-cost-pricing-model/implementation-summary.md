---
title: "Implementation Summary"
description: "A token-priced run cost now records the model id whose table rate priced it as an optional pricingModel, on RunCost and in the saved run record."
trigger_phrases:
  - "cost pricing model implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/004-cost-pricing-model"
    last_updated_at: "2026-12-18T00:20:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the pricingModel field on the worktree"
    next_safe_action: "Merge into the integration branch and run the whole bots suite"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-cost-pricing-model |
| **Completed** | 2026-12-18 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run cost priced from token counts now says which model priced it. `costFor` returns `pricingModel` beside `costUsd` and `costSource` in its token branch only, using the same trimmed id rule that pricing reads. The runner copies the field into `budget.measured` only when it is defined, so executor-reported, gateway and unknown costs keep their old shape with no key at all.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Modify | Optional `pricingModel` on `RunCost`, set in the successful token branch |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Conditional spread of `pricingModel` into `budget.measured` |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modify | Optional `pricingModel` on `BudgetRecord.measured` |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts` | Modify | Two exact expectations gain the field, one new parser-named model case |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modify | Codex record names `gpt-6-luna`, Claude record has no key |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | One sentence on the record field in section 4.6 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built inline on worktree `776-r026-004` off the integration branch. The assertions were changed first and failed 4 of 134 on the unchanged code, each on the missing key. The runtime change then made all 134 pass.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Record `modelName(given)`, not the table key | The record should name the id the run used, suffix and provider prefix included, which is what pricing read |
| The parser-named case passes `gpt-6-luna` and the record names `gpt-6-sol` | It proves the usage model wins over the passed model, which a single named model could not show |
| Conditional spread in the runner | A cost without the field writes no key, so exact absence holds in old and new records |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/run-cost.vitest.ts tests/runner.vitest.ts` before the edit | 133 passed, 0 failed |
| The same with the new assertions on the unchanged code | 4 failed, 130 passed |
| The same after the change | 134 passed, 0 failed |
| `npx vitest run --no-coverage tests/gateway.vitest.ts tests/run-record.vitest.ts` | 50 passed, 0 failed |
| `npm run -s typecheck` | exit 0 |
| Whole bots suite on the integration branch | 148 files, 3521 passed, 1 skipped, 0 failed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not printed by the run reads.** `bots runs --json` and `bots runs show --json` do not print `pricingModel`. It lives on the saved record only, as the spec scoped it.
<!-- /ANCHOR:limitations -->
