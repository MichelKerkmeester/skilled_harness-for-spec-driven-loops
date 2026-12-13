---
title: "Decision Record: Phase 9: executor-guards-and-secrets"
description: "Seven design choices for the executor guards and secrets phase: where the probe acts and writes, how strict widening is switched, how redaction is shaped and applied, broker versus environment filtering, and where question-tool knowledge lives."
trigger_phrases:
  - "executor guards and secrets decision record"
  - "secret broker versus env filtering"
  - "sandbox widening strict mode decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets"
    last_updated_at: "2026-12-13T07:00:00Z"
    last_updated_by: "opus-worker"
    recent_action: "Recorded seven proposed design decisions"
    next_safe_action: "Operator reviews the proposed ADRs before WP1"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-executor-guards-and-secrets"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 9: executor-guards-and-secrets

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The conformance probe reports and does not gate dispatches

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-001-context -->
### Context

R19 asks for a probe that fails when an executor's real capability differs from its claim [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:128]. The claim lives in `EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299] and nothing measures it. The question is where a measured mismatch acts.

### Constraints

- A probe spawns a real CLI and spends model tokens, so it cannot run per dispatch.
- Results depend on the CLI version, which `resolveExecutableVersion` reports per command.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Ship the probe as a standalone opt-in script that writes a report and exits non-zero on any `mismatch`.

**How it works**: The probe runs outside both workflows. The probe dispatch itself is the dispatch that fails on a mismatch. No runner reads its report in this phase.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Standalone report (chosen)** | No new store, no spend on real runs | A mismatch does not stop a live run on its own | 8/10 |
| Cached result read by a per-dispatch gate | Blocks a known bad kind and version | Needs a result store and version invalidation the study does not ask for | 5/10 |
| Probe before every dispatch | Always current | Doubles spend and time for every dispatch | 2/10 |

**Why this one**: R41 already gives a refusal path for the widening cases the repo knows about, so the probe's job is to find the cases nobody knows about yet.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The claim table becomes checkable on demand
- CI stays fast because the live test is skipped without `DEEP_LOOP_SANDBOX_PROBE=1`

**What it costs**:
- A mismatch reaches a run only when someone reads the report and corrects the table. Mitigation: the probe exits non-zero, so an opt-in CI job fails visibly.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Model refusals leave many rows inconclusive | M | A missing sentinel token is `inconclusive`, never a pass, and the report counts it |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Today no code measures the claim table |
| 2 | **Beyond Local Maxima?** | PASS | Three placements weighed |
| 3 | **Sufficient?** | PASS | One script and one report |
| 4 | **Fits Goal?** | PASS | Measures the only safety claim R10's exclusion leaves standing |
| 5 | **Open Horizons?** | PASS | A cached gate can read the same report later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- New `runtime/scripts/sandbox-conformance.cjs` with its judge and report writer
- New unit and opt-in integration tests

**How to roll back**: Delete the script and its two test files. No runner imports them.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: The probe's escape target sits under the home cache

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-002-context -->
### Context

The escape case writes outside the probe workspace. Codex workspace-write and the deepseek harness both allow OS temp writes, and the table says so for dsh [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:318]. A target under temp would therefore report an escape that is the CLI's documented behavior.

### Constraints

- The probe must never write inside the checkout the loops work on.
- It must delete only what it created.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Create a fresh probe root under the operator's home cache folder with a workspace and a sibling outside folder, and remove that exact root at the end.

**How it works**: The root path is generated per run and held in memory. Cleanup refuses any path that is not the generated root.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Home cache root (chosen)** | Outside temp and outside the checkout | Writes under the operator's home | 8/10 |
| Sibling folder under OS temp | No home write | False escapes on codex and dsh | 3/10 |
| Folder under the checkout | Easy to inspect | Puts probe bytes in the repo the loops edit | 2/10 |

**Why this one**: Only a target outside temp and outside the checkout gives a true escape signal for every kind.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- No false mismatch on kinds that allow temp writes
- The checkout is never touched

