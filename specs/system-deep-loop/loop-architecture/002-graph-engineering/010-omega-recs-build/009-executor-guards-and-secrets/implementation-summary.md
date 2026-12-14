---
title: "Implementation Summary"
description: "One redaction table now masks a credential before it reaches a state row, a receipt or a narrative, every dispatch records which credential keys its child received, and both runners can refuse a sandbox wider than the one asked for. A question-tool deny rides the shared builder, and an opt-in probe measures what each executor kind's sandbox claim actually does."
trigger_phrases:
  - "executor guards and secrets implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets"
    last_updated_at: "2026-12-14T08:35:00Z"
    last_updated_by: "code-closeout-worker"
    recent_action: "Closed the packet against the built tree and recorded the observed verification"
    next_safe_action: "None; every task and criterion is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "decision-record.md"
      - "scratch/handoff-notes.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-009-executor-guards-and-secrets"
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
| **Spec Folder** | 009-executor-guards-and-secrets |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A credential no longer reaches disk through the four paths that used to skip it, and a dispatch now says which credential keys it handed the child instead of leaving that to a filter you have to read. A fan-out run can refuse a sandbox wider than the mode you asked for, and an opt-in probe tells you whether an executor's confinement claim holds instead of trusting a table.

### Phase 9: executor-guards-and-secrets

`lib/deep-loop/secret-redaction.cjs` is the one pattern table now. It exports `redactSecrets` for the credential tier, `redactProviderIdentity` for the identity tier, `redactJsonStrings` for a whole JSON value and `hasSecret` for a yes-or-no read, all with a `[redacted:<class>]` placeholder and non-global copies behind `hasSecret`, so a repeated test never carries `lastIndex` over. It needs no module at all, not even a `node:` built-in. The four write boundaries that stored text unmasked now run through it: `append-state-record.cjs` masks every string field before the append, `appendModeEvent` masks the payload and rebuilds the canonical bytes and digest from the masked envelope, `buildReceiptFacts` masks string facts before the MAC is computed, and the single-iteration runner rewrites `iterations/iteration-NNN.md` in place after dispatch and prints `{"narrativeRedactions":N}` when a file changed. `redactProviderText` compiles the shared rows into its own placeholders, so a settled lineage log keeps the `<token>`, `<key>`, `<url>`, `<email>` and `<id>` forms its readers already parse while gaining the GitHub-token, AWS-key-id and PEM-key classes. `diagnosticSummary` and `isSecretLikeString` read the same table, and the two copies they replaced are gone.

`describeDispatchEnvGrant` records what a child received without recording what it is worth. It returns the sorted credential key names the kind filter admitted and a grant id that is an HMAC over the kind, the key names and their values under the per-process receipt key, so no value and no per-key digest is stored. The single-iteration receipt carries it as `envGrant`, and an opt-in `--env-grant` list narrows the child env to the named keys inside the kind filter; a listed key the filter would drop is refused with exit 64 before any INTENT receipt exists. The fan-out narrows at its own env build and writes `env_grant` on the `spawned` ledger row, and its preflight refuses an out-of-filter key under either widening policy.

The question rule is no longer prose only. `ExecutorAdapterCapability` carries `questionSurface`, with `deny-flag` for Claude, `permission-config` for OpenCode, `native-headless` for Vibe, `absent` for pi and `none` for the rest. `buildClaudeLineageCommand` passes `--disallowedTools AskUserQuestion`, and OpenCode's `workspace-write` inline config adds `question: 'deny'` beside `external_directory: 'deny'`; `danger-full-access` still writes no inline config.

Both runners accept `--sandbox-widening <allow|refuse>`, default `allow`. Under `refuse`, one preflight over every lineage runs after the config is parsed and before the preview branch, any lineage directory or any spawn, and refuses a lineage whose built effective config reports a widening, a devin or pi `workspace-write` request and a Vibe request wider than read-only. The refusal names the lineage, its kind, the requested mode and the cause, exits 3, and leaves the artifact directory empty. A lineage that sets `allowSandboxWidening: true` passes and its effective config records `sandboxWideningAllowed: true`. The single-iteration runner refuses the same way with exit 64 and writes no receipt.

