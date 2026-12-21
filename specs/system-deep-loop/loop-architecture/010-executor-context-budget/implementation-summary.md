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
    last_updated_at: "2026-12-21T21:05:16Z"
    last_updated_by: "generate-context"
    recent_action: "Routed /deep:loop OpenCode, Pi and Vibe items through the budget helper"
    next_safe_action: "Await operator direction on commit and push"
    packet_purpose: "Purpose: Cut input tokens per step for every executor the runtime dispatches, in every mode, by giving each executor an optional context budget translated through only the controls it actually exposes, and by making the iteration prompts themselves read less."
    blockers: []
    key_files:
      - ".skilled/commands/deep/assets/deep-loop.yaml"
      - ".skilled/commands/deep/loop.md"
      - ".skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs"
      - ".skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs"
      - ".skilled/changelog/skilled/v4.2.2.1.md"
    session_dedup:
      fingerprint: "sha256:57d6ddceca9af8051dc17b230c1ceebaa2a4fdabdabf03e293279c0e774fbc18"
      session_id: "scaffold-010-executor-context-budget"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "807e9a16-ca02-4d83-ab77-3b487274dce4"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-21T21:05:16Z"
      locatorKind: "transcript_path"
      version: 1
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

### Refinement pass (lane cbud3)

A fresh review confirmed every mapping against the installed CLI and found four gaps. The Claude Code output cap did nothing useful: `BASH_MAX_OUTPUT_LENGTH` only sizes the read-back window, and the inline cap is the `bashOutputMaxChars` setting, now passed with `--settings`. A Claude Code threshold below the 100000 window floor now sets the floor plus `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`. Codex now maps `toolOutputBytes` to `tool_output_token_limit` at four bytes per token, opencode merges `tool_output.max_bytes` into `OPENCODE_CONFIG_CONTENT`, and Vibe maps `skipProjectContext` to `include_project_context = false`. The opencode read-only probe now uses the same environment as the run.

A default budget is now on: both config templates carry `compactAtTokens` 160000 and `toolOutputBytes` 16000, `/deep:research` and `/deep:review` take `--context-budget=<json>|off`, and a root fan-out `contextBudget` reaches every lineage entry that names none. The failover helper now applies the budget to a call with no pool and to a Vibe call, and names each handoff file per call under `quota-handoffs/`. The read rules now tell agents to consult the reducer-owned read list (research `SOURCES ALREADY READ`, review `FILES UNDER REVIEW`) and never edit it, and the compiled deep command contracts, which were stale at the start of the pass, are regenerated.

How each mapping was confirmed:

- codex 0.177.4: `codex debug prompt-input -c project_doc_max_bytes=0` shrank the prompt from 80344 to 51153 bytes; `-c tool_output_token_limit` and `-c model_auto_compact_token_limit` are accepted while a wrong type or an unknown key is rejected. The four-byte ratio comes from the open-source Codex truncation code and is not exposed by the binary.
- claude 2.1.353: the official settings and environment documentation for `CLAUDE_CODE_AUTO_COMPACT_WINDOW` (100000 minimum), `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`, `bashOutputMaxChars` (4000 to 128000, overrides `BASH_MAX_OUTPUT_LENGTH`) and `CLAUDE_CODE_DISABLE_CLAUDE_MDS`. Not run live, because a Claude Code dispatch is refused under a Claude Code ancestry.
- opencode 2.5.1: `opencode --standalone debug config` dropped the project config under `OPENCODE_DISABLE_PROJECT_CONFIG=1` (2353 to 656 bytes) and read back `tool_output` from `OPENCODE_CONFIG_CONTENT`; the bundled source caps shell output at `tool_output.max_bytes` and compacts at the window minus `compaction.buffer`.
- pi 1.10.0: the installed package source shows `--no-context-files`, compaction at the window minus `reserveTokens` from settings files, and fixed 50KB tool caps.
- vibe 3.2.4: loading Vibe's effective config from a budgeted home read back the threshold on both roster models, `tools.bash.max_output_bytes` and `include_project_context = false` with no warning.

