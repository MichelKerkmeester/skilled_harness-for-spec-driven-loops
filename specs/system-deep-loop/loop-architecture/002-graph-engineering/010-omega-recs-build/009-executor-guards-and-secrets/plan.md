---
title: "Implementation Plan: Phase 9: executor-guards-and-secrets"
description: "This phase adds one shared redaction module, a credential grant record on every dispatch, a question-tool deny, an opt-in refusal of widened sandboxes and an opt-in sandbox conformance probe. Command changes ride the shared builder. The single-iteration runner gains the grant record through `runAuditedExecutorCommand`, and the fan-out gains it at its own env build."
trigger_phrases:
  - "executor guards and secrets plan"
  - "secret redaction module plan"
  - "sandbox widening refusal plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: executor-guards-and-secrets

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts and TypeScript libraries loaded through `tsx` |
| **Framework** | Vitest 4 under `runtime/vitest.config.ts` |
| **Storage** | JSONL state logs, signed JSON dispatch receipts and Markdown iteration narratives |
| **Testing** | Vitest unit and integration files, `npm run typecheck` in `runtime/`, then strict spec validation |

### Overview
Five changes share three choke points. `buildLineageCommand` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4983] builds every executor command for both runners, so the question deny, the widening check and the probe all read or change it. `runAuditedExecutorCommand` with `buildExecutorDispatchEnv` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1166] and `buildReceiptFacts` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:800] own the child environment and the receipt for the single-iteration runner only [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:412], so the single-iteration runner gains the grant record and receipt masking through `runAuditedExecutorCommand`. Fan-out lineages never call it. They filter the environment themselves and spawn through the effect gateway, which writes no INTENT receipt [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6041-6051], so the fan-out gains the grant record at its own env build [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5830] and writes it on the `spawned` ledger row [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6015-6024]. Receipt masking applies to the single-iteration runner only. Code comments carry the durable reason only, never a task id, finding id, REQ id or spec path.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The runtime suite baseline is captured before the first edit: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts` prints its pass and fail counts, recorded in Setup.
- [ ] Phases 004 and 005 are built, per the build order in the parent spec `../spec.md`.
- [ ] Phase 008 has merged its `fanout-run.cjs` edits.
- [ ] Phase 007 has merged its `executor-audit.ts` and `dispatch-iteration.cjs` edits.
- [ ] The five study rows resolve: `rg -c '^\| R(19|40|41|42|43) ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints `5`.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] The full runtime vitest run shows no failure beyond the Setup baseline and `npm run typecheck` in `runtime/` exits 0.
- [ ] Comment hygiene holds: `rg -n 'T0[0-9]{2}|REQ-0|ADR-0|CHK-|specs/system-deep-loop' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/secret-redaction.cjs .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs` prints nothing, and the same pattern over the diff of every changed runtime file adds no line.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared builder and audited runner, extended in place.

### Key Components
- **`lib/deep-loop/secret-redaction.cjs`** (new): one pattern table, three masking functions and `hasSecret`, which tests on non-global copies of the patterns. Without it the three value-masking copies keep drifting and the new write boundaries would each need another copy. CommonJS so `.cjs` scripts and `.ts` libraries both load it, as `jsonl-repair.ts` already requires a `.cjs` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/jsonl-repair.ts:29].
- **`executor-audit.ts`**: gains `describeDispatchEnvGrant`, the `envGrant` receipt fact, credential masking of receipt facts before `buildReceiptRecord` signs them, and opt-in narrowing checked beside `assertDispatchEnvAllowed` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1542-1556].
- **`executor-config.ts`**: `ExecutorAdapterCapability` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:179-188] gains `questionSurface`, kept beside `sandboxSurface` so the existing conformance test checks it. The lineage schema gains `allowSandboxWidening` and `envGrant` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1020-1030], because object parsing drops unknown keys silently [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1073].
- **`fanout-run.cjs`**: the Claude builder [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3837] and the workspace-write entry of `OPENCODE_SANDBOX_PERMISSIONS` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3912-3919] gain the deny. A new exported `sandboxWideningRefusal` is called in one preflight loop over `allLineages` right after the config is parsed, before the `--preview` branch [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5349] and before `fs.mkdirSync(lineagesDir)` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5502], never inside the pool worker. `redactProviderText` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1674] reads the shared table, keeps its own placeholders and stays exported.
- **`dispatch-iteration.cjs`**: optional flags beside `--sandbox-mode` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:121-139], the widening check after each build and the narrative pass beside `runWithStdoutLog` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:407-416].
- **`scripts/sandbox-conformance.cjs`** (new): the probe. Without it the claim table stays unmeasured, because no other code runs a CLI against a forbidden action.

