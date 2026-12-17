---
title: "Implementation Plan: Phase 4: cost-pricing-model"
description: "Add an optional pricingModel to the measured run cost only when token pricing succeeds. Reuse the trimmed model id costFor already priced, copy it into the saved record only when defined, and prove it with the codex and Claude runner fixtures plus updated cost unit expectations."
trigger_phrases:
  - "cost pricing model plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: cost-pricing-model

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `.skilled/skills/system-skilled-bots/runtime` |
| **Framework** | The run cost reader `lib/run-cost.ts`, the record writer in `lib/runner.ts` and the record type in `lib/run-record.ts` |
| **Storage** | Run record JSON under the state root, with one additive optional field on `budget.measured` |
| **Testing** | vitest for `tests/run-cost.vitest.ts` and `tests/runner.vitest.ts`, plus the whole bots runtime suite and the runtime typecheck |

### Overview
`costFor` already resolves the model id it prices and calls `modelName` through `priceUsage`. The tokens branch will return that same trimmed id as `pricingModel` beside `costUsd` and `costSource`. `buildRecord` will copy the field into `budget.measured` only when it is defined, and `BudgetRecord.measured` will declare it optional so old records and non-token costs carry no key. Two existing test files pin the field on the token-priced codex run and its absence on executor-reported, gateway and null costs, with one guide sentence documenting the record field.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The builder's worktree is off `worktrees/679-bots-claude-code-dark-match`, and the baseline pass counts of `tests/run-cost.vitest.ts` and `tests/runner.vitest.ts` are written in `goal.md` section 4
- [ ] The updated assertions in those two test files fail against the unchanged code, with the reason recorded in `goal.md` section 4

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0
- [ ] Spec, plan and tasks name the same six files
- [ ] No Rust file changed, so the bots-tui cargo test and clippy are not run here and stay on the parent integration handoff
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Additive optional field through the existing cost pipeline. No new module, no new option, no new dependency and no new record schema version.

### Key Components
- **`RunCost`** in `lib/run-cost.ts:33-42`: add `pricingModel?: string` with a doc comment that it is present only on a token-priced cost.
- **`modelName`** in `lib/run-cost.ts:357-360`: the existing trimmed id rule that `priceUsage` and `unpricedSource` use. Reuse it rather than adding a second normalizer.
- **The tokens branch of `costFor`** at `lib/run-cost.ts:409-414`: `given = usage.model ?? model`. On success, return `pricingModel: modelName(given)`. On an unpriced model or any other branch, return no `pricingModel`.
- **`buildRecord`** in `lib/runner.ts:546-602`: the measured block at lines 595-602 copies `costUsd` and `costSource`. Add `...(extra.cost?.pricingModel !== undefined ? { pricingModel: extra.cost.pricingModel } : {})` so only a defined name writes a key.
- **`BudgetRecord.measured`** in `lib/run-record.ts:211-221`: add `pricingModel?: string` with a doc comment. `validateRunRecord` at lines 554-560 stays unchanged because it does not validate `costSource` either and the new field is optional.

### Data Flow
The executor output is parsed to usage. In the tokens branch, `costFor` takes `given = usage.model ?? model`, prices it with `priceUsage(given, usage.tokens)`, and on a non-null price returns `{ costUsd, costSource, pricingModel: modelName(given) }`. `readRunCost` returns that object unchanged. `runner.ts` selects `outcome.gatewayCost ?? readRunCost(...)` at lines 3419-3421, and `buildRecord` writes `pricingModel` into `budget.measured` only when defined. Gateway costs, executor-reported dollars and null costs have no `pricingModel`, so the key is absent from their records. Readers ignore an unknown optional field and old records without it stay valid.

### The exact seam
1. In `lib/run-cost.ts`, add `pricingModel?: string` to `RunCost` after `costSource` at line 41.
2. In `lib/run-cost.ts` at line 413, change the successful token return to include `pricingModel: modelName(given)`. No other return line changes.
3. In `lib/run-record.ts` at line 219, add the optional `pricingModel?: string` field to `BudgetRecord.measured`.
4. In `lib/runner.ts` after line 601 inside `measured`, add the conditional spread for `extra.cost?.pricingModel`.
5. Update `tests/run-cost.vitest.ts` lines 58 and 100 and add the usage-model case, update `tests/runner.vitest.ts` lines 345 and 366, and add one sentence at `USER-GUIDE.md:906`.