### Loop item budget (2026-12-21)

`/deep:loop` items can now take the budget. The docs said none ever did, but `quota-failover-run.cjs` already applied `DEEP_LOOP_CONTEXT_BUDGET` to any call wrapped in it. The operator chose to use that helper instead of writing a new runner. The workflow's `budget_rule` launches OpenCode, Pi and Vibe items through it. An isolated item uses the live tree's helper, because its copy leaves out the git-ignored `hook-flags.env`.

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
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` and `deep-review/assets/deep-review-config.json` | Modified (refinement) | Default `executor.contextBudget` |
| `.skilled/commands/deep/research.md`, `review.md`, both presentation assets and both YAMLs | Modified (refinement) | `--context-budget=<json>\|off` flag, its config mapping and the fan-out root budget note |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerated (refinement) | Compiled contracts fresh against their sources |
| `.codex`, `.pi` and `.vibe` deep-research and deep-review agent mirrors | Regenerated (refinement) | Reworded read rules from the canonical agents |
| `.skilled/skills/system-deep-loop/SKILL.md`, `description.json`, `hub-router.json`, `mode-registry.json`, `changelog/v2.3.9.0.md` | Modified (refinement) | Hub budget rule, version 2.3.9.0 |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs` | Modified (review fixes) | Keeps the Vibe config's trailing newline; the opencode skip adds `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` and `buildOpencodePluginConfigDir` builds the per-run plugin folder |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` and `quota-failover-run.cjs` | Modified (review fixes) | Point `OPENCODE_CONFIG_DIR` at the per-run folder under the opencode skip; the failover runner removes it on exit |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modified (review fixes) | Admits `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT` and `OPENCODE_CONFIG_DIR` for cli-opencode |
| `context-budget.vitest.ts` and `dispatch-iteration.vitest.ts` | Modified (review fixes) | Newline test, folder layout and missing-global tests, builder and dispatch env goldens, failover cleanup check |
| `.skilled/skills/system-cli-orchestration/cli-opencode/references/cli-reference.md` | Modified (review fixes) | Describes the two switches, the per-run folder and what stays off |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs` and `fanout-run.cjs` | Modified (alignment fixes) | The plugin folder links each real file once; fan-out and dispatch remove their folders on process exit through one shared listener |
| `context-budget.vitest.ts` and `dispatch-iteration.vitest.ts` | Modified (alignment fixes) | Duplicate-link test; the dispatch test checks the folder is gone after exit |
| `cli-reference.md`, `.env.example`, executor-config catalog and playbook entries, hub `SKILL.md` | Modified (alignment fixes) | Plugin-folder exclusion and exit removal, the 2.5.1 measurement release, `OPENCODE_CONFIG_DIR`, the `keepProjectPlugins` caller obligation |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs` and `quota-failover-run.cjs` | Modified (repo default) | `resolve-default` CLI and resolver for `DEEP_LOOP_CONTEXT_BUDGET` (environment, then `hook-flags.env`, then the template); failover reads `hook-flags.env` as its fallback |
| `context-budget.vitest.ts` and `quota-failover-run.vitest.ts` | Modified (repo default) | Six resolver tests, two failover file-fallback tests, test-owned `HOOK_FLAGS_CONFIG` in both harnesses |
| Both deep presentation assets, both YAMLs, `research.md`, `review.md` and both compiled contracts | Modified (repo default) | Setup copies the resolver's output when no flag or marker sets a budget |
| `.env.example`, ENV-REFERENCE §10, hub `SKILL.md`, `loop.md`, executor-config and fallback-router catalog entries | Modified (repo default) | The variable, its order, `/doctor:env` saving and the `/deep:loop` boundary |
| `.skilled/changelog/skilled/v4.2.2.1.md`, `system-deep-loop` `changelog/v2.3.10.0.md` and the four hub version files | Modified (repo default) | Release notes in the v4.2.2.0 voice, hub version 2.3.10.0 |
| `deep-loop.yaml`, `loop.md`, `loop.test.cjs`, hub `SKILL.md`, ENV-REFERENCE, `.env.example`, fallback-router catalog entry | Modified (loop items) | The launch rule, its test and the corrected boundary |
| `v4.2.2.1.md`, `changelog/v2.3.11.0.md`, three hub JSON files and both compiled contracts | Modified (loop items) | Release notes, hub version 2.3.11.0 and fresh digests |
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
| Default budget on, `--context-budget=off` to drop it (refinement) | An opt-in budget nobody set saved nothing; 160000 sits above the measured average context and 16000 bytes matches Vibe's bash default, while `skipProjectContext` stays off so repo rules still load (ADR-005) |
| Codex byte cap converts at four bytes per token (refinement) | Codex itself counts tool output in approximate tokens with that estimate, so the converted cap is as precise as Codex's own count (ADR-003 amendment) |
| Native per-agent controls not wired (refinement) | Codex agent roles and Vibe agent profiles accept compaction keys, but those mirrors are generated by system-spec-kit's generators; native also inherits the parent session. Claude Code, OpenCode and Pi agent definitions expose no per-agent compaction control |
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
| Covering vitest suites, 24 files incl. fanout-run, dispatch-iteration and both contract drift suites (refinement) | PASS, 771 passed, 3 skipped (Claude Code ancestry guard), exit 0 |
| `node --test` on the deep-loop script tests (refinement) | PASS, 229 pass, 0 fail; the earlier symlink baseline failure did not reproduce in this clone |
| Mirror checks (refinement) | `check-agent-mirror-sync.cjs --all`: 11 agents in sync, OK; `sync-runtime-mirrors.cjs --check`: PASS, 123 mirrors across 4 trees |
| `npm run typecheck` and `typecheck:tests` (refinement) | typecheck exit 0; typecheck:tests 29 errors, the same set as the HEAD export |
| `npm run typecheck` (follow-up lane) | PASS, exit 0; `typecheck:tests` shows the same 28 pre-existing errors as pristine HEAD, none in the files this lane touched |
| Logic review, 2026-12-21: context-budget, dispatch-iteration, usage-per-step and executor-config suites | PASS, 4 files, 221 passed, 3 skipped |
| Command build without spawn, 2026-12-21: opencode, pi, vibe and codex at no budget, the default budget and the default plus skip | Each kind carries only its mapped controls; the invocation fingerprint is equal across the three budgets in one lineage folder |
| Config readback, 2026-12-21, no model call | opencode 2.5.1 inline source carries `tool_output.max_bytes`; vibe 3.2.4 schema has all three keys; pi 1.10.0 has `--no-context-files`; codex 0.177.4 types both token keys and `project_doc_max_bytes=0` cuts the prompt input from 85482 to 56297 bytes |
| Live calls, 2026-12-21, "Reply with exactly: ok", default budget then default plus skip | All eight exit 0 and answer ok. Input tokens: opencode (DeepSeek Flash, go-a) 19672 to 17731, pi (same route) 20869 to 13971, vibe (deepseek-flash, `usage-per-step.cjs`) 21998 to 14979, codex (gpt-6-luna, high) 21742 to 15283. The opencode pair counts only `tokens.input`, which hides cache reads |
| Review fixes, 2026-12-21: context-budget, dispatch-iteration, usage-per-step, executor-config, quota-failover-run and fanout-run suites | PASS, 6 files, 498 passed, 3 skipped (495 before the three new tests); `npm run typecheck` exit 0 |
| OpenCode boot under the skip env, 2026-12-21, `debug agents`, no model call | exit 0, 23 plugins loaded, no repo plugin missing, 0 warnings, only the 7 built-in agents |
| Live opencode call under the skip, 2026-12-21, through `quota-failover-run.cjs` | exit 0, answer ok, 12523 prompt tokens (`tokens.input` 11755 plus `tokens.cache.read` 768) against 20035 at the default budget and 18527 under the old skip, counted the same way |
| Alignment fixes, 2026-12-21: the same six suites | PASS, 6 files, 499 passed, 3 skipped (498 before plus one new test); both new assertions failed before their fixes; `npm run typecheck` exit 0; `check-env-tokens.cjs` unlisted 0 |
| Repo default, 2026-12-21: the six suites plus the contract drift suite | PASS, 7 files, 516 passed, 3 skipped (499 before in the six suites plus 8 new tests and 9 drift tests); `npm run typecheck` exit 0; `check-env-tokens.cjs` unlisted 0; both changelog entries pass `check_changelog_shape.py` |
| Loop items, 2026-12-21: `node --test` on the deep-loop script tests | PASS, 230 pass, 0 fail (229 before plus one new test) |
| Loop items, 2026-12-21: context-budget, quota-failover-run and contract drift suites | PASS, 66 passed, the same count as before |
| Loop items, 2026-12-21: stub `opencode` and `pi` run through the helper from another folder | A saved budget reached both; with none saved the arguments were unchanged. No live model call, and Vibe was not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Version-bound control meanings** Every mapping is confirmed on the installed CLI versions above, but a later release could rename a key. Claude Code was confirmed from its documentation rather than a live run, and the Codex four-byte ratio from the open-source code rather than the binary.
2. **No dispatch-to-failover handoff exists** The follow-up brief asked to pass `DEEP_LOOP_CONTEXT_BUDGET` where dispatch hands off to `quota-failover-run.cjs`, but no code path makes that handoff (verified by grep across the runtime and by git history; the only handoff surface is the operator-copied command in the cli-* docs). The env channel remains the failover budget interface, and the finding is recorded here, in `spec.md` and in the fallback-router catalog and playbook entries instead of inventing a wrap.
3. **Compaction unsupported on opencode and pi** Both compact at the model window minus a buffer, so every default run prints a not-supported line for `compactAtTokens` there. The shared handoff path risk is resolved: each handoff file is named per call.
4. **SKILL.md version drift pre-existing** The SKILL.md versions had already drifted from their changelogs in this clone before this packet. They were left alone.
5. **typecheck:tests errors pre-existing** 28 type errors in test fixtures predate the follow-up lane (they come from the contextBudget schema change) and are identical on pristine HEAD; `npm run typecheck` on the sources passes. Left alone under scope lock.
6. **The OpenCode skip still drops the repo agents and MCP servers** `OPENCODE_DISABLE_PROJECT_CONFIG=1` removes the repo `opencode.json` and the `.opencode` folder as config sources. The runtime restores the plugins, which carry the guard hooks, through a per-run `OPENCODE_CONFIG_DIR` folder in the OS temp folder, so a skipped run loses AGENTS.md, the repo subagents, the `code_mode` MCP server and the build agent's model pin, which the operator accepted. Every runner removes its folder of links when its process exits, so a run killed by a signal still leaves one for the OS to clear.
7. **The old OpenCode skip saved little because of a fallback** With the project switch set, OpenCode falls back to `~/.claude/CLAUDE.md`, the same rules the project AGENTS.md carries, which is why the old skip dropped only about 1.5k tokens. The skip now also sets `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1`, and a live call dropped from 20035 to 12523 prompt tokens.
8. **The default output cap is a no-op on Vibe** Vibe's own `tools.bash.max_output_bytes` default is already 16000, the default budget's value, so only a lower budget changes Vibe's output cap.
9. **Codex marks `-c` as deprecated** Codex 0.177.4 still accepts and types all three keys through `-c`, but its help calls the flag deprecated, so a later release may need the keys moved into a config file.
10. **`/deep:loop` covers three of five CLIs, only when the variable is set** OpenCode, Pi and Vibe items launch through `quota-failover-run.cjs` and take `DEEP_LOOP_CONTEXT_BUDGET`. Codex and Claude Code items have no such helper and keep their own defaults, and the template default never applies to a loop. The AI follows the launch rule from the workflow text, so nothing in `loop.cjs` enforces it.
<!-- /ANCHOR:limitations -->

---
