---
title: "runtime/: Executor and prompts"
description: "Feature catalog for executor and prompt rendering."
version: 1.4.13.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "executor config"
  - "executor-config.ts"
  - "configure executor"
  - "permission-mode normalization"
  - "deep-loop dispatch configuration"
  - "executor audit"
  - "executor-audit.ts"
  - "audit executor"
  - "recursion guard"
  - "dispatch-failure emission"
  - "dispatch env grant"
  - "fallback router"
  - "fallback-router.ts"
  - "route fallback"
  - "quota pool fallback"
  - "fail-fast model routing"
  - "fallback-router typed reroute"
  - "fallback-router-typed-reroute"
  - "fallback-router typed reroute runtime"
  - "executor fallback-router typed reroute"
  - "research claude config dir"
  - "claude-config-dir research"
  - "--claude-config-dir"
  - "research cli-claude-code config dir"
  - "landed iteration redispatch"
  - "redispatch once"
  - "executor_missing redispatch"
  - "findings_not_enumerated redispatch"
  - "prompt pack"
  - "prompt-pack.ts"
  - "render prompt"
  - "template token extraction"
  - "prompt placeholder variables"
  - "research prompt pack contract"
  - "research.md allowed write"
  - "Recommended Next Focus heading"
  - "research prompt pack"
---

# runtime/: Executor and prompts

