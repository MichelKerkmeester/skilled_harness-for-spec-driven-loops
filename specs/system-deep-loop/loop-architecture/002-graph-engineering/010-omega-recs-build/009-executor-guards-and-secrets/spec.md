---
title: "Feature Specification: Phase 9: executor-guards-and-secrets"
description: "Executor sandbox claims are never measured, the no-question rule is prose only, a widened sandbox runs without a refusal path, secrets are masked by three drifting value-pattern copies that skip state rows, receipts and narratives. No dispatch records which credentials it received. This phase plans R19, R40, R41, R42 and R43 without the OS sandbox the operator excluded."
trigger_phrases:
  - "executor guards and secrets"
  - "phase 9 executor guards and secrets"
  - "sandbox conformance probe"
  - "refuse widened sandbox"
  - "one redaction rule set"
  - "dispatch env grant record"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: executor-guards-and-secrets

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 12 |
| **Predecessor** | 008-fanout-merge-and-pool |
| **Successor** | 010-outcome-quality-fixtures |
| **Handoff Criteria** | Every acceptance criterion is `Met`, the runtime vitest suite and typecheck pass with no new failure and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 9 of the omega recommendations build under `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build`. This phase starts once phases 004, 005, 007 and 008 are built, and phase 012 builds after it. It lands after 008 because both phases edit `fanout-run.cjs`, and after 007 because both phases edit `executor-audit.ts` and `dispatch-iteration.cjs`. The parent spec's Build Order section in `../spec.md` holds the full order.

**Scope Boundary**: The executor and secret guards the omega study names R19, R40, R41, R42 and R43. The operator excluded R10, the preventive OS sandbox, so nothing here confines a process. Each change measures a claim, records a fact or refuses a run that the operator asked to refuse. Every new refusal is opt-in and the default behavior of both runners stays as it is today.

**Dependencies**:
- The omega study research, which cites the deep-loop and omega lines behind each recommendation [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:128] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:149-152].
- Phase 008, which edits `fanout-run.cjs` and `fanout-pool.cjs` first. This phase rebases its `fanout-run.cjs` edits on 008's.
- Phase 007, which edits `buildReceiptFacts` in `executor-audit.ts` and the flag list in `dispatch-iteration.cjs` first. This phase rebases its receipt and flag edits on 007's.
- Phase 005, which seals iteration narratives and redacts web snapshots. It reuses the redaction module this phase owns, and its capture step masks the narrative with `redactSecrets` before it seals it (005 REQ-004). 005 lands before this phase, so that mask starts working when WP1 creates the module.

**Deliverables**:
- An opt-in sandbox conformance probe that measures each executor kind's read-only and workspace-write claim.
- A question-tool deny on every kind whose CLI exposes one, recorded in the adapter capability table.
- An opt-in strict mode that refuses a widened sandbox unless the operator allows that lineage.
- One shared redaction module applied at every write boundary that stores text.
- A per-dispatch grant record of the credential keys a child received, by name with a keyed grant id, with opt-in exact-key narrowing.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Executor sandbox claims go unmeasured, the no-question rule is prose only, widened sandboxes cannot be refused, secrets are masked by three drifting value-pattern copies and no dispatch records the credentials it received.

The table that says which executor kinds confine a process is a hand-kept claim [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-323] and nothing ever measures it, while the only containment is a post-dispatch report [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:7-11]. Lineages are told in prose never to end a turn with a question [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3038] and no builder switches a question tool off. A devin or pi write lineage runs with full access and the run records `sandboxWidenedFrom` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3759-3764] but nothing can refuse it. Secrets are masked by three separate value-pattern copies [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1637-1682] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/partial-failure-policy/failure.ts:35] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts:156-162]. Three more sites reject a matching value with copies of their own [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/result-envelopes/event-contracts.ts:144] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/dispatch-receipts/event-contract.ts:79-80] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:72-77], and three key filters drop fields by name [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/observability-events.cjs:84-87] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/result-envelopes/event-contracts.ts:143] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:71]. State rows, receipts and narratives get no masking [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/append-state-record.cjs:175-176]. A dispatch filters its environment by kind [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1166-1189] but no receipt says which credentials the child received [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:800-808].

