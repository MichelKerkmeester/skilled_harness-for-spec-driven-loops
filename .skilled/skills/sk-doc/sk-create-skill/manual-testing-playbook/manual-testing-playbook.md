---
title: "sk-create-skill: Manual Testing Playbook"
description: "Operator-facing scenarios for scaffolding standalone skills, building parent hubs, authoring feature catalogs, validating root metadata and preserving routing boundaries."
version: 1.2.10.0
---

# sk-create-skill: Manual Testing Playbook

This playbook is the operator directory for `sk-create-skill`, and each scenario file carries its own execution truth. It covers standalone skill creation, root metadata classes, parent-hub routing files, feature catalog authoring, compiled-routing readiness and packet identity boundaries. This package has no feature catalog of its own. SKL-001 to SKL-006 say so in their source tables. SKL-008 links the sk-doc hub catalog entry for its script. FCR-001 to FCR-006 cover the `sk-create-skill-catalog` mode, which shares this folder and loads `references/catalog/` and `assets/catalog/`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| standalone-skill | SKL-001 | [Scaffold a standalone skill](standalone-skill/scaffold-a-standalone-skill.md) | Concrete use cases, generated shape, cleanup and strict validation. | single |
| standalone-skill | SKL-002 | [Classify standalone root metadata](standalone-skill/classify-standalone-root-metadata.md) | Class S, authored declarations, generated manifests and forbidden hub files. | single |
| standalone-skill | SKL-003 | [Leave quality audits alone](standalone-skill/leave-quality-audits-alone.md) | existing-document review and no new skill scaffold. | single |
| standalone-skill | SKL-009 | [Check a skill against the Skilled format](standalone-skill/check-a-skill-against-the-skilled-format.md) | The deep report rows C1 to C13, the fleet table, the JSON passthrough and the written-nothing boundary. | single |
| standalone-skill | SKL-010 | [Convert an older Skilled skill](standalone-skill/convert-an-older-skilled-skill.md) | The plan, the apply gate, the backup, the router proof, the strict format gate and the no-op rerun. | single |
| standalone-skill | SKL-011 | [Convert a plain skill](standalone-skill/convert-a-plain-skill.md) | The plan, the preservation check, the generated metadata, the strict gate and the integration rows. | single |
| standalone-skill | SKL-012 | [Refuse a hub candidate](standalone-skill/refuse-a-hub-candidate.md) | The named reason, the absent write and the handoff to the parent-hub scaffold. | single |
| parent-hub | SKL-004 | [Author a two-axis parent hub](parent-hub/author-a-two-axis-parent-hub.md) | One modes array, registry parity and workflow-first surface bundles. | single |
| parent-hub | SKL-005 | [Keep ready separate from compiled serving](parent-hub/keep-ready-separate-from-compiled-serving.md) | Fresh onboarding evidence, legacy authority and no runtime claim. | single |
| parent-hub | SKL-006 | [Keep one parent identity](parent-hub/keep-one-parent-identity.md) | hub-owned identity and child packets without graph metadata. | single |
| parent-hub | SKL-008 | [Replay Stage-Two leaf routes](parent-hub/replay-stage-two-leaf-routes.md) | The zero-call default, the per-hub lines and the replay stop line. | single |
| catalog-structure | FCR-001 | [Create the root catalog package](catalog-structure/create-root-catalog-package.md) | The catalog index lives at references/feature-catalog/feature-catalog.md and each detail file holds one heading per feature. | single |
| catalog-structure | FCR-002 | [Preserve root-to-leaf bijection](catalog-structure/preserve-root-leaf-bijection.md) | root-to-leaf bijection for FCR-002. Every root link resolves to one heading anchor in a detail file and every detail file heading appears in the root inventory. | single |
| catalog-scope-and-validation | FCR-005 | [Leave execution matrices to the playbook](catalog-scope-and-validation/leave-execution-matrices-to-playbook.md) | The catalog and playbook boundary for FCR-005. The catalog states current behavior and links to manual validation instead of embedding step-by-step scenarios. | single |
| catalog-scope-and-validation | FCR-006 | [Validate a leaf from the repository root](catalog-scope-and-validation/validate-leaf-from-repository-root.md) | repository-root validation for FCR-006. The root catalog and each detail file are checked with the shared validator and the package validator. | single |
| catalog-source-traceability | FCR-003 | [Anchor a feature in source and tests](catalog-source-traceability/anchor-feature-in-source-and-tests.md) | Source traceability for FCR-003. Every feature has a real code row and a test or playbook row, or the line `No test.`, in its Source table. | single |
| catalog-source-traceability | FCR-004 | [Keep published slugs stable](catalog-source-traceability/keep-published-slugs-stable.md) | Slug stability for FCR-004. Detail file names and feature heading slugs act as linkable paths and should not be renamed without a deliberate migration. | single |

Scenarios: 17 across 5 categories. Next free ID: SKL-013.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A user describes a new skill or parent hub in concrete terms.
2. The mode decides the root class and selects the matching creation path.
3. The operator checks generated files, authored declarations and package structure.
4. The operator validates the final root and records any handoff or runtime boundary.