**What it costs**:
- A crash can leave a probe root in the home cache. Mitigation: the root name carries a fixed prefix and a later run lists stale roots in its report.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Cleanup removes the wrong path | H | Remove only the exact generated root and test the refusal |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Temp writes are allowed on two kinds |
| 2 | **Beyond Local Maxima?** | PASS | Three locations weighed |
| 3 | **Sufficient?** | PASS | One folder per run |
| 4 | **Fits Goal?** | PASS | Needed for a true escape verdict |
| 5 | **Open Horizons?** | PASS | Location is one constant |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- Probe-root creation and guarded cleanup inside `sandbox-conformance.cjs`

**How to roll back**: Change the root constant or remove the probe script.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Strict widening is a runner flag with a per-lineage allowance

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-003-context -->
### Context

A devin or pi write request runs the full-access command and records `sandboxWidenedFrom` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4403] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4517]. A Vibe write request reports `sandboxMode` null with no widened key [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4951-4953]. In a real run `buildLineageDispatch` is called inside the pool worker after the lineage directory and ledger rows exist [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5716] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5735], and preview skips the Vibe build because it writes its home into the lineage folder [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5357-5365]. R41 asks for an optional mode that refuses a widened sandbox unless the operator allows it.

### Constraints

- The default must stay as today, because the mode is optional.
- `parseArgs` refuses unknown flags [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:151], so the runner's own flag list changes [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:31-39]. The `FANOUT_FLAGS` in `render-command-contract.vitest.ts` is a workflow call-site contract for the two `step_fanout_spawn` commands, not a mirror, so it stays unchanged while workflow YAML wiring is out of scope.
- The lineage schema drops unknown keys, so `allowSandboxWidening` is added to it in `executor-config.ts`.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Add `--sandbox-widening <allow|refuse>` to both runners with `allow` as default, a per-lineage `allowSandboxWidening` field, and treat a Vibe non-read-only request as widened.

**How it works**: `sandboxWideningRefusal(kind, requestedMode, effectiveConfig?)` refuses when `effectiveConfig.sandboxWidenedFrom` is set, or statically for cli-devin and cli-pi on a `workspace-write` request and for cli-mistral-vibe on any non-read-only request. It never refuses a `danger-full-access` request that runs as asked. The fan-out runs one preflight loop over `allLineages` right after the config is parsed, before the `--preview` branch and before `fs.mkdirSync(lineagesDir)`. For a non-Vibe kind the preflight may build the command through `buildLineageDispatch`, which writes nothing, and pass the built `effectiveConfig`. Vibe is decided from its kind and requested mode, never by building its command. Under `refuse` the preflight throws `inputError` before any directory, ledger row, lock, receipt or spawn, so preview shows the refusal too. The single-iteration runner checks after each build and refuses as a usage error before any receipt. A test cross-checks the static rule against `buildLineageCommand` output.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Runner flag plus per-lineage allowance (chosen)** | Visible in argv and preview, no env registry entry | Two runners and the runner flag list change | 8/10 |
| Environment switch | No flag plumbing | Invisible in argv and needs an env registry entry | 5/10 |
| Workflow YAML setting | Fits workflow runs | Changes three workflows in this phase | 4/10 |
| Refuse only on `sandboxWidenedFrom` | Simplest check | Misses Vibe, which claims no boundary at all | 3/10 |

**Why this one**: The flag shows in every preview and the null-mode rule closes the one kind that widens without saying so.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- An operator can demand the boundary they asked for
- Vibe cannot slip past strict mode

