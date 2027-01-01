---
title: "Skill Advisor: Indexing and daemon"
description: "Feature catalog for auto-indexing and daemon and freshness."
version: 1.0.10.0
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

# Skill Advisor: Indexing and daemon

[All features](feature-catalog.md) · [Metadata and Label Sanitizers](#metadata-and-label-sanitizers) · [Trust Lanes and Edge Provenance](#trust-lanes-and-edge-provenance) · [Doc-Frontmatter Trigger Harvest](#doc-frontmatter-trigger-harvest) · [Private Skill Containment](#private-skill-containment) · [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher) · [Workspace Single-Writer Lease](#workspace-single-writer-lease) · [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting) · [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication) · [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state) · [Rebuild From Source on Corrupt SQLite](#rebuild-from-source-on-corrupt-sqlite) · [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation)

---

## Metadata and Label Sanitizers

Malformed or malicious text must stay out of the surfaces that affect trust: the SQLite rows, the scorer input, response envelopes, hook briefs and diagnostics. Skill metadata and the labels shown to a caller each have their own sanitizer.

### How it works

#### The metadata sanitizer

- `lib/skill-graph/metadata-sanitizer.ts` cleans the text fields of `graph-metadata.json`.
- `lib/skill-graph/skill-graph-db.ts` calls it before it writes `domains`, `intent_signals` and the `derived` block to SQLite.
- `lib/scorer/projection.ts` calls it again when it loads a skill for scoring, from SQLite or straight from disk.
- It collapses whitespace first.
- It then drops an empty value, a value longer than 512 characters, a value with a control character, one shaped like an instruction and one with a `..` path segment.
- A `source_docs` or `key_files` entry is also dropped when it resolves outside the workspace.

#### The label sanitizer

- `sanitizeSkillLabel()` in `lib/render.ts` cleans one label at a time.
- `handlers/advisor-recommend.ts` applies it to every skill id, mode, redirect and status in the response, and the brief renderer applies it to what a hook prints.
- It strips control characters and rejects a label that holds a line break or is shaped like an instruction.
- A recommendation whose skill id is rejected is left out.

#### Diagnostics

- `lib/metrics.ts` turns the error text of a hook diagnostic into one line of at most 240 characters.

### Limits

- The advisor never writes `graph-metadata.json` through these sanitizers.
- The `derived` block there is authored, and `regenerate-skill-derived.cjs` in `sk-doc` only prunes its dead paths.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/metadata-sanitizer.ts` | Code | cleans skill metadata |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Code | sanitizes rows before the write |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Code | sanitizes metadata before scoring |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Code | cleans a label for a response or brief |
| `.skilled/skills/system-skilled-advisor/runtime/lib/metrics.ts` | Code | shortens diagnostic error text |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Code | sanitizes the response envelope |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-graph-db.vitest.ts` | Test | stored rows and scorer input |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-renderer.vitest.ts` | Test | label rejection |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` | Test | no prompt text in envelopes or diagnostics |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Test | envelope sanitization |
| [AI-002](../../manual-testing-playbook/auto-indexing/sanitizer-boundaries.md) | Playbook | tries both sanitizers at their boundaries |

### Related

- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
- [Trust Lanes and Edge Provenance](#trust-lanes-and-edge-provenance).

---

## Trust Lanes and Edge Provenance

Score evidence by its origin. A trust lane says whether a score came from the skill's author. A `source_kind` stamp records whether a person or a tool wrote a graph edge.

### How it works

#### Trust lanes

- `lib/derived/trust-lanes.ts` names the trust lanes.
- `explicit_author` and `frontmatter` are author lanes, and `applyAgeHaircutToLane()` in `lib/lifecycle/age-haircut.ts` returns their score unchanged.
- Every other lane loses score with age.
- `lib/scorer/lanes/derived.ts` tags everything it scores as `derived_generated`, so the whole derived lane ages.
- That evidence is the trigger phrases, topics, entities and file paths in each skill's authored `derived` block, plus its doc triggers and affordances.
- A `derived.demotion` value between 0 and 1 lowers the lane's score for that skill.

#### Edge provenance

- Skill-graph edge propagation records write provenance.
- The guarded apply path derives `source_kind` server-side from write intent.
- Automated `skill_graph_propagate_enhances` writes stamp `source_kind: "automated"`, while trusted-maintainer writes can stamp `source_kind: "trusted"`.

### Limits

- Automated writes refuse to overwrite existing manual or trusted provenance.
- Legacy edges without `source_kind` remain valid for idempotent reads.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/derived/trust-lanes.ts` | Code | names the trust lanes and which are author lanes |
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Code | ages every lane except an author lane |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/apply-graph-metadata-patch.ts` | Code | derives `source_kind` and guards manual provenance |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/index.ts` | Code | passes write intent into guarded edge apply |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/types.ts` | Code | defines edge source and write-intent types |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/skill-graph/propagate-enhances.ts` | Code | forces automated server intent for propagation writes |
| `.skilled/skills/system-skilled-advisor/runtime/tests/lifecycle-derived-metadata.vitest.ts` | Test | author lanes keep their score, derived lanes age |
| `.skilled/skills/system-skilled-advisor/runtime/tests/cross-skill-edges.vitest.ts` | Test | `source_kind`, manual protection, trusted update and legacy tolerance |
| [AI-003](../../manual-testing-playbook/auto-indexing/provenance-and-trust-lanes.md) | Playbook | tries author lanes, derived aging and edge stamps |

### Related

- [Derived-Lane-Only Age Haircut](features--hooks-lifecycle-and-python.md#derived-lane-only-age-haircut).
- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](features--scorer-fusion.md#lane-contribution-attribution).

---

## Doc-Frontmatter Trigger Harvest

Turn the frontmatter on skill reference and asset docs into a real routing signal. A doc-specific prompt surfaces the owning skill and points at the exact doc to open, without letting doc volume buy routing weight.

### How it works

#### Harvest

- With `SPECKIT_ADVISOR_DOC_TRIGGERS=true`, `skill_graph_scan` walks every skill's `references/` and `assets/` markdown.
- READMEs and feature catalogs are excluded. The walk reaches depth 6 and caps at 200 docs per skill.
- Parsed frontmatter is upserted into a `skill_docs` table (UNIQUE per skill+path, FK-cascade, per-doc content-hash skip, per-skill stale sweep).
- The daemon watcher registers each harvestable doc, so edits re-index the owning skill.
- The harvest reads the frontmatter fields `title`, `description`, `trigger_phrases`, `importance_tier` and `contextType`.

#### Scoring

- At scoring time the sqlite projection loads doc triggers and the `derived_generated` lane scores them.
- Only the top 3 docs per skill score, tier-weighted from constitutional/critical 1.0 down to deprecated 0.2.
- The summed contribution is capped at 0.45.

#### Output

- The lane emits `doc:<path>` evidence.
- The recommend handler sanitizes it (references/assets prefix, no traversal, markdown only) into an optional `matchedDocs` field (max 3).

#### The flag

- Flag off (default) is byte-identical to pre-feature behavior: no writes, no watch targets, no projection rows, no schema field.
- The flag must be present in the launcher's `CHILD_ENV_ALLOWLIST` to reach the daemon child.
- The Python shim harvests the same phrases from disk under the same flag.

### Limits

- The `skill_docs` table stores the parsed frontmatter (`title`, `description`, `trigger_phrases`) verbatim as an internal projection source and never returns it to a caller.
- This `matchedDocs` emission is the only consumer-facing path, so the sanitization here is the single trust boundary.
- Raw frontmatter never escapes the store unsanitized.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/doc-frontmatter.ts` | Code | Flag gate, tier weights, list-aware parser, capped walker |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Code | `skill_docs` DDL + `harvestSkillDocs()` + scan-result counters |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Code | Flag-gated, missing-table-tolerant doc-trigger projection load |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Code | Top-3 tier-weighted doc scoring, 0.45 cap, docs-first evidence |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Code | Sanitized `matchedDocs` extraction, `doc_reference_signal` evidence type |
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts` | Code | `doc-frontmatter` watch targets when the flag is on |
| `.skilled/bin/system-skilled-advisor-launcher.cjs` | Code | `SPECKIT_ADVISOR_DOC_TRIGGERS` in `CHILD_ENV_ALLOWLIST` |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Code | Gate-2 parity harvest merged into both graph-loader paths |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-doc-harvest.vitest.ts` | Test | Parser, walker, flag-gated lifecycle, capping, invariance, sanitization (11 cases) |
| [AI-006](../../manual-testing-playbook/auto-indexing/doc-frontmatter-harvest.md) | Playbook | tries the harvest, doc routing and the flag-off default |

### Related

- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).

---

## Private Skill Containment

A skill whose folder name starts with `local-` belongs to one checkout, usually as a gitignored symlink to a folder in another repository. The local advisor must route it, and no tracked artifact may ever name it. Containment decides which links a scan may follow, so a link's name alone never grants trust.

### How it works

#### The containment check

- Each scan that reads the top level of `.skilled/skills/` meets a `local-*` entry and asks the containment check whether to follow it.
- The check resolves the whole link chain with `realpathSync` and accepts the entry only when the target is a directory inside a trusted root.
- The trusted roots are the skills root itself and each absolute path in `SPECKIT_PRIVATE_SKILL_ROOTS`, joined by the platform path delimiter.
- The per-scan check lives in `private-skill-target.cjs`, so every supported Node version can load it, and `private-skill-target.ts` re-exports it with types.
- It resolves the trusted roots at most once per scan, and only when a `local-*` link is actually met.
- The Python compatibility runtime mirrors the same rule.

#### Writers and the daemon

- The launcher forwards `SPECKIT_PRIVATE_SKILL_ROOTS` to the daemon child through `CHILD_ENV_ALLOWLIST`.
- Every tracked-output writer, such as the graph compiler and the CI metadata gates, skips a `local-*` name before its first filesystem probe instead of calling this check.

### Limits

- A link that points straight at the skills root is refused, because the scan would re-enter its own tree.
- A daemon started without `SPECKIT_PRIVATE_SKILL_ROOTS` skips every private skill whose link points outside the skills root.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/private-skill-target.cjs` | Code | Trusted roots, realpath containment and the per-scan check |
| `.skilled/skills/system-skilled-advisor/runtime/lib/private-skill-target.ts` | Code | Typed wrapper that re-exports the containment rule |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_runtime.py` | Code | Python mirror of the containment rule for the compatibility scans |
| `.skilled/bin/system-skilled-advisor-launcher.cjs` | Code | `SPECKIT_PRIVATE_SKILL_ROOTS` in `CHILD_ENV_ALLOWLIST` |
| `.skilled/skills/system-skilled-advisor/runtime/tests/private-skill-target.vitest.ts` | Test | Trusted and untrusted links, the self-root refusal and the declared roots |
| `.skilled/bin/launcher-private-skill-roots.vitest.ts` | Test | The launcher forwards the variable to the daemon child |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/auto-indexing/private-skill-roots.md` | Playbook | Scenario that names this feature |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher).

---

## Chokidar Narrow-Scope Watcher

Keep the advisor graph fresh without paying the cost of watching the whole workspace. The narrow-scope watcher subscribes only to files that can affect routing.

### How it works

- `lib/daemon/watcher.ts` boots a Chokidar watcher at daemon startup, through `lib/daemon/lifecycle.ts`.
- The scope is each skill's `SKILL.md`, its `ROUTER.md` when it carries one and its `graph-metadata.json`.
- When a skill declares additional tracked files via `derived.key_files` in its graph metadata, those paths are added dynamically.
- Daemon hardening added reindex-storm back-pressure, so rapid bursts of writes debounce into a single reindex event.

### Limits

- Unrelated writes under `.opencode/plugins/`, repo source code or other skill subfolders do not trigger a reindex.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts` | Code | boots the scoped Chokidar watcher |
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lifecycle.ts` | Code | starts the watcher at daemon boot |
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Test | watcher bring-up, scope assertions, debounce checks |
| [AU-001](../../manual-testing-playbook/auto-update-daemon/watcher-narrow-scope.md) | Playbook | tries the narrow scope and the debounce |

### Related

- [Workspace Single-Writer Lease](#workspace-single-writer-lease), single-writer lease.
- [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting), daemon lifecycle.
- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication), generation bump publication.

---

## Workspace Single-Writer Lease

Prevent duplicate daemon writers from corrupting the advisor graph. Exactly one daemon holds the workspace lease, with automatic reclaim when the prior owner dies.

### How it works

- `lib/daemon/lease.ts` acquires a SQLite-backed lease keyed by workspace root.
- A heartbeat row is refreshed at a fixed interval.
- If the heartbeat ages past the reclaim threshold, a new daemon can acquire the lease.
- Readers never block on the lease. `advisor_status` and `advisor_recommend` continue to serve cached or source-driven results even when no writer is active.
- The lease cooperates with `lib/freshness/trust-state.ts` to expose `absent` or `unavailable` trust state when there is no live writer.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lease.ts` | Code | acquires the lease and refreshes the heartbeat |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Code | exposes absent or unavailable state when no writer is live |
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Test | lease acquire, heartbeat and reclaim paths |
| [AU-002](../../manual-testing-playbook/auto-update-daemon/lease-single-writer.md) | Playbook | tries single-writer exclusion and heartbeat reclaim |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher), scope of the writer's work.
- [Daemon Lifecycle and Health Reporting](#daemon-lifecycle-and-health-reporting), lifecycle coordination.
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state), reader-visible trust semantics.

