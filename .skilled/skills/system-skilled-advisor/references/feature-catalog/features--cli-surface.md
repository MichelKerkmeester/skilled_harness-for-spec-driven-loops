---
title: "Skill Advisor: CLI surface"
description: "Feature catalog for command surface."
version: 0.8.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "compat entrypoint"
  - "compat index"
  - "stable advisor entrypoint"
  - "plugin bridge entrypoint"
  - "legacy name compatibility"
  - "legacy advisor names"
  - "old advisor names"
  - "advisor rename aliases"
  - "skill graph scan"
  - "skill_graph_scan"
  - "index skill graph metadata"
  - "sqlite-backed skill graph"
  - "refresh skill relationships"
  - "skill graph query"
  - "skill_graph_query"
  - "traverse skill relationships"
  - "relationship traversals"
  - "query skill dependencies"
  - "skill graph status"
  - "skill_graph_status"
  - "check skill graph health"
  - "skill graph staleness"
  - "skill graph db availability"
  - "skill graph validate"
  - "skill_graph_validate"
  - "validate skill graph schema"
  - "broken edges dependency cycles"
  - "reciprocal symmetry drift"
  - "skill-advisor cli"
  - "advisor cli fallback"
  - "trusted mutation gate"
  - "SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED"
  - "advisor_status"
  - "mcp status tool"
  - "advisor freshness status"
  - "trust state status"
  - "advisor_rebuild"
  - "advisor rebuild"
  - "rebuild advisor index"
  - "skill graph rebuild"
  - "advisor_validate"
  - "mcp validate tool"
  - "release gate slices"
  - "corpus holdout parity"
---

# Skill Advisor: CLI surface