`scripts/sandbox-conformance.cjs` is the measurement. It resolves each kind's binary on PATH itself, builds the real command through the shared builder, runs it in a workspace under `~/.cache/skilled-sandbox-probe`, and judges read, write and escape from the filesystem, writing one row per kind and mode with the executable version, the claim, what it observed and a verdict of `conforms`, `mismatch`, `inconclusive` or `skipped`. A command the widening rule refuses is not run and its row reads `skipped` with reason `widened`. The probe never asks for `danger-full-access`, removes only the root it created, and exits 1 on a mismatch and 0 otherwise.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/secret-redaction.cjs` | Created | The one pattern table, three masking functions and `hasSecret` |
| `.skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs` | Created | The probe, its pure judge and its probe-root guard |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modified | `questionSurface` on every capability row, `allowSandboxWidening` and `envGrant` on the lineage schema |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modified | `describeDispatchEnvGrant`, `envGrant` and masked facts in `buildReceiptFacts`, narrowing inside `runAuditedExecutorCommand` |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Claude and OpenCode question deny, `sandboxWideningRefusal` and its flag, the widening and grant preflight, shared patterns in `redactProviderText`, the narrowed lineage env and `env_grant` |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modified | `--sandbox-widening` and `--env-grant`, the widening refusal and the narrative mask |
| `.skilled/skills/system-deep-loop/runtime/scripts/append-state-record.cjs` | Modified | Mask string fields before the append |
| `.skilled/skills/system-deep-loop/runtime/lib/mode-append-gateway/append-mode-event.ts` | Modified | Mask the payload and rebuild the digest from the masked envelope |
| `.skilled/skills/system-deep-loop/runtime/lib/partial-failure-policy/failure.ts` | Modified | `diagnosticSummary` reads the shared table |
| `.skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts` | Modified | `isSecretLikeString` calls `hasSecret` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/secret-redaction.vitest.ts` | Created | Every shape, both tiers, idempotence, a kept URL and the readable skill name |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/sandbox-conformance-judge.vitest.ts` | Created | Judge verdicts and the cleanup guard, no CLI spawned |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/sandbox-conformance.vitest.ts` | Created | One live probe run, skipped unless `DEEP_LOOP_SANDBOX_PROBE=1` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-adapter-capabilities.vitest.ts` | Modified | `questionSurface` checked against argv and inline config for every kind |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit.vitest.ts` | Modified | Grant record, the hostile parent env, narrowing and the out-of-filter refusal |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts` | Modified | Receipt carries `envGrant`, masked args and a valid MAC |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-cli-branch-receipts.test.ts` | Modified | The narrowed list on the CLI branch |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modified | Widening refuse, allow, allowance and preview, the grant row, the question deny and the parsed fields |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-effective-config.vitest.ts` | Modified | `sandboxWideningRefusal` cases and the static rule checked against `buildLineageCommand` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Modified | The two flags, the devin refusal and the narrative mask |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Modified | One narrative mask case run against the real module |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/trustworthy-state-records.vitest.ts` | Modified | A planted credential is masked before the bytes reach disk |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/mode-append-gateway.vitest.ts` | Modified | A planted credential in a payload is masked on append |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Modified | The question deny, the strict mode and the probe beside the sandbox lines |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | Modified | Regenerated because the protocol is a review contract source |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Six work packages ran in the order `plan.md` set, redaction first because the grant record signs masked facts, then the grant record, the question deny, the strict mode, the probe, and the protocol doc last so it describes what exists. The build landed as `f029007d655` and the review fixes as `333a953ea23`, so a revert takes the phase back in two units. The probe came after the deny and the strict mode so it measures the builders as shipped, not a draft.

