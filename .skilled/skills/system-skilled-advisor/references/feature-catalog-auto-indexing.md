---
title: "Skill Advisor: AUTO-INDEXING"
description: "Feature catalog for the AUTO-INDEXING category of the system-skilled-advisor skill."
version: 1.0.6.0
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
---

# Skill Advisor: AUTO-INDEXING

| Feature | File |
| --- | --- |
| Metadata and label sanitizers | [Metadata and Label Sanitizers](#metadata-and-label-sanitizers) |
| Trust lanes and edge provenance | [Trust Lanes and Edge Provenance](#trust-lanes-and-edge-provenance) |
| Doc-frontmatter trigger harvest (flag-gated) | [Doc-Frontmatter Trigger Harvest](#doc-frontmatter-trigger-harvest) |
| Private skill containment | [Private Skill Containment](#private-skill-containment) |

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
| `Playbook scenario [AI-002](../manual-testing-playbook/auto-indexing/sanitizer-boundaries.md).` | Manual playbook | Source reference |

### Related

- [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command).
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
| `Playbook scenario [AI-003](../manual-testing-playbook/auto-indexing/provenance-and-trust-lanes.md).` | Manual playbook | Source reference |

### Related

- [Derived-Lane-Only Age Haircut](feature-catalog-lifecycle-routing.md#derived-lane-only-age-haircut).
- [Analytical Lane Fusion](feature-catalog-scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](feature-catalog-scorer-fusion.md#lane-contribution-attribution).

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
| `Playbook scenario [AI-006](../manual-testing-playbook/auto-indexing/doc-frontmatter-harvest.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](feature-catalog-scorer-fusion.md#analytical-lane-fusion).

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

- [Chokidar Narrow-Scope Watcher](feature-catalog-daemon-and-freshness.md#chokidar-narrow-scope-watcher).
