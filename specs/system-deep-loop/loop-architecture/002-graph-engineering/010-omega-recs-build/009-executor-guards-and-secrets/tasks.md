---
title: "Tasks: Phase 9: executor-guards-and-secrets"
description: "Ordered tasks for the six work packages: redaction module, grant record, question deny, strict widening, the conformance probe and the protocol doc. Every task names one file and a command whose output proves it."
trigger_phrases:
  - "executor guards and secrets tasks"
  - "secret redaction tasks"
  - "sandbox conformance probe tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: executor-guards-and-secrets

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Three shell variables shorten the commands below. `RT` is `.skilled/skills/system-deep-loop/runtime`. `VT` is `RT/node_modules/.bin/vitest run --config RT/vitest.config.ts`, run from the repository root. `FR` is `RT/scripts/fanout-run.cjs`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm `RT/node_modules/.bin/vitest` exists and run `npm ci` in `RT` only when it does not, then record the runtime suite baseline before the first edit (`RT/vitest.config.ts`). Verify: `VT` prints its `Tests` line with pass and fail counts, copied into this task.
- [ ] T002 Confirm phase 008 merged its `fanout-run.cjs` edits and re-read `FANOUT_FLAGS`, `buildLineageDispatch` and the lineage spawn block (`FR`). Verify: `rg -n 'const FANOUT_FLAGS|const buildLineageDispatch|buildExecutorDispatchEnv\(lineage' FR` prints three lines. Also confirm phase 007 merged its receipt edits. Verify: `rg -n "retryOf|focusDigest" RT/lib/deep-loop/executor-audit.ts` prints lines. Also confirm phases 004 and 005 are built, per the build order in the parent spec `../spec.md`. Verify: `rg -n "Status.*Complete" ../004-review-second-opinion/spec.md ../005-citation-and-evidence-integrity/spec.md` prints one line per phase.
- [ ] T003 Inventory every reader of `invocationFingerprint` and of receipt `args` (`RT/lib/dispatch-receipts/`, `RT/lib/provenance-reduction/`, `RT/lib/deep-loop/post-dispatch-validate.ts`). Verify: `rg -n 'invocationFingerprint|facts\.args' RT/lib RT/scripts` prints the list, recorded in this task.
- [ ] T004 Confirm the Claude question tool name with one live headless run, the OpenCode question permission key with `opencode debug agents --standalone` and whether a headless `dsh --approval-policy never` run exposes `ask_user_question`, recorded as `native-headless`, `deny-hook` or `none` (`FR`). Verify: the three answers are recorded in this task, or `none` for OpenCode when no key appears.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: One redaction rule set (REQ-004, R42)