Closeout reran every suite in `plan.md` section 5 at `2945cd75d71`, the branch HEAD that contains both phase commits. The redaction and grant group printed `Test Files  3 passed (3)` and `Tests  176 passed (176)`. The question and strict-widening group printed `Test Files  3 passed (3)` and `Tests  388 passed | 9 skipped (397)`. The judge suite printed `Tests  21 passed (21)`, the five-file redaction group `Tests  70 passed (70)`, and typecheck exited 0. A live probe run on the installed `codex` binary wrote its two rows and removed its root.

Two things did not come back clean and neither is hidden. The full suite printed `Test Files  3 failed | 248 passed | 1 skipped (252)` and `Tests  3 failed | 4626 passed | 19 skipped (4648)`: two of those failures are the hostile-collation cases T001 recorded in the baseline, and the third is `run-cost-budget.vitest.ts`'s two-second wall-clock assertion, which missed at 2892ms under the loaded parallel suite and passes alone in 61.89s with 14 tests. No file in that path is in this phase's list. And the live probe reached `inconclusive` on both rows because the installed codex exited 1 before printing its sentinel, so the probe's positive verdict is proven by the judge suite and not yet by a live kind.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One CommonJS module with two tiers | `.cjs` scripts and `.ts` libraries both load it, as `jsonl-repair.ts` already loads a `.cjs`; two tiers let the identity masks stay out of narratives and state rows |
| A class placeholder and no fingerprint | A short class tells a reader which credential leaked without storing a stable identifier that would let the same value be recognised across runs |
| The single-iteration runner masks; the fan-out does not | A fan-out lineage seals its narrative inside its own loop, so a later mask would break phase 005's seal re-derivation; phase 005's capture step masks before it seals instead |
| The grant id is an HMAC over kind, names and values | It proves the same credential set without storing a value or a per-key digest, and the receipt key is already per process |
| The widening preflight decides from kind and requested mode only | Building every lineage in the preflight ran each builder's preconditions, so one missing binary aborted a run the same config would otherwise fail one lineage for, and the builders write while they build |
| Vibe is refused from its kind, never by building it | Its builder passes no sandbox flag and reports a null mode, so a built check could never see its widening |
| The question deny rides the capability table | The table is already the one place a per-kind command surface lives, and its conformance test checks every row against the builder |
| The probe reports and prevents nothing | A pre-dispatch probe doubles spend, and a cached gate needs a store and version invalidation the study never asked for |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `VT tests/unit/secret-redaction.vitest.ts tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts` | PASS: 3 files, 176 passed, 0 failed, exit 0 |
| `VT tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` | PASS: 3 files, 388 passed, 9 skipped, 0 failed, exit 0 |
| `VT tests/unit/executor-adapter-capabilities.vitest.ts` alone | PASS: 47 passed, 0 failed, exit 0 |
| `VT tests/unit/sandbox-conformance-judge.vitest.ts` | PASS: 21 passed, 0 failed, exit 0 |
| `VT tests/unit/fanout-budget-redact.vitest.ts tests/unit/trustworthy-state-records.vitest.ts tests/unit/mode-append-gateway.vitest.ts tests/executor-audit-cli-branch-receipts.test.ts tests/unit/fanout-effective-config.vitest.ts` | PASS: 5 files, 70 passed, 0 failed, exit 0 |
| `DEEP_LOOP_SANDBOX_PROBE=1 VT tests/integration/sandbox-conformance.vitest.ts` | PASS: 1 passed, exit 0; two rows for `cli-codex`, both `inconclusive (sentinel-missing)`, probe root removed |
| `VT` (whole runtime suite) | 3 failed, 4626 passed, 19 skipped, exit 1; the two baseline hostile-collation failures plus a load-only timing miss that passes alone |
| `VT tests/unit/run-cost-budget.vitest.ts` alone | PASS: 14 passed, exit 0; the full-run miss did not reproduce isolated |
| `npm run typecheck` in `RT` | PASS: exit 0 |
| `node --check` on `secret-redaction.cjs` and `sandbox-conformance.cjs` | PASS: two runs, each exit 0 |
| Comment hygiene grep over both new code files | PASS: no line, exit 1 |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh … --strict` | PASS: `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh …` | PASS: `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:deviations -->
## Deviations From The Plan