---

## Daemon Lifecycle and Health Reporting

Give operators a predictable daemon lifecycle. Boot is graceful, SIGTERM shutdown is graceful and health reporting through `advisor_status` is always available.

### How it works

#### Boot and shutdown

- `lib/daemon/lifecycle.ts` orchestrates daemon boot by acquiring the workspace lease, starting the watcher, warming freshness state and exposing `trustState` to readers.
- Shutdown responds to SIGTERM, flushes any pending reindex, releases the lease and drains the watcher.
- `advisor_status` returns `generation`, `skillCount`, `lastScanAt`, `trustState` and `laneWeights` regardless of whether the daemon has a live writer.

#### Idle timeout

- The advisor daemon also participates in the shared launcher idle-timeout guardrail.
- `SPECKIT_LAUNCHER_IDLE_TIMEOUT_MIN` defaults to `30`, accepts fractional values for tests and `0` disables the monitor.
- Stdio and IPC socket connect/data/write activity refresh the idle timer so active secondary clients keep the server alive.

#### Launcher death and heartbeat

- The advisor server exits within 30 seconds when its launcher dies and its parent PID changes.
- The launcher passes its own PID when it spawns the server, so a launcher that dies while the server is still starting is caught too.
- After opening its database, the server starts writing `advisor-server.heartbeat` near the top of startup and rewrites the file every 15 seconds.
- The launcher checks every 60 seconds.
- A heartbeat file older than the server start does not count.
- If no heartbeat arrives within 5 minutes after spawn, the server is stale.
- If an existing heartbeat is older than 3 minutes, the launcher sends SIGTERM and then SIGKILL after 5 seconds.
- When more than two check intervals pass between the launcher's own checks, as across a machine sleep, it skips that check, so the server gets one interval to write before the file is judged.
- Heartbeat checks use no IPC traffic, so the 30-minute idle exit still works.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/daemon/lifecycle.ts` | Code | orchestrates boot and SIGTERM shutdown |
| `.skilled/skills/system-skilled-advisor/runtime/lib/ipc/launcher-idle-timeout.ts` | Code | Shared idle-timeout monitor |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts` | Code | returns the health fields |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Test | status envelope assertions |
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Test | boot and shutdown sequence |
| `.skilled/skills/system-skilled-advisor/runtime/tests/launcher-idle-timeout.vitest.ts` | Test | idle timeout parsing and shutdown behavior |
| [AU-003](../../manual-testing-playbook/auto-update-daemon/daemon-lifecycle-shutdown.md) | Playbook | tries boot, health reporting and SIGTERM shutdown |

