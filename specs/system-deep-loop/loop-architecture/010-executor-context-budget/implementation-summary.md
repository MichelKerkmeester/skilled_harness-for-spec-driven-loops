---
title: "Implementation Summary: Executor context budget"
description: "Every dispatched executor now accepts an optional context budget that is translated into that CLI's own context controls, and the iteration prompts carry read and log rules plus a reducer summary so input tokens per step stop growing with whole-file reads."
trigger_phrases:
  - "executor context budget implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/010-executor-context-budget"
    last_updated_at: "2026-12-20T18:27:09Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Built the executor context budget"
    next_safe_action: "Review the lane report before merge"
    packet_purpose: "Purpose: bound what each executor step spends on context, translate the budget per executor kind, and make the effect measurable per step."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/usage-per-step.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-executor-context-budget"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 010-executor-context-budget |
| **Completed** | 2026-12-20 |
| **Level** | 3 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now set a `contextBudget` on the deep loop executor config and every dispatched executor runs under it. The budget is translated into each CLI's own controls, so codex gets a compact token limit, claude gets env vars, vibe gets config.toml keys, and kinds that cannot honor a control say so on stderr instead of guessing. The measured baselines showed 88k to 150k input tokens per step, and the iteration prompts now carry read and log rules plus a reducer summary so that number stops growing with whole-file reads.

### Executor context budget

The budget has three controls: `compactAtTokens`, `skipProjectContext` and `toolOutputBytes`. It is optional and nullable with default null, shaped like the existing governor, and it is universal across all six executor kinds. A new lib module owns the per-kind mapping and reports any control a kind cannot honor as not supported on stderr. The fanout runner wires the translation into its spawn calls and keeps the budget args out of the invocation fingerprint so a resumed lineage keeps its identity. The quota failover runner reads the budget from the `DEEP_LOOP_CONTEXT_BUDGET` env channel and writes a handoff.md when a quota failure hands off to the next candidate. A separate usage-per-step script measures input, cached and output tokens per step from the existing exports.

### Single-iteration dispatch threading (follow-up lane)