[All features](feature-catalog.md) · [Executor config](#executor-config) · [Executor audit](#executor-audit) · [Fallback router](#fallback-router) · [Typed reroute](#fallback-router-typed-reroute) · [Claude config dir](#research-claude-config-dir) · [Landed iteration](#landed-iteration-is-not-redispatched) · [Prompt pack](#prompt-pack) · [Research pack contract](#research-prompt-pack-contract) · [Secret redaction](#secret-redaction)

---

## Executor config

Turns per-iteration executor settings into one normalized config for native and CLI-backed deep-loop dispatch. It is an executor group feature, F001 in the `runtime/` inventory.

### How it works

- Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization.

#### Capability records

- `EXECUTOR_ADAPTER_CAPABILITIES` sits beside `EXECUTOR_KIND_FLAG_SUPPORT` and records each kind's binary, prompt channel (argv, stdin or a prompt file), log format, effort surface, sandbox surface, question surface and resume.
- The question surface says what switches a kind's question tool off: a deny flag, a permission key in its inline config, a native headless mode that never mounts the tool, a deny hook, a tool that does not ship or none at all.
- `cli-claude-code` records `deny-flag` and passes `--disallowedTools AskUserQuestion`.
- `cli-opencode` records `permission-config` and denies the `question` permission in the inline config it writes under `workspace-write`.
- `cli-mistral-vibe` records `native-headless` and `cli-pi` records `absent`. Every other kind records `none`.
- The table-driven conformance test (`tests/unit/executor-adapter-capabilities.vitest.ts`) checks each CLI kind's record against its fan-out command builder (binary, prompt channel, log format, resume, effort and sandbox surface), every question surface against the record vocabulary and the deny its builder emits, and the claude and codex records against the single-iteration dispatcher. A drifting builder fails the test.

#### Context budget

- The schema also carries an optional `contextBudget {compactAtTokens, toolOutputBytes, skipProjectContext}` block, universal across kinds the way `governor` is and absent from `EXECUTOR_KIND_FLAG_SUPPORT` on purpose.
- Each kind's `contextBudgetSurfaces` record lists its control channels: `flag` for codex and pi, `env` and `flag` for claude, `env` and `inline-config` for opencode, `config-file` for vibe, `inherited` for native.
- The inline Bash output cap is the `bashOutputMaxChars` setting passed with `--settings`. The opencode output cap merges into `OPENCODE_CONFIG_CONTENT`.
- codex maps all three controls (`model_auto_compact_token_limit`, `tool_output_token_limit` at four bytes per token, `project_doc_max_bytes=0`).
- claude maps all three (`CLAUDE_CODE_AUTO_COMPACT_WINDOW`, with the 100000 window floor and `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` for a lower threshold, `bashOutputMaxChars`, `CLAUDE_CODE_DISABLE_CLAUDE_MDS`).
- opencode maps the output cap and project context. Its project-context skip sets `OPENCODE_DISABLE_PROJECT_CONFIG=1` and `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` and returns `keepProjectPlugins`.
- The caller builds a per-run folder with `buildOpencodePluginConfigDir` that links the global config and every global and project plugin once, points `OPENCODE_CONFIG_DIR` at it and removes it at exit, so the repository's guard plugins still load.
- pi maps project context only.
- vibe maps all three (`auto_compact_threshold`, `[tools.bash] max_output_bytes`, `include_project_context = false`).
- The config templates turn a default budget on (`compactAtTokens` 160000, `toolOutputBytes` 16000, `skipProjectContext` null), and `--context-budget=off` on `/deep:research` or `/deep:review` writes null.
- With no flag, setup copies the stdout of `context-budget.cjs resolve-default --template <config>`, which reads `DEEP_LOOP_CONTEXT_BUDGET` (a JSON object or `off`) from the environment, then `.skilled/hooks/hook-flags.env`, then the template, and exits 2 naming the variable on a malformed value.
- `/doctor:env` lists the variable and can save it to `hook-flags.env` as the repo default.
- Fan-out and single-iteration dispatch both translate the budget through `runtime/scripts/lib/context-budget.cjs`. Lineages carry it on the lineage config, and a root `contextBudget` on the fan-out config reaches every lineage entry that names none of its own.
- `dispatch-iteration.cjs` takes it as one `--context-budget` JSON flag that both workflow YAMLs render from `config.executor.contextBudget`, threading it into the shared builder.
- A null budget leaves every built command byte-identical.

Source-backed, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Shipped behavior, not a roadmap claim.

### Limits

- A `cli-opencode` or `cli-pi` config without a model is refused with `<kind> needs a model`. Both kinds front many providers, so a default would choose the account that pays. The single-iteration dispatcher reports the same refusal as a usage error with exit 64.
- Resume is artifact resume for every kind: no builder passes a model-session resume flag.
- opencode reports compaction as not supported, because it compacts at the model window minus a buffer.
- A control a kind cannot honor is reported on stderr as not supported, never guessed.
- `/deep:loop` items never take a budget, because the AI dispatches them directly.
- The codex dispatcher case is skipped when the suite itself runs inside a codex session.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Code | Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization. |
| `scripts/lib/context-budget.cjs` | Code | Per-kind budget translation, config-file writer, not-supported reporting, `buildOpencodePluginConfigDir` and the `resolve-default` resolver for `DEEP_LOOP_CONTEXT_BUDGET`. |
| `scripts/dispatch-iteration.cjs` | Code | Single-iteration dispatch. Takes the budget as one JSON flag and threads it into the shared command builder. |
| `tests/unit/executor-config.vitest.ts` | Test | Primary regression coverage for the schema, parsing and normalization. |
| `tests/unit/executor-adapter-capabilities.vitest.ts` | Test | Table-driven conformance of each kind's capability record to the builders. |
| `tests/unit/context-budget.vitest.ts` | Test | Budget translation goldens, adapter wiring, fingerprint invariance, failover budget and handoff. |
| `tests/unit/dispatch-iteration.vitest.ts` | Test | Dispatch flag contract, per-kind golden argv and env, null-budget byte-identical cases. |

### Related

- [Executor audit](#executor-audit)

---

## Executor audit

Records which executor ran each dispatch in the iteration state logs and refuses a dispatch that would recurse into a running CLI. It is an executor group feature, F002 in the `runtime/` inventory.

### How it works

#### Recursion guard

- The recursion guard refuses a CLI dispatch before spawn, with exit 3 and a `recursion-guard-<layer>` reason. It checks five layers in order.

1. The lineage layer fires inside a fan-out lineage.
2. The stack layer fires when the kind already sits in `SPECKIT_CLI_DISPATCH_STACK`.
3. The ancestry layer fires when the kind's binary is in the process ancestry.
4. The env layer fires when the kind's session variable is set, such as `CLAUDE_CODE_SESSION_ID`.
5. The lockfile layer fires on a dispatch lockfile in the kind's state path.

- An operator can run a dispatch from their own CLI session on purpose with `SPECKIT_ALLOW_HOST_SESSION_EXECUTOR=1`. Only the exact value `1` turns it on.
- It skips the ancestry and session-variable checks, the two that detect the host session. The lineage, stack and lockfile layers still refuse.
- When the switch lets a dispatch through that would otherwise be refused, the runner prints one stderr line naming the skipped layers.
- That dispatch's receipts and failure rows then carry the skipped layers as `recursionGuardRelaxed`, for example `["ancestry","env"]`.
- The child env filter drops the variable, so a nested dispatch never inherits it.

#### Run output and checks

- The synchronous runner sends the child's stdout to a file, never to a memory buffer, so a long stream-json run cannot fail with `ENOBUFS`.
- A caller names the file with `stdoutLogPath`. Without one the runner uses a temporary file and removes it.
- The following checks, `onStdout`, `completionCheck`, the unavailable-marker scan and the opt-in model check, read the file up to 20 MB and its last 20 MB past that, cut at a line boundary.
- The terminal echo copies the file in chunks. The 10 MB `maxBuffer` now bounds stderr only.
- `dispatch-iteration.cjs` points the file at `iterations/iteration-NNN.out` and masks it with the fan-out lineage-log redactor after the run.
- The asynchronous runner, `runAuditedExecutorCommandAsync`, gives a caller what the synchronous runner gives. The child writes stdout to the file named by `stdoutLogPath`, or to a temporary file the run removes, and the `onStdout` and `onStderr` sinks receive both streams.
- The caller's `dispatchEnv` keys pass the same gate, so a key outside it throws before any receipt.
- The run is judged the same way: the echo switch, the `completionCheck`, the unavailable-marker scan and the opt-in model check.
- Stderr is held whole and handed over when the child settles, inside the same 10 MB cap, so a caller can redact it before it reaches the terminal.

#### Grants and receipts

- A caller may also name `envGrant`, the credential keys this dispatch may hand the child.
- The narrowing runs inside the one environment build that the receipt's grant fact and the spawn both read, so the receipt never describes keys the child did not receive.
- A credential-shaped key the list omits is dropped and every other key stays, so PATH and the caller's own markers still let the child run and find its work.
- The receipt carries that grant as `envGrant`, the sorted credential key names the child received and one grant id.
- `describeDispatchEnvGrant` keys the id by HMAC-SHA256 over the kind and each granted key with its value, under the process's run secret.
- Only the names and that one id reach disk, with no credential value and no per-key digest. The id cannot be reproduced outside the process that wrote the receipt. INTENT and COMPLETION carry the same fact.
- `buildReceiptFacts` masks its facts with `redactJsonStrings` before `buildReceiptRecord` signs them, so a credential shape inside `command`, `args`, `cwd` or an executor string is replaced by `[redacted:<class>]`.
- The mask runs before the signature, so the mac covers the bytes a reader sees. It runs for both phases, so the binding over `command`, `args`, `cwd`, `executor` and `iteration` still compares equal.
- A consumer that compares a receipt's `args` with the argv it passed therefore sees `[redacted:github-token]` where a token stood, never the bytes it passed.

#### Process group, abort and failures

- The runner also owns the child's process group. On POSIX the child starts detached in a group of its own.
- At the bound the runner sends SIGTERM to the group and then SIGKILL after `timeoutGraceMs`, 250 ms unless the caller names another grace.
- The group signal stands even when the leader is already gone, because a child of the leader can ignore SIGTERM and outlive it.
- The grace timer keeps the caller's process alive until it fires, so a caller with nothing left to do still sends that SIGKILL before it exits.
- A caller may also pass `abortSignal`, an `AbortSignal`. When it fires, the runner ends the child's group the same way, SIGTERM then SIGKILL after the grace, without marking the run as timed out, so the caller records why it stopped the child.
- The bot runner uses it for `bots stop` and for a run that writes no output for its stall bound. The listener is removed when the child settles.
- The event loop stays free while the child works. That is the reason for the asynchronous form: a lease heartbeat lands during a long run.
- The headless bot dispatch awaits this runner with a 5 second kill grace, `DISPATCH_KILL_GRACE_MS`, so a run that hits its bound ends every process its executor started.
- Two failures stay with the caller instead of ending its process. A child that exits without reading its whole prompt closes the stdin pipe under the write, and the EPIPE that follows is dropped, because the exit status already records the outcome.
- An error thrown while the run is wrapped up, such as a sink that throws or a stdout file that cannot be read, rejects the returned promise, so the caller can close its record.
- A provider outage row carries an optional `resetAt` epoch-ms value beside `executorUnavailable` and `matchedMarker` when the executor states a reset time.
- The time is read from a structured `resetsAt` or `resets_at` field on a JSON error or result event or a strict same-day prose `try again at` or `resets at` time.
- When the prose names more than one time, the first one still ahead is used.

Source-backed, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Shipped behavior, not a roadmap claim.

### Limits

- A listed key the kind filter would drop, and that the caller could not set on the dispatch either, is refused before the INTENT receipt. One stderr line names the key and the filter. The runner returns exit 64, the status a rejected flag gets. Both runners refuse there, so no receipt records a dispatch whose environment the runner would not allow.
- Windows has no process group, so the signal goes to the child alone.
- Missing, past or unparseable times leave the `resetAt` field off the row.
- The deep-loop iteration dispatch still calls the synchronous runner.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/executor-audit.ts` | Code | Recursion guard, audit record writing, dispatch-failure emission, the environment grant record and audited command spawning. |
| `tests/unit/executor-audit.vitest.ts` | Test | Primary regression coverage for the guard and the runners. |
| `tests/executor-audit-receipts.test.ts` | Test | Receipt facts carry the env grant and the masked args, with the held value absent from disk. |
| `tests/unit/executor-audit-async-parity.vitest.ts` | Test | Async runner parity with the synchronous runner. |
| `tests/unit/executor-audit-abort.vitest.ts` | Test | An aborted dispatch ends the child's process group without a timeout mark. |
| `tests/unit/executor-audit-process-group.vitest.ts` | Test | Async process-group audit coverage. |
| `tests/unit/executor-audit-provider-reset.vitest.ts` | Test | Provider reset-time extraction, optional `resetAt` on failure rows for both runners, and ledger schema and projection compatibility. |
| `tests/unit/dispatch-failure.vitest.ts` | Test | Dispatch-failure event coverage. |

### Related

- [Executor config](#executor-config)
- [Fallback router](#fallback-router)

---

## Fallback router

Decides whether a failed model moves to a configured target in another account pool or fails fast, and runs the single-dispatch failover helper on the same pools. It is an executor group feature, F003 in the `runtime/` inventory.

### How it works

#### The router and the pools

- The router looks a failed model up in a registry and returns a fallback target in a separate quota pool or a fail-fast reason.
- One runtime caller uses it today: the fan-out runner, when a lineage stops on a `quota` failure.
- The registry comes from the fan-out config's `quotaPools` list, built by `scripts/lib/quota-pool-registry.cjs`.
- Each pool is one account with one credential source, an environment key (`credentialEnv`) or an OpenCode data home (`dataHome`, passed to the child as `XDG_DATA_HOME`).
- A rerouted lineage keeps its model, moves to the fallback pool, holds only that pool's credential and writes a `quota_reroute` ledger row naming both pools and the grant id. It reroutes once.
- A config that names no `quotaPools` key takes the operator's default pools file, `$HOME/.local/share/opencode-pools/quota-pools.json`, and the runner names that file on stderr when it loads pools from it.
- `DEEP_LOOP_QUOTA_POOLS_FILE` names another file, and an empty value turns the default off. A config's own `quotaPools`, an empty list included, always wins over the file.
- A data-home pool covers `cli-opencode` lineages, because a data home switches an OpenCode client's account and other kinds reach the same model ids with their own keys.
- A data home counts as logged in when its `opencode/opencode.db` holds a credential row, which is where OpenCode 2 keeps a login, or when it holds an older `opencode/auth.json`.
- A pool also covers `cli-pi` lineages when its data home holds a `pi-agent/auth.json` with that account's key, because pi reads its provider keys from its agent folder and ignores an env key.
- A pi child on that account runs with `PI_CODING_AGENT_DIR` set to that folder, whose other entries link to the operator's `~/.pi/agent`.

#### Vibe and exhaustion marks

- On macOS every `cli-mistral-vibe` lineage and single Vibe dispatch keeps its own fresh `VIBE_HOME` with the repository config and rendered hooks, runs with no token-store switch and no `MISTRAL_API_KEY`, and reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`.
- Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, so concurrent runs share one sign-in safely and no token file is copied in or out.
- On Linux a lineage with a sign-in file shares the operator's `~/.vibe` and keeps its config and hooks in `.vibe/` of its own folder.
- A Vibe refusal is read from the attempt's own `export.json`, so a usage-limit code or a 402 budget body counts as a `quota` failure. A usage limit ends the run with a clear message instead of rotating to another account.
- A `quota` failure marks the lineage's account in `$HOME/.local/share/opencode-pools/exhausted.json` until the reset the provider stated, else for six hours, and writes a `quota_account_exhausted` ledger row.
- A new lineage then starts on the first pool whose account is not marked, or on the first pool when every account is marked.
- `DEEP_LOOP_QUOTA_STATE_FILE` names another file, and an empty value keeps the marks in memory.

#### Single-dispatch failover

- A single dispatch reaches the same pools through `scripts/quota-failover-run.cjs`. It takes `opencode`, `pi` or `vibe` and then the CLI's own arguments.
- For `opencode` and `pi` it runs the call on the first pool for the named model whose account is not marked.
- When every account is marked, the one whose hold ends first gets a single try, because a mark can be stale. On a usage-limit failure it marks that account and retries on the next pool.
- It strips `OPENCODE_API_KEY` and adds `--standalone` for an OpenCode data-home pool.
- The `vibe` form does not read the pools: it runs in the caller's disposable `VIBE_HOME` with no token-store switch, reads the shared keychain sign-in and ends on a usage limit without rotation.
- The failover helper reads an optional context budget from `DEEP_LOOP_CONTEXT_BUDGET` (one JSON object), or from `.skilled/hooks/hook-flags.env` when the environment has no value, and applies it per executor kind in each attempt, reporting a control the kind cannot honor on stderr.
- The `/deep:loop` workflow tells the AI to launch its OpenCode, Pi and Vibe items through this helper.
- The env channel serves those loop items and the operator-copied single-dispatch commands the cli-* docs document. A caller that wraps a call in `quota-failover-run.cjs` sets `DEEP_LOOP_CONTEXT_BUDGET` to the budget JSON so failover keeps the budget. A missing or malformed value means no budget, never a guessed one.
- The budget reaches every path the helper runs: each pooled attempt, a call whose model has no pool (an OpenCode call gains `--standalone` so its private server reads the budget environment), and a Vibe call, whose budget is written into the config file of its own disposable home.
- An OpenCode output cap merges into the inherited `OPENCODE_CONFIG_CONTENT`.
- A handoff file is written under `quota-handoffs/` beside the state file, named per process and time, so two calls that share a state file never read each other's state.

### Limits

- The router refuses a target in the same pool, a target the caller did not approve, a cycle and a chain longer than one hop.
- With no second pool it fails with the router's `no separate-pool fallback configured` reason.
- A reroute never targets a marked account.
- `vibeHome` is refused by the registry, so Vibe is not a pool kind.
- A missing sign-in fails closed with a message ending `sign in with vibe --setup`.
- A model no pool declares runs unchanged.
- The `vibe` form does not call the router, and no other failure class reroutes.
- No runtime code path hands a dispatch off to the failover helper. The single-iteration dispatcher (`scripts/dispatch-iteration.cjs`) builds and spawns the executor command itself and applies the budget through the shared command builder, and the workflow YAMLs invoke it directly.
- An inherited `OPENCODE_CONFIG_CONTENT` value that is not a JSON object stops the call with exit 2 rather than being overwritten.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Code | Model registry lookup, fallback target selection, disabled fallback and fail-fast reasons. |
| `scripts/lib/quota-pool-registry.cjs` | Code | Builds the registry from `quotaPools`, grants each pool's credential and applies a reroute. |
| `scripts/fanout-run.cjs` | Code | Calls the registry on a `quota` failure, marks the account, narrows the child env and writes the `quota_reroute` row. |
| `scripts/lib/quota-account-state.cjs` | Code | Shared exhausted-account marks and the reset or default hold each mark keeps. |
| `scripts/quota-failover-run.cjs` | Code | Runs one OpenCode or pi call on the first account with quota left and retries on the next. Runs one Vibe call on the shared keychain sign-in and ends a usage limit without rotation. |
| `scripts/lib/vibe-account-home.cjs` | Code | Checks the shared macOS Keychain sign-in, finds the sign-in file off macOS, builds the Vibe child env with no token-store switches or `MISTRAL_API_KEY` and reads a Vibe export error. |
| `tests/unit/fallback-router.vitest.ts` | Test | Primary regression coverage for Fallback router. |
| `tests/unit/quota-pool-registry.vitest.ts` | Test | Registry build, grants, one-hop reroute and malformed pool lists. |
| `tests/unit/fanout-run.vitest.ts` | Test | End-to-end reroute through the runner with a stub executor. |
| `tests/unit/quota-account-state.vitest.ts` | Test | Shared marks, holds and the reset pi prints. |
| `tests/unit/quota-failover-run.vitest.ts` | Test | Single-dispatch failover with stub `opencode` and `pi` binaries, and Vibe shared keychain sign-in, no token env or copy, missing sign-in and usage-limit end cases. |
| `tests/unit/vibe-account-home.vitest.ts` | Test | Keychain presence probe, sign-in file off macOS, missing sign-in error and token-store-free child env. |

### Related

- [Executor audit](#executor-audit)
- [Executor config](#executor-config)

---

## Fallback-router typed reroute

Carries typed metadata on each fallback route and validates the route graph before dispatch. It is an executor group feature, F042 in the `runtime/` inventory.

### How it works

- Fallback routes can declare success and failure targets.
- Every decision can carry `routeGroupId` and `hopIndex`.
- `validateFallbackGraph()` checks missing targets, cycles, scope widening and hop limits before dispatch.

Source-backed, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Code | Typed fallback-router reroute and graph preflight. |
| `tests/unit/fallback-router.vitest.ts` | Test | Primary regression coverage for the typed reroute and the graph validation. |

### Related

- [Fallback router](#fallback-router)
- [Executor config](#executor-config)

---

## Research Claude config dir

Use this when a research run on Claude must use the config dir you set. The executor audit then records the dir the iteration used.

### How it works

- A deep-research run on the `cli-claude-code` executor runs Claude under a configured config dir, the same way review does.
- The flag is optional for research, and an empty value means no config dir is set.
- `runtime/scripts/dispatch-iteration.cjs` validates `--claude-config-dir` for both loop types. A research run accepts the flag.
- The `if_cli_claude_code` branch of `.skilled/commands/deep/assets/deep-research.yaml` forwards the configured dir to the dispatch command with a render hint.
- A contract test pins that branch in both command YAMLs, so a one-sided edit fails the suite.
- The executor audit row for a research iteration carries the configured dir, so an operator can read which Claude config an iteration used from the audit alone.

### Limits

- Review requires the flag on `cli-claude-code`. A review run without it fails with `missing required flag '--claude-config-dir'`.
- Any executor other than `cli-claude-code` refuses the flag with `flag '--claude-config-dir' is only valid with --executor cli-claude-code`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Code | Validates the flag per loop type and passes the dir into the Claude run. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | The `if_cli_claude_code` branch forwards the configured dir. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Code | Reads `executor.configDir` into the audit row. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Test | Flag refusal and acceptance cases for research and review. |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-cli-branch-receipts.test.ts` | Test | Research twin of the claude-code branch receipt, with the configured dir in the audit row. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-branch-contract.vitest.ts` | Test | Pins the `if_cli_claude_code` branch in both command YAMLs. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/executor/research-claude-config-dir.md` | Playbook | DLR-064: research on `cli-claude-code` runs under the configured Claude config dir. |

### Related

- [Executor config](#executor-config)
- [Fallback router](#fallback-router)

---

## Landed iteration is not redispatched

Stops a failed verify check from spending a second dispatch on an iteration that already wrote its files.

### How it works

- When the mechanical leaf check fails, the workflow may re-run the iteration dispatch once for the same iteration number, then re-runs the check.
- The `redispatch_once` step in `.skilled/commands/deep/assets/deep-research.yaml` and `deep-review.yaml` does that re-run of `step_dispatch_iteration`.
- For three failure reasons the iteration has already landed: the narrative, state record and delta all exist.
- The verify step's `command_note` names the skipped reasons, so the written workflow and the redispatch filter agree.

### Limits

- For `executor_missing`, `findings_not_enumerated` or `ledger_backing_missing` the workflow skips the redispatch, because a second leaf would refuse to overwrite the landed files.
- The iteration is treated as still failing, with no second dispatch. If the check still fails, the iteration is recorded as error and the loop continues.
- The workflow never dispatches a given iteration more than once.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | The `redispatch_once` reason filter and the verify step's `command_note`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | The same reason filter for review iterations. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/verify-iteration.vitest.ts` | Test | Reason-table case and a YAML-reading assertion on both command files. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Test | Landed-plus-error-row fixture for research. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Test | Landed-plus-error-row fixture for review. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/executor/landed-iteration-skips-redispatch.md` | Playbook | DLR-063: a landed iteration is not dispatched a second time. |

### Related

- [Executor config](#executor-config)
- [Executor audit](#executor-audit)

---

## Prompt pack

Renders a prompt-pack template by substituting its placeholder variables, and can trim a section over its byte budget. It is a prompt rendering group feature, F004 in the `runtime/` inventory.

### How it works

- Template token extraction, strict variable names, missing-token failures and render output.
- `renderPromptPack` takes an optional third `options` argument. When `options.budget` is a `PromptBudget`, the renderer measures the bytes between the named section heading and the next `## ` heading.
- At or under `maxSectionBytes`, and for every caller that passes no budget, the render is byte-identical to plain substitution.
- Over the budget, `applyPromptBudget` drops whole lines from the end of one `cutOrder` variable at a time, in cut order.
- It stops when the section with its report line fits or nothing cuttable is left.
- The section then ends with one visible `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` line, which adds `, over whole-prompt budget <maxPromptBytes>` when the whole prompt is still over.
- `renderPromptPack`, the pure `applyPromptBudget(template, variables, budget)`, the `PromptPackVariables`, `PromptBudget` and `PromptPackRenderOptions` types, `PromptPackError`, and `validatePromptPackTemplate` for present, missing and extra variables.

Source-backed, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Shipped behavior, not a roadmap claim.

### Limits

- A line that starts with a `mustKeep` marker is never dropped, and a variable outside `cutOrder` is never touched.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/prompt-pack.ts` | Code | Template token extraction, strict variable names, missing-token failures, render output and the optional section byte budget. |
| `tests/unit/prompt-pack.vitest.ts` | Test | Primary regression coverage for Prompt pack, including the byte-budget cut, must-keep and report-line cases. |

### Related

- [Research prompt pack contract](#research-prompt-pack-contract)

---

## Research prompt pack contract

This is the contract between the rendered research prompt pack, the research agent definition and the reducer.

### How it works

- The research prompt pack is the rendered per-iteration instruction set for research runs.
- It matches the research agent definition on two points: a conditional allowed write for the run's `research/research.md`, and the `Recommended Next Focus` heading the reducer parses to choose the next focus.
- A third contract point ties the pack to the strategy the reducer writes: one CONSTRAINTS line sends the leaf to the strategy's `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` sections before it reads a source again or re-proves a claim.

#### Write path and focus heading

- The pack's allowed-write list carries the run's `research/research.md` as one conditional entry, worded relative to the `iterations/` directory.
- The pack renders the entry the same way the agent definition states the rule.
- The pack names the `Recommended Next Focus` heading, which the reducer reads from the latest leaf to derive the next focus. The heading is part of the contract the reducer depends on.

#### Reading constraints

- One CONSTRAINTS line tells the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy file before it re-reads a source or re-proves a claim.
- It also tells the leaf to skip work an earlier iteration already covered unless the current focus needs a different part of it.
- The reducer writes both sections, so the line stops the leaf repeating a read or a confirmation the run already holds.
- Two more CONSTRAINTS lines bound what an iteration reads.
- The read rules tell the leaf to find with `rg -n` first, read at most 80 lines around a hit with `sed -n`, never read a file of more than 300 lines whole, and not reread a file it already read unless it edited it or needs a range it has not seen.
- The log rules tell the leaf to send test and gate output to a log file, print the failure count, then `tail -40` the log.
- The reducer summary rule tells the leaf to read the reducer's summary in the strategy and dashboard files plus the last 50 rows of the state log (`tail -n 50`) instead of the whole log.
- The leaf keeps open questions verbatim. It consults the strategy's reducer-built SOURCES ALREADY READ section and never edits it.
- The review pack carries the same two lines with the machine-owned FILES UNDER REVIEW table in that place, since review has no sources list.
- The fan-out CLI output contract in `runtime/scripts/fanout-run.cjs` repeats them for detached executors, so native agents and CLI leaves read under the same budget.

#### Rendering

- `runtime/lib/deep-loop/prompt-pack.ts` renders the pack by token substitution.
- The research `render_prompt_pack` step in `.skilled/commands/deep/assets/deep-research.yaml` passes an `options.budget` for the `## STATE` section.
- Under the budget the render is byte-identical to a render with no budget.
- Over it, the renderer drops whole lines from the end of the `last_3_summaries`, `carried_forward_open_questions` and `state_summary` variables in that order.
- The section ends with one `[prompt budget]` line that names the byte change, the line count and the cut variables, adding the whole-prompt note when the whole render is still over budget.
- That line is the record of the trimmed content and the only trace a cut leaves in the prompt file.
- The conditional entry is carried in the template text, so the command YAMLs need no new render variable.

### Limits

- The renderer throws on a missing variable.
- Over the budget, a line that starts with a must-keep marker is never dropped.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Code | Carries the conditional allowed-write entry for `research.md`, the sources-and-claims line, and the read-and-log and reducer-summary lines. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts` | Code | Renders the pack by token substitution and trims the budgeted `## STATE` section. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | The `render_prompt_pack` step's `budget` block, passed to the renderer as `options.budget`. |
| `.skilled/agents/deep-research.md` | Document | The rule the rendered pack must match. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts` | Test | Rendered-pack case for the research write entry, the agent and pack lockstep case, and the prompt budget cases. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Playbook | DLR-060: the conditional research.md write path and the Recommended Next Focus heading. |

### Related

- [Prompt pack](#prompt-pack)

---

## Secret redaction

Use this to see which credential and identity shapes get masked before model-produced text is stored, and at which of the two tiers.

### How it works

- `SECRET_PATTERNS` stores each shape as a pattern source and flags rather than a compiled `RegExp`, so one caller's `lastIndex` never reaches the next, and every row names its class and its tier.
- The credential tier masks a PEM block, an unterminated PEM header with its base64 body, a GitHub token, an AWS key id, a bearer header, a provider key (`sk-`, `rk-`, `pk-` and `xox*` shapes) and a key-value pair through `redactSecrets`, as `[redacted:<class>]`.
- The mask keeps a captured prefix such as the key name readable and returns text that is already masked byte-identical.
- The identity tier masks URLs, email addresses, id tokens, provider ids and the JSON id fields through `redactProviderIdentity`.
- `redactJsonStrings` copies a JSON-shaped value with every string masked for credentials, which is the call the state-record append, the mode-event payload and the signed receipt facts use.
- `hasSecret` tests a string against non-global pattern copies, which is what the coverage-graph metadata reader calls.
- `redactProviderText` in `fanout-run.cjs` compiles these rows into its own placeholders.
- `diagnosticSummary` in the partial-failure policy masks with `redactSecrets`.
- `dispatch-iteration.cjs` rewrites the iteration narrative with the credential tier after the child settles and reports the count, because an echoed key would otherwise stay in the stored bytes.

### Limits

- URLs and email addresses are identity rather than credentials, so a narrative keeps the links its claims rest on.
- `redactProviderIdentity` is a library surface with no write-boundary caller today.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/secret-redaction.cjs` | Code | The pattern table and both masking tiers. |
| `tests/unit/secret-redaction.vitest.ts` | Test | Covers every shape, both tiers, idempotence and the readable skill name. |
| `tests/unit/trustworthy-state-records.vitest.ts` | Test | Planted-token case at the state-record write boundary. |
| `tests/unit/mode-append-gateway.vitest.ts` | Test | Planted-token case at the mode-event append boundary. |
| `tests/executor-audit-receipts.test.ts` | Test | Planted-token case at the signed receipt boundary. |
| `tests/unit/dispatch-iteration.vitest.ts` | Test | Planted-token case at the iteration narrative rewrite. |

### Related

- [Executor audit](#executor-audit)
