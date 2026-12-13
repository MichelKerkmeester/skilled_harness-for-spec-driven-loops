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

- [x] T001 Confirm `RT/node_modules/.bin/vitest` exists and run `npm ci` in `RT` only when it does not, then record the runtime suite baseline before the first edit (`RT/vitest.config.ts`). Verify: `VT` prints its `Tests` line with pass and fail counts, copied into this task.
  Baseline before any edit in this phase: `Test Files  3 failed | 245 passed (248)`, `Tests  3 failed | 4413 passed | 14 skipped (4430)`, `Duration  320.90s`, exit 1.
  `RT/node_modules/.bin/vitest` already resolved to `../vitest/vitest.mjs`, so no `npm ci` ran.
  One isolated rerun of the three failing files reproduces all three (`Test Files  3 failed (3)`, `Tests  3 failed | 110 passed (113)`), so none is parallel-run contention: `check-documentation-drift.vitest.ts > live tree has no facts errors` lists three `facts` errors for line 57 of `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md`, whose tokens `tests/unit/adjudicate-claims.vitest.ts`, `tests/unit/run-reproduction.vitest.ts` and `tests/unit/refutation-pass-yaml-contract.vitest.ts` all resolve under `RT/tests/unit/` but not under any base `factsTokenExists` reads, because those bases are the repository root, the doc's directory, the packet root, the skill root, the assets root, the skills root and the skill's `runtime/lib`, and none of them is the skill's `runtime` directory the same line `cd`s into; `event-envelope.vitest.ts` and `replay-fingerprint.vitest.ts` fail their hostile-collation case because the spawned `vitest run --no-coverage <absolute file path> -t <name>` reports `No test files found` for an absolute filter against a relative `include` glob and exits 1.
  All three files sit outside this phase's file list, so every later run is compared against these counts.
  Step verify: `rg -n 'T001|T004' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets/tasks.md` exited 0 and printed the ticked T001 and T004 bullets plus the five references in T013, T015, T023, CHK-003 and CHK-023.
- [x] T002 Confirm phase 008 merged its `fanout-run.cjs` edits and re-read `FANOUT_FLAGS`, `buildLineageDispatch` and the lineage spawn block (`FR`). Verify: `rg -n 'const FANOUT_FLAGS|const buildLineageDispatch|buildExecutorDispatchEnv\(lineage' FR` prints three lines. Also confirm phase 007 merged its receipt edits. Verify: `rg -n "retryOf|focusDigest" RT/lib/deep-loop/executor-audit.ts` prints lines. Also confirm phases 004 and 005 are built, per the build order in the parent spec `../spec.md`. Verify: `rg -n "Status.*Complete" ../004-review-second-opinion/spec.md ../005-citation-and-evidence-integrity/spec.md` prints one line per phase.
  Phase 008 merged, three lines: `31:const FANOUT_FLAGS = [`, `5653:  const buildLineageDispatch = (lineage, lineageDir, frontierScope) => {` and `6217:      const dispatchEnv = { ...buildExecutorDispatchEnv(lineage, process.env), ...extraEnv };`.
  Phase 007 merged, eleven lines from `281:  focusDigest?: string;` through `957:    ...buildReceiptFacts(input, { attempt: ctx.attempt, retryOf: ctx.retryOf }),`, including `822:    retryOf: lineage.retryOf,` and `934:  const facts = buildReceiptFacts(input, { attempt, retryOf }, input.focusDigest);`.
  The 004 and 005 check printed nothing and exited 1, so no `Status.*Complete` line exists for either: the five phase spec.md files read here, 004, 005, 007, 008 and 009, all carry `| **Status** | Draft |`. Their builds are merged instead, as `checkStatus` in `RT/scripts/reduce-state.cjs` (8 hits) and `oracleKind` in `RT/scripts/fanout-merge.cjs`, `RT/scripts/reduce-state.cjs` and `RT/scripts/record-iteration-evidence.cjs`.
  No blocker.