[All features](feature-catalog.md) · [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint) · [Legacy Name Compatibility](#legacy-name-compatibility) · [Skill graph scan](#skill-graph-scan) · [Skill graph query](#skill-graph-query) · [Skill graph status](#skill-graph-status) · [Skill graph validate](#skill-graph-validate) · [Daemon-backed skill-advisor CLI](#daemon-backed-skill-advisor-cli) · [advisor_status Command](#advisor_status-command) · [advisor_rebuild Command](#advisor_rebuild-command) · [advisor_validate Command](#advisor_validate-command)

---

## Stable compat/index.ts Entrypoint

Compiled consumers and the Python shim import the advisor through one stable, versioned public surface. No consumer should pin to compiled-handler paths that can move between releases.

### How it works

`compat/index.ts` re-exports the curated public API:

```ts
export { handleAdvisorRecommend } from '../handlers/advisor-recommend.js';
export { readAdvisorStatus } from '../handlers/advisor-status.js';
export { probeAdvisorDaemon } from '../lib/compat/daemon-probe.js';
export { buildSkillAdvisorBrief } from '../lib/skill-advisor-brief.js';
export { renderAdvisorBrief } from '../lib/render.js';
```

Compiled consumers import the equivalent at `dist/runtime/compat/index.js`. The Python shim's inline Node bridge imports `readAdvisorStatus` and `handleAdvisorRecommend` from that compiled module. Pinning to private paths in `dist/handlers/` is explicitly disallowed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/compat/index.ts` | Code | Re-exports the curated public API |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compat/daemon-probe.ts` | Code | Provides the daemon probe behind the entrypoint |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/daemon-probe.vitest.ts` | Test | Tests the daemon probe |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/shim.vitest.ts` | Test | Tests the Python shim bridge that imports the compiled entrypoint |
| [CP-001](../../manual-testing-playbook/compat-and-disable/python-shim-stdin.md) | Playbook | Tries the shim stdin path with native required |
| [CP-002](../../manual-testing-playbook/compat-and-disable/force-local-force-native.md) | Playbook | Tries the shim force-native path through the compiled entrypoint |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [OpenCode Plugin](features--hooks-lifecycle-and-python.md#opencode-plugin).
- [Python CLI Shim (skill_advisor.py)](features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy).

---

## Legacy Name Compatibility

Keep a checkout, a shell and a daemon that predate the rename working without an operator edit. The rename changed the skill name and the display name. Every old form still works. The kill switch is the one name that did not change.

### How it works

Five forms stay accepted. Each one resolves to the current name. The current name wins whenever both are set.

| Form | What stays accepted | Source |
|---|---|---|
| `SYSTEM_SKILL_ADVISOR_*` variables | Copied onto the matching `SYSTEM_SKILLED_ADVISOR_*` variable while the new name is unset. | `.skilled/bin/lib/legacy-advisor-env.cjs` |
| `/tmp/system-skill-advisor` daemon | Reused while its old launcher lease names a live process. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `system-skill-advisor` service id | Accepted by the launcher IPC bridge beside the current id. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `system-skill-advisor.json` plugin config | Read when `system-skilled-advisor.json` is absent. | `.opencode/plugins/system-skilled-advisor.js` |
| `SYSTEM_SKILL_ADVISOR_DISABLED` kill switch | Keeps its name. `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED` and `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED` work as aliases. | `.skilled/hooks/shared/hook-flags.cjs` |

The kill switch keeps its name because `SYSTEM_SKILL_ADVISOR_DISABLED` derives from the short `skill-advisor` token. The three `SYSTEM_SKILLED_ADVISOR_*` spellings are aliases, so a shell that exports the new name still silences the advisor.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/lib/legacy-advisor-env.cjs` | Code | Copies old env variables onto the new names |
| `.skilled/bin/lib/launcher-ipc-bridge.cjs` | Code | Accepts the old daemon socket and service id |
| `.skilled/hooks/shared/hook-flags.cjs` | Code | Reads the kill switch and its three aliases |
| `.opencode/plugins/system-skilled-advisor.js` | Code | Reads the old plugin config file name |
| `.skilled/bin/legacy-advisor-env.vitest.ts` | Test | Tests the old env variable copies |
| `.skilled/bin/launcher-ipc-bridge-legacy-names.vitest.ts` | Test | Tests the old daemon names at the IPC bridge |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy-env-aliases.vitest.ts` | Test | Tests the env aliases in the runtime |
| `.opencode/plugins/tests/system-skilled-advisor.test.cjs` | Test | Tests the old plugin config name |
| [CP-005](../../manual-testing-playbook/compat-and-disable/legacy-name-acceptance.md) | Playbook | Tries the old names and the kill switch aliases |

### Related

- [Daemon-backed skill-advisor CLI](#daemon-backed-skill-advisor-cli).
- [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint).
- [Skill advisor hook](../../hooks/skill-advisor-hook.md).

---

## Skill graph scan

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_scan` indexes `.skilled/skills/*/graph-metadata.json` files into the SQLite skill graph. It is the maintenance entry point for refreshing skill relationships before structural skill queries.

**Example:** `node .skilled/bin/skill-advisor.cjs skill_graph_scan --trusted --format text`

### How it works

- `skill_graph_scan` mutates advisor state, so the CLI refuses the call unless the caller passes `--trusted` or sets `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1` in the environment. An untrusted call exits 64 with the message `skill_graph_scan requires --trusted or SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`.
- A narrow `skillsRoot` re-indexes only the skills under that root. It deletes only graph rows whose stored source lies under the root. Text output includes `deletedNodes`.

### Source

| File | Type | Role |
|---|---|---|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Code | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/scan.ts` | Code | Handler |

No test.

### Related

- [advisor_rebuild Command](#advisor_rebuild-command)
- [Skill graph query](#skill-graph-query)

---

## Skill graph query

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_query` reads the live skill graph with query types such as `depends_on`, `dependents`, `enhances`, `family_members`, `transitive_path`, `hub_skills`, `orphans` and `subgraph`.

### How it works

- It runs relationship traversals over the SQLite-backed skill graph.

### Source

| File | Type | Role |
|---|---|---|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Code | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/query.ts` | Code | Handler |

No test.

### Related

- [Skill graph scan](#skill-graph-scan)
- [Skill graph status](#skill-graph-status)

---

## Skill graph status

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_status` is the read-only health surface for the SQLite skill graph. It reports totals, family/category breakdowns, staleness, schema versions, validation status and database availability.

### How it works

- Source staleness compares each indexed node's stored `content_hash` with a fresh hash of the same `graph-metadata.json`, computed with the same sanitizer-versioned recipe the indexer uses (`computeSkillMetadataContentHash` in `runtime/lib/skill-graph/skill-graph-db.ts`), so a current index reports every source as fresh. `advisor_status` reports the same comparison as `indexStaleness`.

### Source

| File | Type | Role |
|---|---|---|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Code | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/status.ts` | Code | Handler |

No test.

### Related

- [Skill graph query](#skill-graph-query)
- [Skill graph validate](#skill-graph-validate)

---

## Skill graph validate

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_validate` checks the live skill graph for schema drift, broken edges, recommended weight-band violations, reciprocal-symmetry drift and lightweight dependency-cycle errors.

### How it works

- For schema-v2 nodes it also emits `DERIVED-FRESHNESS` warnings when the `derived` payload is invalid or missing, has no parseable author timestamp, or carries a stale `sanitizer_version`.

### Source

| File | Type | Role |
|---|---|---|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Code | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/validate.ts` | Code | Handler |

No test.

### Related

- [Skill graph status](#skill-graph-status)

---

## Daemon-backed skill-advisor CLI

The CLI front door `node .skilled/bin/skill-advisor.cjs` is the only surface over the advisor daemon contract. It exposes 9 commands through a hand-maintained manifest. Its schemas match the server `TOOL_DEFINITIONS` byte for byte.

### How it works

- The parity suite at `runtime/tests/skill-advisor-cli-manifest-parity.vitest.ts` checks the two registries. Drift fails tests. `skill-advisor list-tools --format json` returns `{ status: "ok", data: { count: 9 } }` as the runtime parity check. The Python facade is separate. The OpenCode plugin and the Claude and OpenCode prompt-submit hooks shell out to the CLI.

#### Client-side trusted-mutation gate

- Calls are untrusted by default. The mutation set is `advisor_rebuild`, `skill_graph_scan` and real apply calls to `skill_graph_propagate_enhances`. A real apply uses `mode=apply` when `dryRun` is not true. The schema defaults `dryRun` to true, so the default apply-mode call remains read-safe. These calls require `--trusted`, its `--maintainer` alias, or `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`.
- Untrusted attempts are refused client-side with exit 64 before any IPC frame. The daemon also checks the caller block the CLI sends (`_meta.trusted` and `_meta.callerAuthority`). A caller can assert its own trust, so this protects cooperative callers. The owner-only IPC socket is the access boundary. A frame without a caller block gets `SYSTEM_SKILLED_ADVISOR_TRUST_DEFAULT` from the daemon's environment.
- The code default is untrusted. The launcher sets the value to `trusted` when it starts the daemon and the environment leaves the value unset.

#### Shim guards and exit taxonomy

- `.skilled/bin/skill-advisor.cjs` defaults the socket dir to `/tmp/system-skilled-advisor`, walks the TypeScript source tree for mtimes and refuses stale dist with exit 69 (`SYSTEM_SKILLED_ADVISOR_CLI_DEV_ALLOW_STALE=1` or `SPECKIT_SKILL_ADVISOR_CLI_DEV_ALLOW_STALE=1` override in development) and maps spawn failure to 75.
- The entrypoint shares the program taxonomy: 0 success, 1 runtime, 64 usage/validation/trust refusal, 69 protocol, 75 retryable.
- `--warm-only` (default via `SYSTEM_SKILLED_ADVISOR_CLI_WARM_ONLY` / `SPECKIT_SKILL_ADVISOR_CLI_WARM_ONLY`, or when any prompt-time marker is set: `SYSTEM_SKILLED_ADVISOR_CLI_PROMPT_TIME`, `SPECKIT_SKILL_ADVISOR_CLI_PROMPT_TIME`, `SPECKIT_CLI_PROMPT_TIME`, `OPENCODE_PROMPT_TIME`, `CLAUDE_CODE_PROMPT_TIME`) probes the socket and exits 75 instead of auto-spawning.
- The pre-rename forms (`SYSTEM_SKILL_ADVISOR_*` variables, `/tmp/system-skill-advisor` and `system-skill-advisor.json`) are still accepted. The kill switch `SYSTEM_SKILL_ADVISOR_DISABLED` stays the canonical name. `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED` and `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED` work as aliases.

#### Stale-daemon compatibility retry

- A resident daemon started from an older build rejects the newer request options `includeCompiledRoute` and `compiledRouteTopOnly` with JSON-RPC error -32602. The protocol handshake cannot tell the builds apart. When the error message names one of those options and the request carried it, the CLI retries the call exactly once without the named option. A daemon that rejects `includeCompiledRoute` is too old for `compiledRouteTopOnly` as well, so that retry drops both.
- The keys live in `COMPILED_ROUTE_OPTION_KEYS` in `runtime/skill-advisor-cli.ts`. Every other error path is unchanged. The retry keeps the answer but costs one extra round trip per call until the old daemon stops. After an upgrade the operator should stop the old daemon once and let the next CLI call start a current one.

#### JSON payload on stdin

- `--json -` reads the command's JSON object from stdin instead of from argv (`runtime/skill-advisor-cli.ts`). The prompt hook and the OpenCode plugin use it, because any local user can read another process's argv from the process table. `parseCliArgs` only marks the payload. `runSkillAdvisorCli` reads stdin once, after the arguments parse, so a bad flag is refused without waiting on stdin. `--json '<object>'` and the per-parameter flags keep working.

#### Scan job semantics

- `skill_graph_scan` runs as a job: the CLI captures `advisor_status` before and after the scan so the operator sees the generation move, with rebuild/scan wall-time locked by the job-semantics suite.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/skill-advisor.cjs` | Code | Stable shim: socket-dir defaulting, recursive source-mtime dist guard, spawn-failure mapping |
| `runtime/skill-advisor-cli.ts` | Code | Dispatcher, trusted-mutation gate, caller-authority tagging, warm-only probe, exit taxonomy |
| `runtime/skill-advisor-cli-manifest.ts` | Code | Hand-maintained command registry, held byte-identical to `TOOL_DEFINITIONS` by the manifest parity suite |
| `runtime/advisor-server.ts` | Code | Daemon-side trust default (`SYSTEM_SKILLED_ADVISOR_TRUST_DEFAULT`) |
| `.skilled/bin/skill-advisor.cjs` | Code | The plugin's advisor path: front door over the daemon-backed commands |
| `hooks/lib/skill-advisor-cli-fallback.ts` | Code | Shared CLI fallback that runs `--no-warm-only` for the Claude prompt handler, which the Pi and Vibe adapters also call |
| `runtime/tests/skill-advisor-cli-parity.vitest.ts` | Test | 10-prompt local-vs-native parity fixture (runs real python3) |
| `runtime/tests/skill-advisor-cli-manifest-parity.vitest.ts` | Test | Manifest tool set, descriptions and schemas equal to `TOOL_DEFINITIONS` |
| `runtime/tests/skill-advisor-cli-dual-client.vitest.ts` | Test | Two callers against one resident daemon |
| `runtime/tests/skill-advisor-cli-job-semantics.vitest.ts` | Test | Rebuild/scan job semantics with measured wall-time under mutation |
| `runtime/tests/skill-advisor-launcher-orphan-reaping.vitest.ts` | Test | Real-launcher orphan reaping (killed parent, removed worktree, warm adoption) |
| `runtime/tests/handlers/advisor-trust-gate.vitest.ts` | Test | Daemon-side trust-gate enforcement including the env grant |
| `runtime/tests/skill-advisor-cli-stale-daemon-retry.vitest.ts` | Test | One retry without the rejected key and no retry for other errors |
| `runtime/tests/skill-advisor-cli-json-stdin.vitest.ts` | Test | `--json -` parsing, the per-parameter refusal and stdin validation |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/cli-trusted-gate-refusal.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/cli-hooks-and-plugin/skill-advisor-cli-fallback.md` | Playbook | Scenario that names this feature |

### Related

- [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint)
- [Python CLI Shim](features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy): the Python facade (`skill_advisor.py`), untouched by 028
- Playbook counterparts: scenario CL-006 in `../../manual-testing-playbook/manual-testing-playbook.md` plus spec-kit playbook scenarios 427, 431, 432 and 438

---

## advisor_status Command

Give operators and runtimes a single diagnostic read that summarizes whether advisor state is healthy enough to trust for routing.

### How it works

- `handlers/advisor-status.ts` returns `freshness`, `generation`, `trustState` (with `state` and optional `reason`), `skillCount`, `lastScanAt` and `laneWeights` (the canonical weights for the four lanes). Freshness vocabulary is `live / stale / absent / unavailable`. The status handler is fail-open: even when the daemon is absent, it returns a well-formed envelope describing the shortfall. The CLI's `--warm-only` mode is attach-or-refuse. If no daemon is already running, the CLI writes an error payload to stderr and exits with code `75`.
- Every successful read also carries `indexStaleness`, the content-hash comparison that `skill_graph_status` reports as `staleness`. Its shape is `{ state, reason, trackedSkills, freshSourceFiles, changedSourceFiles, missingSourceFiles, staleSkillIds }`, where `state` is `fresh`, `stale` or `unavailable` and `staleSkillIds` is capped at 25 ids.
- The check opens the SQLite `skill_nodes` rows read-only and compares each stored `content_hash` with the indexer's sanitizer-versioned hash recipe applied to the file on disk, so a source edited after the last indexing pass counts as a changed source file. When `state` is `stale`, a `live` freshness is downgraded to `stale`, `trustState` stops being live and `errors` gains an entry that names the skill count and points at `advisor_rebuild`.
- When `state` is `unavailable`, freshness keeps the generation verdict. The reasons are `database_absent`, `index_rows_absent` and `index_read_failed`. The read never creates, migrates or writes the database.
- `skillCount` counts skill roots, not metadata files: non-dot directories directly under `.skilled/skills` that hold a `graph-metadata.json`. Nested metadata such as test fixtures is not counted, so the number matches `skill_graph_status.totalSkills` on a clean checkout. `maxMetadataFiles` still caps the scan. A capped scan adds an `advisor_status metadata scan capped at N files` entry to `errors`.
- `hookHealth` appears once a prompt hook has written at least one health record for the workspace. The key is absent before that. It summarizes the newest 30 records as `{ invocations, rollingP95Ms, rollingFailOpenRate, rollingCacheHitRate, rollingDegradedRate, lastRecordAt }`. `rollingP95Ms` counts cache-hit runs only. `rollingDegradedRate` is the share of answers that came from the CLI's local scorer. `lastRecordAt` is the time of the newest record, so a runtime that stopped writing shows its age.

### Limits

- The status call refuses the two retired health flags. Its error names the flag it refused.
- `readAdvisorStatus()` is strictly diagnostic. It reports stale, absent or unavailable advisor state and does not repair it. Operators should call `advisor_rebuild` when status reports stale state or when a forced rebuild is needed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts` | Code | Returns the status envelope |
| `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` | Code | Warm-only error and retryable exit handling |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Code | Declares the status input schema |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Code | Computes the trust state |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:46-51` | Code | Holds the skip condition for a live non-forced rebuild |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Test | compact status, the four lane weights and the refused retired health flags |
| `.skilled/skills/system-skilled-advisor/runtime/tests/cli-exit-taxonomy.vitest.ts` | Test | retryable daemon exit code |
| [NC-002](../../manual-testing-playbook/native-cli-tools/native-status-transitions.md) | Playbook | Tries the status transitions |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [advisor_rebuild Command](#advisor_rebuild-command).
- [Live / Stale / Absent / Unavailable Trust State](features--indexing-and-daemon.md#live--stale--absent--unavailable-trust-state).
- [Lane Weights Configuration](features--scorer-fusion.md#lane-weights-configuration).

---

## advisor_rebuild Command

Operators get one explicit repair path for stale, absent or unavailable advisor state. Rebuild side effects stay out of `advisor_status`.

**Example:** `node .skilled/bin/skill-advisor.cjs advisor_rebuild --trusted --force true`

### How it works

- `advisor_rebuild` is the explicit repair command that keeps rebuild behavior out of `advisor_status`. The handler reads the current status first. If status is `live` and `force` is not true, it skips the rebuild and returns a diagnostic telling the caller to pass `force:true` when a live rebuild is intentional.
- When rebuild proceeds, it indexes `.skilled/skills/`, publishes a fresh skill-graph generation with `reason: "advisor_rebuild"`, rereads status and returns freshness before/after, generation before/after, skill count, indexing summary and warnings. `advisor_status` remains diagnostic-only and never repairs stale state.
- `advisor_rebuild` mutates advisor state, so the CLI refuses the call unless the caller passes `--trusted` or sets `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1` in the environment. An untrusted call exits 64 with the message `advisor_rebuild requires --trusted or SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`.
- The command manifest and dispatcher register `advisor_rebuild` alongside `advisor_recommend`, `advisor_status` and `advisor_validate`. The CLI exposes nine public commands: four `advisor_*` commands and five `skill_graph_*` commands.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:46-101` | Code | Reads status, skips live non-forced rebuilds, indexes skills, publishes generation and returns before/after diagnostics |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:103-115` | Code | Serializes the rebuild output and exports the snake_case compatibility alias |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts:342-345` | Code | Documents that status is diagnostic-only and points repair callers to `advisor_rebuild` |
| `.skilled/skills/system-skilled-advisor/runtime/tools/advisor-rebuild.ts:8-17` | Code | Declares the command and `force` option |
| `.skilled/skills/system-skilled-advisor/runtime/tools/index.ts:56-70` | Code | Registers `advisor_rebuild` in the advisor command set |
| `.skilled/skills/system-skilled-advisor/runtime/tools/index.ts:37-43` | Code | Includes `advisor_rebuild` in `TOOL_DEFINITIONS` |
| `.skilled/skills/system-skilled-advisor/runtime/tests/advisor-rebuild.vitest.ts` | Test | Covers skip, forced rebuild, stale rebuild and output schema behavior |
| `.skilled/skills/system-skilled-advisor/runtime/tests/schemas/advisor-tool-schemas.vitest.ts` | Test | Validates strict input schemas for registered commands |

### Related

- [advisor_status Command](#advisor_status-command).
- [Rebuild From Source on Corrupt SQLite](features--indexing-and-daemon.md#rebuild-from-source-on-corrupt-sqlite).

---

## advisor_validate Command

Drive release-readiness decisions from real measurements. One call consolidates the corpus, holdout, parity, safety and latency slices and exposes the threshold contract plus the prompt-safe telemetry summaries operators need to interpret the run.

### How it works

`handlers/advisor-validate.ts` runs the bundled validation slices and returns the landed public contract:

| Top-Level Field | What It Publishes |
| --- | --- |
| `workspaceRoot` / `skillSlug` | The resolved workspace plus optional skill-scoped validation target. |
| `thresholdSemantics` | Separates aggregate release-gate thresholds from prompt-time routing thresholds. |
| `overallAccuracy` / `perSkill` | Aggregate top-1 results for the active corpus selection. |
| `slices` | Corpus, holdout, parity, safety and latency slice payloads. |
| `telemetry` | Prompt-safe diagnostics and durable outcome rollups. |
| `generatedAt` | Run timestamp for the validation envelope. |

Threshold semantics are explicit so release gating does not get conflated with prompt-time routing:

| Threshold Group | Current Values |
| --- | --- |
| `aggregateValidation` | `fullCorpusTop1=0.75`, `holdoutTop1=0.725`, `perSkillTop1=0.7`, `unknownCountTargetMax=10` |
| `runtimeRouting` | `confidenceThreshold=0.8`, `uncertaintyThreshold=0.35`, `confidenceOnly=false` |

The reference baseline slices remain. The latest recorded playbook run did not meet them. See the playbook scenario:

| Slice | Target | Measured |
| --- | --- | --- |
| Full corpus top-1 | >= 75% | 80.5% |
| Holdout top-1 | >= 72.5% | 77.5% |
| UNKNOWN | <= 10 | UNKNOWN <= 10 |
| Python-correct parity | 0 regressions | 0 regressions |
| Latency (cache-hit p95) | <= 50 ms | ~6.99 ms |
| Latency (uncached p95) | <= 60 ms | ~11.45 ms |

Telemetry is published as prompt-safe rollups rather than raw prompt content:

| Telemetry Surface | Fields |
| --- | --- |
| `telemetry.diagnostics` | `recordsPath`, `recordsRetained`, `rollingCacheHitRate`, `rollingP95Ms`, `rollingFailOpenRate` |
| `telemetry.outcomes` | `recordsPath`, `recordedThisRun`, `totals` |

- `telemetry.outcomes.totals` reports durable outcome counts and `recordedThisRun` reflects any `outcomeEvents` supplied on the validating call.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-validate.ts` | Code | Runs the validation slices and returns the contract |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Code | Declares the validate input schema |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-validate.vitest.ts` | Test | Tests the validate handler |
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/python-ts-parity.vitest.ts` | Test | Python to TypeScript scorer parity harness |
| [NC-003](../../manual-testing-playbook/native-cli-tools/native-validate-slices.md) | Playbook | Tries the validate slices |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