### Data Flow
The fan-out parses its config, then runs one preflight over every lineage before the preview branch and before any directory, ledger row, lock or spawn. For a non-Vibe kind the preflight may build the command through `buildLineageDispatch`, which writes nothing, and passes the kind, the requested mode and the built `effectiveConfig` to `sandboxWideningRefusal`. Vibe is decided from its kind and requested mode, never by building its command. Under `refuse` the preflight throws `inputError`, and it refuses a listed grant key outside the kind filter the same way. `buildLineageCommand` now emits the question deny where the kind has one. In the single-iteration runner, `runAuditedExecutorCommand` filters the environment, applies the optional key list, computes the grant record, masks and signs the receipt facts with `envGrant` inside and spawns the child. After the child settles it masks its log as today and runs `redactSecrets` over the iteration narratives it produced. In the fan-out, the lineage env build intersects `dispatchEnv` with the lineage's key list and the `spawned` ledger row carries `env_grant`. Fan-out narratives are masked by phase 005's capture step before it seals them. Every state row and mode event passes through `redactJsonStrings` on its way to disk. The probe reuses the same builder and runner from outside both workflows.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `redactProviderText` in `fanout-run.cjs` | Masks lineage logs, rotated logs and quota causes | Update to read the shared table, keep its placeholders and the export | `fanout-budget-redact.vitest.ts` passes unchanged |
| `diagnosticSummary` in `failure.ts` | Masks partial-failure summaries with its own pattern | Update to the shared table | `partial-failure-policy.vitest.ts` passes |
| `isSecretLikeString` in `coverage-graph-query.ts` | Masks graph metadata values | Update to call `hasSecret` | `coverage-graph-query.vitest.ts` passes |
| `SINK_REDACT_PATTERNS` in `observability-events.cjs` | Drops fields by key name | Unchanged, it filters keys and not values | `observability-events.vitest.ts` passes |
| `SECRET_KEY_PATTERN` in `event-contracts.ts` (line 143) and `effect-gateway.ts` (line 71) | Key filters that drop fields by name | Unchanged, they filter keys and not values | Their suites pass |
| `SECRET_VALUE_PATTERN` in `event-contracts.ts:144`, `SECRET_SHAPE_PATTERN` and `TOKEN_SHAPE_PATTERN` in `dispatch-receipts/event-contract.ts:79-80`, `SECRET_VALUE_PATTERNS` in `effect-gateway.ts:72-77` | Reject a matching value and store nothing | Unchanged, out of scope in spec.md | The CHK-FIX-002 reject-site grep prints the same four lines as at HEAD |
| `append-state-record.cjs` | Appends one JSON row with no masking | Update | `trustworthy-state-records.vitest.ts` gains the planted-token case |
| `appendModeEvent` | Gateway for mode events | Update | `mode-append-gateway.vitest.ts` gains the planted-token case |
| `buildReceiptFacts` and `writeReceiptAtomic` | Build and write signed receipts | Update facts, writer unchanged | `executor-audit-receipts.test.ts` checks masking, `envGrant` and the MAC |
| `post-dispatch-validate.ts` | Verifies the receipt MAC and flags `dispatch_receipt_intent_mismatch` | Consumer to check | INTENT and COMPLETION facts are masked by the same call, and Setup confirms the intent comparison still matches |
| `buildInvocationFingerprintPayload` | Digests argv into the lineage identity | Consumer to check | Setup reads every reader of `invocationFingerprint` in `fanout-run.cjs`, `lib/dispatch-receipts/` and `lib/provenance-reduction/` |
| `render-command-contract.vitest.ts` | Workflow call-site contract: each flag in its `FANOUT_FLAGS` must appear in both workflow YAML `step_fanout_spawn` commands | Unchanged, because workflow YAML wiring is out of scope | The test passes with the file unchanged |
| Phase 005 snapshot and narrative masking | Calls `redactSecrets` when the module resolves, and snapshots fall back to `redactProviderText` | Consumer once WP1 lands | T010 runs 005's narrative mask case against the real module |
| Phase 005 `record-iteration-evidence.cjs` | Seals each iteration narrative inside the lineage loop | Cross-phase dependency | 005's capture step rewrites the narrative with `redactSecrets` before it derives the seal |

Fix class: R42 is class-of-bug across the three value-masking copies, R43 cross-consumer on receipts, R40 and R41 cross-consumer on the shared builder and R19 a matrix over kinds and modes.