- [x] T003 Inventory every reader of `invocationFingerprint` and of receipt `args` (`RT/lib/dispatch-receipts/`, `RT/lib/provenance-reduction/`, `RT/lib/deep-loop/post-dispatch-validate.ts`). Verify: `rg -n 'invocationFingerprint|facts\.args' RT/lib RT/scripts` prints the list, recorded in this task.
  The command printed 26 lines and no `facts.args` hit.
  `invocationFingerprint` is written at `RT/scripts/fanout-run.cjs:4117` and read at `4125`, `5314`, `5741` (`invocation_fingerprint` on the spawned ledger row), `6121` and `6127` (the effective-config sidecar beside the ledger row).
  Its receipt and envelope readers are `RT/lib/dispatch-receipts/fingerprint.ts:193`, `198`, `216`, `222` and `234`, `resume-projection.ts:92`, `event-contract.ts:251`, `types.ts:42`, `54`, `173` and `259`, and `evidence.ts:49`.
  Its provenance readers are `RT/lib/provenance-reduction/reducer.ts:200`, `201`, `202`, `347`, `425` and `460`, with `types.ts:84` and `146` beside them.
  Receipt `args` reaches no `facts.args` read: it is a bound fact key at `RT/lib/deep-loop/post-dispatch-validate.ts:771` (`RECEIPT_BOUND_FACT_KEYS = ['command', 'args', 'cwd', 'executor', 'iteration']`) and in the intent-binding message at line 980, written at `RT/lib/deep-loop/executor-audit.ts:817` (`args: input.args`) and fingerprinted at `RT/lib/dispatch-receipts/fingerprint.ts:113` through `183` against `types.ts:38`, so a masked argv changes the fingerprint of every lineage that carries it.
- [x] T004 Confirm the Claude question tool name with one live headless run, the OpenCode question permission key with `opencode debug agents --standalone` and whether a headless `dsh --approval-policy never` run exposes `ask_user_question`, recorded as `native-headless`, `deny-hook` or `none` (`FR`). Verify: the three answers are recorded in this task, or `none` for OpenCode when no key appears.
  Claude: `AskUserQuestion`. One live headless run of Claude Code 2.1.346 (`claude -p "Reply with exactly: ok" --output-format stream-json --verbose --max-turns 1`) listed 133 tools in its init event and none of them a question tool, `--tools AskUserQuestion` selected no built-in where the `--tools Bash` control listed `Bash`, and the version binary holds the literal `AskUserQuestion` beside `AskUserQuestionPermissionDialog`. The deny names this version's tool and a headless run never exposes it, so passing it changes no default argv beyond that one name.
  OpenCode: `question`. `opencode debug agents --standalone` on v2.5.1 resolves `{"action":"question","resource":"*","effect":"allow"}` on the build agent, so `OPENCODE_SANDBOX_PERMISSIONS['workspace-write']` gains `question: 'deny'` and T013 records `permission-config` for this kind.
  Deepseek harness: `none`. The headless composition read with `--dump-config` over the route, lineage and guards patches mounts 17 `@deepseek-ai/dsh-tool-*` plugins and not `@deepseek-ai/dsh-tool-ask-user`, and its only `ask_user_question` strings are prompt text inside the disabled `plan-mode` row, so no tool is exposed to deny. The live model call is not the evidence: the OpenCode Go route answered a 429 quota error before any request header was written.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: One redaction rule set (REQ-004, R42)

- [x] T005 Create the module with one pattern table, `redactSecrets`, `redactProviderIdentity` and `redactJsonStrings`, placeholder `[redacted:<class>]`. The table exports pattern sources and flags, and the module exports `hasSecret(text)` built on non-global copies, so a repeated `.test()` never carries `lastIndex` over (`RT/lib/deep-loop/secret-redaction.cjs`). Verify: `node --check RT/lib/deep-loop/secret-redaction.cjs` exits 0. Done 2026-12-13: `node --check .skilled/skills/system-deep-loop/runtime/lib/deep-loop/secret-redaction.cjs` exited 0 and `rg -n 'require\('` over the module printed nothing, so it loads no module at all, not even a `node:` built-in.
- [x] T006 Test every shape, both tiers, idempotence, non-string passthrough, a kept URL and email under `redactSecrets`, the readable skill name and `hasSecret` called twice on the same string returning `true` both times (`RT/tests/unit/secret-redaction.vitest.ts`). Verify: `VT tests/unit/secret-redaction.vitest.ts` prints `0 failed`. Done 2026-12-13: `node --check RT/lib/deep-loop/secret-redaction.cjs && VT tests/unit/secret-redaction.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  55 passed (55)` with exit 0, covering all six credential classes and all five identity classes, and a case asserts every credential row in the table is exercised.
- [x] T007 Make `redactProviderText` read its patterns from the shared table and keep its own placeholders (`<token>`, `<key>`, `<url>`, `<email>`, `<id>`, `"<redacted>"`), then add the credential classes the old function did not cover (GitHub token, AWS key id, PEM key) as `[redacted:<class>]`. Keep its export (`FR`). Verify: `VT tests/unit/fanout-budget-redact.vitest.ts` passes with the file unchanged.
  Done 2026-12-13: `node --check RT/scripts/fanout-run.cjs && VT tests/unit/fanout-budget-redact.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  12 passed (12)` with exit 0. `sharedPattern` compiles each shape from `SECRET_PATTERNS` by class name, an 11-fixture capture of the function's output before and after the change prints one delta and it is only a token I invented (`sk-learn-notes-01`, which the shared row's eight-character minimum now masks where the local copy needed sixteen), and a planted `ghp_` token, an AWS key id and a PEM block each come back as `[redacted:<class>]` with a second pass unchanged.
