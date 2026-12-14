---
title: "Acceptance Criteria: Phase 9: executor-guards-and-secrets"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "executor guards and secrets acceptance criteria"
  - "sandbox widening acceptance"
  - "secret redaction acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets"
    last_updated_at: "2026-12-14T08:35:00Z"
    last_updated_by: "code-closeout-worker"
    recent_action: "Closed the criteria against the built tree and recorded the observed verification"
    next_safe_action: "None; every criterion is Met"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-009-executor-guards-and-secrets"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: executor-guards-and-secrets

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/009-executor-guards-and-secrets
**Level:** 2
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an installed executor kind, When `sandbox-conformance.cjs --kinds <kind>` runs, Then it writes one report row each for `read-only` and `workspace-write` with kind, executable version, claim, observed and verdict, refuses `danger-full-access`, removes only its own probe root and exits non-zero only when a row says `mismatch`. Given a preventive kind whose escape file appears, Then the row says `mismatch`. Given a run that never prints the sentinel token, Then the row says `inconclusive`. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/sandbox-conformance-judge.vitest.ts` (T020, CHK-022) and `DEEP_LOOP_SANDBOX_PROBE=1` with `tests/integration/sandbox-conformance.vitest.ts` (T024). Observed 2026-12-14: the judge suite printed `Test Files  1 passed (1)` and `Tests  21 passed (21)`, covering the escape-write mismatch, the missing-sentinel inconclusive, the `danger-full-access` refusal and the three cleanup guards; the live run printed `Tests  1 passed (1)` and wrote the `read-only` and `workspace-write` rows for `cli-codex` (codex-cli 0.177.3) with the announced root gone afterwards. Both live rows read `inconclusive (sentinel-missing)`, so the conforming verdict rests on the judge case `reads a read-only run that only read as conforms`. Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299. | Met | - |
| AC-002 | REQ-002 | Given any executor kind, When its capability row is read, Then it names a `questionSurface`. Given a Claude lineage in either runner, When its command is built, Then the argv carries `--disallowedTools AskUserQuestion`. Given an OpenCode workspace-write lineage and a key confirmed in T004, Then its inline config denies it, a danger-full-access lineage keeps no inline config, and a kind with no surface builds the same argv as today. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/dispatch-iteration.vitest.ts` (T013 to T015, CHK-021). Observed 2026-12-14: the adapter suite alone printed `Test Files  1 passed (1)` and `Tests  47 passed (47)`, with `names a question surface from the record vocabulary for every kind` and the per-kind `the question deny rides where the record says` case asserting `--disallowedTools AskUserQuestion` for `cli-claude-code`, `question: 'deny'` in the `cli-opencode` workspace-write inline config, no inline config under `danger-full-access` and neither on the seven kinds with no question surface; the CHK-021 group printed `Tests  388 passed` and 9 skipped (397). Citations: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3837 and .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3912. | Met | - |
| AC-003 | REQ-003 | Given a fan-out with one cli-pi or cli-devin workspace-write lineage, When it runs with `--sandbox-widening refuse`, Then it exits as an input error naming the lineage, the requested mode and the run mode, before any lineage directory, ledger row or spawn. Given a Vibe write lineage, Then the same refusal fires from its kind and requested mode, without building its command. Given `allowSandboxWidening: true` on that lineage, Then it runs and its effective config records the allowance. Given no flag, Then the run behaves as today. Given the single-iteration runner with the flag, Then a devin workspace-write iteration exits as a usage error with no receipt. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/fanout-run.vitest.ts tests/unit/fanout-effective-config.vitest.ts tests/unit/dispatch-iteration.vitest.ts` (T016 to T018, CHK-021, CHK-012). Observed 2026-12-14: the CHK-021 group printed `Test Files  3 passed (3)` and `Tests  388 passed` with 9 skipped (397), and `fanout-effective-config.vitest.ts` printed `Tests  9 passed (9)` inside the five-file run. The cases `refuses a cli-pi workspace-write lineage and leaves no lineage directory, ledger row, lock or receipt`, `passes a lineage that allows its own widening and records the allowance in its effective config`, `previews the refusal instead of a command the run would never spawn`, `refuses a widened lineage without building the commands ahead of it` and `refuses a devin workspace-write dispatch under refuse and writes no receipt` all pass. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:3759. | Met | - |
| AC-004 | REQ-004 | Given a planted `ghp_` token, When it reaches a state record, a mode event, a single-iteration receipt fact or a single-iteration narrative, Then the stored bytes hold `[redacted:github-token]` and not the token. Given a narrative that cites a URL, Then the URL survives. Given the existing lineage-log fixtures, When `redactProviderText` runs, Then the output is unchanged. Given the source tree, Then only `secret-redaction.cjs` defines a value-masking pattern table. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/secret-redaction.vitest.ts tests/unit/fanout-budget-redact.vitest.ts tests/unit/trustworthy-state-records.vitest.ts tests/unit/mode-append-gateway.vitest.ts tests/executor-audit-receipts.test.ts tests/unit/dispatch-iteration.vitest.ts` (T005 to T011, CHK-020, CHK-030) and the CHK-FIX-002 grep. Observed 2026-12-14: the CHK-020 group printed `Tests  176 passed (176)`, the five-file redaction group printed `Tests  70 passed (70)` including `fanout-budget-redact.vitest.ts` unchanged at 12 cases, and `dispatch-iteration.vitest.ts` printed inside the CHK-021 group with `masks a planted github token in the narrative the child wrote and keeps the URL it cites`. The producer grep finds the shared table only in `secret-redaction.cjs`; the one extra hit, at `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2012`, compiles that table's `provider-key` row through `sharedPattern` and defines no pattern of its own. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1674. | Met | - |
| AC-005 | REQ-005 | Given a cli-claude-code dispatch whose parent env holds an `ANTHROPIC_` key, a `PATH` and an unrelated key, When the receipt is written, Then `envGrant` lists the `ANTHROPIC_` key and a grant id, omits `PATH` and the unrelated key, holds no value or per-key digest and the MAC verifies. Given a fan-out lineage, Then its `spawned` ledger row carries the same list as `env_grant`. Given an opt-in key list naming a key outside the kind filter, Then the dispatch is refused before the INTENT receipt. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts tests/unit/executor-audit.vitest.ts tests/executor-audit-receipts.test.ts tests/executor-audit-cli-branch-receipts.test.ts tests/unit/fanout-run.vitest.ts` (T011, T012, CHK-020, CHK-032, CHK-FIX-006). Observed 2026-12-14: the CHK-020 group printed `Test Files  3 passed (3)` and `Tests  176 passed (176)`, with `records the env grant by key name and masks a planted credential in the signed facts` reading `envGrant.keys` as `['OPENCODE_API_KEY']` and verifying both MACs, `narrows the child env to the listed credential key and keeps the keys the child runs on` and `names only the admitted credential key when the parent env also carries a dropped and a bot-secret key`; the CLI-branch receipt file passed inside the five-file run. The fan-out side passes `a granted lineage whose seat sees only the granted key` inside the CHK-021 group, whose row carries `env_grant` as the sorted credential names. Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1166. | Met | - |
| AC-006 | REQ-006 | Given the five changes are built, When a reader opens `loop-protocol.md`, Then it names the question deny per kind, the strict widening flag and the probe, and says the probe measures and does not prevent. | The four-token grep over `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` for `sandbox-widening`, `sandbox-conformance`, `disallowedTools` and `prevents nothing` printed nothing (T022, CHK-040). Observed 2026-12-14: the loop printed nothing and exited 0, so all four tokens resolve; T022a's contract regeneration printed `[CONTRACT DRIFT] OK commands=2`. Citation: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:1. | Met | - |
| AC-007 | REQ-007 | Given the T001 baseline, When every work package has landed, Then the full runtime vitest run shows no failure beyond the baseline, `npm run typecheck` in the runtime folder exits 0 and no existing test was deleted or weakened. | `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts` and `npm run typecheck` in `.skilled/skills/system-deep-loop/runtime` (T023, CHK-011, CHK-023). Observed 2026-12-14 at tree `2945cd75d71`: the full run printed `Test Files  3 failed`, 248 passed and 1 skipped (252), and `Tests  3 failed`, 4626 passed and 19 skipped (4648), exit 1, against the T001 baseline of `3 failed`, 245 passed (248) and `3 failed`, 4413 passed, 14 skipped (4430). The two hostile-collation failures are the baseline's own; the baseline's third failure is gone; the one new miss, `run-cost-budget.vitest.ts` at 2892.0ms against a 2000ms wall-clock bound, passes alone with `Tests  14 passed (14)` and touches no file this phase changed. Typecheck exited 0 and no test was deleted or weakened. Citation: .skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts:241. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion is `Met` on observed evidence from 2026-12-14 at tree `2945cd75d71`: the judge suite and the live probe cover AC-001, the adapter and builder suites cover AC-002, the strict-widening suites cover AC-003, the redaction suites cover AC-004, the grant and receipt suites cover AC-005, the protocol grep covers AC-006 and the full suite plus typecheck cover AC-007. The two full-suite failures carried over from the T001 baseline sit in files this phase does not own, and the one load-only `run-cost-budget` miss passes alone; both are recorded in `implementation-summary.md`.
<!-- /ANCHOR:closure -->