### Related

- [Workspace Single-Writer Lease](#workspace-single-writer-lease).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

---

## Generation-Tagged Snapshot Publication

Make reindex transitions observable and atomic. Every snapshot carries a monotonically increasing generation, so readers can tell when routing state has advanced and cache layers can invalidate in lockstep.

### How it works

- `lib/freshness/generation.ts` writes the generation counter through a temp-file plus atomic rename.
- Post-commit publication makes the new snapshot visible to readers only after the counter has advanced.
- Generation bumps feed both `advisor_status.generation` and cache invalidation (see `lib/freshness/cache-invalidation.ts`).

### Limits

- Corrupted counters are recovered when recoverable and reported as `unavailable` freshness when not.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/generation.ts` | Code | writes the counter through a temp-file and atomic rename |
| `.skilled/skills/system-skilled-advisor/runtime/lib/generation.ts` | Code | reads the persisted generation counter status |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/cache-invalidation.ts` | Code | invalidates caches when the generation advances |
| `.skilled/skills/system-skilled-advisor/runtime/tests/daemon-freshness-foundation.vitest.ts` | Test | generation bump atomicity |
| [AU-004](../../manual-testing-playbook/auto-update-daemon/generation-publication.md) | Playbook | tries atomic generation bumps and post-commit publication |

### Related

- [Chokidar Narrow-Scope Watcher](#chokidar-narrow-scope-watcher).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

---

## Live / Stale / Absent / Unavailable Trust State

Give every consumer (the CLI, hooks, the OpenCode plugin, the Python shim) a single shared vocabulary for whether advisor state is current, aged, missing or unreadable, without ever blocking the reader.

### How it works

- `lib/freshness/trust-state.ts` classifies state into `live`, `stale`, `absent` or `unavailable`.

| State | Meaning |
| --- | --- |
| `live` | Daemon writer is active and generation is fresh. |
| `stale` | A snapshot is readable but source files changed after it was built. |
| `absent` | No snapshot exists for the workspace. |
| `unavailable` | The daemon is down or the state cannot be read. |

- All consumers fail open: a `stale`, `absent` or `unavailable` state never crashes. The caller gets an explicit state and can decide whether to proceed.

### Limits

- A corrupt database is not a trust state of its own. `advisor_status` then reports `freshness: "stale"` with an error that names `advisor_rebuild`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/trust-state.ts` | Code | classifies the four trust states |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness.ts` | Code | computes freshness from sources and generation |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-freshness.vitest.ts` | Test | state transitions |
| [NC-002](../../manual-testing-playbook/native-cli-tools/native-status-transitions.md) | Playbook | tries live, stale and absent status transitions |
| [OP-001](../../manual-testing-playbook/operator-h5/degraded-daemon.md) | Playbook | tries a degraded daemon and the return to live |
| [OP-002](../../manual-testing-playbook/operator-h5/quarantined-daemon.md) | Playbook | tries quarantine diagnostics in advisor_status |
| [OP-003](../../manual-testing-playbook/operator-h5/unavailable-daemon.md) | Playbook | tries the stale state on a corrupt database |

### Related

- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication).
- [Rebuild From Source on Corrupt SQLite](#rebuild-from-source-on-corrupt-sqlite).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

---

## Rebuild From Source on Corrupt SQLite

Ensure the advisor never gets stuck in an unrecoverable state when SQLite storage is corrupted. The next scan rebuilds the graph from the authoritative source files.

### How it works

#### Corrupt file recovery

- `initDb()` in `lib/skill-graph/skill-graph-db.ts` runs a read-only SQLite `quick_check` before it opens the database for writing.
- On genuine corruption it renames the file to `skill-graph.sqlite.<timestamp>.corrupt` and opens a new one.
- The scan that opened it then fills every row from the `graph-metadata.json` files.

#### Who takes the recovery path

- `advisor_rebuild`, `skill_graph_scan`, the scan at daemon start and the scans of the file watcher all take this path.
- A running daemon keeps the database open, and an open handle does not notice that its file was damaged, emptied or deleted.
- Each scan therefore checks the file first. When its contents are corrupt or gone, the scan closes the handle and lets `initDb()` recover.
- `skill_graph_validate` and `skill_graph_query` open the database for writing. In a process that has no open handle yet they move a corrupt file aside and leave an empty graph until the next scan.

#### Status while the file is corrupt

- While the corrupt file is in place, `advisor_status` reports `stale` with an error that names `advisor_rebuild`, `skill_graph_status` reports `dbStatus: "corrupt"` and the scorer reads the metadata files from disk.

#### After a rebuild

- After a rebuild the stored content hashes match the source files on disk, which is the comparison `advisor_status.indexStaleness` and `skill_graph_status.staleness` read.
- A `stale` index verdict therefore clears once `advisor_rebuild` completes.

#### Schema version

- The skill graph database carries its own schema version, `SCHEMA_VERSION` in `lib/skill-graph/skill-graph-db.ts`, separate from the `schema_version` field in each `graph-metadata.json`.
- A database stored below it is deleted with its `-wal`, `-shm` and `-journal` sidecars on open and rebuilt by the next scan, never migrated in place.
- That discard is implemented by `readOutdatedSchemaVersion`, `removeOutdatedDatabase` and `discardOutdatedDatabase`.

### Limits

- A locked file or a read error is not treated as corruption.
- The two status commands and the scorer never repair anything.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Code | moves a corrupt or outdated file away and indexes the sources |
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/sqlite-integrity.ts` | Code | runs the read-only `quick_check` |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-rebuild.ts` | Code | rebuilds when the check reports corruption and checks the file again afterwards |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-graph-db.vitest.ts` | Test | corrupt and outdated database recovery |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/skill-graph-held-handle-repair.vitest.ts` | Test | rebuild and scan repair the file while the process has it open |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/skill-graph-corrupt-honesty.vitest.ts` | Test | a status read reports corruption and repairs nothing |
| [AU-005](../../manual-testing-playbook/auto-update-daemon/rebuild-from-source.md) | Playbook | tries corrupt SQLite recovery without a crash |
| [OP-003](../../manual-testing-playbook/operator-h5/unavailable-daemon.md) | Playbook | tries rebuild while the daemon holds the database open |
| [LC-004](../../manual-testing-playbook/lifecycle-routing/schema-migration.md) | Playbook | tries outdated schema discard and a rescan from source |

### Related

- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [Generation-Tied Cache Invalidation](#generation-tied-cache-invalidation).

---

## Generation-Tied Cache Invalidation

Prevent stale cache reads after a graph reindex. Every cache entry is tagged with the generation under which it was computed, so a generation bump atomically invalidates affected entries without blowing away the whole cache.

### How it works

- `lib/freshness/cache-invalidation.ts` bumps an internal invalidation epoch whenever the generation advances.
- Prompt cache entries (`lib/prompt-cache.ts`) carry the generation as part of their key, so post-bump hits miss cleanly.
- The 5-minute TTL still applies, but generation-based invalidation fires earlier when source truly changed.
- Lane-attribution scoring caches rebuild alongside the next recommendation call.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/freshness/cache-invalidation.ts` | Code | bumps the invalidation epoch when the generation advances |
| `.skilled/skills/system-skilled-advisor/runtime/lib/prompt-cache.ts` | Code | keys prompt cache entries with the generation |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-prompt-cache.vitest.ts` | Test | prompt cache TTL and invalidation |
| [AU-004](../../manual-testing-playbook/auto-update-daemon/generation-publication.md) | Playbook | tries generation bumps after a reindex |

### Related

- [Generation-Tagged Snapshot Publication](#generation-tagged-snapshot-publication).
- [Live / Stale / Absent / Unavailable Trust State](#live--stale--absent--unavailable-trust-state).
- [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command).