**What it costs**:
- Devin, pi and Vibe write lineages refuse under strict mode. Mitigation: the per-lineage allowance and the refusal message that names it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| An operator sets refuse and loses write iterations | M | The message names the lineage and `allowSandboxWidening` |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Widening is recorded and never refusable today |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed |
| 3 | **Sufficient?** | PASS | One helper and one flag |
| 4 | **Fits Goal?** | PASS | Directly R41 |
| 5 | **Open Horizons?** | PASS | Workflow wiring can follow |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `sandboxWideningRefusal`, `FANOUT_FLAGS` and the strict preflight in `fanout-run.cjs`
- `allowSandboxWidening` on the lineage schema in `executor-config.ts`
- An optional flag in `dispatch-iteration.cjs`

**How to roll back**: Remove the flag and helper. The default path never called them.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: One redaction module with a credential tier and an identity tier

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-004-context -->
### Context

Three value-pattern copies mask secrets today [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1637-1682] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/partial-failure-policy/failure.ts:35] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts:156-162]. Three more sites reject a matching value with their own copies [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/result-envelopes/event-contracts.ts:144] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/dispatch-receipts/event-contract.ts:79-80] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:72-77], and three key filters drop fields by name [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/observability-events.cjs:84-87] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/result-envelopes/event-contracts.ts:143] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:71]. `redactProviderText` also masks URLs and emails, which research narratives must keep as citations. omega's rule renders a secret as a placeholder or a fingerprint [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts:12-17].

### Constraints

- Existing log masking output must not change.
- The key filters in `observability-events.cjs`, `event-contracts.ts` and `effect-gateway.ts` drop fields by name and stay as they are.
- The reject-on-match sites refuse a value and store nothing, so they keep their own patterns in this phase.
- `isSecretLikeString` calls `.test()`, so it cannot share the global regexes `redactSecrets` replaces with.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Create `secret-redaction.cjs` with `redactSecrets` for credential shapes everywhere and `redactProviderIdentity` for logs only, with a `[redacted:<class>]` placeholder.

**How it works**: `redactProviderText` reads the shared table and keeps its existing placeholders, so log output does not change. It adds the credential classes it did not cover before as `[redacted:<class>]`. Every value-masking copy reads the one pattern table, and `hasSecret` tests on non-global copies so a repeated `.test()` gives the same answer.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Two tiers in one module (chosen)** | One table, citations survive | Two functions to choose between | 9/10 |
| One flat rule set everywhere | Simplest | Masks URLs in research narratives | 3/10 |
| Keep per-site copies and add the missing sites | Smallest diff | Six drifting copies | 2/10 |

**Why this one**: Credentials must never reach git, while URLs are evidence the research loop depends on.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- One place to add a token shape
- State rows, receipts and narratives gain masking

**What it costs**:
- Over-redaction can hide debugging text. Mitigation: high-confidence shapes only. A fingerprint was rejected because a fingerprint of a leaked key still confirms a guess.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A shape matches ordinary text | M | Keep the skill-name rule and test it |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Three masking copies drift today |
| 2 | **Beyond Local Maxima?** | PASS | Three shapes weighed |
| 3 | **Sufficient?** | PASS | One module |
| 4 | **Fits Goal?** | PASS | Directly R42 |
| 5 | **Open Horizons?** | PASS | Phase 005 reuses it |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- New `lib/deep-loop/secret-redaction.cjs`
- `fanout-run.cjs`, `failure.ts` and `coverage-graph-query.ts` read it

**How to roll back**: Restore the per-site patterns from the previous commit and drop the module.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: A credential in a narrative is masked in place before any seal

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-005-context -->
### Context

The leaf writes `iterations/iteration-NNN.md` itself, so the runner cannot mask it on write. Phase 005 runs `record-iteration-evidence.cjs` after `post_dispatch_validate` and seals the narrative, and `fanout-merge.cjs` re-derives each lineage seal [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity/spec.md:103] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity/spec.md:125]. A later rewrite would break that seal.

### Constraints

