---
title: "Feature Specification: Phase 4: cost-pricing-model"
description: "A token-priced bots run cost keeps only costUsd and a costSource of tokens@<date>@<basis>, so a saved record cannot say which model's rate row produced the figure. This phase adds an optional pricingModel to the measured cost only when token pricing succeeds, updates the two cost tests, and documents the field in the user guide."
trigger_phrases:
  - "cost pricing model"
  - "phase 4 cost pricing model"
  - "record model that priced a run cost"
  - "token priced cost pricing model"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: cost-pricing-model

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-chat-search-wrapped-rows |
| **Successor** | None |
| **Handoff Criteria** | A token-priced run record carries `budget.measured.pricingModel` naming the model whose rate priced it while the unpinned codex posture model stays null, an executor-reported dollar total has no `pricingModel`, the whole bots vitest suite and typecheck pass, and `validate.sh --strict` prints `RESULT: PASSED`. The parent integration still runs the bots-tui cargo test and clippy. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Build the four verified hapimatic-core recommendations for Skilled bots specification. It builds research recommendation R5 (`specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/research.md:53-59`): record which model's rate priced a token-measured run cost. Effort S, risk low, value modest because it is audit clarity rather than a fix for a wrong number.

**Scope Boundary**: One optional `pricingModel` on the measured cost, set only by the successful token-pricing branch of `costFor`, copied into the saved record by `buildRecord`, and typed as optional on the record's measured budget. No cost arithmetic, `costSource` string, spend window, gateway ledger, CLI history output, or Rust code changes. The research license check (`research.md:72-77`) makes this an idea implemented independently from AGPL-3.0 hapimatic-core, with no copied code.

**Dependencies**:
- None to start. The parent phase map (`../spec.md:129`) marks 003 and 004 independent.
- The code was read on the integration checkout branch `worktrees/679-bots-claude-code-dark-match` in the worktree at `worktrees/public/679-bots-claude-code-dark-match`. The research cited `run-cost.ts:379-384` and `runner.ts:552-553` on `main`, so this phase cites the current lines on that branch.

**Deliverables**:
- Optional `pricingModel` on `RunCost` and on the token-priced return of `costFor` in `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts`
- Copy of that field into `budget.measured` only when defined in `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts`, with the optional field typed on `BudgetRecord.measured` in `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts`
- Updated assertions in `.skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts` and `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts`
- One documentation update in `.skilled/skills/system-skilled-bots/USER-GUIDE.md` section 4.6
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When an executor prints only token counts, `costFor` resolves the model id with `given = usage.model ?? model` and prices it at the matching row of `PRICE_TABLE`, then returns only `costUsd` and `costSource: tokens@<pricedAt>@<basis>` (`.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:409-414`, with the return at line 413). The run record's writer copies only those two fields into `budget.measured` (`.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:595-602`, lines 600-601), and the record type has no field for the pricing model (`.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:211-221`). For an unpinned codex run the posture model is null while the cost is still priced from a resolved default model, so the existing test pins `posture.model` null beside `costUsd: 0.00228` and `costSource: tokens@2026-12-12@subscription` (`.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:356-367`, lines 363-366). A saved record therefore cannot say which rate row produced `$0.00228`. The research's R5 recommendation names exactly this gap and the smallest change: add an optional `pricingModel` to the measured cost only when token pricing succeeds, keep the null posture pin, and assert the name and absence in the runner fixtures (`research.md:53-59`). Research section 3 has no overlapping item, and section 5 keeps the 024 D003 cost-cap rules untouched (`research.md:61-88`).