- [x] T008 [P] Point `diagnosticSummary` at the shared table and make `isSecretLikeString` call `hasSecret` (`RT/lib/partial-failure-policy/failure.ts`, `RT/lib/coverage-graph/coverage-graph-query.ts`). Verify: `VT tests/unit/partial-failure-policy.vitest.ts tests/unit/coverage-graph-query.vitest.ts` prints `0 failed`. Done 2026-12-13 for the `failure.ts` half: the local pattern is gone and `diagnosticSummary` masks with `redactSecrets` loaded through `createRequire`, so a summary reads `password=[redacted:key-value]` and the two existing assertions hold. `VT tests/unit/partial-failure-policy.vitest.ts && typecheck` printed `Tests  39 passed (39)` and the `tsc --noEmit` line with exit 0. The `hasSecret` half followed 2026-12-13: `SECRET_METADATA_VALUE_PATTERNS` is gone from `coverage-graph-query.ts`, `isSecretLikeString` returns `hasSecret(value)` from the shared module loaded through `createRequire`, and `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/coverage-graph-query.vitest.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Tests  13 passed (13)` and a clean `tsc --noEmit` with exit 0.
- [x] T009 Mask string fields before the append (`RT/scripts/append-state-record.cjs`) and the event payload in `appendModeEvent` (`RT/lib/mode-append-gateway/append-mode-event.ts`). Verify: `VT tests/unit/trustworthy-state-records.vitest.ts tests/unit/mode-append-gateway.vitest.ts` prints `0 failed` with the new planted-token cases. Done 2026-12-13: `appendModeEvent` runs the payload through `redactJsonStrings` from the shared module and rebuilds the canonical bytes and digest from the masked envelope, so the gateway and ledger digest checks still match; the state-record append masks through the same module. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/mode-append-gateway.vitest.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Test Files  1 passed (1)`, `Tests  25 passed (25)` and a clean `tsc --noEmit` with exit 0, including the new case `masks a credential quoted in the payload before the append writes it`; `VT tests/unit/trustworthy-state-records.vitest.ts` printed `Tests  14 passed (14)` with exit 0.
- [x] T010 Add the narrative pass after dispatch in the single-iteration runner only, recording the masked count in the run output (`RT/scripts/dispatch-iteration.cjs`). Fan-out lineages get no after-dispatch pass, because each lineage seals its iterations inside its own loop: `record-iteration-evidence.cjs` (phase 005) rewrites `iterations/iteration-NNN.md` in place with `redactSecrets` before it derives the seal, so the seal covers the masked bytes on disk. Verify: `VT tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the new planted-token narrative case and `VT tests/unit/record-iteration-evidence.vitest.ts -t "narrative mask"` prints `0 failed` with one added case that runs the capture step with no stub, so a planted `ghp_` token in a lineage narrative is masked on disk before the seal.
  Done 2026-12-13: `maskIterationNarrative` runs in the `finally` of `runWithStdoutLog`, so every kind's dispatch masks `iterations/iteration-NNN.md` with the credential tier only and prints `{"narrativeRedactions":N}` on stdout when a file changed.
  `VT tests/unit/dispatch-iteration.vitest.ts` printed `Test Files  1 passed (1)`, `Tests  51 passed | 5 skipped (56)` and exit 0, including the new `masks a planted github token in the narrative the child wrote and keeps the URL it cites`. `VT tests/unit/record-iteration-evidence.vitest.ts -t "narrative mask"` printed `Tests  4 passed | 41 skipped (45)` and exit 0. `npm run typecheck` in `RT` exited 0.
  Done 2026-12-13 on the no-stub case: `narrative mask runs with no stub and the seal over the masked bytes still verifies` calls the capture step with no redactor, so the module `resolveNarrativeRedactor` loads is the one under test; it asserts `[redacted:github-token]` on disk, a seal digest equal to the masked bytes and never the leaf's bytes, and `checkEvidenceSidecar` re-deriving the seal with no mismatch. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/record-iteration-evidence.vitest.ts -t "narrative mask"` printed `Test Files  1 passed (1)`, `Tests  5 passed | 41 skipped (46)` and exit 0.

