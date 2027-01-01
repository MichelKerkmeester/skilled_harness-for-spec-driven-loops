---
title: "AU-005 Rebuild From Source on Corrupt SQLite"
description: "Manual validation that corruption of the skill graph SQLite database triggers a rebuild-from-source recovery path without crashing the runtime."
trigger_phrases:
  - "au-005"
  - "rebuild from source"
  - "corrupt sqlite advisor"
  - "daemon recovery rebuild"
version: 0.8.7.0
id: AU-005
category: auto_update_daemon
stage: routing
expected_workflow_mode: system-skilled-advisor
expected_leaf_resources:
  - workflow_mode: system-skilled-advisor
    leaf_resource_id: references/feature-catalog/features--cli-surface.md
---

# AU-005 Rebuild From Source on Corrupt SQLite

Prompt: Manual validation that corruption of the skill graph SQLite database triggers a rebuild-from-source recovery path without crashing the runtime.


---

## 1. OVERVIEW

Validate that `advisor_rebuild` recovers from a corrupt advisor SQLite database. `initDb()` in `lib/skill-graph/skill-graph-db.ts` moves the corrupt file aside and opens a new one, the scan fills it from source and the caches reset with the new generation.

---

## 2. SCENARIO CONTRACT

- Disposable workspace copy. Do not corrupt the live repo database.
- Backup of the original `skill-graph.sqlite` captured before corruption.
- Advisor daemon reachable for the copy.
- Operator has shell access to delete or mutate the copied database.
- Every command runs from the root of the copy, with `SPECKIT_IPC_SOCKET_DIR` unset or set to a new
  directory. The copy then gets its own daemon, because the default socket directory has a subfolder
  per database directory. A command started from the live repo reaches the live daemon, also with
  `--workspace-root`.
- The daemon of the copy may keep the database open during the rebuild. The rebuild closes
  that handle, moves the corrupt file aside and opens a new one. `freshness` moves `stale`
  to `live` and the generation advances.

---

## 3. TEST EXECUTION

> **Structure deviation note (007-deferred-final).** This scenario uses a numbered-step plus Expected Signals plus Failure Modes shape instead of the canonical Prompt/Commands/Expected/Evidence/Pass-Fail/Failure-Triage subsections. The deviation is intentional for this skill playbook category to keep scenario semantics tightly bound to runtime output checks. See `references/decisions/deferred-decisions.md` §F34 for rationale.

1. In the disposable copy, run `advisor_status` once so its daemon is up. Then replace `skill-graph.sqlite` with invalid bytes:

```bash
printf 'corrupt' > /tmp/path-to-copy/.skilled/skills/system-skilled-advisor/runtime/database/skill-graph.sqlite
```

2. Detect the failure:

```text
node .skilled/bin/skill-advisor.cjs advisor_status --workspace-root /tmp/path-to-copy --format json
```

3. Trigger rebuild for the copy:

```text
node .skilled/bin/skill-advisor.cjs advisor_rebuild --workspace-root /tmp/path-to-copy --trusted --format json
```

4. Re-check status and call `advisor_recommend` for a known-routable prompt.

### Expected Signals

- Step 2 status shows `freshness: "stale"` and an error that says the integrity check failed and names `advisor_rebuild`.
- Step 3 leaves the old bytes beside the new database as `skill-graph.sqlite.<timestamp>.corrupt`.
- Step 3 rebuild completes without uncaught exceptions.
- Step 4 post-rebuild status is `live` and `advisor_recommend` returns recommendations for the touchstone prompt.
- No stack trace in stderr and no prompt leakage in diagnostics.

### Evidence

BLOCKED before executing Step 1. The scenario contract requires:

```text
- Disposable workspace copy. Do not corrupt the live repo database.
- Backup of the original `skill-graph.sqlite` captured before corruption.
- MCP server reachable for the copy.
- Operator has shell access to delete or mutate the copied database.
```

The scenario command uses an unresolved placeholder path:

```bash
printf 'corrupt' > /tmp/path-to-copy/.opencode/skills/system-skilled-advisor/runtime/database/skill-graph.sqlite
```

The task-level allowed write path is only:

```text
.skilled/skills/system-skilled-advisor/manual-testing-playbook/auto-update-daemon/rebuild-from-source.md
```

No disposable workspace copy path or database backup path was provided, and creating or corrupting `/tmp/path-to-copy/.opencode/skills/system-skilled-advisor/runtime/database/skill-graph.sqlite` would modify a file outside the allowed write path. Therefore Step 1, Step 2, Step 3, and Step 4 were not executed.

### Pass/Fail

BLOCKED - Missing disposable workspace copy and backup required by the scenario contract; the first command would write outside the task-level allowed write path.

### Failure Modes

| Symptom | Detection | Action |
| --- | --- | --- |
| Runtime crashes on corruption | Stack trace reaches user | Block release, rebuild must fail open. |
| Rebuild never succeeds | Status still reports the failed integrity check after the rebuild | Inspect `getDbForScan()` and `initDb()` in `lib/skill-graph/skill-graph-db.ts` and the file permissions. |
| Cache serves stale recommendations | Post-rebuild results still match pre-corruption cache | Verify `lib/freshness/cache-invalidation.ts` fires on generation reset. |

---

## 4. SOURCE FILES

- Scenario [OP-003](../../manual-testing-playbook/operator-h5/unavailable-daemon.md), operator recovery flow.
- Scenario [AU-004](../../manual-testing-playbook/auto-update-daemon/generation-publication.md), generation publication after rebuild.
- Feature [Rebuild From Source on Corrupt SQLite](../../references/feature-catalog/features--indexing-and-daemon.md#rebuild-from-source-on-corrupt-sqlite).
- Source: `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts`.

---

## 5. SOURCE METADATA

- Group: Auto Update Daemon
- Playbook ID: AU-005
- Canonical root source: manual-testing-playbook.md
- Feature file path: auto-update-daemon/rebuild-from-source.md
