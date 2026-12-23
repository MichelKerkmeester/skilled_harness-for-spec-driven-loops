---
title: "Rebuild From Source on Corrupt SQLite"
description: "Recovery path that rebuilds the advisor graph from the graph-metadata.json sources when the SQLite database is corrupt or missing."
trigger_phrases:
  - "rebuild from source"
  - "corrupt sqlite recovery"
  - "source driven rebuild"
  - "advisor recovery"
version: 0.8.4.0
---

# Rebuild From Source on Corrupt SQLite

## 1. OVERVIEW

Ensure the advisor never gets stuck in an unrecoverable state when SQLite storage is corrupted. The next scan rebuilds the graph from the authoritative source files.

---

## 2. HOW IT WORKS

`initDb()` in `lib/skill-graph/skill-graph-db.ts` runs a read-only SQLite `quick_check` before it opens the database for writing. On genuine corruption it renames the file to `skill-graph.sqlite.<timestamp>.corrupt` and opens a new one. The scan that opened it then fills every row from the `graph-metadata.json` files. A locked file or a read error is not treated as corruption.

`advisor_rebuild`, `skill_graph_scan`, the scan at daemon start and the scans of the file watcher all take this path. A running daemon keeps the database open, and an open handle does not notice that its file was damaged, emptied or deleted. Each scan therefore checks the file first. When its contents are corrupt or gone, the scan closes the handle and lets `initDb()` recover.

The two status commands and the scorer never repair anything. While the corrupt file is in place, `advisor_status` reports `stale` with an error that names `advisor_rebuild`, `skill_graph_status` reports `dbStatus: "corrupt"` and the scorer reads the metadata files from disk. `skill_graph_validate` and `skill_graph_query` open the database for writing. In a process that has no open handle yet they move a corrupt file aside and leave an empty graph until the next scan.

After a rebuild the stored content hashes match the source files on disk, which is the comparison `advisor_status.indexStaleness` and `skill_graph_status.staleness` read. A `stale` index verdict therefore clears once `advisor_rebuild` completes.

The skill graph database carries its own schema version, `SCHEMA_VERSION` in `lib/skill-graph/skill-graph-db.ts`, separate from the `schema_version` field in each `graph-metadata.json`. A database stored below it is deleted with its `-wal`, `-shm` and `-journal` sidecars on open and rebuilt by the next scan, never migrated in place. That discard is implemented by `readOutdatedSchemaVersion`, `removeOutdatedDatabase` and `discardOutdatedDatabase`.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Daemon and freshness
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `daemon-and-freshness/rebuild-from-source.md`

Related references:

- [05-trust-state.md](../../feature-catalog/daemon-and-freshness/trust-state.md).
- [07-cache-invalidation.md](../../feature-catalog/daemon-and-freshness/cache-invalidation.md).