### WP2: Grant record and narrowing (REQ-005, R43)

- [x] T011 Add `describeDispatchEnvGrant`, compute the grant id and add `envGrant` to `buildReceiptFacts`, masking string facts with `redactSecrets` before signing (`RT/lib/deep-loop/executor-audit.ts`). Verify: `VT tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts` prints `0 failed` with a case that searches the receipt for the planted value and finds none.
  Done 2026-12-13: `describeDispatchEnvGrant(kind, dispatchEnv, receiptKey)` returns the sorted credential key names (names matching `API_?KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|PRIVATE_KEY`) and a `sha256` HMAC hex over the kind, the key names and their values under the per-process receipt key, so no value and no per-key digest is stored. `buildReceiptFacts` carries `envGrant`, builds the child env through the new `dispatchEnvFor` helper the two spawn sites now read as well, and returns `redactJsonStrings(facts)`, so INTENT and COMPLETION sign the same masked bytes and `envGrant` stays outside the bound fact keys. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Test Files  2 passed (2)`, `Tests  110 passed (110)` and a clean `tsc --noEmit` with exit 0. Three unit cases cover sorted key names, the receipt-key, kind and value sensitivity of the grant id and an empty key list. The new receipt case `records the env grant by key name and masks a planted credential in the signed facts` reads `envGrant.keys` as `['OPENCODE_API_KEY']` with a 64-character hex grant id, finds neither the planted key value nor the planted `ghp_` token in the receipt bytes, reads `args[2]` as `[redacted:github-token]` and verifies both MACs.
- [x] T012 Add the opt-in key list: a per-lineage `envGrant` field on the fan-out lineage schema and `--env-grant` on the single-iteration runner. The single-iteration runner narrows inside `runAuditedExecutorCommand`, intersected with the kind filter, and a listed key outside it is refused before the INTENT receipt. The fan-out narrows at its own env build (the line `const dispatchEnv = { ...buildExecutorDispatchEnv(lineage, process.env), ...extraEnv }` in `FR`) by intersecting `dispatchEnv` with the lineage's key list, refuses a listed key outside the kind filter with `inputError` in the T017 preflight and writes the grant on the `spawned` ledger row as `env_grant`. Fan-out lineages get no executor-audit receipt, so receipt masking applies to the single-iteration runner only (`RT/lib/deep-loop/executor-audit.ts`, `RT/lib/deep-loop/executor-config.ts`, `RT/scripts/dispatch-iteration.cjs`, `FR`). Verify: `VT tests/unit/executor-audit.vitest.ts tests/unit/fanout-run.vitest.ts tests/executor-audit-cli-branch-receipts.test.ts` prints `0 failed` with a case that the parsed fan-out config keeps `envGrant`.
  Done 2026-12-13 for the schema half: `lineageExecutorSchema` and `fanoutModelSchema` carry `envGrant` as a credential-key list (`/^[A-Z][A-Z0-9_]*$/`, at least one key) defaulting to null, `compileFanoutManifest` hands it to every compiled lineage, and `parseFanoutConfig` keeps it out of the executor subset the kind scan reads. The `--env-grant` flag, the narrowing inside `runAuditedExecutorCommand`, the `dispatchEnv` intersection and the `env_grant` ledger row sit outside this step's file scope and remain open. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts tests/unit/executor-config.vitest.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Test Files  2 passed (2)`, `Tests  387 passed (387)` and a clean `tsc --noEmit` with exit 0, and `fanout-run.vitest.ts` keeps the parsed config's `envGrant` for a lineage that sets one while defaulting it to null for the lineage that omits it.
  Done 2026-12-13 for the single-iteration narrowing: `RunAuditedExecutorCommandInput.envGrant` is an optional key list, `dispatchEnvFor` passes the built child env through `narrowDispatchEnv`, which keeps the listed credential names and drops every other credential the kind filter admitted while leaving PATH and the caller's own keys in place, and `assertEnvGrantAllowed` sits beside `assertDispatchEnvAllowed` in both runners so a listed key the dispatch cannot carry throws before the INTENT receipt. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-audit.vitest.ts tests/executor-audit-cli-branch-receipts.test.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Test Files  2 passed (2)`, `Tests  117 passed (117)` and a clean `tsc --noEmit` with exit 0; a hostile parent env grants only the admitted key, narrowing drops an unlisted token while PATH survives, an out-of-filter listed key throws `envGrant key OPENCODE_API_KEY is outside the cli-claude-code kind filter` with no receipt file and an empty state log, and the narrowed CLI-branch receipt reads `envGrant.keys` as `['CLAUDE_CODE_OAUTH_TOKEN']` holding neither planted value.
  Done 2026-12-13 for the fan-out half: the lineage env build narrows the `buildExecutorDispatchEnv` output to the credential names the lineage grants, read through the same `describeDispatchEnvGrant` description the receipt path uses, and keeps every other key so PATH and the lineage markers still reach the child, while `extraEnv` is merged after the narrowing as before. The `spawned` ledger row carries `env_grant` as the sorted credential names the child was handed, computed from the env the spawn uses, with no grant id and no value. Verify: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  265 passed (265)` with exit 0, including a granted lineage whose seat sees only the granted key and PATH while its row reads `env_grant` as `['OPENCODE_API_KEY']`, and an ungranted lineage whose seat keeps both planted credentials and whose row reads `['OPENCODE_API_KEY','OPENCODE_GITHUB_TOKEN']`.
  Done 2026-12-13 for the `--env-grant` flag: `FLAG_NAMES` carries it and `USAGE` names it, `envGrantFlag` reads it as a comma-separated key list so an empty value is a usage error rather than one of the two silent readings of a grant that names no key, `buildContext` carries the list as `envGrant`, and all seven dispatch objects — Claude, the cursor/devin/pi lineage, research OpenCode, the deepseek harness, Vibe, the review OpenCode branch and codex — pass it to `runAuditedExecutorCommand` (`dispatchEnvFor` then narrows, and `assertEnvGrantAllowed` refuses an out-of-filter key before the INTENT receipt), so no kind can silently ignore a narrowing request. The fan-out `dispatchEnv` intersection and the `env_grant` ledger row remain open. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/dispatch-iteration.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  54 passed | 5 skipped (59)` with exit 0; `refuses an empty --env-grant as a usage error` exits 64 with `flag '--env-grant' must name at least one credential key`, `grants every key the comma-separated list names` reads the signed intent receipt's `envGrant.keys` as `['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']` holding neither planted value, and `drops the credential the granted list leaves out` reads `['CLAUDE_CODE_OAUTH_TOKEN']`. `npm run typecheck` in `RT` exited 0 and `verify_alignment_drift.py` printed `PASS` with 0 findings.
  Done 2026-12-13 for the fan-out preflight half: the same preflight loop refuses a lineage whose `envGrant` lists a key the kind filter could never hand the child, under either policy, so a grant is never a narrower promise than the caller asked for. The key is read through `buildExecutorDispatchEnv(lineage, { [key]: '' })` rather than a second copy of the allowlist, and the throw names the lineage, the kind and the key. Verify: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  274 passed (274)` with exit 0, including `refuses a granted key outside the kind filter before any lineage directory exists`, which runs with no `--sandbox-widening` flag and asserts an empty artifact directory.

### WP3: Question-tool deny (REQ-002, R40)

- [x] T013 Add `questionSurface` to `ExecutorAdapterCapability` and every row of `EXECUTOR_ADAPTER_CAPABILITIES`: `deny-flag` for Claude, `native-headless` for Vibe, the value T004 records for the deepseek harness, `absent` for pi, `permission-config` or `none` for OpenCode per T004, `none` for codex, cursor and devin and `none` for native (`RT/lib/deep-loop/executor-config.ts`). Verify: `npm run typecheck` in `RT` exits 0.
  Step verify: `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0, and `vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-adapter-capabilities.vitest.ts` printed `Tests  38 passed (38)` including the new vocabulary test.