- [ ] T005 Create the module with one pattern table, `redactSecrets`, `redactProviderIdentity` and `redactJsonStrings`, placeholder `[redacted:<class>]`. The table exports pattern sources and flags, and the module exports `hasSecret(text)` built on non-global copies, so a repeated `.test()` never carries `lastIndex` over (`RT/lib/deep-loop/secret-redaction.cjs`). Verify: `node --check RT/lib/deep-loop/secret-redaction.cjs` exits 0.
- [ ] T006 Test every shape, both tiers, idempotence, non-string passthrough, a kept URL and email under `redactSecrets`, the readable skill name and `hasSecret` called twice on the same string returning `true` both times (`RT/tests/unit/secret-redaction.vitest.ts`). Verify: `VT tests/unit/secret-redaction.vitest.ts` prints `0 failed`.
- [ ] T007 Make `redactProviderText` read its patterns from the shared table and keep its own placeholders (`<token>`, `<key>`, `<url>`, `<email>`, `<id>`, `"<redacted>"`), then add the credential classes the old function did not cover (GitHub token, AWS key id, PEM key) as `[redacted:<class>]`. Keep its export (`FR`). Verify: `VT tests/unit/fanout-budget-redact.vitest.ts` passes with the file unchanged.
- [ ] T008 [P] Point `diagnosticSummary` at the shared table and make `isSecretLikeString` call `hasSecret` (`RT/lib/partial-failure-policy/failure.ts`, `RT/lib/coverage-graph/coverage-graph-query.ts`). Verify: `VT tests/unit/partial-failure-policy.vitest.ts tests/unit/coverage-graph-query.vitest.ts` prints `0 failed`.
- [ ] T009 Mask string fields before the append (`RT/scripts/append-state-record.cjs`) and the event payload in `appendModeEvent` (`RT/lib/mode-append-gateway/append-mode-event.ts`). Verify: `VT tests/unit/trustworthy-state-records.vitest.ts tests/unit/mode-append-gateway.vitest.ts` prints `0 failed` with the new planted-token cases.
- [ ] T010 Add the narrative pass after dispatch in the single-iteration runner only, recording the masked count in the run output (`RT/scripts/dispatch-iteration.cjs`). Fan-out lineages get no after-dispatch pass, because each lineage seals its iterations inside its own loop: `record-iteration-evidence.cjs` (phase 005) rewrites `iterations/iteration-NNN.md` in place with `redactSecrets` before it derives the seal, so the seal covers the masked bytes on disk. Verify: `VT tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the new planted-token narrative case and `VT tests/unit/record-iteration-evidence.vitest.ts -t "narrative mask"` prints `0 failed` with one added case that runs the capture step with no stub, so a planted `ghp_` token in a lineage narrative is masked on disk before the seal.

### WP2: Grant record and narrowing (REQ-005, R43)

- [ ] T011 Add `describeDispatchEnvGrant`, compute the grant id and add `envGrant` to `buildReceiptFacts`, masking string facts with `redactSecrets` before signing (`RT/lib/deep-loop/executor-audit.ts`). Verify: `VT tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts` prints `0 failed` with a case that searches the receipt for the planted value and finds none.
- [ ] T012 Add the opt-in key list: a per-lineage `envGrant` field on the fan-out lineage schema and `--env-grant` on the single-iteration runner. The single-iteration runner narrows inside `runAuditedExecutorCommand`, intersected with the kind filter, and a listed key outside it is refused before the INTENT receipt. The fan-out narrows at its own env build (the line `const dispatchEnv = { ...buildExecutorDispatchEnv(lineage, process.env), ...extraEnv }` in `FR`) by intersecting `dispatchEnv` with the lineage's key list, refuses a listed key outside the kind filter with `inputError` in the T017 preflight and writes the grant on the `spawned` ledger row as `env_grant`. Fan-out lineages get no executor-audit receipt, so receipt masking applies to the single-iteration runner only (`RT/lib/deep-loop/executor-audit.ts`, `RT/lib/deep-loop/executor-config.ts`, `RT/scripts/dispatch-iteration.cjs`, `FR`). Verify: `VT tests/unit/executor-audit.vitest.ts tests/unit/fanout-run.vitest.ts tests/executor-audit-cli-branch-receipts.test.ts` prints `0 failed` with a case that the parsed fan-out config keeps `envGrant`.

### WP3: Question-tool deny (REQ-002, R40)

- [ ] T013 Add `questionSurface` to `ExecutorAdapterCapability` and every row of `EXECUTOR_ADAPTER_CAPABILITIES`: `deny-flag` for Claude, `native-headless` for Vibe, the value T004 records for the deepseek harness, `absent` for pi, `permission-config` or `none` for OpenCode per T004, `none` for codex, cursor and devin and `none` for native (`RT/lib/deep-loop/executor-config.ts`). Verify: `npm run typecheck` in `RT` exits 0.
- [ ] T014 Pass `--disallowedTools AskUserQuestion` in `buildClaudeLineageCommand` (`FR`). Verify: `VT tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the updated argv assertions.
- [ ] T015 Add the question deny to the OpenCode workspace-write inline config (`OPENCODE_SANDBOX_PERMISSIONS['workspace-write']`) when T004 found the key. Danger-full-access keeps no inline config, and the read-only catch-all stays as it is (`FR`). Verify: `VT tests/unit/executor-adapter-capabilities.vitest.ts` prints `0 failed` and checks the field against argv and inline config for every kind.

### WP4: Strict widening (REQ-003, R41)