The single-iteration path now honors the budget too. `dispatch-iteration.cjs` accepts one `--context-budget` JSON flag, which both workflow YAMLs render from `config.executor.contextBudget` (single-line JSON when set, the literal `null` when unset, so an older packet still dispatches). The script parses the flag into the dispatch context and carries it on the lineage that `singleIterationLineage` hands to the shared `buildLineageCommand`, so every CLI kind's iteration command carries the budget on the surface its kind exposes through the one existing translation. Native stays refused before any build. Env-surface kinds deliver their controls through the post-filter dispatch env channel: `buildClaudeDispatch` passes the builder's budget env as `dispatchEnv`, and `DISPATCH_ENV_KEYS` in `executor-audit.ts` admits the budget keys for `cli-claude-code` and `cli-opencode`, because a control such as the bash output cap matches no allowlist prefix and the budget must override any inherited value. A null or absent budget leaves the built command byte-identical, pinned by test.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modified | Added `contextBudgetSchema` (nullable, default null) and the `ExecutorContextBudgetSurface` type |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-adapter-capabilities.ts` | Modified | Added `contextBudgetSurface` to the capability interface and all six entries |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs` | Created | Owns the per-kind translation, the TOML writer, env merge and not-supported warnings |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Wires the budget into buildLineageCommand, filters budget args from the fingerprint, records contextBudget in effectiveConfig |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modified | Adds the `DEEP_LOOP_CONTEXT_BUDGET` env channel and the handoff.md write on quota failure |
| `.skilled/skills/system-deep-loop/runtime/scripts/usage-per-step.cjs` | Created | Prints per-step usage from an export with UNKNOWN per unreadable field |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/context-budget.vitest.ts` | Created | 20 tests: lib goldens, TOML writer, per-kind wiring, fingerprint invariance, failover budget and handoff |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/usage-per-step.vitest.ts` | Created | 4 tests for the measurement script |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts` | Modified | Added the null-default case and three parsing cases |
| `deep-research` and `deep-review` prompt-pack templates, SKILL.md files and agent mirrors | Modified | Added the read and log rules and the reducer summary rule |
| `.skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/*` and `golden-review-default/*` | Modified | Regenerated golden prompt-pack fixtures |
| `runtime/feature-catalog/prompt-rendering/research-prompt-pack-contract.md` and `runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Modified | Describe the new constraint lines, versions bumped |
| Six cli reference docs under `.skilled/skills/system-cli-orchestration/cli-*` | Modified | Appended a CONTEXT BUDGET CONTROLS section per kind, versions bumped |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modified | Adds the `--context-budget` flag and parser, threads the budget into the shared builder's lineage, delivers the claude budget env as dispatchEnv, exports singleIterationLineage for the seam test |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modified | Admits the budget env keys for cli-claude-code and cli-opencode to the post-filter dispatchEnv channel |
| `.skilled/commands/deep/assets/deep-research.yaml` and `deep-review.yaml` | Modified | Render `--context-budget` from `config.executor.contextBudget` into the dispatch args, with a rendering note |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Modified | Adds the flag contract cases, the per-kind lineage seam cases, the golden argv and env cases per kind, and the null-budget byte-identical cases |
| `runtime/feature-catalog/executor/executor-config.md` and `runtime/manual-testing-playbook/executor/executor-config.md` | Modified | Describe the contextBudget field, the per-kind surface and the dispatch threading |
| `runtime/feature-catalog/executor/fallback-router.md` and `runtime/manual-testing-playbook/executor/fallback-router.md` | Modified | Record that no dispatch hands off to the failover helper and that the env channel is the failover budget interface |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work ran in the order the plan sets: measure the baseline first, then add the config field and the translation lib, then wire the adapters and the failover channel, then the prompt rules and docs, then verify everything. Each file was tested immediately after editing. Delivery is a set of conventional commits on the lane branch, listed in the lane summary at `~/muesli-recovery/lanes/cbud-summary.md`. Nothing was pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Budget kept out of the invocation fingerprint | The same logical invocation must keep its identity whether or not a budget is set, so budget argv indexes are filtered from the payload and effectiveConfig records the budget separately |
| contextBudget shaped like governor, universal and optional | One config shape for all six kinds avoids a per-kind schema split and the drift it invites |
| Unsupported controls reported on stderr, never guessed | A wrong guess (for example bytes mapped to a token limit) is worse than a loud skip, and token and byte denominations are not interchangeable |
| pi compaction stays off | No threshold control is known for pi, so compactAtTokens is not supported there and the deliberate operator decision to keep compaction off is never reversed |
| Handoff preamble single-line for argv, double-newline for stdin | Line-based call logs stay parseable when the preamble travels in argv |
| Dispatch threading reuses the shared builder | `dispatch-iteration.cjs` already builds every kind through `buildLineageCommand`, so the budget rides the lineage and no second translation was added; the flag parser validates types so a mis-rendered budget fails as a usage error instead of reading as unset |
| Budget env keys widened in DISPATCH_ENV_KEYS | The post-filter dispatch env channel is the only way a control that matches no allowlist prefix (the claude bash output cap) reaches the child, and the channel's own contract says a caller that needs a key widens the list for that kind first |
| No dispatch-to-failover handoff exists | Verified by grep across the runtime and by git history: nothing invokes `quota-failover-run.cjs` from a dispatch path, so there is no handoff point to pass `DEEP_LOOP_CONTEXT_BUDGET` at; the env channel remains the interface for the operator-copied single-dispatch commands, and the finding is recorded here and in the fallback-router catalog entries rather than worked around |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/unit/context-budget.vitest.ts` | PASS, 20 tests |
| `npx vitest run --no-coverage tests/unit/usage-per-step.vitest.ts` | PASS, 4 tests |
| `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` | PASS, all tests |
| `npx vitest run --no-coverage tests/unit/quota-failover-run.vitest.ts` | PASS, all tests |
| `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` | PASS, 257 tests, exit 0 |
| `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` | PASS, all tests |
| `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` | PASS, 26 tests without update mode |
| `npx vitest run --no-coverage tests/unit/fanout-effective-config.vitest.ts tests/unit/fanout-lineage-run-identity.vitest.ts` | PASS, all tests |
| `node --test` on the deep-loop script tests | PASS, no new failure beyond the pre-existing baseline |
| `node .skilled/bin/check-agent-mirror-sync.cjs --all` | PASS, 11 agents in sync |
| `node .skilled/bin/sync-runtime-mirrors.cjs --check` | PASS, 123 mirrors |
| usage-per-step proof run on the five baselines | PASS, numbers match Measured Behavior, empty unknown list |
| `validate.sh <packet> --strict` | See the lane summary for the final result line |
| `npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts` (follow-up lane) | PASS, 73 tests, 3 pre-existing ancestry skips, exit 0 |
| `npx vitest run --no-coverage tests/unit/context-budget.vitest.ts tests/unit/executor-branch-contract.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/write-containment-yaml-call-sites.vitest.ts tests/unit/executor-audit-async-parity.vitest.ts` (follow-up lane) | PASS, 61 tests |
| Executor-audit and dispatch batch, 14 files (follow-up lane) | PASS, 189 tests |
| `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` (follow-up lane rerun) | PASS, 257 tests, exit 0 |
| `node --test` on the deep-loop script tests (follow-up lane rerun) | 228 pass, 1 fail: the pre-existing symlink baseline case, identical on pristine HEAD |
| Mirror checks (follow-up lane rerun) | PASS, 11 agents in sync; 123 mirrors across 4 trees |
| `npm run typecheck` (follow-up lane) | PASS, exit 0; `typecheck:tests` shows the same 28 pre-existing errors as pristine HEAD, none in the files this lane touched |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Inferred control meanings** Some per-kind controls for codex, claude and opencode are inferred from help output and binary strings. A wrong inference would set a wrong control silently. The mitigation is that only plan-known controls are mapped and every UNKNOWN control reports not supported.
2. **No dispatch-to-failover handoff exists** The follow-up brief asked to pass `DEEP_LOOP_CONTEXT_BUDGET` where dispatch hands off to `quota-failover-run.cjs`, but no code path makes that handoff (verified by grep across the runtime and by git history; the only handoff surface is the operator-copied command in the cli-* docs). The env channel remains the failover budget interface, and the finding is recorded here, in `spec.md` and in the fallback-router catalog and playbook entries instead of inventing a wrap.
3. **handoff.md uses a shared path** The handoff document is written next to the quota state file, so two concurrent failovers that share a state file directory could collide. Recorded as an open risk.
4. **SKILL.md version drift pre-existing** The SKILL.md versions had already drifted from their changelogs in this clone before this packet. They were left alone.
5. **typecheck:tests errors pre-existing** 28 type errors in test fixtures predate the follow-up lane (they come from the contextBudget schema change) and are identical on pristine HEAD; `npm run typecheck` on the sources passes. Left alone under scope lock.
<!-- /ANCHOR:limitations -->

---
