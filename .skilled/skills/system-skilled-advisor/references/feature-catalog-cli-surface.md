---
title: "Skill Advisor: COMMAND SURFACE"
description: "Feature catalog for the COMMAND SURFACE category of the system-skilled-advisor skill."
version: 0.8.2.0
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
---

# Skill Advisor: COMMAND SURFACE

| Feature | File |
| --- | --- |
| `advisor_recommend` command | [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) |
| `advisor_rebuild` command | [advisor_rebuild Command](feature-catalog-cli-surface-advisor-rebuild.md#advisor_rebuild-command) |
| `advisor_status` command | [advisor_status Command](feature-catalog-cli-surface-advisor-status.md#advisor_status-command) |
| `advisor_validate` command | [advisor_validate Command](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command) |
| Stable `compat/index.ts` entrypoint | [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint) |
| Legacy name compatibility | [Legacy Name Compatibility](#legacy-name-compatibility) |
| `skill_graph_scan` command | [Skill graph scan](#skill-graph-scan) |
| `skill_graph_query` command | [Skill graph query](#skill-graph-query) |
| `skill_graph_status` command | [Skill graph status](#skill-graph-status) |
| `skill_graph_validate` command | [Skill graph validate](#skill-graph-validate) |
| Daemon-backed `skill-advisor` CLI (9 commands, client-side trusted-mutation gate) | [Daemon-backed skill-advisor CLI](feature-catalog-cli-surface-skill-advisor-cli.md#daemon-backed-skill-advisor-cli) |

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
| `Playbook scenarios [CL-005](../manual-testing-playbook/cli-hooks-and-plugin/opencode-plugin-bridge.md) and [CP-001..CP-004](../manual-testing-playbook/compat-and-disable).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command).
- [OpenCode Plugin](feature-catalog-hooks-and-plugin.md#opencode-plugin).
- [Python CLI Shim (skill_advisor.py)](feature-catalog-python-compat.md#python-cli-shim-skill_advisorpy).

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
| `Playbook scenario [CP-005](../manual-testing-playbook/compat-and-disable/legacy-name-acceptance.md).` | Manual playbook | Source reference |

### Related

- [Daemon-backed skill-advisor CLI](feature-catalog-cli-surface-skill-advisor-cli.md#daemon-backed-skill-advisor-cli).
- [Stable compat/index.ts Entrypoint](#stable-compatindexts-entrypoint).
- [`hooks/skill-advisor-hook.md`](../hooks/skill-advisor-hook.md).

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

- [advisor_rebuild Command](feature-catalog-cli-surface-advisor-rebuild.md#advisor_rebuild-command)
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
