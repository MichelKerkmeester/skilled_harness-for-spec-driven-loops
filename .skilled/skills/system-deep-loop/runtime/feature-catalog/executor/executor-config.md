---
title: "Executor config"
description: "Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch."
trigger_phrases:
  - "executor config"
  - "executor-config.ts"
  - "configure executor"
  - "permission-mode normalization"
  - "deep-loop dispatch configuration"
version: 1.4.9.0
---

# Executor config

---

## 1. OVERVIEW

Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch.

This feature belongs to the executor group and is catalogued as F001 in the `runtime/` inventory.

---

## 2. HOW IT WORKS

Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization.

A `cli-opencode` or `cli-pi` config without a model is refused with `<kind> needs a model`. Both kinds front many providers, so a default would choose the account that pays. The single-iteration dispatcher reports the same refusal as a usage error with exit 64.

`EXECUTOR_ADAPTER_CAPABILITIES` sits beside `EXECUTOR_KIND_FLAG_SUPPORT` and records, for each executor kind, its binary, prompt channel (argv, stdin or a prompt file), log format, effort surface, sandbox surface, question surface and resume. The question surface says what switches a kind's question tool off: a deny flag on the command, a permission key in its inline config, a native headless mode that never mounts the tool, a deny hook, a tool the kind does not ship, or none at all. `cli-claude-code` records `deny-flag` and passes `--disallowedTools AskUserQuestion`, `cli-opencode` records `permission-config` and denies the `question` permission in the inline config it writes under `workspace-write`, `cli-mistral-vibe` records `native-headless`, `cli-pi` records `absent` and every other kind records `none`. Resume is artifact resume for every kind: no builder passes a model-session resume flag. The schema also carries an optional `contextBudget {compactAtTokens, toolOutputBytes, skipProjectContext}` block, universal across kinds the way `governor` is and absent from `EXECUTOR_KIND_FLAG_SUPPORT` on purpose. Each kind's `contextBudgetSurfaces` record lists the channels its controls ride: `flag` for codex and pi, `env` and `flag` for claude (the inline Bash output cap is the `bashOutputMaxChars` setting passed with `--settings`), `env` and `inline-config` for opencode (the output cap merges into `OPENCODE_CONFIG_CONTENT`), `config-file` for vibe, `inherited` for native. Per kind: codex maps all three controls (`model_auto_compact_token_limit`, `tool_output_token_limit` at four bytes per token, `project_doc_max_bytes=0`); claude maps all three (`CLAUDE_CODE_AUTO_COMPACT_WINDOW`, with the 100000 window floor and `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` for a lower threshold, `bashOutputMaxChars`, `CLAUDE_CODE_DISABLE_CLAUDE_MDS`); opencode maps the output cap and project context and reports compaction as not supported, because it compacts at the model window minus a buffer (its project-context skip sets `OPENCODE_DISABLE_PROJECT_CONFIG=1` and `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` and returns `keepProjectPlugins`, and the caller then builds a per-run folder with `buildOpencodePluginConfigDir` that links the global config and every global and project plugin once, points `OPENCODE_CONFIG_DIR` at it and removes it when the process exits, so the repository's guard plugins still load); pi maps project context only; vibe maps all three (`auto_compact_threshold`, `[tools.bash] max_output_bytes`, `include_project_context = false`). The config templates turn a default budget on (`compactAtTokens` 160000, `toolOutputBytes` 16000, `skipProjectContext` null), and `--context-budget=off` on `/deep:research` or `/deep:review` writes null. With no flag, setup copies the stdout of `context-budget.cjs resolve-default --template <config>`, which reads `DEEP_LOOP_CONTEXT_BUDGET` (a JSON object or `off`) from the environment, then from `.skilled/hooks/hook-flags.env`, then the template, and exits 2 naming the variable on a malformed value. `/doctor:env` lists the variable and can save it to `hook-flags.env` as the repo default. `/deep:loop` items never take a budget, because the AI dispatches them directly. The fan-out runner and the single-iteration dispatcher both translate the budget through `runtime/scripts/lib/context-budget.cjs`: fan-out lineages carry it on the lineage config, and a root `contextBudget` on the fan-out config reaches every lineage entry that names none of its own, and `dispatch-iteration.cjs` takes it as one `--context-budget` JSON flag that both workflow YAMLs render from `config.executor.contextBudget`, threading it into the same shared builder. A control a kind cannot honor is reported on stderr as not supported, never guessed, and a null budget leaves every built command byte-identical. A table-driven conformance test (`tests/unit/executor-adapter-capabilities.vitest.ts`) checks each CLI kind's record against its fan-out command builder (binary, prompt channel, log format, resume, effort and sandbox surface), every kind's question surface against the record vocabulary and against the deny its builder emits, and the claude and codex records against the single-iteration dispatcher, so a builder that drifts from its record fails the test. The codex dispatcher case is skipped when the suite itself runs inside a codex session.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Runtime | Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization. |
| `scripts/lib/context-budget.cjs` | Runtime | Per-kind context budget translation, config-file writer, not-supported reporting, the per-run OpenCode plugin config folder (`buildOpencodePluginConfigDir`) and the `resolve-default` repo-default resolver for `DEEP_LOOP_CONTEXT_BUDGET`. |
| `scripts/dispatch-iteration.cjs` | Runtime | Single-iteration dispatch; takes the budget as one JSON flag and threads it into the shared command builder. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/executor-config.vitest.ts` | Automated test | Primary regression coverage for Executor config. |
| `tests/unit/executor-adapter-capabilities.vitest.ts` | Automated test | Conformance of each kind's capability record to the builders. |
| `tests/unit/context-budget.vitest.ts` | Automated test | Budget translation goldens, adapter wiring, fingerprint invariance, failover budget and handoff. |
| `tests/unit/dispatch-iteration.vitest.ts` | Automated test | Dispatch flag contract, per-kind golden argv and env, null-budget byte-identical cases. |

---

## 4. SOURCE METADATA

- Group: Executor
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `executor/executor-config.md`
- Primary sources: `lib/deep-loop/executor-config.ts`, `tests/unit/executor-config.vitest.ts`
Related references:
- [executor-audit.md](../../feature-catalog/executor/executor-audit.md) — Executor audit
