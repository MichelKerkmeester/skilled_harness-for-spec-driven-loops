---
title: "Skill Advisor: DAEMON AND FRESHNESS"
description: "Feature catalog for the DAEMON AND FRESHNESS category of the system-skilled-advisor skill."
version: 0.8.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "daemon watcher"
  - "chokidar narrow scope"
  - "skill.md watcher"
  - "key_files watcher"
  - "daemon lease"
  - "single writer lease"
  - "heartbeat reclaim"
  - "workspace lease"
  - "daemon lifecycle"
  - "daemon boot shutdown"
  - "sigterm daemon"
  - "daemon health"
  - "generation counter"
  - "snapshot publication"
  - "post commit publication"
  - "atomic reindex"
  - "trust state"
  - "live stale absent unavailable"
  - "freshness vocabulary"
  - "fail open trust"
  - "rebuild from source"
  - "corrupt sqlite recovery"
  - "source driven rebuild"
  - "advisor recovery"
  - "cache invalidation"
  - "generation tied cache"
  - "prompt cache invalidation"
  - "targeted invalidation"
---

# Skill Advisor: DAEMON AND FRESHNESS

| Feature | File |
| --- | --- |
| Chokidar narrow-scope watcher | [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher) |
| Workspace single-writer lease | [Workspace Single-Writer Lease](#workspace-single-writer-lease) |
| Daemon lifecycle and health | [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting) |
| Generation-tagged snapshot publication | [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication) |
| Live / stale / absent / unavailable trust state | [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state) |
| Rebuild from source on corrupt SQLite | [Rebuild From Source on Corrupt SQLite](#rebuild-from-source-on-corrupt-sqlite) |
| Generation-tied cache invalidation | [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation) |

## Chokidar Narrow-Scope Watcher

Narrow-scope Chokidar watcher that subscribes only to ../SKILL.md, ../ROUTER.md, graph-metadata.json and dynamic derived.key_files paths.

Keep the advisor graph fresh without incurring the cost of watching the whole workspace. The narrow-scope watcher subscribes only to files that can affect routing: each skill's `../SKILL.md`, its `../ROUTER.md` when it carries one, its `graph-metadata.json` and any path declared under `derived.key_files`.

### How It Works

`lib/daemon/watcher.ts` boots a Chokidar watcher at daemon startup (through `lib/daemon/lifecycle.ts`) scoped to per-skill `../SKILL.md`, `../ROUTER.md` and `graph-metadata.json` paths. When a skill declares additional tracked files via `derived.key_files` in its graph metadata, those paths are added dynamically. Unrelated writes under `.opencode/plugins/`, repo source code or other skill subfolders do not trigger a reindex. Daemon hardening added reindex-storm back-pressure so rapid bursts of writes debounce into a single reindex event.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts` | Daemon | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lifecycle.ts` | Daemon | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Automated test | watcher bring-up, scope assertions, debounce checks |
| `Playbook scenario [AU-001](../manual-testing-playbook/auto-update-daemon/watcher-narrow-scope.md)` | Manual playbook | manual scope validation |

### Related

- [Workspace Single-Writer Lease](#workspace-single-writer-lease), single-writer lease.
- [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting), daemon lifecycle.
- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication), generation bump publication.

## Workspace Single-Writer Lease

SQLite-backed workspace lease with heartbeat and stale-lease reclaim that guarantees a single daemon writer per workspace.

Prevent duplicate daemon writers from corrupting the advisor graph by ensuring exactly one daemon holds the workspace lease, with automatic reclaim when the prior owner dies.

### How It Works

`lib/daemon/lease.ts` acquires a SQLite-backed lease keyed by workspace root. A heartbeat row is refreshed at a fixed interval. If the heartbeat ages past the reclaim threshold, a new daemon can acquire the lease. Readers never block on the lease, `advisor_status` and `advisor_recommend` continue to serve cached or source-driven results even when no writer is active. The lease cooperates with `lib/freshness/trust-state.ts` to expose `absent` or `unavailable` trust state when there is no live writer.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lease.ts` | Daemon | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Automated test | lease acquire, heartbeat and reclaim paths |
| `Playbook scenario [AU-002](../manual-testing-playbook/auto-update-daemon/lease-single-writer.md).` | Manual playbook | Source reference |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher), scope of the writer's work.
- [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting), lifecycle coordination.
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state), reader-visible trust semantics.

## Daemon Lifecycle and Health Reporting

Daemon boot, shutdown, SIGTERM handling and health reporting that make daemon state observable without coupling readers to writer state.

Give operators a predictable daemon lifecycle: graceful boot, graceful SIGTERM shutdown and always-available health reporting exposed through `advisor_status`.

### How It Works

`lib/daemon/lifecycle.ts` orchestrates daemon boot by acquiring the workspace lease, starting the watcher, warming freshness state and exposing `trustState` to readers. Shutdown responds to SIGTERM, flushes any pending reindex, releases the lease and drains the watcher. `advisor_status` returns `generation`, `skillCount`, `lastScanAt`, `trustState` and `laneWeights` regardless of whether the daemon has a live writer.

The advisor daemon also participates in the shared launcher idle-timeout guardrail. `SPECKIT_LAUNCHER_IDLE_TIMEOUT_MIN` defaults to `30`, accepts fractional values for tests, and `0` disables the monitor. Stdio and IPC socket connect/data/write activity refresh the idle timer so active secondary clients keep the server alive.

The advisor server exits within 30 seconds when its launcher dies and its parent PID changes. The launcher passes its own PID when it spawns the server, so a launcher that dies while the server is still starting is caught too. After opening its database, it starts writing `advisor-server.heartbeat` near the top of startup. It rewrites the file every 15 seconds. The launcher checks every 60 seconds. A heartbeat file older than the server start does not count. If no heartbeat arrives within 5 minutes after spawn, the server is stale. If an existing heartbeat is older than 3 minutes, the launcher sends SIGTERM and then SIGKILL after 5 seconds. When more than two check intervals pass between the launcher's own checks, as across a machine sleep, it skips that check, so the server gets one interval to write before the file is judged. Heartbeat checks use no IPC traffic, so the 30-minute idle exit still works.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lifecycle.ts` | Daemon | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/ipc/launcher-idle-timeout.ts` | IPC lifecycle | Shared idle-timeout monitor |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts` | Handler | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Automated test | status envelope assertions |
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Automated test | boot and shutdown sequence |
| `.skilled/skills/system-skilled-advisor/runtime/tests/launcher-idle-timeout.vitest.ts` | Automated test | idle timeout parsing and shutdown behavior |
| `Playbook scenario [AU-003](../manual-testing-playbook/auto-update-daemon/daemon-lifecycle-shutdown.md).` | Manual playbook | Source reference |

### Related

- [Workspace Single-Writer Lease](#workspace-single-writer-lease).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

## Generation-Tagged Snapshot Publication

Generation counter plus post-commit publication that make reindex transitions atomic and visible to readers without partial-write leakage.

Make reindex transitions observable and atomic. Every snapshot is tagged with a monotonically increasing generation so readers can tell when routing state has advanced and cache layers can invalidate in lockstep.

### How It Works

`lib/freshness/generation.ts` writes the generation counter through a temp-file plus atomic rename. Post-commit publication makes the new snapshot visible to readers only after the counter has advanced. Corrupted counters are recovered when recoverable and reported as `unavailable` freshness when not. Generation bumps feed both `advisor_status.generation` and cache invalidation (see `lib/freshness/cache-invalidation.ts`).

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/generation.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/generation.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/cache-invalidation.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Automated test | generation bump atomicity |
| `Playbook scenario [AU-004](../manual-testing-playbook/auto-update-daemon/generation-publication.md).` | Manual playbook | Source reference |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

## Live / Stale / Absent / Unavailable Trust State

Fail-open trust state vocabulary that lets readers interpret freshness without blocking on the daemon.

Give every consumer (the CLI, hooks, the OpenCode plugin, the Python shim) a single shared vocabulary for describing whether advisor state is current, aged, missing or unreadable, without ever blocking the reader.

### How It Works

`lib/freshness/trust-state.ts` classifies state into `live`, `stale`, `absent` or `unavailable`. The semantics are:

| State | Meaning |
| --- | --- |
| `live` | Daemon writer is active and generation is fresh. |
| `stale` | A snapshot is readable but source files changed after it was built. |
| `absent` | No snapshot exists for the workspace. |
| `unavailable` | The daemon is down or the state cannot be read. |

A corrupt database is not a trust state of its own. `advisor_status` then reports `freshness: "stale"` with an error that names `advisor_rebuild`.

All consumers fail open: a `stale`, `absent` or `unavailable` state never crashes. The caller gets an explicit state and can decide whether to proceed.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-freshness.vitest.ts` | Automated test | state transitions |
| `Playbook scenarios [NC-002](../manual-testing-playbook/native-cli-tools/native-status-transitions.md) and [OP-001..OP-003](../manual-testing-playbook/operator-h5).` | Manual playbook | Source reference |

### Related

- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication).
- [Rebuild From Source on Corrupt SQLite](#rebuild-from-source-on-corrupt-sqlite).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

## Rebuild From Source on Corrupt SQLite

Recovery path that rebuilds the advisor graph from the graph-metadata.json sources when the SQLite database is corrupt or missing.

Ensure the advisor never gets stuck in an unrecoverable state when SQLite storage is corrupted. The next scan rebuilds the graph from the authoritative source files.

### How It Works

`initDb()` in `lib/skill-graph/skill-graph-db.ts` runs a read-only SQLite `quick_check` before it opens the database for writing. On genuine corruption it renames the file to `skill-graph.sqlite.<timestamp>.corrupt` and opens a new one. The scan that opened it then fills every row from the `graph-metadata.json` files. A locked file or a read error is not treated as corruption.

`advisor_rebuild`, `skill_graph_scan`, the scan at daemon start and the scans of the file watcher all take this path. A running daemon keeps the database open, and an open handle does not notice that its file was damaged, emptied or deleted. Each scan therefore checks the file first. When its contents are corrupt or gone, the scan closes the handle and lets `initDb()` recover.

The two status commands and the scorer never repair anything. While the corrupt file is in place, `advisor_status` reports `stale` with an error that names `advisor_rebuild`, `skill_graph_status` reports `dbStatus: "corrupt"` and the scorer reads the metadata files from disk. `skill_graph_validate` and `skill_graph_query` open the database for writing. In a process that has no open handle yet they move a corrupt file aside and leave an empty graph until the next scan.

After a rebuild the stored content hashes match the source files on disk, which is the comparison `advisor_status.indexStaleness` and `skill_graph_status.staleness` read. A `stale` index verdict therefore clears once `advisor_rebuild` completes.

The skill graph database carries its own schema version, `SCHEMA_VERSION` in `lib/skill-graph/skill-graph-db.ts`, separate from the `schema_version` field in each `graph-metadata.json`. A database stored below it is deleted with its `-wal`, `-shm` and `-journal` sidecars on open and rebuilt by the next scan, never migrated in place. That discard is implemented by `readOutdatedSchemaVersion`, `removeOutdatedDatabase` and `discardOutdatedDatabase`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Library | moves a corrupt or outdated file away and indexes the sources |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/sqlite-integrity.ts` | Library | runs the read-only `quick_check` |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts` | Handler | rebuilds when the check reports corruption and checks the file again afterwards |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-graph-db.vitest.ts` | Automated test | corrupt and outdated database recovery |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/skill-graph-held-handle-repair.vitest.ts` | Automated test | rebuild and scan repair the file while the process has it open |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/skill-graph-corrupt-honesty.vitest.ts` | Automated test | a status read reports corruption and repairs nothing |
| `Playbook scenario [AU-005](../manual-testing-playbook/auto-update-daemon/rebuild-from-source.md), [OP-003](../manual-testing-playbook/operator-h5/unavailable-daemon.md) and [LC-004](../manual-testing-playbook/lifecycle-routing/schema-migration.md).` | Manual playbook | Source reference |

### Related

- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

## Generation-Tied Cache Invalidation

Targeted cache invalidation that ties prompt-cache and attribution-cache entries to generation so stale reads are impossible after a reindex.

Prevent stale cache reads after a graph reindex. Every cache entry is tagged with the generation under which it was computed. A generation bump atomically invalidates affected entries without blowing away the whole cache.

### How It Works

`lib/freshness/cache-invalidation.ts` bumps an internal invalidation epoch whenever the generation advances. Prompt cache entries (`lib/prompt-cache.ts`) carry the generation as part of their key so post-bump hits miss cleanly. The 5-minute TTL still applies, but generation-based invalidation fires earlier when source truly changed. Lane-attribution scoring caches rebuild alongside the next recommendation call.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/cache-invalidation.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/prompt-cache.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-prompt-cache.vitest.ts` | Automated test | prompt cache TTL and invalidation |
| `Playbook scenario [AU-004](../manual-testing-playbook/auto-update-daemon/generation-publication.md).` | Manual playbook | Source reference |

### Related

- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command).
