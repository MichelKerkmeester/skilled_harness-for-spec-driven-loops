---
title: "Tasks: Phase 6: checkable-findings"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "checkable findings tasks"
  - "claims file tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-checkable-findings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: checkable-findings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Set these two shell variables once per shell from the repository root:

```bash
R=.skilled/skills/system-skilled-bots
B=.skilled/skills/system-skilled-bots/backend
```
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm no claims code exists at the start (`$B/lib/state-root.ts`). Verify: `rg -n "claims" $B/lib/state-root.ts $B/lib/memory.ts $B/lib/skill-proposal.ts` exits 1 and prints nothing.
- [ ] T002 Confirm the existing precheck silent gate is present (`$B/lib/runner.ts`). Verify: `rg -n "PRECHECK_SILENT_MARKER" $B/lib/runner.ts` prints 3 lines.
- [ ] T003 Confirm the recipe gallery holds 14 recipes and none is a claim recipe (`$R/assets/recipes`). Verify: `ls $R/assets/recipes | grep -c '^[a-z]'` prints 14.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the `claims` folder to `IdentityStatePaths` and `identityStatePaths`, never to `ensureIdentityState` (`$B/lib/state-root.ts`). Verify: `rg -n "claims:" $B/lib/state-root.ts` prints 2 lines.
- [ ] T005 Create the claims module with schema for outcomes `right`, `wrong` and `unclear`, id, validation, read, locked write, due filter that skips unclear and report math that counts unclear apart (`$B/lib/claims.ts`). Verify: `rg -n "export function botClaimsFile|export function dueClaims|export function formatClaimReport" $B/lib/claims.ts` prints 3 lines.
- [ ] T006 Add the boolean `claims` key default false and the `definition.claims-invalid` refusal (`$B/lib/definition.ts`). Verify: `rg -n "claims-invalid" $B/lib/definition.ts` prints 1 line.
- [ ] T007 Add the `[CLAIM]` and `[CLAIM-OUTCOME]` marker constants and JSON line parsers (`$B/lib/dispatch.ts`). Verify: `rg -n "CLAIM_OUTCOME_MARKER|CLAIM_MARKER" $B/lib/dispatch.ts` prints at least 2 lines.
- [ ] T008 Add the `claim-proposal` item kind and its stored field checks (`$B/lib/needs-you.ts`). Verify: `rg -n "claim-proposal" $B/lib/needs-you.ts` prints at least 1 line.
- [ ] T009 Add the claim proposal review kind that validates on precheck and applies an outcome of `right`, `wrong` or `unclear` on confirm (`$B/lib/answer.ts`). Verify: `rg -n "claim-proposal" $B/lib/answer.ts` prints at least 1 line.
- [ ] T010 Add the `claim-proposals` sentinel and reserve the id (`$B/lib/label.ts`). Verify: `rg -n "CLAIM_PROPOSALS_BOT_ID" $B/lib/label.ts` prints 2 lines.
- [ ] T011 Read both markers after a completed run when `definition.claims` is true and raise one review item for each outcome (`$B/lib/runner.ts`). Verify: `rg -n "parseClaimMarker|parseClaimOutcomeMarker" $B/lib/runner.ts` prints 2 lines.
- [ ] T012 Expose the claim fields in item facts and offer reject alone in chat (`$B/lib/question-facts.ts`, `$B/lib/channel-approval.ts`). Verify: `rg -n "claim-proposal" $B/lib/question-facts.ts $B/lib/channel-approval.ts` prints 2 lines.
- [ ] T013 Add the read-only `claim` verb group with `list`, `due`, `report` and usage lines (`.skilled/bin/bots.cjs`). Verify: `node .skilled/bin/bots.cjs help claim` prints `claim list`, `claim due` and `claim report` and exits 0.
- [ ] T014 Create the judge recipe files with parameters `bot_id` and `target_bot`, optional `schedule` defaulting to `0 9 * * *` so the judge runs daily by default, `claims: true`, the outcomes `right`, `wrong` and `unclear` and the due precheck (`$R/assets/recipes/claim-judge/bot.txt`, `$R/assets/recipes/claim-judge/recipe.json`). Verify: `node $R/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge`.
- [ ] T015 Add the new recipe to the recipe gallery table and format notes (`$R/assets/recipes/README.md`). Verify: `rg -n "claim-judge" $R/assets/recipes/README.md` prints at least 1 line.
- [ ] T016 Write the claims unit suite for path, schema, id, due date, due filter with unclear not due, report with unclear counted apart, bounds, secret refusal, hidden character and lock (`$B/tests/claims.vitest.ts`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts` exits 0 and prints no `failed`.
- [ ] T017 Write the runner, review, CLI and recipe suite for the opt-in key, both markers, `right`, `wrong` and `unclear` outcomes, one review item for each outcome, confirm, reject, chat refusal, silent precheck, daily default schedule and recipe gate (`$B/tests/claims-run.vitest.ts`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims-run.vitest.ts` exits 0 and prints no `failed`.
- [ ] T018 Document the `claims` key, both markers, the three outcomes, the review, the three read commands and the recipe (`$R/USER-GUIDE.md`). Verify: `rg -n "claim-proposal|bots claim due|claim-judge|unclear" $R/USER-GUIDE.md` prints at least 3 lines.
- [ ] T019 Add the claims feature reference and link it from the catalog (`$R/feature-catalog/claims/checkable-findings.md`, `$R/feature-catalog/feature-catalog.md`). Verify: `rg -n "checkable-findings" $R/feature-catalog/feature-catalog.md` prints at least 1 line.
- [ ] T020 Add the operator scenario under the next free BOT number and its index row (`$R/manual-testing-playbook/claims/claim-due-and-judge.md`, `$R/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "claim" $R/manual-testing-playbook` prints at least 1 line.
- [ ] T021 Add the changelog file of the next version in `$R/changelog/` and bump the hub version to match (`$R/SKILL.md`). Verify: `rg -n "claim" $R/changelog` prints at least 1 line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T022 Run the new claims suites on macOS (`$B/tests/claims.vitest.ts`, `$B/tests/claims-run.vitest.ts`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts tests/claims-run.vitest.ts` exits 0 and prints no `failed`.
- [ ] T023 Run the new claims suites on Linux through the bots runtime workflow ubuntu-latest shard (`.github/workflows/bots-runtime.yml`). Verify: `gh run list --workflow bots-runtime.yml --limit 1 --json conclusion --jq '.[0].conclusion'` prints `success`.
- [ ] T024 Run the backend typecheck and the whole runtime suite on macOS and Linux (`$B/package.json`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0 and `npm --prefix .skilled/skills/system-skilled-bots/backend test` exits 0.
- [ ] T025 Run the recipe gate over every recipe (`$R/scripts/recipe-instantiate.cjs`). Verify: `node $R/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge` and exits 0.
- [ ] T026 Execute the manual scenario on macOS and Linux and record the result (`$R/manual-testing-playbook/claims/claim-due-and-judge.md`). Verify: `rg -n "PASS:" $R/manual-testing-playbook/claims/claim-due-and-judge.md` prints at least 1 line.
- [ ] T027 Run the packet validator (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The two claims suites pass on macOS and Linux and `validate.sh --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -n "REQ-001" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings/spec.md` prints 1 line.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n "claims.ts" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings/plan.md` prints at least 1 line.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `rg -n "No new package" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings/plan.md` prints 1 line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] TypeScript typecheck passes. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0.
- [ ] CHK-011 [P0] New files follow the module header and strict types of the backend. Verify: `rg -n "MODULE:" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` prints 1 line.
- [ ] CHK-012 [P1] Secret and hidden character checks run before every claim write. Verify: `rg -n "findSecretLiteral|findHiddenCharacter" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` prints at least 1 line.
- [ ] CHK-013 [P1] A refused claim writes nothing to the claims file. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts` exits 0 and the refusal tests pass.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Both claims suites pass on macOS. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts tests/claims-run.vitest.ts` exits 0.
- [ ] CHK-021 [P0] Both claims suites pass on Linux in the bots runtime workflow. Verify: `gh run list --workflow bots-runtime.yml --limit 1 --json conclusion --jq '.[0].conclusion'` prints `success`.
- [ ] CHK-022 [P1] The recipe gate passes the new recipe. Verify: `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge`.
- [ ] CHK-023 [P1] The silent precheck skips a run and a due claim starts one. Verify: `rg -n "precheck-silent" .skilled/skills/system-skilled-bots/backend/tests/claims-run.vitest.ts` prints at least 1 line.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a feature and fixes no reported finding. The affected-surface inventory in `plan.md` covers the new and existing surfaces.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secret and no secret value in a claim field. Verify: `rg -n "findSecretLiteral" .skilled/skills/system-skilled-bots/backend/lib/claims.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints at least 1 line in each file.
- [ ] CHK-031 [P0] No open port and no database service. Verify: `rg -n "listen\(|createServer|sqlite" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` exits 1.
- [ ] CHK-032 [P1] Claims folder and file use owner-only modes under the state root. Verify: `rg -n "STATE_FILE_MODE|STATE_DIR_MODE|0o600|0o700" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` prints at least 1 line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks agree on the read commands and the review path. Verify: `rg -n "claim-proposal" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings/plan.md` prints at least 1 line in each file.
- [ ] CHK-041 [P1] User guide, feature catalog, playbook and changelog name the new feature. Verify: `rg -n "claim" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/claims/checkable-findings.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` prints at least 1 line in each file or folder.
- [ ] CHK-042 [P2] Shared docs recommend no model or provider. Verify: `rg -n "claude|codex|openai|anthropic" .skilled/skills/system-skilled-bots/assets/recipes/claim-judge/recipe.json` exits 1.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files stay only under scratch/. Verify: `git status --short specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings` prints only the five packet docs.
- [ ] CHK-051 [P1] Claims state lives under the state root and never in a checkout. Verify: `rg -n "identityStatePaths" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` prints 1 line.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 8 | 0/8 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