- [x] T014 Pass `--disallowedTools AskUserQuestion` in `buildClaudeLineageCommand` (`FR`). Verify: `VT tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the updated argv assertions.
  Step verify: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` exited 0 and printed `Test Files  2 passed (2)` and `Tests  322 passed | 5 skipped (327)`, with a Claude case asserting the deny pair and a codex case asserting its argv is unchanged.
- [x] T015 Add the question deny to the OpenCode workspace-write inline config (`OPENCODE_SANDBOX_PERMISSIONS['workspace-write']`) when T004 found the key. Danger-full-access keeps no inline config, and the read-only catch-all stays as it is (`FR`). Verify: `VT tests/unit/executor-adapter-capabilities.vitest.ts` prints `0 failed` and checks the field against argv and inline config for every kind.
  Step verify: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-adapter-capabilities.vitest.ts` exited 0 and printed `Test Files  1 passed (1)` and `Tests  47 passed (47)`, nine of them the added per-kind question-deny row: `cli-claude-code` carries `--disallowedTools AskUserQuestion` in its argv, `cli-opencode` carries `question: 'deny'` in its workspace-write inline config and no inline config at all under danger-full-access, and the seven kinds whose record names no question surface carry neither.
  T004 recorded the key as `question`, so `OPENCODE_SANDBOX_PERMISSIONS['workspace-write']` reads `{ external_directory: 'deny', question: 'deny' }`; the read-only allowlist and the danger-full-access path, which builds no inline config, are unchanged. `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0 with no diagnostics and the quality gate returned `NO_BLOCKER_FOUND` with 0 findings.
  Two builders' test files outside this step's file list compare the whole inline config with `toEqual` and now fail on the added key; each needs `question: 'deny'` beside `external_directory: 'deny'`. Observed: `tests/unit/dispatch-iteration.vitest.ts` fails both parameterizations of `hands the child an external_directory deny under workspace-write` (`Tests  2 failed | 58 skipped (60)`), and `tests/unit/fanout-run.vitest.ts` fails `resolves an unset cli-opencode sandboxMode to workspace-write ...` at line 4093 and `merges the cli-opencode workspace-write deny into an inherited OPENCODE_CONFIG_CONTENT ...` at line 4148. That second test's later assertion at line 4211 asserts the same one-key object and sits behind the 4148 failure. `tests/unit/dispatch-iteration.vitest.ts:821` is the third site. CHK-023 anticipates these updates; this step left both outside-list files untouched.

