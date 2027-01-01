---
title: "Skill Advisor: CLI SURFACE"
description: "Feature catalog for COMMAND SURFACE."
version: 0.8.9.0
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

# Skill Advisor: CLI SURFACE

**COMMAND SURFACE**

| Feature | File |
| --- | --- |
| `advisor_recommend` command | [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command) |
| `advisor_rebuild` command | [advisor_rebuild Command](#advisor_rebuild-command) |
| `advisor_status` command | [advisor_status Command](#advisor_status-command) |
| `advisor_validate` command | [advisor_validate Command](#advisor_validate-command) |
| Stable `compat/index.ts` entrypoint | [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint) |
| Legacy name compatibility | [Legacy Name Compatibility](#legacy-name-compatibility) |
| `skill_graph_scan` command | [Skill graph scan](#skill-graph-scan) |
| `skill_graph_query` command | [Skill graph query](#skill-graph-query) |
| `skill_graph_status` command | [Skill graph status](#skill-graph-status) |
| `skill_graph_validate` command | [Skill graph validate](#skill-graph-validate) |
| Daemon-backed `skill-advisor` CLI (9 commands, client-side trusted-mutation gate) | [Daemon-backed skill-advisor CLI](#daemon-backed-skill-advisor-cli) |

## Stable compat/index.ts Entrypoint

Stable public entrypoint used by compiled consumers and the Python shim, replacing private-dist pinning to handler files.

Give compiled consumers and the Python shim a stable, versioned public surface to import from the advisor package. No consumer should pin to compiled-handler paths that can move between releases.

### How It Works

`compat/index.ts` re-exports the curated public API:

```ts
export { handleAdvisorRecommend } from '../handlers/advisor-recommend.js';
export { readAdvisorStatus } from '../handlers/advisor-status.js';
export { probeAdvisorDaemon } from '../lib/compat/daemon-probe.js';
export { buildSkillAdvisorBrief } from '../lib/skill-advisor-brief.js';
export { renderAdvisorBrief } from '../lib/render.js';
```

Compiled consumers import the equivalent at `dist/runtime/compat/index.js`; the Python shim's inline Node bridge imports `readAdvisorStatus` and `handleAdvisorRecommend` from that compiled module. Pinning to private paths in `dist/handlers/` is explicitly disallowed.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/compat/index.ts` | Implementation | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compat/daemon-probe.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/daemon-probe.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/shim.vitest.ts` | Automated test | Validation reference |
| `Playbook scenarios [CL-005](../../manual-testing-playbook/cli-hooks-and-plugin/opencode-plugin-bridge.md) and [CP-001..CP-004](../../manual-testing-playbook/compat-and-disable).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [OpenCode Plugin](features--hooks-lifecycle-and-python.md#opencode-plugin).
- [Python CLI Shim (skill_advisor.py)](features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy).

## Legacy Name Compatibility

The old advisor names that stay accepted after the rename, and the kill switch that keeps its own name and gains three aliases.

Keep a checkout, a shell and a daemon that predate the rename working without an operator edit. The rename changed the skill name and the display name, and every old form still works. The kill switch is the one name that did not change.

### How It Works

Five forms stay accepted. Each one resolves to the current name, and the current name wins whenever both are set.

| Form | What stays accepted | Source |
|---|---|---|
| `SYSTEM_SKILL_ADVISOR_*` variables | Copied onto the matching `SYSTEM_SKILLED_ADVISOR_*` variable while the new name is unset. | `.skilled/bin/lib/legacy-advisor-env.cjs` |
| `/tmp/system-skill-advisor` daemon | Reused while its old launcher lease names a live process. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `system-skill-advisor` service id | Accepted by the launcher IPC bridge beside the current id. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `system-skill-advisor.json` plugin config | Read when `system-skilled-advisor.json` is absent. | `.opencode/plugins/system-skilled-advisor.js` |
| `SYSTEM_SKILL_ADVISOR_DISABLED` kill switch | Keeps its name, and `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED` and `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED` work as aliases. | `.skilled/hooks/shared/hook-flags.cjs` |

The kill switch keeps its name because `SYSTEM_SKILL_ADVISOR_DISABLED` derives from the short `skill-advisor` token. The three `SYSTEM_SKILLED_ADVISOR_*` spellings are aliases, so a shell that exports the new name still silences the advisor.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/lib/legacy-advisor-env.cjs` | Library | Source reference |
| `.skilled/bin/lib/launcher-ipc-bridge.cjs` | Library | Source reference |
| `.skilled/hooks/shared/hook-flags.cjs` | Library | Source reference |
| `.opencode/plugins/system-skilled-advisor.js` | Implementation | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/legacy-advisor-env.vitest.ts` | Automated test | Validation reference |
| `.skilled/bin/launcher-ipc-bridge-legacy-names.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy-env-aliases.vitest.ts` | Automated test | Validation reference |
| `.opencode/plugins/tests/system-skilled-advisor.test.cjs` | Automated test | Validation reference |
| `Playbook scenario [CP-005](../../manual-testing-playbook/compat-and-disable/legacy-name-acceptance.md).` | Manual playbook | Source reference |

### Related

- [Daemon-backed skill-advisor CLI](#daemon-backed-skill-advisor-cli).
- [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint).
- [`hooks/skill-advisor-hook.md`](../../hooks/skill-advisor-hook.md).

## Skill graph scan

Indexes skill graph metadata into the SQLite-backed skill graph.

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_scan` indexes `.skilled/skills/*/graph-metadata.json` files into
the SQLite skill graph. It is the maintenance entry point for refreshing skill
relationships before structural skill queries.

### How It Works

Current runtime behavior is documented in the source files below.

`skill_graph_scan` mutates advisor state, so the CLI refuses the call unless the caller passes `--trusted` or sets `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1` in the environment. An untrusted call exits 64 with the message `skill_graph_scan requires --trusted or SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`. Example: `node .skilled/bin/skill-advisor.cjs skill_graph_scan --trusted --format text`.

A narrow `skillsRoot` re-indexes only the skills under that root. It deletes only graph rows whose stored source lies under the root. Text output includes `deletedNodes`.

### Implementation

| File | Role |
|------|------|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/scan.ts` | Handler |

### Related

- [advisor_rebuild Command](#advisor_rebuild-command)
- [Skill graph query](#skill-graph-query)

## Skill graph query

Runs relationship traversals over the SQLite-backed skill graph.

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_query` reads the live skill graph with query types such as
`depends_on`, `dependents`, `enhances`, `family_members`, `transitive_path`,
`hub_skills`, `orphans` and `subgraph`.

### How It Works

Current runtime behavior is documented in the source files below.

### Implementation

| File | Role |
|------|------|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/query.ts` | Handler |

### Related

- [Skill graph scan](#skill-graph-scan)
- [Skill graph status](#skill-graph-status)

## Skill graph status

Reports skill graph health, staleness, families, categories, schema versions and DB status.

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_status` is the read-only health surface for the SQLite skill graph.
It reports totals, family/category breakdowns, staleness, validation status and
database availability.

### How It Works

Current runtime behavior is documented in the source files below.

Source staleness compares each indexed node's stored `content_hash` with a fresh hash of the same `graph-metadata.json`, computed with the same sanitizer-versioned recipe the indexer uses (`computeSkillMetadataContentHash` in `runtime/lib/skill-graph/skill-graph-db.ts`), so a current index reports every source as fresh. `advisor_status` reports the same comparison as `indexStaleness`.

### Implementation

| File | Role |
|------|------|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/status.ts` | Handler |

### Related

- [Skill graph query](#skill-graph-query)
- [Skill graph validate](#skill-graph-validate)

## Skill graph validate

Validates skill graph schema versions, broken edges, relation weights, symmetry, dependency cycles and derived-freshness warnings.

**Owned by**: the `system-skilled-advisor` CLI front door and its daemon (since `013/009/008`).

`skill_graph_validate` checks the live skill graph for schema drift, broken
edges, recommended weight-band violations, reciprocal-symmetry drift and
lightweight dependency-cycle errors. For schema-v2 nodes it also emits
`DERIVED-FRESHNESS` warnings when the `derived` payload is invalid or missing,
has no parseable author timestamp, or carries a stale `sanitizer_version`.

### How It Works

Current runtime behavior is documented in the source files below.

### Implementation

| File | Role |
|------|------|
| `system-skilled-advisor/runtime/tools/skill-graph-tools.ts` | Public command descriptor |
| `system-skilled-advisor/runtime/handlers/skill-graph/validate.ts` | Handler |

### Related

- [Skill graph status](#skill-graph-status)

## Daemon-backed skill-advisor CLI

CLI fallback over the advisor daemon with 9 commands. Its schemas match TOOL_DEFINITIONS byte for byte. It has a client-side trusted-mutation gate, a daemon trust default set by the launcher, warm-only no-spawn probing, a dist-freshness guard, and exit codes 0, 1, 64, 69, and 75.

The CLI front door `node .skilled/bin/skill-advisor.cjs` is the only surface over the advisor daemon contract. It exposes 9 commands through a hand-maintained manifest. Its schemas match the server `TOOL_DEFINITIONS` byte for byte. The parity suite at `runtime/tests/skill-advisor-cli-manifest-parity.vitest.ts` checks the two registries. Drift fails tests. `skill-advisor list-tools --format json` returns `{ status: "ok", data: { count: 9 } }` as the runtime parity check. The Python facade is separate. The OpenCode plugin and the Claude and OpenCode prompt-submit hooks shell out to the CLI.

### How It Works

#### Client-side trusted-mutation gate

Calls are untrusted by default. The mutation set is `advisor_rebuild`, `skill_graph_scan`, and real apply calls to `skill_graph_propagate_enhances`. A real apply uses `mode=apply` when `dryRun` is not true. The schema defaults `dryRun` to true, so the default apply-mode call remains read-safe. These calls require `--trusted`, its `--maintainer` alias, or `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`. Untrusted attempts are refused client-side with exit 64 before any IPC frame. The daemon also checks the caller block the CLI sends (`_meta.trusted` and `_meta.callerAuthority`). A caller can assert its own trust, so this protects cooperative callers. The owner-only IPC socket is the access boundary. A frame without a caller block gets `SYSTEM_SKILLED_ADVISOR_TRUST_DEFAULT` from the daemon's environment. The code default is untrusted. The launcher sets the value to `trusted` when it starts the daemon and the environment leaves the value unset.

#### Shim guards and exit taxonomy

`.skilled/bin/skill-advisor.cjs` defaults the socket dir to `/tmp/system-skilled-advisor`, walks the TypeScript source tree for mtimes and refuses stale dist with exit 69 (`SYSTEM_SKILLED_ADVISOR_CLI_DEV_ALLOW_STALE=1` or `SPECKIT_SKILL_ADVISOR_CLI_DEV_ALLOW_STALE=1` override in development), and maps spawn failure to 75. The entrypoint shares the program taxonomy: 0 success, 1 runtime, 64 usage/validation/trust refusal, 69 protocol, 75 retryable. `--warm-only` (default via `SYSTEM_SKILLED_ADVISOR_CLI_WARM_ONLY` / `SPECKIT_SKILL_ADVISOR_CLI_WARM_ONLY`, or when any prompt-time marker is set: `SYSTEM_SKILLED_ADVISOR_CLI_PROMPT_TIME`, `SPECKIT_SKILL_ADVISOR_CLI_PROMPT_TIME`, `SPECKIT_CLI_PROMPT_TIME`, `OPENCODE_PROMPT_TIME`, `CLAUDE_CODE_PROMPT_TIME`) probes the socket and exits 75 instead of auto-spawning.

The pre-rename forms (`SYSTEM_SKILL_ADVISOR_*` variables, `/tmp/system-skill-advisor` and `system-skill-advisor.json`) are still accepted. The kill switch `SYSTEM_SKILL_ADVISOR_DISABLED` stays the canonical name, and `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED` and `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED` work as aliases.

#### Stale-daemon compatibility retry

A resident daemon started from an older build rejects the newer request options `includeCompiledRoute` and `compiledRouteTopOnly` with JSON-RPC error -32602. The protocol handshake cannot tell the builds apart. When the error message names one of those options and the request carried it, the CLI retries the call exactly once without the named option. A daemon that rejects `includeCompiledRoute` is too old for `compiledRouteTopOnly` as well, so that retry drops both. The keys live in `COMPILED_ROUTE_OPTION_KEYS` in `runtime/skill-advisor-cli.ts`. Every other error path is unchanged. The retry keeps the answer but costs one extra round trip per call until the old daemon stops. After an upgrade the operator should stop the old daemon once and let the next CLI call start a current one.

#### JSON payload on stdin

`--json -` reads the command's JSON object from stdin instead of from argv (`runtime/skill-advisor-cli.ts`). The prompt hook and the OpenCode plugin use it, because any local user can read another process's argv from the process table. `parseCliArgs` only marks the payload. `runSkillAdvisorCli` reads stdin once, after the arguments parse, so a bad flag is refused without waiting on stdin. `--json '<object>'` and the per-parameter flags keep working.

#### Scan job semantics

`skill_graph_scan` runs as a job: the CLI captures `advisor_status` before and after the scan so the operator sees the generation move, with rebuild/scan wall-time locked by the job-semantics suite.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/skill-advisor.cjs` | Script | Stable shim: socket-dir defaulting, recursive source-mtime dist guard, spawn-failure mapping |
| `runtime/skill-advisor-cli.ts` | CLI entrypoint | Dispatcher, trusted-mutation gate, caller-authority tagging, warm-only probe, exit taxonomy |
| `runtime/skill-advisor-cli-manifest.ts` | CLI manifest | Hand-maintained command registry, held byte-identical to `TOOL_DEFINITIONS` by the manifest parity suite |
| `runtime/advisor-server.ts` | Daemon | Daemon-side trust default (`SYSTEM_SKILLED_ADVISOR_TRUST_DEFAULT`) |
| `.skilled/bin/skill-advisor.cjs` | Advisor CLI | The plugin's advisor path: front door over the daemon-backed commands |
| `hooks/lib/skill-advisor-cli-fallback.ts` | Hook helper | Shared CLI fallback that runs `--no-warm-only` for the Claude prompt handler, which the Pi and Vibe adapters also call |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/skill-advisor-cli-parity.vitest.ts` | Automated test | 10-prompt local-vs-native parity fixture (runs real python3) |
| `runtime/tests/skill-advisor-cli-manifest-parity.vitest.ts` | Automated test | Manifest tool set, descriptions and schemas equal to `TOOL_DEFINITIONS` |
| `runtime/tests/skill-advisor-cli-dual-client.vitest.ts` | Automated test | Two callers against one resident daemon |
| `runtime/tests/skill-advisor-cli-job-semantics.vitest.ts` | Automated test | Rebuild/scan job semantics with measured wall-time under mutation |
| `runtime/tests/skill-advisor-launcher-orphan-reaping.vitest.ts` | Automated test | Real-launcher orphan reaping (killed parent, removed worktree, warm adoption) |
| `runtime/tests/handlers/advisor-trust-gate.vitest.ts` | Automated test | Daemon-side trust-gate enforcement including the env grant |
| `runtime/tests/skill-advisor-cli-stale-daemon-retry.vitest.ts` | Automated test | One retry without the rejected key and no retry for other errors |
| `runtime/tests/skill-advisor-cli-json-stdin.vitest.ts` | Automated test | `--json -` parsing, the per-parameter refusal and stdin validation |

### Related

- [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint) — Stable compat entrypoint
- `features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy` — Python facade (`skill_advisor.py`), untouched by 028
- Playbook counterparts: scenario CL-006 in `../../manual-testing-playbook/manual-testing-playbook.md` plus spec-kit playbook scenarios 427, 431, 432, and 438

## advisor_status Command

Diagnostic-only native command that reports advisor freshness, generation, trust state, skillCount, lastScanAt and lane weights without rebuilding stale state.

Give operators and runtimes a single diagnostic read that summarizes whether advisor state is healthy enough to trust for routing.

### How It Works

`handlers/advisor-status.ts` returns `freshness`, `generation`, `trustState` (with `state` and optional `reason`), `skillCount`, `lastScanAt` and `laneWeights` (the canonical weights for the four lanes). Freshness vocabulary is `live / stale / absent / unavailable`. The status handler is fail-open: even when the daemon is absent, it returns a well-formed envelope describing the shortfall. The CLI's `--warm-only` mode is attach-or-refuse. If no daemon is already running, the CLI writes an error payload to stderr and exits with code `75`.

Every successful read also carries `indexStaleness`, the content-hash comparison that `skill_graph_status` reports as `staleness`. Its shape is `{ state, reason, trackedSkills, freshSourceFiles, changedSourceFiles, missingSourceFiles, staleSkillIds }`, where `state` is `fresh`, `stale` or `unavailable` and `staleSkillIds` is capped at 25 ids. The check opens the SQLite `skill_nodes` rows read-only and compares each stored `content_hash` with the indexer's sanitizer-versioned hash recipe applied to the file on disk, so a source edited after the last indexing pass counts as a changed source file. When `state` is `stale`, a `live` freshness is downgraded to `stale`, `trustState` stops being live, and `errors` gains an entry that names the skill count and points at `advisor_rebuild`. When `state` is `unavailable`, freshness keeps the generation verdict; the reasons are `database_absent`, `index_rows_absent` and `index_read_failed`. The read never creates, migrates or writes the database.

`skillCount` counts skill roots, not metadata files: non-dot directories directly under `.skilled/skills` that hold a `graph-metadata.json`. Nested metadata such as test fixtures is not counted, so the number matches `skill_graph_status.totalSkills` on a clean checkout. `maxMetadataFiles` still caps the scan, and a capped scan adds an `advisor_status metadata scan capped at N files` entry to `errors`.

`hookHealth` appears once a prompt hook has written at least one health record for the workspace, and the key is absent before that. It summarizes the newest 30 records as `{ invocations, rollingP95Ms, rollingFailOpenRate, rollingCacheHitRate, rollingDegradedRate, lastRecordAt }`. `rollingP95Ms` counts cache-hit runs only. `rollingDegradedRate` is the share of answers that came from the CLI's local scorer. `lastRecordAt` is the time of the newest record, so a runtime that stopped writing shows its age.

The status call refuses the two retired health flags, and its error names the flag it refused.

`readAdvisorStatus()` is strictly diagnostic. It reports stale, absent or unavailable advisor state and does not repair it. Operators should call `advisor_rebuild` when status reports stale state or when a forced rebuild is needed.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts` | Handler | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` | CLI | Warm-only error and retryable exit handling |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Schema | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:46-51` | Handler | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Automated test | compact status, the four lane weights and the refused retired health flags |
| `.skilled/skills/system-skilled-advisor/runtime/tests/cli-exit-taxonomy.vitest.ts` | Automated test | retryable daemon exit code |
| `Playbook scenario [NC-002](../../manual-testing-playbook/native-cli-tools/native-status-transitions.md).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [advisor_rebuild Command](#advisor_rebuild-command).
- [Live / Stale / Absent / Unavailable Trust State](features--indexing-and-daemon.md#live--stale--absent--unavailable-trust-state).
- [Lane Weights Configuration](features--scorer-fusion.md#lane-weights-configuration).

## advisor_rebuild Command

Explicit operator command that rebuilds the native advisor skill graph from checked-in skill metadata when advisor_status reports stale, absent or unavailable state.

Give operators an explicit repair path for stale, absent or unavailable advisor state without hiding rebuild side effects inside `advisor_status`.

### How It Works

`advisor_rebuild` is the explicit repair command that keeps rebuild behavior out of `advisor_status`. The handler reads the current status first. If status is `live` and `force` is not true, it skips the rebuild and returns a diagnostic telling the caller to pass `force:true` when a live rebuild is intentional.

When rebuild proceeds, it indexes `.skilled/skills/`, publishes a fresh skill-graph generation with `reason: "advisor_rebuild"`, rereads status and returns freshness before/after, generation before/after, skill count, indexing summary and warnings. `advisor_status` remains diagnostic-only and never repairs stale state.

`advisor_rebuild` mutates advisor state, so the CLI refuses the call unless the caller passes `--trusted` or sets `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1` in the environment. An untrusted call exits 64 with the message `advisor_rebuild requires --trusted or SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED=1`. Example: `node .skilled/bin/skill-advisor.cjs advisor_rebuild --trusted --force true`.

The command manifest and dispatcher register `advisor_rebuild` alongside `advisor_recommend`, `advisor_status` and `advisor_validate`. The CLI exposes nine public commands: four `advisor_*` commands and five `skill_graph_*` commands.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:46-101` | Handler core | Reads status, skips live non-forced rebuilds, indexes skills, publishes generation and returns before/after diagnostics |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts:103-115` | Handler | Serializes the rebuild output and exports the snake_case compatibility alias |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts:342-345` | Handler contract | Documents that status is diagnostic-only and points repair callers to `advisor_rebuild` |
| `.skilled/skills/system-skilled-advisor/runtime/tools/advisor-rebuild.ts:8-17` | Tool descriptor | Declares the command and `force` option |
| `.skilled/skills/system-skilled-advisor/runtime/tools/index.ts:56-70` | Dispatcher | Registers `advisor_rebuild` in the advisor command set |
| `.skilled/skills/system-skilled-advisor/runtime/tools/index.ts:37-43` | Server registry | Includes `advisor_rebuild` in `TOOL_DEFINITIONS` |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/advisor-rebuild.vitest.ts` | Vitest | Covers skip, forced rebuild, stale rebuild and output schema behavior |
| `.skilled/skills/system-skilled-advisor/runtime/tests/schemas/advisor-tool-schemas.vitest.ts` | Vitest | Validates strict input schemas for registered commands |

---

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/advisor-rebuild.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/schemas/advisor-tool-schemas.vitest.ts` | Automated test | Validation reference |

### Related

- [advisor_status Command](#advisor_status-command).
- [Rebuild From Source on Corrupt SQLite](features--indexing-and-daemon.md#rebuild-from-source-on-corrupt-sqlite).

## advisor_validate Command

Native command that returns release-gate slices plus explicit threshold semantics and prompt-safe telemetry/outcome rollups.

Drive release-readiness decisions from real measurements. Consolidate corpus, holdout, parity, safety and latency slices behind one command call, while also exposing the threshold contract and prompt-safe telemetry summaries operators need to interpret the run.

### How It Works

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

The reference baseline slices remain (the latest recorded playbook run did not meet them; see the playbook scenario):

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

`telemetry.outcomes.totals` reports durable outcome counts and `recordedThisRun` reflects any `outcomeEvents` supplied on the validating call.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-validate.ts` | Handler | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Schema | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-validate.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/` | Automated test | Python/TS parity harness |
| `Playbook scenario [NC-003](../../manual-testing-playbook/native-cli-tools/native-validate-slices.md).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