### Purpose
Every token-priced run cost records the model id whose table rate priced it, so an audited run record explains its figure, while executor-reported, gateway, and null costs carry no such field.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'costSource: `tokens@|costSource: extra\.cost|costUsd: extra\.cost' .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:600:        costUsd: extra.cost?.costUsd ?? null,
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:601:        costSource: extra.cost?.costSource ?? null,
.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:413:      return { costUsd: usd, costSource: `tokens@${PRICE_TABLE.pricedAt}@${basis}` };
$ rg -n 'pricingModel' .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/runtime/tests --glob '*.ts'
(no output, exit 1)
```
Read on the integration checkout branch `worktrees/679-bots-claude-code-dark-match`. No test was run for this plan.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `pricingModel?: string` to `RunCost` in `run-cost.ts`, with a doc comment that it is present only on a token-priced cost.
- Set `pricingModel: modelName(given)` in the successful token branch of `costFor` on the line that returns the `tokens@<date>@<basis>` source, reusing the trimmed id rule already used by `priceUsage` and `unpricedSource` (`run-cost.ts:357-360`, `:382-385`).
- Copy `extra.cost?.pricingModel` into `budget.measured` in `runner.ts` only when it is defined, leaving `costUsd` and `costSource` expressions unchanged.
- Add `pricingModel?: string` to `BudgetRecord.measured` in `run-record.ts` so the optional field round-trips and old records without it stay valid. The validator reads `costUsd`, `iterations` and `elapsedMinutes` only today (`run-record.ts:554-560`) and stays unchanged.
- Update the exact-equality token expectations in `tests/run-cost.vitest.ts`, extend the unpinned codex assertion and add an absence assertion on the executor-reported Claude run in `tests/runner.vitest.ts`, and state the new record field in one sentence in `USER-GUIDE.md` section 4.6.

### Out of Scope
- Any change to the price table, the cost arithmetic, the `costSource` string format or `costSourceBasis` parsing. The figure and its source stay byte-for-byte what they are today.
- Surfacing `pricingModel` in `bots runs --json` or `bots runs show --json`. R5 names the saved record, and `run-history.ts` keeps its current output shape.
- Changes to `gateway.ts`, `spend-window.ts`, `dispatch.ts` or the deep-loop salvage reader. They either never produce a token-priced `RunCost` or read only `costUsd` and `costSource`.
- Changing the null posture pin for an unpinned codex run. `posture.model` stays null and `pricingModel` is the only new place the resolved model is recorded.
- Copying any hapimatic-core code or text. The repository is AGPL-3.0-only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts | Modify | Optional `pricingModel` on `RunCost` and set it in the successful token branch of `costFor` at line 413 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Copy `extra.cost?.pricingModel` into `budget.measured` only when defined around line 601 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Modify | Optional `pricingModel?: string` on `BudgetRecord.measured` at lines 215-220 |
| .skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts | Modify | Update token-priced `toEqual` expectations at lines 58 and 100 and add the usage-model and suffix cases |
| .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts | Modify | Assert `pricingModel: gpt-6-luna` beside the null posture model at line 366 and absence on the Claude dollar total at line 345 |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | One sentence in the `budget.measured` paragraph at line 906 naming `pricingModel` |

Test files that import a changed module: `run-cost.ts` is imported directly by `runtime/tests/run-cost.vitest.ts` only. `runner.ts` and `run-record.ts` are imported by 83 `.vitest.ts` files across `runtime/tests`, and only `tests/run-cost.vitest.ts` and `tests/runner.vitest.ts` change. The full inventory is in `plan.md` section 3, and the whole bots vitest suite is the regression gate for the rest.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | When `costFor` prices token counts successfully, its result has `costUsd` non-null, `costSource` of the form `tokens@<date>@<basis>`, and `pricingModel` equal to the trimmed model id `costFor` priced: `modelName(given)` where `given = usage.model ?? model`. For the codex fixture with model `gpt-6-sol` the result is `{ costUsd: 0.0456, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-sol' }`, and for the opencode unpriced fixture with model `openai/gpt-5.6-sol#high` the result carries `pricingModel: 'openai/gpt-5.6-sol#high'`. When a parser names a usable model, that usage model wins over the passed model for both pricing and `pricingModel`. |
| REQ-002 | A `RunCost` from `costFor` carries no `pricingModel` key when the figure is `executor@<basis>`, when the cost is null (`unreported`, `parse-error` or `unpriced:<model>`), or when a gateway or hand-built result is returned. Exact equality assertions prove the key is absent, not null. |
| REQ-003 | A saved run record from `buildRecord` carries `budget.measured.pricingModel` only when `extra.cost.pricingModel` is defined. An unpinned codex run writes `budget.measured` matching `{ costUsd: 0.00228, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-luna' }` while `posture.model` is null. An executor-reported Claude run with `costUsd: 0.0421` and `costSource: 'executor@subscription'` has no `pricingModel` property on `budget.measured`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `pricingModel` is optional on `RunCost` and on `BudgetRecord.measured`, so a record written before the field, and every existing record fixture without it, still validates and reads through `validateRunRecord` and `readRunRecord`. |
| REQ-005 | `USER-GUIDE.md` section 4.6 states that the run record keeps `budget.measured.pricingModel` on a token-priced cost, naming the model whose table rate priced it, and that an executor-reported, gateway or null cost carries no `pricingModel`, with no claim that the `--json` run reads print it. |
| REQ-006 | The change leaves `costSource` strings, `costSourceBasis`, the spend window, the gateway ledger, `run-history.ts` output and all cost arithmetic unchanged. The whole bots vitest suite and the runtime typecheck pass, and no Rust file changes so the bots-tui cargo gates stay with the parent integration. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` prints 0 failed after the change, and the updated assertions fail against the unchanged code because `pricingModel` is absent.
- **SC-002**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- **SC-003**: `rg -n 'pricingModel' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints one line in section 4.6, and `git diff --name-only -- .skilled/skills/system-skilled-bots/runtime/bots-tui` prints nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Existing runtime tooling only: vitest and the package `typecheck` script, both already installed in `.skilled/skills/system-skilled-bots/runtime`. No new package is added. | Green, no external fetch needed. | Run both from the runtime folder with the commands in SC-001 and SC-002. |
| Risk | Adding a field to `RunCost` breaks tests that compare the whole object with `toEqual`. | Medium | `tests/run-cost.vitest.ts` is the only direct test importer of `run-cost.ts`. Update only the two token-priced exact expectations at lines 58 and 100 and keep all non-token exact expectations as proof of absence. The whole suite confirms no hidden consumer. |
| Risk | The model id could be recorded as the normalized table key instead of the id the run used, or the suffix and provider prefix could be dropped. | Medium | Freeze the rule as `modelName(given)` with `given = usage.model ?? model`, the same trimming `priceUsage` and `unpricedSource` read. Pin it in the suffix case and the usage-model case in `run-cost.vitest.ts`. |
| Risk | Readers could assume `bots runs --json` exposes the field when only the saved record does. | Low | Keep the CLI output unchanged and say in `USER-GUIDE.md` that `pricingModel` lives on the run record and is not printed by the `--json` reads. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The change adds one string property on the successful token-priced path and one conditional spread in `buildRecord`. It adds no file read, no write, no network call and no allocation on non-token costs. The parse-time test in `tests/run-cost.vitest.ts:202-215` still prints 0 failed under its 50 ms limit.
- **NFR-S01**: Only the model id already read from the executor output or posture enters `pricingModel`. No prompt or answer text, token count total beyond what the record already carries, credential or URL is added, and no new log or environment variable is introduced.
- **NFR-S02**: No test reaches a real provider or paid API. Every test uses the existing recorded fixtures under `runtime/tests/fixtures/run-cost/` and the stub runner world.
- **NFR-R01**: The field is optional and additive. A record written before the change reads as valid with the field absent, and a reader that ignores it sees the same `costUsd` and `costSource` as today.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no model is known (`model` null or blank) while token counts exist, so `priceUsage` returns null, `costFor` returns `costSource: unpriced:unknown` with no `pricingModel`, and a zero cost with no usage record returns `unreported` with no `pricingModel`.
- Maximum input: a model id that carries an effort suffix or the `openai/` provider prefix, such as `openai/gpt-5.6-sol#high`, is priced through `rateFor` and records the trimmed full id in `pricingModel` unchanged. A parser-named model, such as Vibe's `config.active_model`, overrides a null or different passed model for both the rate lookup and the recorded name.
- Failure path: a `parse-error` or truncated stream returns a null cost and no `pricingModel`. A runner call with `extra.cost` null or an executor-reported cost writes no `pricingModel` key, leaving `costUsd` and `costSource` handling unchanged for a run that started no child.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Files: 3 runtime source files, 2 existing test files, 1 guide line. LOC: about 12 in the runtime and about 20 in tests. Systems: the run cost reader and the run record writer. |
| Risk | 5/25 | Auth: N, API: N, Breaking: N. One additive optional field on the record. Existing exact-equality expectations need updating. |
| Research | 3/20 | Done in the hapimatic-core research, recommendation R5. Integration-branch lines were re-opened during planning. |
| **Total** | **16/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should `pricingModel` later appear in `bots runs --json` and `bots runs show --json` as well as the saved record? Assumption for this phase: no. R5 asks for the saved record, so the smallest change leaves the history output, its guide lines and `run-history.ts` untouched. Source on the integration branch: `run-cost.ts:413`, `runner.ts:600-601`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Research**: `specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/research.md` section 2 R5, sections 3, 4 and 5
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