### Command notation

- Bash commands use `bash: <command>`.
- Node commands use `node <script> <args>`.
- Agent actions use `agent: <instruction>`.
- The arrow `->` separates ordered steps.
- Paths are repository-relative.

### Run order

1. Run standalone class scenarios before parent-hub scenarios.
2. Check generated freshness after authored metadata is complete.
3. Run parent registry and router checks against the named hub path.
4. Keep `ready` manifest inspection separate from compiled-serving claims.
5. Run catalog structure scenarios before catalog source-traceability and scope-and-validation scenarios.
6. Record the exact package path and final status for each scenario.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the owning skill's `manual-testing-playbook/z_benchmark/reports/` folder. Use `SKIP` only with a specific sandbox or runtime blocker.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Read the target folder and any existing root files before editing.
3. Use a clean target path for scaffold scenarios and record the recovery path.
4. Keep generated files under the correct producer and do not hand-edit generated manifests.
5. A scenario may end as `SKIP` only when a named sandbox or runtime blocker prevents execution.
6. Catalog scenarios read `references/catalog/catalog-workflow.md` for the layout rules before authoring or validating a catalog. A new catalog lives at `references/feature-catalog/feature-catalog.md` with detail files at `references/feature-catalog/features--<subject>.md`. Each detail file stays within 40,000 bytes.

### Evidence

- The exact user request
- The selected workflow mode
- The target root and its class
- The exact command sequence and exit statuses
- Authored versus generated file evidence
- Registry and router key sets for parent hubs
- The final package or handoff result
- The scoped working-tree state

Do not infer a root class from a generated manifest. Do not report a parent hub as compiled-serving from a `ready` initialization result.

### Review

1. Resolve standalone versus parent before authoring.
2. Read existing target files before changing them.
3. Check authored and generated file ownership.
4. Confirm paths and registry keys from the final state.
5. Record `PASS`, `FAIL` or `SKIP` with the required reason.

`PASS` requires all checks to agree. `FAIL` covers a wrong root class, stale generated output, missing router parity, an unauthorized artifact or a false runtime claim. `SKIP` requires a specific sandbox or runtime blocker.

Feature verdict rules:
- `PASS`: every mapped scenario passes.
- `FAIL`: one mapped scenario fails.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

The root owns shared class, validation and runtime-boundary policy. A scenario file owns its target, prompt, commands, expected signals, evidence, pass/fail rule and triage.

### Coverage Boundary

The mode must create skill artifacts from the selected standalone or parent path. It must leave existing-document quality audits to `sk-create-quality-control`. It must keep one advisor identity at a parent hub and must not claim compiled serving from a fresh `ready` manifest. Its leaf-route replay must call no model and its replay verdict must stop when the prose arm covers too few gold rows. The catalog mode must place a new catalog in `references/feature-catalog/` with `feature-catalog.md` as index and `features.md` or `features--<subject>.md` as detail files, keep one heading per feature, link each root entry to its heading anchor, and keep each detail file within 40,000 bytes.

## Release

Release is ready only when strict package validation passes, root metadata matches the selected class, parent registry and router keys agree, generated files are fresh and runtime claims stay within the creation workflow's authority.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/init_skill.py` | Standalone and parent scaffolding paths plus compiled-routing initialization | SKL-001 and SKL-005 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/package_skill.py` | Strict skill package structure and frontmatter checks | SKL-001 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Root class, authored and generated metadata, forbidden files and freshness | SKL-002 and SKL-006 |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Parent registry, router, packet and root-router conformance | SKL-004 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/leaf-route-replay.test.cjs` | Router parsing, keyword scoring, gold loading and row scoring, the read recount, the replay verdict and the baseline and verdict math | SKL-008 |
| `.skilled/commands/doctor/scripts/tests/sk-skill-check.test.cjs` | The thirteen rows, the fleet form, the JSON shape, the exit statuses and the fixtures for a plain, pre-migration, canon, dual-declaration and outside-root skill | SKL-009 and SKL-012 |
| `.skilled/commands/doctor/scripts/tests/sk-skill-convert.test.cjs` | The golden router move, idempotence, the refusals, no-replace, the rollback, the preservation check and the temp-repo integration cases | SKL-010, SKL-011 and SKL-012 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py` | Root-to-leaf bijection, source path existence, validation taxonomy, heading parity and package discovery | FCR-001, FCR-002, FCR-003 and FCR-006 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_consolidate_catalog.py` | Catalog consolidation from one-file-per-feature to the flat layout | FCR-001 and FCR-002 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog_layout.py` | The reading layout: tables, one Source table, moved detail and links that follow a feature | FCR-001 and FCR-003 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_validator_fixtures.py` | Paired positive and negative fixtures for each package validator rule | FCR-002, FCR-003 and FCR-006 |
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Single-file structure for the index and detail files | FCR-001 and FCR-006 |
| `.skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py` | Kebab-case naming guard for new catalog content | FCR-001 and FCR-004 |

The gates prove file and schema state. They do not by themselves prove that a new mode is reachable from every routing surface or that a ready manifest serves compiled traffic.