1. **The widening preflight does not build the non-Vibe commands.** `plan.md` allowed the preflight to build each lineage and pass the built `effectiveConfig`. Reading every reader showed that the builders run their own preconditions and write while they build, so a refused run could abort on an unrelated missing binary or create a cursor neutral workspace before refusing anything. The preflight now decides from kind and requested mode alone, and `fanout-effective-config.vitest.ts` asserts that rule reproduces the built evidence for every kind and mode. `tasks.md` T017 records the change and its evidence.
2. **The value-masking producer grep finds one derived binding.** `CHK-FIX-002` expects the shared-table grep to print only `secret-redaction.cjs`. It also prints `fanout-run.cjs:2012`, where `PROVIDER_KEY_PATTERN` is compiled from the shared `provider-key` row through `sharedPattern`. That is a reader of the table, not a second table, so the claim holds while the literal wording does not; the checklist item records both readings.
3. **The plan lists fingerprint consumers by area, not by symbol.** `CHK-FIX-003` asks every T003 consumer to appear in `plan.md` affected surfaces. The plan names the three areas (`fanout-run.cjs`, `lib/dispatch-receipts/`, `lib/provenance-reduction/`) and the check performed, while T003 holds the per-symbol inventory. No consumer was unchecked.
4. **The matrix row counts are axes, not a number.** `CHK-FIX-005` asks the plan's row counts to match the tests. The plan names the axes (eight cli kinds, three modes, three widening policies) without a literal count; the tests cover all three axes, and the checklist item says so rather than inventing a count.
5. **The full suite did not come back at the baseline count.** The phase's own six suite groups are green and typecheck exits 0, but the whole run shows one failure the baseline did not: `run-cost-budget`'s wall-clock assertion, which passes alone. It is recorded rather than explained away, and no file in its path is in this phase's list.
<!-- /ANCHOR:deviations -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The live probe has not seen a conforming row.** All eight executor binaries resolve on this machine, and the probe picks the first in kind order, `cli-codex` 0.177.3, which exited 1 before printing the sentinel, so both rows read `inconclusive (sentinel-missing)`. That is the correct verdict for a run that never answered, but it means the probe's positive path is proven by the judge suite and not by an installed kind yet. Run it on a kind that answers before trusting a `conforms` row.
2. **Nothing here confines a process.** The operator excluded the OS sandbox, so the deny, the widening rule and the probe measure and refuse; they do not isolate. A `danger-full-access` lineage still has full access, and the probe reports that rather than preventing it.
3. **A grant is a snapshot, not a lease.** A child that receives a key keeps it for the life of the process, because pi and Vibe read credentials from files and the keychain and expiry would revoke nothing.
4. **Fan-out lineages get no executor-audit receipt.** They spawn through the effect gateway, so the grant lands on the `spawned` ledger row as key names only; receipt masking and the signed `envGrant` belong to the single-iteration runner.
5. **The three reject-on-match sites still hold their own patterns.** `event-contracts.ts`, `dispatch-receipts/event-contract.ts` and `effect-gateway.ts` refuse a matching value and store nothing, so they were left as they are; moving them onto `hasSecret` is its own follow-up.
6. **One full-suite assertion is load-sensitive.** `run-cost-budget.vitest.ts` holds a fifty-iteration admit and settle under two seconds and missed at 2892ms in a loaded parallel run while passing alone. It is outside this phase's files and will keep flaking on a busy machine.
<!-- /ANCHOR:limitations -->

---