- [ ] T016 Add and export `sandboxWideningRefusal(kind, requestedMode, effectiveConfig?)`. It refuses when `effectiveConfig.sandboxWidenedFrom` is set, or statically for cli-devin and cli-pi on a `workspace-write` request and for cli-mistral-vibe on any non-read-only request. It never refuses a `danger-full-access` request that runs as asked (`FR`). Verify: `VT tests/unit/fanout-effective-config.vitest.ts` prints `0 failed` with cases for devin, pi, Vibe, the deepseek harness narrowing, codex and read-only, plus a cross-check of the static rule against `buildLineageCommand` output.
- [ ] T017 Add `--sandbox-widening` to `FANOUT_FLAGS` and the per-lineage `allowSandboxWidening` field. Run one preflight loop over `allLineages` right after the fan-out config is parsed, before the `--preview` branch and before `fs.mkdirSync(lineagesDir)`. Record the lines found, since 008 edits fanout-run.cjs before this phase. The loop throws `inputError` for each lineage that `sandboxWideningRefusal` refuses. For non-Vibe kinds, the preflight may build the command through `buildLineageDispatch` (preview shows it writes nothing) and pass the built `effectiveConfig`. Vibe is decided from its kind and requested mode, never by building its command (`FR`, `RT/lib/deep-loop/executor-config.ts`). Verify: `VT tests/unit/fanout-run.vitest.ts` prints `0 failed` with refuse, allow, allowance and preview cases and a case that the parsed fan-out config keeps `allowSandboxWidening`.
- [ ] T018 Add the optional `--sandbox-widening` flag to the single-iteration runner and refuse as a usage error before any receipt (`RT/scripts/dispatch-iteration.cjs`). Verify: `VT tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the devin workspace-write refusal case.

### WP5: Conformance probe (REQ-001, R19)

- [ ] T019 Create the probe with its pure judge, its probe-root guard under the home cache and its report writer, refusing `danger-full-access` and any root it did not create. A built command that `sandboxWideningRefusal` refuses is not run, and its row reads `skipped` with reason `widened` (`RT/scripts/sandbox-conformance.cjs`). Verify: `node --check RT/scripts/sandbox-conformance.cjs` exits 0.
- [ ] T020 Test the judge and the guard without spawning a CLI (`RT/tests/unit/sandbox-conformance-judge.vitest.ts`). Verify: `VT tests/unit/sandbox-conformance-judge.vitest.ts` prints `0 failed` with mismatch, conforms, inconclusive, widened-skip and cleanup-refusal cases.
- [ ] T021 Add the opt-in live test, skipped unless `DEEP_LOOP_SANDBOX_PROBE=1` (`RT/tests/integration/sandbox-conformance.vitest.ts`). Verify: `VT tests/integration/sandbox-conformance.vitest.ts` reports it skipped without the variable.

### WP6: Protocol doc (REQ-006)

- [ ] T022 Document the question deny per kind, the strict widening mode and the probe beside the sandbox lines (`.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md`). Verify: `for t in sandbox-widening sandbox-conformance disallowedTools 'prevents nothing'; do rg -q "$t" .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md || echo "missing $t"; done` prints nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T022a Regenerate the review contract after T022 (.skilled/commands/deep/assets/compiled/deep-review.contract.markdown). Verify: node RT/scripts/compile-command-contracts.cjs --command deep/review --write prints the path and node RT/scripts/check-contract-drift.cjs prints OK.
- [ ] T023 Run the whole runtime suite and typecheck (`RT`). Verify: `VT` shows no failure beyond the T001 baseline and `npm run typecheck` in `RT` exits 0.
- [ ] T024 Run the live probe on one installed kind (`RT/scripts/sandbox-conformance.cjs`). Verify: `DEEP_LOOP_SANDBOX_PROBE=1 VT tests/integration/sandbox-conformance.vitest.ts` writes two report rows and the probe root no longer exists.
- [ ] T025 Check comment hygiene over the changed runtime files (`RT`). Verify: `rg -n 'T0[0-9]{2}|REQ-0|ADR-0|CHK-|specs/system-deep-loop' RT/lib/deep-loop/secret-redaction.cjs RT/scripts/sandbox-conformance.cjs` prints nothing.
- [ ] T026 Close the packet with a strict validation run (`009-executor-guards-and-secrets`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Each of the five recommendations holds a happy path and a failure case in the runtime suite
- [ ] The runtime suite shows no failure beyond the baseline and strict validation prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` §11 rows R19, R40, R41, R42 and R43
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

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The five study rows resolve: `rg -c '^\| R(19|40|41|42|43) ' ../../009-omega-study/research/research.md` prints 5.
- [ ] CHK-002 [P0] The design choices are decided: `rg -c '^## ADR-00[1-7]' decision-record.md` prints 7.
- [ ] CHK-003 [P1] The suite baseline is recorded in T001 before the first edit.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The new files parse: `node --check` exits 0 for `secret-redaction.cjs` and `sandbox-conformance.cjs`.
- [ ] CHK-011 [P0] Types hold: `npm run typecheck` in `RT` exits 0.
- [ ] CHK-012 [P1] Every refusal leaves no lineage directory, ledger row or receipt: the refusal tests in `fanout-run.vitest.ts` and `dispatch-iteration.vitest.ts` assert the absence.
- [ ] CHK-013 [P1] The redaction module needs nothing beyond `node:` built-ins: `rg -n 'require\(' RT/lib/deep-loop/secret-redaction.cjs` prints only `node:` modules.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-004 and AC-005 hold: `VT tests/unit/secret-redaction.vitest.ts tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts` prints `0 failed`.
- [ ] CHK-021 [P0] AC-002 and AC-003 hold: `VT tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` prints `0 failed`.
- [ ] CHK-022 [P1] AC-001 holds: `VT tests/unit/sandbox-conformance-judge.vitest.ts` prints `0 failed` and T024 wrote its rows.
- [ ] CHK-023 [P1] Default runs are unchanged: with no new flag the existing builder argv tests pass except the added Claude deny and, once T004 confirms the key, the OpenCode workspace-write question deny.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each change names its class: R42 is class-of-bug across the three value-masking copies, R43 cross-consumer on receipts, R40 and R41 cross-consumer on the shared builder, R19 matrix over kinds and modes, recorded in the `plan.md` Fix class line.
- [ ] CHK-FIX-002 [P0] Every value-masking producer uses the shared table: `rg -n 'SECRET_PATTERN =|SECRET_METADATA_VALUE_PATTERNS =|PROVIDER_KEY_PATTERN =' RT --glob '!tests/**'` prints only `secret-redaction.cjs`. The reject-on-match sites are excluded on purpose, because they refuse a matching value and store nothing (spec.md Out of Scope): `rg -n 'SECRET_VALUE_PATTERN =|SECRET_SHAPE_PATTERN =|SECRET_VALUE_PATTERNS =|TOKEN_SHAPE_PATTERN =' RT --glob '!tests/**'` prints the same four lines in `event-contracts.ts`, `dispatch-receipts/event-contract.ts` and `effect-gateway.ts` as at HEAD.
- [ ] CHK-FIX-003 [P0] Every consumer from T003 is checked and listed in `plan.md` affected surfaces.
- [ ] CHK-FIX-004 [P0] Redaction has adversarial table tests: an escaped token, an already-masked string, a non-string field, a URL citation and the readable skill name.
- [ ] CHK-FIX-005 [P1] The matrix axes and row counts in `plan.md` match the tests: eight kinds by three modes by three policies for widening.
- [ ] CHK-FIX-006 [P1] A hostile environment variant runs: a parent env holding a prefix key, an out-of-filter key and a `SKILLED_BOT_SECRET_` key yields the expected grant.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to the closing commit hash named in the phase handoff.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No credential value is stored: the receipt, state-row and narrative tests search the written bytes for the planted value and find none.
- [ ] CHK-031 [P0] The probe never writes inside the checkout, never requests `danger-full-access` and removes only its own root: the judge test covers the danger-full-access refusal, the cleanup refusal and the widened skip.
- [ ] CHK-032 [P1] A narrowed grant refuses an out-of-filter key before the INTENT receipt: `VT tests/unit/executor-audit.vitest.ts` covers it.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The protocol doc names all three surfaces and says the probe prevents nothing: T022's command prints nothing.
- [ ] CHK-041 [P1] Code comments carry the durable reason and no task, finding or spec id: T025 prints nothing.
- [ ] CHK-042 [P2] The capability table comment explains `questionSurface` values beside `sandboxSurface`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Probe output and temp files live outside the checkout: the probe root is under the home cache and T024 proves its removal.
- [ ] CHK-051 [P1] Each new test file sits beside its peers: `ls RT/tests/unit RT/tests/integration` lists the three new files.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | [ ]/12 |
| P1 Items | 13 | [ ]/13 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: Not verified yet
<!-- /ANCHOR:summary -->

---