### Note on parent file list
The parent spec's Files to Change table names `run-cost.ts` for this phase. Persisting the field into the saved record also needs the write in `runner.ts:600-601` and the optional type in `run-record.ts:215-220`, because `buildRecord` copies each measured field by name. Those two files are listed in `spec.md` section 3 and in every task below.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase builds a research recommendation, not a reported finding. The table lists every surface that reads or produces what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `costFor` tokens branch (`lib/run-cost.ts:409-414`) | Owns token pricing and the `tokens@<date>@<basis>` source | update | Token-priced cases in `tests/run-cost.vitest.ts` prove `pricingModel` and all other exact expectations prove absence |
| `RunCost` interface and `readRunCost` (`lib/run-cost.ts:33-42`, `:497-519`) | Shape returned to the runner and dispatch | update type, no logic change | `npm --prefix $R run typecheck` exits 0 |
| `buildRecord` measured block (`lib/runner.ts:595-602`) | Writes the saved record's `budget.measured` | update | Codex and Claude cases in `tests/runner.vitest.ts` print 0 failed |
| `BudgetRecord.measured` and `validateRunRecord` (`lib/run-record.ts:211-221`, `:554-560`) | Types and validates saved records | type update only, validator unchanged | `tests/run-record.vitest.ts` and full suite print 0 failed with old fixtures lacking the field |
| `gateway.ts` cost literals (`lib/gateway.ts:792-797`) | Builds gateway `RunCost` objects by hand | unchanged, never token-priced | Exact `toEqual` in `tests/gateway.vitest.ts:604` and absence assertion on the Claude record |
| `dispatch.ts` `RunCost` consumer (`lib/dispatch.ts:54`, `:191`) | Holds optional gateway cost and Vibe receipt constant | unchanged | Typecheck and full suite pass |
| `spend-window.ts` (`lib/spend-window.ts:227-230`, `:282`) | Reads `costUsd` and `costSource` for the metered spend window | unchanged | `tests/spend-window.vitest.ts` prints 0 failed |
| `run-history.ts` (`lib/run-history.ts:67-79`, `:195-219`) | Prints cost fields in `bots runs` JSON and detail | unchanged, `pricingModel` does not enter CLI output | `tests/run-history.vitest.ts` prints 0 failed and guide says record only |
| `tests/run-cost.vitest.ts` (`:56-59`, `:96-101`) | Direct importer of `run-cost.ts` with exact `toEqual` on token costs | update plus new cases | `npx vitest run tests/run-cost.vitest.ts` prints 0 failed |
| `tests/runner.vitest.ts` (`:338-367`) | End-to-end cost fixtures through `runner.ts` and `run-record.ts` | update assertions | `npx vitest run tests/runner.vitest.ts` prints 0 failed |
| `USER-GUIDE.md` (`:906`) | Describes `budget.measured.costSource` in the run record | update one sentence | `rg -n 'pricingModel' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints one line |

Required inventories:
- Same-class producers: `rg -n 'costUsd:' $L` finds the `costFor` returns in `run-cost.ts`, the `gateway.ts` literals at lines 792-797 and the `buildRecord` write at `runner.ts:600`. Only `run-cost.ts:413` is a successful token-priced return, so only it sets `pricingModel`.
- Consumers of changed symbols: `rg -n 'RunCost|budget\.measured' $L $T --glob '*.ts'` finds the type importers in `dispatch.ts`, `gateway.ts`, `runner.ts` and the record readers in `run-history.ts`, `run-record.ts`, `spend-window.ts` and `status-index.ts`, plus test fixtures. None of them enumerates `RunCost` keys or rejects an extra optional property.
- Tests importing a changed module: `rg -l "from '../lib/(run-cost|runner|run-record)\.js'" $T --glob '*.vitest.ts'` lists 83 files. They are: `acceptance.vitest.ts`, `activity.vitest.ts`, `actor.vitest.ts`, `answer.vitest.ts`, `approval-ladder.vitest.ts`, `approval-narrowing.vitest.ts`, `approval-run-path.vitest.ts`, `approval.vitest.ts`, `apps.vitest.ts`, `board.vitest.ts`, `busy-wait.vitest.ts`, `chain.vitest.ts`, `channel-approval.vitest.ts`, `channel-conformance.vitest.ts`, `channel-discord.vitest.ts`, `channel-email.vitest.ts`, `channel-imessage.vitest.ts`, `channel-link.vitest.ts`, `channel-matrix.vitest.ts`, `channel-ntfy.vitest.ts`, `channel-queue.vitest.ts`, `channel-sms.vitest.ts`, `channel-teams.vitest.ts`, `channel-transports.vitest.ts`, `channel-webpush.vitest.ts`, `cli-channel.vitest.ts`, `cli-chat.vitest.ts`, `cli-json-error.vitest.ts`, `cli-logic.vitest.ts`, `cli-run.vitest.ts`, `delegate.vitest.ts`, `delivery.vitest.ts`, `dispatch-group.vitest.ts`, `drain-lanes.vitest.ts`, `egress.vitest.ts`, `event-intake.vitest.ts`, `fixture-candidate.vitest.ts`, `gateway.vitest.ts`, `github-app.vitest.ts`, `host-deploy.vitest.ts`, `hub-routing.vitest.ts`, `injection-scan.vitest.ts`, `installer.vitest.ts`, `isolation.vitest.ts`, `lease-heartbeat.vitest.ts`, `leftover-child.vitest.ts`, `live-run-token.vitest.ts`, `memory.vitest.ts`, `needs-you.vitest.ts`, `no-update.vitest.ts`, `orphan-live-child.vitest.ts`, `orphan-race.vitest.ts`, `orphan-recovery.vitest.ts`, `orphan-triage.vitest.ts`, `postcheck.vitest.ts`, `provider-wait.vitest.ts`, `pull-request.vitest.ts`, `queue-property.vitest.ts`, `queued-run.vitest.ts`, `recipe-smoke.vitest.ts`, `request-queue.vitest.ts`, `resume.vitest.ts`, `retry.vitest.ts`, `routine-state.vitest.ts`, `run-control.vitest.ts`, `run-cost.vitest.ts`, `run-history.vitest.ts`, `run-logic-review.vitest.ts`, `run-record.vitest.ts`, `runner-hardening.vitest.ts`, `runner-kill.vitest.ts`, `runner.vitest.ts`, `secrets.vitest.ts`, `session-resume.vitest.ts`, `shared-lease.vitest.ts`, `skill-proposal.vitest.ts`, `slot-accounting.vitest.ts`, `spend-window.vitest.ts`, `status-index.vitest.ts`, `status.vitest.ts`, `team-roles.vitest.ts`, `until-continue.vitest.ts`, `workflow.vitest.ts`. Only `run-cost.vitest.ts` imports `run-cost.ts` directly. Three support modules also import a changed module and are not test files: `runner-support.ts`, `queue-support.ts` and `status-support.ts`.
- Matrix axes: cost source (`tokens`, `executor`, `gateway`, null), model provenance (`usage.model` present, passed model with suffix or prefix, no model), and record persistence (token-priced runner record, executor-reported runner record, old record without the field). Required rows: token priced with passed model, token priced with suffix or prefix, token priced from a parser-named model, executor dollar absent, gateway absent, null unpriced or parse error absent, and old record valid without the field.
- Algorithm invariant: `pricingModel` is present if and only if `costFor` returns a non-null `costUsd` with a `costSource` matching `tokens@<date>@<basis>`, and its value equals `modelName(usage.model ?? model)`. Adversarial cases: blank model reads as unpriced with no field, a usage model overrides the passed one, and a suffix or provider prefix is kept in the recorded id rather than normalized to a table key.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and changes the two test files first, so the new assertions fail against the unchanged code. Implementation adds the optional field to `RunCost` and its token return, adds the optional record type field, copies the field in `buildRecord`, and adds the guide sentence. Verification runs the two test files, the whole bots vitest suite, the typecheck, the diff scope check and this packet's validator.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the parent map

The parent phase map marks 003 and 004 independent, and none of the sibling phases 001 to 003 changes `run-cost.ts`, `runner.ts`, `run-record.ts`, the two cost test files or `USER-GUIDE.md` according to the parent spec Files to Change table. No shared file seam needs a rebase rule beyond the normal merge into the integration branch.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `costFor` token-priced model name with passed model, suffix or prefix, and parser-named model. Exact absence on executor, unpriced, parse-error, unreported and gateway shapes. | vitest in `tests/run-cost.vitest.ts` |
| Integration | `runBot` with the codex stub fixture writes `pricingModel: gpt-6-luna` beside a null posture model, and `runBot` with the Claude fixture writes no `pricingModel` on its executor-reported dollar total. | vitest in `tests/runner.vitest.ts` on `botWorld` |
| Regression | Whole bots runtime suite, including `run-record`, `run-history`, `gateway`, `spend-window` and the 83 test files importing a changed module. Typecheck. | `npx vitest run --no-coverage` and `npm run typecheck` from `$R` |
| Rust | Not applicable here because no Rust file changes. Parent integration keeps bots-tui cargo test and clippy green. | Recorded as N/A in `tasks.md` T010 |

Every run uses the existing fixtures under `$T/fixtures/run-cost/` and the stub runner. No provider, paid API, credential or network is reached.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node, vitest and the package `typecheck` script already present in `.skilled/skills/system-skilled-bots/runtime` | Internal, existing | Green | No new package is installed. If the toolchain is missing, the builder stops before any edit and reports the missing binary. |
| Integration branch `worktrees/679-bots-claude-code-dark-match` as read during planning | Internal, existing | Green | The cited line numbers match that branch. If the branch moves before the build, re-open lines 33-42 and 409-414 of `run-cost.ts`, 595-602 of `runner.ts` and 211-221 of `run-record.ts` before editing. |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any cost assertion outside the two updated test files fails, the typecheck fails, or a token-priced record carries no `pricingModel` or a wrong model id.
- **Procedure**: Revert the one build commit with `git revert <sha>`. The field is optional and additive, so records written with it still read through the old validator and no migration is needed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup -> Implementation -> Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | The failing-first assertions and the baseline | Verification |
| Verification | Implementation | The coordinator's merge gate |
<!-- /ANCHOR:phase-deps -->

---