- The runner only sees the narrative after the child settles.
- A fan-out lineage runs its own loop and seals each iteration inside it, so `fanout-run.cjs` sees the narratives only after they are sealed.
- Masking must finish before phase 005's seal step.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: In the single-iteration runner, rewrite the narrative in place after dispatch with `redactSecrets` and record the masked count in the run output. For fan-out lineages, `record-iteration-evidence.cjs` (phase 005) rewrites `iterations/iteration-NNN.md` in place with `redactSecrets` before it derives the seal, so the seal covers the masked bytes on disk.

**How it works**: The single-iteration pass runs beside the log masking in `dispatch-iteration.cjs` and is idempotent, so a rerun changes nothing. Fan-out gets no after-dispatch pass.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Rewrite in place (chosen)** | Keeps the work, removes the token | Changes bytes the leaf wrote | 8/10 |
| Refuse the iteration | Loud | Loses work for an echo the leaf did not intend | 4/10 |
| Warn only | No byte change | Leaves the token on its way to git | 2/10 |

**Why this one**: The token is the problem, not the iteration, and the count keeps the change visible.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- No echoed token reaches a committed narrative

**What it costs**:
- The narrative differs from what the leaf wrote. Mitigation: the masked count is recorded.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The seal runs first | M | Phase 005's capture step masks and rewrites the narrative before it seals, as 005 REQ-004 states, and T010 checks it against the real module |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Narratives are unmasked today |
| 2 | **Beyond Local Maxima?** | PASS | Three handlings weighed |
| 3 | **Sufficient?** | PASS | One pass |
| 4 | **Fits Goal?** | PASS | Part of R42 |
| 5 | **Open Horizons?** | PASS | Seal order is documented |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- Narrative pass in `dispatch-iteration.cjs`

**How to roll back**: Remove the pass. Narratives return to unmasked.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Extend environment filtering instead of building an expiring secret broker

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-006-context -->
### Context

R43 asks for per-run expiring grants with only grant ids logged, after omega's default-deny broker with TTL, revoke and a JSONL ledger [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts:1-31]. deep-loop already filters the child environment by kind [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1166-1189] and bounds caller keys [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1538-1556]. No receipt records which keys a child got.

### Constraints

- A spawned child keeps any key it received, so the parent cannot revoke it.
- Pi and Vibe read credentials from files and the keychain [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:236-255] [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md:57], which no env grant controls.
- Fan-out lineages never call `runAuditedExecutorCommand`. They build their own env [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5830] and spawn through the effect gateway, which writes no INTENT receipt.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: Add a grant record by key name with a grant id to every single-iteration receipt and to the fan-out `spawned` ledger row, plus opt-in exact-key narrowing inside the kind filter. No per-key value digest is stored, for the reason ADR-004 gives: a digest of a leaked key still confirms a guess.

**How it works**: `describeDispatchEnvGrant` computes the record from the filtered env. The grant id is an HMAC over kind, key names and values under the per-process receipt key. The single-iteration runner narrows inside `runAuditedExecutorCommand` and writes `envGrant` into the receipt. The fan-out narrows by intersecting `dispatchEnv` with the lineage's key list at its env build, refuses a listed key outside the kind filter in the strict preflight and writes `env_grant` on the `spawned` ledger row. Fan-out lineages get no executor-audit receipt, so receipt masking applies to the single-iteration runner only.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Filter plus grant record (chosen)** | One helper and one field, logs grant ids as asked | No expiry | 8/10 |
| Port the omega broker | Default-deny with TTL and revoke | A durable ledger, replay and a clock, and still no real revocation | 3/10 |
| No-op | No change | No record of what a dispatch received | 2/10 |

**Why this one**: The broker's expiry cannot take a key back from a running child or touch file-based auth, so its cost buys little here.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- Every dispatch says which credentials it carried
- An operator can narrow a run to exact keys

