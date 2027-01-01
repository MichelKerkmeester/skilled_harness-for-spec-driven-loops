---
title: "Skill Advisor: INDEXING AND DAEMON"
description: "Feature catalog for AUTO-INDEXING and DAEMON AND FRESHNESS."
version: 1.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "metadata sanitizer"
  - "sanitizeSkillLabel"
  - "write boundary sanitizer"
  - "skill label hygiene"
  - "edge provenance"
  - "trust lanes derived"
  - "lane source tagging"
  - "source_kind"
  - "doc trigger harvest"
  - "matchedDocs"
  - "skill_docs table"
  - "doc frontmatter routing"
  - "private skill containment"
  - "local skill link"
  - "SPECKIT_PRIVATE_SKILL_ROOTS"
  - "trusted private skill roots"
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

# Skill Advisor: INDEXING AND DAEMON

**AUTO-INDEXING**

| Feature | File |
| --- | --- |
| Metadata and label sanitizers | [Metadata and Label Sanitizers](#metadata-and-label-sanitizers) |
| Trust lanes and edge provenance | [Trust Lanes and Edge Provenance](#trust-lanes-and-edge-provenance) |
| Doc-frontmatter trigger harvest (flag-gated) | [Doc-Frontmatter Trigger Harvest](#doc-frontmatter-trigger-harvest) |
| Private skill containment | [Private Skill Containment](#private-skill-containment) |

**DAEMON AND FRESHNESS**

| Feature | File |
| --- | --- |
| Chokidar narrow-scope watcher | [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher) |
| Workspace single-writer lease | [Workspace Single-Writer Lease](#workspace-single-writer-lease) |
| Daemon lifecycle and health | [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting) |
| Generation-tagged snapshot publication | [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication) |
| Live / stale / absent / unavailable trust state | [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state) |
| Rebuild from source on corrupt SQLite | [Rebuild From Source on Corrupt SQLite](#rebuild-from-source-on-corrupt-sqlite) |
| Generation-tied cache invalidation | [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation) |

## Metadata and Label Sanitizers

Two sanitizers keep unsafe text out of routing: one cleans skill metadata before it is stored or scored, the other cleans the labels in responses and briefs.

Keep malformed or malicious text out of the surfaces that affect trust: SQLite rows, the scorer's input, response envelopes, hook briefs and diagnostics. Skill metadata and the labels shown to a caller each have their own sanitizer.

### How It Works

`lib/skill-graph/metadata-sanitizer.ts` cleans the text fields of `graph-metadata.json`:

1. `lib/skill-graph/skill-graph-db.ts` calls it before it writes `domains`, `intent_signals` and the `derived` block to SQLite.
2. `lib/scorer/projection.ts` calls it again when it loads a skill for scoring, from SQLite or straight from disk.

It collapses whitespace, then drops an empty value, a value longer than 512 characters, a value with a control character, one shaped like an instruction and one with a `..` path segment. A `source_docs` or `key_files` entry is also dropped when it resolves outside the workspace.

`sanitizeSkillLabel()` in `lib/render.ts` cleans one label at a time. `handlers/advisor-recommend.ts` applies it to every skill id, mode, redirect and status in the response, and the brief renderer applies it to what a hook prints. It strips control characters and rejects a label that holds a line break or is shaped like an instruction. A recommendation whose skill id is rejected is left out.

`lib/metrics.ts` turns the error text of a hook diagnostic into one line of at most 240 characters.

The advisor never writes `graph-metadata.json` through these sanitizers. The `derived` block there is authored, and `regenerate-skill-derived.cjs` in `sk-doc` only prunes its dead paths.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/metadata-sanitizer.ts` | Library | cleans skill metadata |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Library | sanitizes rows before the write |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | sanitizes metadata before scoring |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Library | cleans a label for a response or brief |
| `.skilled/skills/system-skilled-advisor/runtime/lib/metrics.ts` | Library | shortens diagnostic error text |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | sanitizes the response envelope |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-graph-db.vitest.ts` | Automated test | stored rows and scorer input |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-renderer.vitest.ts` | Automated test | label rejection |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` | Automated test | no prompt text in envelopes or diagnostics |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Automated test | envelope sanitization |
| `Playbook scenario [AI-002](../../manual-testing-playbook/auto-indexing/sanitizer-boundaries.md).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [Trust Lanes and Edge Provenance](#trust-lanes-and-edge-provenance).

## Trust Lanes and Edge Provenance

The trust lane that decides which scores age, and the source_kind stamp that records who wrote a skill-graph edge.

Weigh evidence by where it came from. A trust lane says whether a score came from the skill's author, and a `source_kind` stamp says whether a person or a tool wrote a graph edge.

### How It Works

`lib/derived/trust-lanes.ts` names the trust lanes. `explicit_author` and `frontmatter` are author lanes, and `applyAgeHaircutToLane()` in `lib/lifecycle/age-haircut.ts` returns their score unchanged. Every other lane loses score with age.

`lib/scorer/lanes/derived.ts` tags everything it scores as `derived_generated`, so the whole derived lane ages. That evidence is the trigger phrases, topics, entities and file paths in each skill's authored `derived` block, plus its doc triggers and affordances. A `derived.demotion` value between 0 and 1 lowers the lane's score for that skill.

Skill-graph edge propagation records write provenance. The guarded apply path derives `source_kind` server-side from write intent: automated `skill_graph_propagate_enhances` writes stamp `source_kind: "automated"`, while trusted-maintainer writes can stamp `source_kind: "trusted"`. Automated writes refuse to overwrite existing manual or trusted provenance, and legacy edges without `source_kind` remain valid for idempotent reads.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/derived/trust-lanes.ts` | Library | names the trust lanes and which are author lanes |
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Library | ages every lane except an author lane |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/apply-graph-metadata-patch.ts` | Library | derives `source_kind` and guards manual provenance |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/index.ts` | Library | passes write intent into guarded edge apply |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/types.ts` | Library | defines edge source and write-intent types |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/skill-graph/propagate-enhances.ts` | Handler | forces automated server intent for propagation writes |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/lifecycle-derived-metadata.vitest.ts` | Automated test | author lanes keep their score, derived lanes age |
| `.skilled/skills/system-skilled-advisor/runtime/tests/cross-skill-edges.vitest.ts` | Automated test | `source_kind`, manual protection, trusted update and legacy tolerance |
| `Playbook scenario [AI-003](../../manual-testing-playbook/auto-indexing/provenance-and-trust-lanes.md).` | Manual playbook | Source reference |

### Related

- [Derived-Lane-Only Age Haircut](features--hooks-lifecycle-and-python.md#derived-lane-only-age-haircut).
- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](features--scorer-fusion.md#lane-contribution-attribution).

## Doc-Frontmatter Trigger Harvest

Flag-gated harvest of reference/asset doc frontmatter into the skill_docs table, scored in the derived lane and surfaced as matchedDocs pointers.

Make the detailed frontmatter on skill reference/asset docs (`title`, `description`, `trigger_phrases`, `importance_tier`, `contextType`) a real routing signal: doc-specific prompts surface the owning skill AND point at the exact doc to open, without letting doc volume buy routing weight.

### How It Works

When `SPECKIT_ADVISOR_DOC_TRIGGERS=true`, `skill_graph_scan` walks every skill's `references/` and `assets/` markdown (READMEs and feature catalogs excluded, depth 6, 200 docs/skill) and upserts parsed frontmatter into a `skill_docs` table (UNIQUE per skill+path, FK-cascade, per-doc content-hash skip, per-skill stale sweep). The daemon watcher registers each harvestable doc so edits re-index the owning skill. At scoring time the sqlite projection loads doc triggers and the `derived_generated` lane scores them — top-3 docs per skill, tier-weighted (constitutional/critical 1.0 down to deprecated 0.2), summed contribution capped at 0.45 — emitting `doc:<path>` evidence that the recommend handler sanitizes (references/assets prefix, no traversal, markdown only) into an optional `matchedDocs` field (max 3). The `skill_docs` table itself stores the parsed frontmatter (`title`, `description`, `trigger_phrases`) verbatim as an internal projection source that is never returned to a caller; this `matchedDocs` emission is the only consumer-facing path, so the sanitization here is the single trust boundary and raw frontmatter never escapes the store unsanitized. Flag off (default) is byte-identical to pre-feature behavior: no writes, no watch targets, no projection rows, no schema field. The flag must be present in the launcher's `CHILD_ENV_ALLOWLIST` to reach the daemon child; the Python shim harvests the same phrases from disk under the same flag.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/doc-frontmatter.ts` | Library | Flag gate, tier weights, list-aware parser, capped walker |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Library | `skill_docs` DDL + `harvestSkillDocs()` + scan-result counters |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | Flag-gated, missing-table-tolerant doc-trigger projection load |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Library | Top-3 tier-weighted doc scoring, 0.45 cap, docs-first evidence |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | Sanitized `matchedDocs` extraction, `doc_reference_signal` evidence type |
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts` | Daemon | `doc-frontmatter` watch targets when the flag is on |
| `.skilled/bin/system-skilled-advisor-launcher.cjs` | Launcher | `SPECKIT_ADVISOR_DOC_TRIGGERS` in `CHILD_ENV_ALLOWLIST` |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Compat | Gate-2 parity harvest merged into both graph-loader paths |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-doc-harvest.vitest.ts` | Automated test | Parser, walker, flag-gated lifecycle, capping, invariance, sanitization (11 cases) |
| `Playbook scenario [AI-006](../../manual-testing-playbook/auto-indexing/doc-frontmatter-harvest.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).

## Private Skill Containment

Local advisor scans follow a top-level local-* skill link only when its real path resolves inside the skills root or a root named in SPECKIT_PRIVATE_SKILL_ROOTS, while tracked-output writers skip it by name.

A skill whose folder name starts with `local-` belongs to one checkout, usually as a gitignored symlink to a folder in another repository. The local advisor must route it, and no tracked artifact may ever name it. Containment decides which links a scan may follow, so a link's name alone never grants trust.

### How It Works

Each scan that reads the top level of `.skilled/skills/` meets a `local-*` entry and asks the containment check whether to follow it. The check resolves the whole link chain with `realpathSync` and accepts the entry only when the target is a directory inside a trusted root. The trusted roots are the skills root itself and each absolute path in `SPECKIT_PRIVATE_SKILL_ROOTS`, joined by the platform path delimiter. A link that points straight at the skills root is refused, because the scan would re-enter its own tree. The per-scan check lives in `private-skill-target.cjs`, so every supported Node version can load it, and `private-skill-target.ts` re-exports it with types. It resolves the trusted roots at most once per scan, and only when a `local-*` link is actually met. The Python compatibility runtime mirrors the same rule.

The launcher forwards `SPECKIT_PRIVATE_SKILL_ROOTS` to the daemon child through `CHILD_ENV_ALLOWLIST`, so a daemon started without it skips every private skill whose link points outside the skills root. Every tracked-output writer, such as the graph compiler and the CI metadata gates, skips a `local-*` name before its first filesystem probe instead of calling this check.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/private-skill-target.cjs` | Library | Trusted roots, realpath containment and the per-scan check |
| `.skilled/skills/system-skilled-advisor/runtime/lib/private-skill-target.ts` | Library | Typed wrapper that re-exports the containment rule |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_runtime.py` | Compat | Python mirror of the containment rule for the compatibility scans |
| `.skilled/bin/system-skilled-advisor-launcher.cjs` | Launcher | `SPECKIT_PRIVATE_SKILL_ROOTS` in `CHILD_ENV_ALLOWLIST` |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/private-skill-target.vitest.ts` | Automated test | Trusted and untrusted links, the self-root refusal and the declared roots |
| `.skilled/bin/launcher-private-skill-roots.vitest.ts` | Automated test | The launcher forwards the variable to the daemon child |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher).

## Chokidar Narrow-Scope Watcher

Narrow-scope Chokidar watcher that subscribes only to SKILL.md, ROUTER.md, graph-metadata.json and dynamic derived.key_files paths.

Keep the advisor graph fresh without incurring the cost of watching the whole workspace. The narrow-scope watcher subscribes only to files that can affect routing: each skill's `SKILL.md`, its `ROUTER.md` when it carries one, its `graph-metadata.json` and any path declared under `derived.key_files`.

### How It Works

`lib/daemon/watcher.ts` boots a Chokidar watcher at daemon startup (through `lib/daemon/lifecycle.ts`) scoped to per-skill `SKILL.md`, `ROUTER.md` and `graph-metadata.json` paths. When a skill declares additional tracked files via `derived.key_files` in its graph metadata, those paths are added dynamically. Unrelated writes under `.opencode/plugins/`, repo source code or other skill subfolders do not trigger a reindex. Daemon hardening added reindex-storm back-pressure so rapid bursts of writes debounce into a single reindex event.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts` | Daemon | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lifecycle.ts` | Daemon | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Automated test | watcher bring-up, scope assertions, debounce checks |
| `Playbook scenario [AU-001](../../manual-testing-playbook/auto-update-daemon/watcher-narrow-scope.md)` | Manual playbook | manual scope validation |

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
| `Playbook scenario [AU-002](../../manual-testing-playbook/auto-update-daemon/lease-single-writer.md).` | Manual playbook | Source reference |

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
| `Playbook scenario [AU-003](../../manual-testing-playbook/auto-update-daemon/daemon-lifecycle-shutdown.md).` | Manual playbook | Source reference |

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
| `Playbook scenario [AU-004](../../manual-testing-playbook/auto-update-daemon/generation-publication.md).` | Manual playbook | Source reference |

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
| `Playbook scenarios [NC-002](../../manual-testing-playbook/native-cli-tools/native-status-transitions.md) and [OP-001..OP-003](../../manual-testing-playbook/operator-h5).` | Manual playbook | Source reference |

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
| `Playbook scenario [AU-005](../../manual-testing-playbook/auto-update-daemon/rebuild-from-source.md), [OP-003](../../manual-testing-playbook/operator-h5/unavailable-daemon.md) and [LC-004](../../manual-testing-playbook/lifecycle-routing/schema-migration.md).` | Manual playbook | Source reference |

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
| `Playbook scenario [AU-004](../../manual-testing-playbook/auto-update-daemon/generation-publication.md).` | Manual playbook | Source reference |

### Related

- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