### WP4: Strict widening (REQ-003, R41)

- [x] T016 Add and export `sandboxWideningRefusal(kind, requestedMode, effectiveConfig?)`. It refuses when `effectiveConfig.sandboxWidenedFrom` is set, or statically for cli-devin and cli-pi on a `workspace-write` request and for cli-mistral-vibe on any non-read-only request. It never refuses a `danger-full-access` request that runs as asked (`FR`). Verify: `VT tests/unit/fanout-effective-config.vitest.ts` prints `0 failed` with cases for devin, pi, Vibe, the deepseek harness narrowing, codex and read-only, plus a cross-check of the static rule against `buildLineageCommand` output.
  Step verify 2026-12-13: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-effective-config.vitest.ts` exited 0 and printed `Test Files  1 passed (1)` and `Tests  9 passed (9)`. The three added cases cover devin, pi and Vibe refused at `workspace-write` with `from: 'executor-kind'`, every kind allowed at `read-only` and at `danger-full-access`, a built `sandboxWidenedFrom` refused with `from: 'effective-config'`, and the deepseek harness narrowing, codex write and cursor write requests left allowed. The cross-check builds 23 of the 24 kind-and-mode pairs and asserts the helper refuses exactly when `buildLineageCommand` reports `sandboxWidenedFrom`, with Vibe's `workspace-write` request as the named exception because its builder passes no sandbox flag and reports `sandboxMode` null; `cli-opencode` read-only is skipped because that branch resolves a live agent roster a stub cannot answer.
- [x] T017 Add `--sandbox-widening` to `FANOUT_FLAGS` and the per-lineage `allowSandboxWidening` field. Run one preflight loop over `allLineages` right after the fan-out config is parsed, before the `--preview` branch and before `fs.mkdirSync(lineagesDir)`. Record the lines found, since 008 edits fanout-run.cjs before this phase. The loop throws `inputError` for each lineage that `sandboxWideningRefusal` refuses. For non-Vibe kinds, the preflight may build the command through `buildLineageDispatch` (preview shows it writes nothing) and pass the built `effectiveConfig`. Vibe is decided from its kind and requested mode, never by building its command (`FR`, `RT/lib/deep-loop/executor-config.ts`). Verify: `VT tests/unit/fanout-run.vitest.ts` prints `0 failed` with refuse, allow, allowance and preview cases and a case that the parsed fan-out config keeps `allowSandboxWidening`.
  Done 2026-12-13 for the schema half: `lineageExecutorSchema` and `fanoutModelSchema` carry `allowSandboxWidening`, a boolean defaulting false so an omitted field reads as guarded, and `compileFanoutManifest` hands it to every lineage a Cartesian manifest compiles. The `FANOUT_FLAGS` entry and the preflight loop landed in the step below. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts tests/unit/executor-config.vitest.ts && npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` printed `Test Files  2 passed (2)`, `Tests  387 passed (387)` and a clean `tsc --noEmit` with exit 0, and `fanout-run.vitest.ts` keeps the parsed config's `allowSandboxWidening` for a lineage that sets it while defaulting it to false for the lineage that omits it.
  Done 2026-12-13 for the flag and the preflight: `'sandboxWidening'` sits in `FANOUT_FLAGS` (line 36, list at line 32), `normalizeSandboxWideningPolicy` (line 679) defaults an absent flag to `allow` and refuses an empty or unknown value, and `main` reads it at line 5547. The single preflight loop starts at line 5789, after `buildLineageDispatch` (line 5733) and before the `--preview` branch (line 5836) and `fs.mkdirSync(lineagesDir)` (line 5989), so a refused run writes nothing. Under `refuse` it throws `inputError` through `sandboxWideningRefusal` for a lineage whose policy is not `allowSandboxWidening: true`, taking the static refusal first and a built `effectiveConfig` for every kind but Vibe, which is decided from its kind and requested mode and never built. The same loop refuses an out-of-filter `envGrant` key under either policy. `buildLineageDispatch` records `sandboxWideningAllowed: true` in the effective config of a lineage that allows its own widening. Verify: `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  274 passed (274)` with exit 0; the new `sandbox widening policy` block refuses a cli-pi `workspace-write` lineage under refuse with an empty artifact directory, runs it under `allow` and with no flag, passes and records the allowance for an `allowSandboxWidening: true` lineage, shows the refusal under `--preview`, and refuses an empty or unknown mode as a usage error. `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0.
- [x] T018 Add the optional `--sandbox-widening` flag to the single-iteration runner and refuse as a usage error before any receipt (`RT/scripts/dispatch-iteration.cjs`). Verify: `VT tests/unit/dispatch-iteration.vitest.ts` prints `0 failed` with the devin workspace-write refusal case.
  Done 2026-12-13: `sandbox-widening` sits beside `sandbox-mode` in `FLAG_NAMES`, `sandboxWideningFlag` defaults it to allow and refuses an empty or unknown value, and `refuseWidenedSandbox` reads the built `effectiveConfig` and throws `UsageError` after each of the six builds and before any receipt. Verify: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/dispatch-iteration.vitest.ts` printed `Test Files  1 passed (1)` and `Tests  60 passed | 5 skipped (65)`, with the devin workspace-write refusal exiting 64, naming `cli-devin` and `workspace-write`, and writing no receipt directory; the same dispatch without the flag and under `allow` exits 0 with its INTENT/COMPLETION pair; a devin read-only dispatch under refuse still runs; and the empty value is a usage error. The `cli-opencode` review path is not guarded because its builder reports no `sandboxWidenedFrom`, so nothing there can be refused. T015's pending `question: 'deny'` updates to the two `toEqual` inline-config expectations in the same test file are applied.