Required inventories:
- Same-class producers: `rg -n 'SECRET|redact|Redact' .skilled/skills/system-deep-loop/runtime --glob '!tests/**' --glob '!node_modules/**'`. Every value-masking site moves to the shared table. The three reject-on-match sites stay as they are, see spec.md Out of Scope.
- Consumers of changed symbols: `rg -n 'redactProviderText|buildReceiptFacts|invocationFingerprint|sandboxWidenedFrom|EXECUTOR_ADAPTER_CAPABILITIES' .skilled/skills/system-deep-loop .skilled/commands/deep --glob '*.ts' --glob '*.cjs' --glob '*.md' --glob '*.yaml'`.
- Matrix axes: executor kind (eight cli kinds), requested mode (read-only, workspace-write, danger-full-access), widening policy (allow, refuse, refuse with allowance), write boundary (lineage log, state row, mode event, receipt, narrative), secret class (bearer, provider key, GitHub token, AWS key id, PEM key, key-value pair), grant mode (kind filter, narrowed list, refused key).
- Algorithm invariant: no stored byte holds a credential value that a high-confidence pattern matches, no run starts under `refuse` on a mode wider than requested, and no receipt names a key value.
- Adversarial cases: a token split across a JSON escape, a skill name such as `sk-create-manual-testing-playbook` that must stay readable [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1640], an already-masked string, a non-string field and a narrative that cites a URL.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup captures the suite baseline, confirms 004, 005, 007 and 008 are built, inventories the fingerprint and receipt consumers and confirms the two live tool names.

Implementation follows `tasks.md` in six work packages. WP1 builds the redaction module for R42, because WP2's receipt masking and grant record share `buildReceiptFacts`. WP2 builds the R43 grant record. WP3 adds the R40 question deny and WP4 the R41 strict mode, both in the builders and dispatch. WP5 builds the R19 probe, so it runs the final builders with the deny in place. WP6 the protocol doc comes last, so it describes what was built.

Verification reruns the full runtime suite against the baseline, runs typecheck, runs the opt-in probe on one installed kind and closes with strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`VT` below is `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts`, run from the repository root. The worktree provisioning installed node_modules. Setup confirms RT/node_modules/.bin/vitest exists and runs npm ci in RT only when it does not.

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Redaction tiers, shapes, idempotence and the readable skill name | `VT tests/unit/secret-redaction.vitest.ts tests/unit/fanout-budget-redact.vitest.ts tests/unit/partial-failure-policy.vitest.ts tests/unit/coverage-graph-query.vitest.ts` |
| Unit | Grant record, narrowing and receipts | `VT tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts tests/executor-audit-cli-branch-receipts.test.ts` |
| Unit | Question surface and builder argv | `VT tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` |
| Unit | Strict widening | `VT tests/unit/fanout-run.vitest.ts tests/unit/fanout-effective-config.vitest.ts tests/unit/dispatch-iteration.vitest.ts` |
| Unit | State rows and mode events on append | `VT tests/unit/trustworthy-state-records.vitest.ts tests/unit/mode-append-gateway.vitest.ts` |
| Unit | Probe judge and cleanup guard, no CLI spawned | `VT tests/unit/sandbox-conformance-judge.vitest.ts` |
| Integration | Live probe on installed kinds | `DEEP_LOOP_SANDBOX_PROBE=1 VT tests/integration/sandbox-conformance.vitest.ts` |
| Regression | The whole runtime suite and types | `VT` with no file argument, then `npm run typecheck` in `.skilled/skills/system-deep-loop/runtime` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets --strict` |

Each change lands with one happy path and one failure case. WP1 proves a planted token is masked and a URL survives. WP2 proves a grant lists a prefix key and refuses an out-of-filter key. WP3 proves the Claude argv carries the deny and a kind with no surface is unchanged. WP4 proves `refuse` stops a pi write lineage and `allow` runs it. WP5 proves the judge returns `mismatch` for an escape on a preventive kind and `inconclusive` for a missing token.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 008 `fanout-run.cjs` edits | Internal | Planned | WP3 and WP4 wait for its merge to avoid a conflicting rebase |
| Phase 007 `buildReceiptFacts` and FLAG_NAMES edits | Internal | Planned | WP1 receipt masking and WP2 wait for its merge |
| Phase 005 seal step | Internal | Planned | For fan-out lineages, 005's capture step masks the narrative with `redactSecrets` before it seals (005 REQ-004). This phase's own narrative pass runs in the single-iteration runner only |
| Runtime `node_modules` in the worktree | Internal | Installed by the worktree provisioning | Fallback npm ci when the setup check fails |
| Installed executor CLIs | External | Per machine | The live probe skips each missing kind and reports it |

No new package dependency is planned. The redaction module uses regular expressions only, and the grant id uses `node:crypto` for its HMAC.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A runner builds a different command with no new flag set, a receipt fails MAC verification, a redaction masks text an existing test reads or the suite shows a failure beyond the baseline.
- **Procedure**: Revert the work package's commit, which holds its code and tests together, and rerun the full runtime suite and typecheck. WP1 reverts last because WP2 imports it. The probe and the strict flag are opt-in, so reverting them changes no default run.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► WP6 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 004, 005, 007 and 008 built (full order in `../spec.md`) | WP1 |
| WP1 redaction module | Setup | WP2 |
| WP2 grant record | WP1 | WP3 |
| WP3 question deny | WP2 | WP4 |
| WP4 strict widening | WP3 | WP5 |
| WP5 conformance probe | WP4 | WP6 |
| WP6 protocol doc | WP5 | Verification |
| Verification | WP6 | Phase handoff |
<!-- /ANCHOR:phase-deps -->

---