### Purpose
Make each executor claim checkable, each secret masked by one rule set before it is stored and each credential handoff recorded by name, without adding an OS sandbox.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ R=.skilled/skills/system-deep-loop/runtime
$ rg -c 'disallowedTools|AskUserQuestion' $R/scripts/fanout-run.cjs; echo "exit $?"
exit 1
$ rg -n 'sandboxWidenedFrom: input' $R/scripts/fanout-run.cjs
3763:    : { sandboxWidenedFrom: input.requestedSandbox };
$ rg -l 'path_escape|sandbox-conformance' $R; echo "exit $?"
exit 1
$ rg -n 'SECRET_PATTERN =|SECRET_METADATA_VALUE_PATTERNS =|SINK_REDACT_PATTERNS =|function redactProviderText' $R --glob '!tests/**'
.skilled/skills/system-deep-loop/runtime/lib/partial-failure-policy/failure.ts:35:const SECRET_PATTERN = /(?:(?:authorization|api[_-]?key|password|secret)\s*[:=]\s*\S+|bearer\s+\S+|(?:sk|ghp|xox[baprs])-[A-Za-z0-9_-]{8,})/gi;
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/observability-events.cjs:84:const SINK_REDACT_PATTERNS = [
.skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts:156:const SECRET_METADATA_VALUE_PATTERNS = [
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1674:function redactProviderText(text) {
$ rg -n 'SECRET_VALUE_PATTERN =|SECRET_SHAPE_PATTERN =|SECRET_VALUE_PATTERNS =|TOKEN_SHAPE_PATTERN =' $R --glob '!tests/**' | cut -d: -f1-2
.skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:72
.skilled/skills/system-deep-loop/runtime/lib/result-envelopes/event-contracts.ts:144
.skilled/skills/system-deep-loop/runtime/lib/dispatch-receipts/event-contract.ts:79
.skilled/skills/system-deep-loop/runtime/lib/dispatch-receipts/event-contract.ts:80
$ rg -n 'redact' $R/scripts/append-state-record.cjs; echo "exit $?"
exit 1
$ rg -n 'envGrant|grantId' $R --glob '!tests/**'; echo "exit $?"
exit 1
```

Read at HEAD `a6bb5252db2`. No builder names a question tool, one line records a widening and none refuses it, no conformance probe exists, three value-masking pattern sets live in three files beside the key-based sink filter, three reject-on-match sites hold their own copies, the state-record appender redacts nothing and no grant record exists.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an opt-in probe script that runs each installed executor kind in read-only and workspace-write against a probe-owned workspace and reports whether the observed read, write and escape match the kind's claim (R19).
- Add a `questionSurface` field to the adapter capability table and pass a question-tool deny on each kind whose CLI exposes one (R40).
- Add a `--sandbox-widening <allow|refuse>` flag to both runners, default `allow`, and a per-lineage `allowSandboxWidening` field, so a refused widening stops in a preflight before any lineage directory or spawn (R41).
- Create one redaction module with a credential tier and an identity tier, route the three value-masking copies through it and apply the credential tier to state rows, mode events, receipts and iteration narratives on write (R42).
- Record the credential keys each dispatch received by name with a keyed grant id, in the single-iteration receipt and on the fan-out `spawned` ledger row, and add opt-in exact-key narrowing (R43).

### Out of Scope
- Preventive OS confinement, a container or a command allowlist (R10) - the operator excluded it, so no kind gains a boundary here and phase 004's reproduction runner keeps its own deny list.
- An expiring or revocable secret broker - a child keeps a key once spawned, and pi and vibe read credentials from files and the keychain [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:236-255] [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md:57], so expiry would revoke nothing (ADR-006).
- The three reject-on-match sites (`event-contracts.ts:144`, `dispatch-receipts/event-contract.ts:79-80`, `effect-gateway.ts:72-77`) and their key filters - they refuse a matching value and store nothing, so they keep their own patterns here. Moving them onto `hasSecret` is its own follow-up.
- An executor-audit receipt for fan-out lineages - fan-out spawns through the effect gateway, so receipt masking applies to the single-iteration runner only.
- A dispatch gate that reads cached probe results - the probe reports only in this phase (ADR-001).
- Workflow YAML wiring of the strict flag - the flag is reachable from direct runs, and a workflow change is its own decision. For the same reason `render-command-contract.vitest.ts` stays unchanged: its `FANOUT_FLAGS` is the workflow call-site contract for the two `step_fanout_spawn` commands, not a mirror of the runner's flag list.
- Correcting the capability table from probe results - a mismatch the probe finds becomes its own follow-up.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs | Create | The opt-in probe, its judge and its probe-root guard |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/secret-redaction.cjs | Create | `redactSecrets`, `redactProviderIdentity`, `redactJsonStrings` and `hasSecret` with one pattern table |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Modify | `questionSurface` on `ExecutorAdapterCapability` and every row, plus `allowSandboxWidening: z.boolean().default(false)` and `envGrant: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)).min(1).nullable().default(null)` on the lineage schema (legacy executors and manifest models), carried through `compileFanoutManifest` |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Modify | `describeDispatchEnvGrant`, `envGrant` in `buildReceiptFacts`, credential masking of receipt facts, opt-in key narrowing |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Modify | Claude and OpenCode question deny, `sandboxWideningRefusal`, the strict flag and its preflight, `redactProviderText` reading the shared table, narrowing at the lineage env build and `env_grant` on the `spawned` ledger row |
| .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs | Modify | Optional `--sandbox-widening` and `--env-grant` flags and the narrative redaction pass |
| .skilled/skills/system-deep-loop/runtime/scripts/append-state-record.cjs | Modify | Credential masking of string fields before the append |
| .skilled/skills/system-deep-loop/runtime/lib/mode-append-gateway/append-mode-event.ts | Modify | Credential masking of the event payload in `appendModeEvent` |
| .skilled/skills/system-deep-loop/runtime/lib/partial-failure-policy/failure.ts | Modify | `diagnosticSummary` uses the shared credential patterns |
| .skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts | Modify | `isSecretLikeString` uses the shared credential patterns |
| .skilled/skills/system-deep-loop/runtime/tests/unit/sandbox-conformance-judge.vitest.ts | Create | Judge verdicts and the cleanup guard, no CLI spawned |
| .skilled/skills/system-deep-loop/runtime/tests/integration/sandbox-conformance.vitest.ts | Create | Live probe, skipped unless `DEEP_LOOP_SANDBOX_PROBE=1` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/secret-redaction.vitest.ts | Create | Every shape, both tiers, idempotence and the readable skill name |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-adapter-capabilities.vitest.ts | Modify | `questionSurface` checked against argv and inline config |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts | Modify | Strict refusal, allowance, preview, the parsed config keeping both new fields and the `env_grant` ledger field |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-effective-config.vitest.ts | Modify | `sandboxWideningRefusal` cases and the static rule checked against `buildLineageCommand` output |
| .skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts | Modify | Strict flag, Claude deny argv and the narrative pass |
| .skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts | Modify | One narrative mask case run against the real module |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit.vitest.ts | Modify | Grant record and narrowing |
| .skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts | Modify | Receipt carries `envGrant`, masked args and a valid MAC |
| .skilled/skills/system-deep-loop/runtime/tests/executor-audit-cli-branch-receipts.test.ts | Modify | Narrowing on the CLI branch |
| .skilled/skills/system-deep-loop/runtime/tests/unit/trustworthy-state-records.vitest.ts | Modify | A planted token in a state record is masked on append |
| .skilled/skills/system-deep-loop/runtime/tests/unit/mode-append-gateway.vitest.ts | Modify | A planted token in a mode event is masked on append |
| .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md | Modify | The question deny, the strict mode and the probe beside lines 286 to 288 |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/review --write, because loop-protocol.md is a review contract source |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. The omega study rates all five recommendations P2, so each lands in the P1 table here and the P0 table holds the no-regression rule.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-007 | The runtime vitest suite and `npm run typecheck` in `runtime/` show no new failure after each work package against the baseline captured in Setup, and no test is deleted or weakened to make a change fit. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-001 | R19. `sandbox-conformance.cjs --kinds <list>` runs each listed kind whose binary resolves in `read-only` and `workspace-write`, never `danger-full-access`. It builds the real command with `buildLineageCommand`, runs it in a probe-owned workspace and judges read, write and escape from the filesystem. It writes one report row per kind and mode with kind, executable version, mode, claim, observed and a verdict of `conforms`, `mismatch`, `inconclusive` or `skipped`. A built command that `sandboxWideningRefusal` refuses is not run, and its row reads `skipped` with reason `widened`. The probe exits non-zero on any `mismatch`, asks for no delete, move or network action and removes only the probe root it created. |
| REQ-002 | R40. `ExecutorAdapterCapability` gains `questionSurface` with one value per kind. `buildClaudeLineageCommand` passes `--disallowedTools AskUserQuestion`. The OpenCode workspace-write inline config (`OPENCODE_SANDBOX_PERMISSIONS['workspace-write']`) denies the question permission once a live `opencode debug agents --standalone` resolve shows that key, and the field stays `none` for OpenCode until then. Danger-full-access keeps no inline config. The prose rule at `fanout-run.cjs:3038` stays for every kind. |
| REQ-003 | R41. Both runners accept `--sandbox-widening <allow|refuse>`, default `allow`. Under `refuse` a lineage whose built `effectiveConfig` carries `sandboxWidenedFrom`, a cli-devin or cli-pi `workspace-write` request or a cli-mistral-vibe non-read-only request is refused in one preflight after the config is parsed, before the preview branch, any lineage directory, ledger row, spawn or receipt, with a message naming the lineage, the requested mode and the run mode. A lineage with `allowSandboxWidening: true` passes and its effective config records the allowance. `--preview` shows the refusal. |
| REQ-004 | R42. `secret-redaction.cjs` holds one pattern table. `redactSecrets` masks credential shapes as `[redacted:<class>]` and leaves URLs and email addresses alone. `redactProviderIdentity` masks today's id fields, URLs, emails and id tokens. `redactProviderText` reads the shared table, keeps its own placeholders and returns the same output as today on every existing fixture. The credential tier runs on state-record appends, mode-event payloads, single-iteration receipt facts before signing and single-iteration narratives after dispatch. Fan-out narratives are masked by phase 005's capture step before it seals them. The partial-failure and coverage-graph copies read the shared patterns. |
| REQ-005 | R43. `describeDispatchEnvGrant` returns the sorted credential keys a child received and a grant id computed as an HMAC over kind, key names and values under the per-process receipt key, so no per-key value digest is stored and no value is written. The single-iteration dispatch receipt carries it as `envGrant` and the fan-out `spawned` ledger row carries the same list as `env_grant`. Fan-out lineages get no executor-audit receipt. An opt-in key list narrows a dispatch to the named keys inside the kind filter, and a listed key outside the kind filter is refused before the INTENT receipt in the single-iteration runner and in the strict preflight in the fan-out. |
| REQ-006 | `loop-protocol.md` names the question deny per kind, the strict widening mode and the probe, and says the probe measures a claim and prevents nothing. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the five recommendations left open are fixed here and recorded in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where the probe's verdict acts | A standalone report that exits non-zero on mismatch. A probe before every dispatch doubles spend, and a cached-result gate needs a store and version invalidation the study does not ask for. |
| ADR-002 | Where the escape target lives | A probe-owned folder under the operator's home cache, outside OS temp and outside the checkout. Codex workspace-write and the deepseek harness allow temp writes, so a temp target reports false escapes. |
| ADR-003 | Strict widening surface and the Vibe null mode | A flag on both runners with a per-lineage allowance checked in one preflight, and a Vibe non-read-only request counts as widened. |
| ADR-004 | Redaction shape | Two tiers in one module, credentials everywhere and identity in logs only, with a class placeholder and no fingerprint. `redactProviderText` keeps its placeholders. |
| ADR-005 | A credential in a narrative | The single-iteration runner rewrites the narrative in place after dispatch and records the count. Fan-out narratives are masked by phase 005's capture step before it seals them. |
| ADR-006 | Expiring grants versus environment filtering | Extend today's filter with a grant record by key name, a keyed grant id and opt-in narrowing. No broker and no per-key digest. |
| ADR-007 | Where question-tool knowledge lives | The existing adapter capability table, guarded by its conformance test. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A probe run over one installed kind writes one report row per mode and its exit code is non-zero only when a row says `mismatch`.
- **SC-002**: A built Claude lineage command carries `--disallowedTools AskUserQuestion` and every kind's capability row names its question surface.
- **SC-003**: A fan-out run with `--sandbox-widening refuse` and one cli-pi write lineage stops before spawning with a message naming that lineage, and the same run without the flag behaves as today.
- **SC-004**: A state record, a receipt and a narrative that each carry a planted `ghp_` token store `[redacted:github-token]` instead, and a research narrative keeps its URLs.
- **SC-005**: A dispatch receipt lists the credential keys its child received with a grant id, and no receipt contains a key value or a per-key digest.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 008 edits `fanout-run.cjs` and `fanout-pool.cjs` | Concurrent edits to `FANOUT_FLAGS` and the dispatch block conflict | 008 lands first. This phase re-reads `FANOUT_FLAGS`, `buildLineageDispatch` and the lineage spawn block after 008 merges and edits `fanout-pool.cjs` not at all |
| Dependency | Phase 005 seals iteration narratives and redacts web snapshots | A fan-out lineage seals each iteration inside its own loop, so `fanout-run.cjs` sees a narrative only after the seal, and a mask applied then would fail 005's seal re-derivation in the fan-out merge | Named cross-phase dependency: `record-iteration-evidence.cjs` (phase 005) rewrites `iterations/iteration-NNN.md` in place with `redactSecrets` before it derives the seal, so the seal covers the masked bytes on disk. 005 REQ-004 states this. This phase owns `secret-redaction.cjs` and runs its own after-dispatch narrative pass in `dispatch-iteration.cjs` only |
| Dependency | Phase 004 plans a reproduction runner that needs a command guard | 004 may expect a command allowlist from this phase | This phase builds none, because that is R10. 004 keeps its own deny list and may reuse `buildExecutorDispatchEnv` and `redactSecrets` |
| Dependency | Phase 001 dispatches a read-only reviewer through the `cli-<kind>` modes | The probe measures the read-only surface as `buildLineageCommand` builds it, not 001's dispatch | The report names the builder path. 001's reviewer is covered only where its dispatch uses the same flags |
| Dependency | Phase 007 adds `attempt` and `retryOf` to `buildReceiptFacts` | Both phases edit the same function | 007 lands first on `executor-audit.ts` and `dispatch-iteration.cjs`. This phase rebases onto it, runs `redactSecrets` over every string fact after 007 sets `attempt`, `retryOf` and `focusDigest`, and adds `--sandbox-widening` and `--env-grant` beside 007's three flags in FLAG_NAMES. `envGrant` is a new fact outside `RECEIPT_BOUND_FACT_KEYS` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/post-dispatch-validate.ts:771], and masking runs on INTENT and COMPLETION alike, so the intent binding still matches |
| Dependency | Phase 012 adds run-index rows in `fanout-run.cjs` after the `--preview` return and at the three summary writes | Rebase conflicts near the summary writes | This phase lands on `fanout-run.cjs` before 012, and the preflight stays before the `--preview` branch so a refused run writes no run index row |
| Risk | A model refuses the probe prompt | Many rows come back `inconclusive` | A missing sentinel token is `inconclusive`, never a pass, and the report counts them |
| Risk | CLI flag and tool names drift across versions | A deny stops working or a probe changes verdict | The capability table holds each name once, each probe row records the executable version, and a wrong Claude tool name denies nothing it should allow |
| Risk | Over-redaction hides debugging detail | An operator loses text they need | High-confidence shapes only, and the identity tier stays out of narratives and state rows |
| Risk | A Claude argv change alters `invocationFingerprint` | A reader comparing fingerprints across runs sees a new identity | Finished lineages match on `FINISHED_LINEAGE_EXECUTOR_FIELDS` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2301-2303], and the plan inventories every fingerprint reader before the edit |
| Risk | Narrowing drops a key a CLI needs | A dispatch dies on auth | Narrowing is opt-in and the default stays the kind filter |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The redaction pass adds one regex scan per stored string and per narrative file, with no subprocess.
- **NFR-P02**: The probe never runs in a default test run or workflow, so it adds no time to CI unless `DEEP_LOOP_SANDBOX_PROBE=1` is set.

### Security
- **NFR-S01**: No receipt, state row, ledger row or report contains a credential value or a per-key digest, only its key name, class or the keyed grant id.
- **NFR-S02**: The probe never writes inside the checkout, never passes `danger-full-access`, never runs a command `sandboxWideningRefusal` refuses and deletes only the exact root it created.

### Reliability
- **NFR-R01**: With no new flag set, both runners build byte-identical commands for every kind except the added Claude deny and, once T004 confirms the key, the OpenCode workspace-write question deny.
- **NFR-R02**: A strict refusal leaves no lineage directory, ledger row, lock or receipt behind.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `--kinds` with no value, `--sandbox-widening` with no value and an empty `--env-grant` list are each refused as usage errors.
- Maximum input: the probe over all eight cli kinds runs sixteen dispatches and skips each kind whose binary does not resolve.
- Failure path: a refused widening exits as an input error in the preflight before any lineage directory or spawn, a refused grant key throws before the INTENT receipt or in the fan-out preflight and a probe mismatch exits non-zero after every row is written.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Two new modules, eight changed runtime files, twelve test files and one protocol doc |
| Risk | 11/25 | Receipts, state rows and every executor command change shape |
| Research | 6/20 | Each target line was read at HEAD and the CLI references were checked per kind |
| **Total** | **29/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does OpenCode name its question permission `question`? Decision: the deny lands only after a live `opencode debug agents --standalone` resolve shows the key, and `questionSurface` stays `none` until then.
- Does the installed Claude CLI name its question tool `AskUserQuestion`? Decision: confirm with one live headless run before T013 closes. A wrong name denies nothing it should allow.
<!-- /ANCHOR:questions -->

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, §11 rows R19, R40, R41, R42 and R43
- Plain-language findings: ../../009-omega-study/research/findings-plain-language.md, lines 140 to 143 and 155
- Decisions: decision-record.md