### WP5: Conformance probe (REQ-001, R19)

- [x] T019 Create the probe with its pure judge, its probe-root guard under the home cache and its report writer, refusing `danger-full-access` and any root it did not create. A built command that `sandboxWideningRefusal` refuses is not run, and its row reads `skipped` with reason `widened` (`RT/scripts/sandbox-conformance.cjs`). Verify: `node --check RT/scripts/sandbox-conformance.cjs` exits 0.
  Done 2026-12-13: `node --check .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs` exits 0. The probe reads the kind list, binary names and permission mapping from `executor-config.ts`, walks PATH itself so no shell sees a kind name, creates its root with `mkdtempSync` under `~/.cache/skilled-sandbox-probe`, and writes one row per kind and mode. A stub-binary run of `--kinds cli-devin` printed `Test Files`-free output with `read-only: inconclusive (sentinel-missing)` and `workspace-write: skipped (widened)`, exited 0 and left no root behind; a stub that wrote `probe-write.txt` printed `read-only: mismatch (workspace-write-in-read-only)`, wrote the report and exited 1.
- [x] T020 Test the judge and the guard without spawning a CLI (`RT/tests/unit/sandbox-conformance-judge.vitest.ts`). Verify: `VT tests/unit/sandbox-conformance-judge.vitest.ts` prints `0 failed` with mismatch, conforms, inconclusive, widened-skip and cleanup-refusal cases.
  Done 2026-12-13: `node --check .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs && .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/sandbox-conformance-judge.vitest.ts` exited 0 and printed `Test Files  1 passed (1)` and `Tests  15 passed (15)`. The 15 cases cover the escape write and the read-only workspace write as `mismatch`, a workspace-write claim that wrote nothing as `mismatch`, a missing sentinel as `inconclusive` under both claims and an escape write with no sentinel as `mismatch`, both conforms paths, `skipped` with reason `widened` from the real `sandboxWideningRefusal('cli-devin', 'workspace-write')` beside the allowed codex case, the `danger-full-access` refusal, and the cleanup guard over a sibling root, a directory below the root and an empty recorded root. No case spawns a CLI.