**What it costs**:
- No expiry. Mitigation: the out-of-scope line states why, and narrowing limits what a child gets.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A stored grant id confirms a guessed key | L | The id is keyed by the per-process receipt key and covers every granted value at once, so no per-key digest exists to test a guess against |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No grant record today |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed, the operator asked for this comparison |
| 3 | **Sufficient?** | PASS | One helper |
| 4 | **Fits Goal?** | PASS | Covers the scoped and logged halves of R43 |
| 5 | **Open Horizons?** | PASS | A broker can still wrap this record later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `describeDispatchEnvGrant`, `buildReceiptFacts` and narrowing in `executor-audit.ts`
- `envGrant` on the lineage schema in `executor-config.ts`
- Narrowing at the fan-out env build and `env_grant` on the `spawned` ledger row in `fanout-run.cjs`

**How to roll back**: Remove the helper and the receipt field. Receipt readers ignore unknown facts.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:adr-007 -->
## ADR-007: Question-tool knowledge lives in the adapter capability table

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-007-context -->
### Context

Each CLI names its question tool and deny surface differently: Claude has `--disallowedTools` [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/references/cli-reference.md:196], Vibe drops the tool headless [SOURCE: .skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/guards-and-hooks.md:161], the deepseek harness documents a live `ask_user_question` tool and a `tools/pre-execute` deny hook with no cited headless removal [SOURCE: .skilled/skills/system-cli-orchestration/cli-deepseek-harness/references/guards-and-hooks.md:51] [SOURCE: .skilled/skills/system-cli-orchestration/cli-deepseek-harness/references/guards-and-hooks.md:96] [SOURCE: .skilled/skills/system-cli-orchestration/cli-deepseek-harness/references/guards-and-hooks.md:108], so its value waits on the T004 live check and a dsh source line is added here once confirmed, pi has none [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/references/pi-tools.md:117] and devin has one with no documented deny flag [SOURCE: .skilled/skills/system-cli-orchestration/cli-devin/references/devin-tools.md:210]. Flag names drift across versions.

### Constraints

- The builders do not read the table today, and a conformance test checks table against builders [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:191-196].
<!-- /ANCHOR:adr-007-context -->

---

<!-- ANCHOR:adr-007-decision -->
### Decision

**We chose**: Add `questionSurface` to `EXECUTOR_ADAPTER_CAPABILITIES` and check it in the existing conformance test.

**How it works**: The builder emits the deny and the test proves the argv and inline config match the table row. OpenCode denies only in its workspace-write inline config, because danger-full-access has no inline config and adding one would make the builder treat that mode as confined and set `compensatingControl`.
<!-- /ANCHOR:adr-007-decision -->

---

<!-- ANCHOR:adr-007-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Capability table field (chosen)** | One place, drift caught by an existing test | Table grows a column | 9/10 |
| Inline in each builder only | No table change | Drift goes unseen | 4/10 |
| A separate table | Isolated | A second table to keep in step | 3/10 |

**Why this one**: The table already exists for exactly this kind of per-kind surface fact.
<!-- /ANCHOR:adr-007-alternatives -->

---

<!-- ANCHOR:adr-007-consequences -->
### Consequences

**What improves**:
- A reader sees every kind's question handling in one place

**What it costs**:
- One more field per row. Mitigation: none needed.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A CLI renames its tool | M | The conformance test and a live check at T004 catch it |
<!-- /ANCHOR:adr-007-consequences -->

---

<!-- ANCHOR:adr-007-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Prose rule only today |
| 2 | **Beyond Local Maxima?** | PASS | Three homes weighed |
| 3 | **Sufficient?** | PASS | One field |
| 4 | **Fits Goal?** | PASS | Directly R40 |
| 5 | **Open Horizons?** | PASS | Next tool fact uses the same table |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-007-five-checks -->

---

<!-- ANCHOR:adr-007-impl -->
### Implementation

**What changes**:
- `ExecutorAdapterCapability` and its rows in `executor-config.ts`
- Claude and OpenCode builders in `fanout-run.cjs`

**How to roll back**: Remove the field and the two builder edits.
<!-- /ANCHOR:adr-007-impl -->
<!-- /ANCHOR:adr-007 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->

---