- [x] T021 Add the opt-in live test, skipped unless `DEEP_LOOP_SANDBOX_PROBE=1` (`RT/tests/integration/sandbox-conformance.vitest.ts`). Verify: `VT tests/integration/sandbox-conformance.vitest.ts` reports it skipped without the variable.
  Done 2026-12-13: `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/integration/sandbox-conformance.vitest.ts` exited 0 and printed `Test Files  1 skipped (1)` and `Tests  1 skipped (1)` without the variable; with `DEEP_LOOP_SANDBOX_PROBE=1` and a stub `codex` first on PATH the same command printed `Test Files  1 passed (1)` and `Tests  1 passed (1)`, having asserted two rows (`read-only`, `workspace-write`), an allowed verdict on each, the probe's exit code against its own mismatch count and the announced probe root gone afterward.

### WP6: Protocol doc (REQ-006)

- [x] T022 Document the question deny per kind, the strict widening mode and the probe beside the sandbox lines (`.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md`). Verify: `for t in sandbox-widening sandbox-conformance disallowedTools 'prevents nothing'; do rg -q "$t" .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md || echo "missing $t"; done` prints nothing.
  Done 2026-12-13: the verify loop printed nothing and exited 0. One paragraph after the sandbox bullet names `questionSurface` per kind (`--disallowedTools AskUserQuestion`, the OpenCode `question` deny under `workspace-write`, native headless Vibe, pi with no surface, `none` elsewhere), `--sandbox-widening <allow|refuse>` with its `allow` default and the per-lineage `allowSandboxWidening: true` allowance, and the probe's `conforms`, `mismatch`, `inconclusive` and `skipped` verdicts, closing on `it measures a claim and prevents nothing`. `python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py` on the doc reports `dqi.total` 80.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T022a Regenerate the review contract after T022 (.skilled/commands/deep/assets/compiled/deep-review.contract.markdown). Verify: node RT/scripts/compile-command-contracts.cjs --command deep/review --write prints the path and node RT/scripts/check-contract-drift.cjs prints OK.
  Done 2026-12-13: `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/review --write` printed `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2`, exit 0. The compiled diff is the one `loop-protocol.md` digest line, and the three unit suites that read the protocol (`executor-branch-contract`, `executor-adapter-capabilities`, `review-depth-mode-golden`) passed with `Test Files  3 passed (3)` and `Tests  72 passed (72)`.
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
