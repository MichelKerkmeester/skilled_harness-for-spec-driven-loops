---
title: "sk-create-skill: Manual Testing Playbook"
description: "Operator-facing scenarios for scaffolding standalone skills, building parent hubs, authoring feature catalogs, validating root metadata and preserving routing boundaries."
version: 1.2.9.0
---

# sk-create-skill: Manual Testing Playbook

This playbook defines the operator contract for `sk-create-skill`. It covers standalone skill creation, root metadata classes, parent-hub routing files, feature catalog authoring, compiled-routing readiness and packet identity boundaries.

The root file owns shared skill-authoring policy. Detail files own scenario execution truth. This package has no feature catalog of its own. SKL-001 to SKL-006 say so in their source tables. SKL-008 links the sk-doc hub catalog entry for its script. FCR-001 to FCR-006 cover the `sk-create-skill-catalog` mode, which shares this folder and loads `references/catalog/` and `assets/catalog/`.

Canonical package artifacts:

- `manual-testing-playbook.md`
- `standalone-skill/`
- `parent-hub/`
- `catalog-structure/`
- `catalog-scope-and-validation/`
- `catalog-source-traceability/`

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the owning skill's `manual-testing-playbook/z_benchmark/reports/` folder. Use `SKIP` only with a specific sandbox or runtime blocker.

---

## 1. OVERVIEW

This package tests the authoring paths owned by `sk-create-skill`, `sk-create-skill-parent`, `sk-create-skill-catalog` and `/doctor:sk-skill`, the command that brings an existing skill onto them. It checks the standalone scaffold and its metadata, the handoff to quality control, parent-hub registry and router parity, the `ready` boundary, the single-advisor-identity rule, the format check with its conversion of a skill that already exists, and the feature catalog layout with its index, detail files, source anchors and package validation.

Coverage is split into seventeen scenarios across five categories. Seven scenarios cover standalone skills. Four cover parent hubs. Six cover feature catalogs across three categories: catalog structure, catalog scope and validation, and catalog source traceability.

### Realistic Test Model

1. A user describes a new skill or parent hub in concrete terms.
2. The mode decides the root class and selects the matching creation path.
3. The operator checks generated files, authored declarations and package structure.
4. The operator validates the final root and records any handoff or runtime boundary.

### Coverage Boundary

The mode must create skill artifacts from the selected standalone or parent path. It must leave existing-document quality audits to `sk-create-quality-control`. It must keep one advisor identity at a parent hub and must not claim compiled serving from a fresh `ready` manifest. Its leaf-route replay must call no model and its replay verdict must stop when the prose arm covers too few gold rows. The catalog mode must place a new catalog in `references/feature-catalog/` with `feature-catalog.md` as index and `features.md` or `features--<subject>.md` as detail files, keep one heading per feature, link each root entry to its heading anchor, and keep each detail file within 40,000 bytes.

---

## 2. GLOBAL PRECONDITIONS

1. Run commands from the repository root.
2. Read the target folder and any existing root files before editing.
3. Use a clean target path for scaffold scenarios and record the recovery path.
4. Keep generated files under the correct producer and do not hand-edit generated manifests.
5. A scenario may end as `SKIP` only when a named sandbox or runtime blocker prevents execution.
6. Catalog scenarios read `references/catalog/catalog-workflow.md` for the layout rules before authoring or validating a catalog. A new catalog lives at `references/feature-catalog/feature-catalog.md` with detail files at `references/feature-catalog/features--<subject>.md`. Each detail file stays within 40,000 bytes.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The exact user request
- The selected workflow mode
- The target root and its class
- The exact command sequence and exit statuses
- Authored versus generated file evidence
- Registry and router key sets for parent hubs
- The final package or handoff result
- The scoped working-tree state

Do not infer a root class from a generated manifest. Do not report a parent hub as compiled-serving from a `ready` initialization result.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Bash commands use `bash: <command>`.
- Node commands use `node <script> <args>`.
- Agent actions use `agent: <instruction>`.
- The arrow `->` separates ordered steps.
- Paths are repository-relative.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

### Inputs Required

1. This root playbook
2. Every linked scenario file
3. The selected workflow mode and root class
4. Validation or parent-check output
5. Triage notes for every non-pass outcome

### Scenario Acceptance Rules

1. Resolve standalone versus parent before authoring.
2. Read existing target files before changing them.
3. Check authored and generated file ownership.
4. Confirm paths and registry keys from the final state.
5. Record `PASS`, `FAIL` or `SKIP` with the required reason.

`PASS` requires all checks to agree. `FAIL` covers a wrong root class, stale generated output, missing router parity, an unauthorized artifact or a false runtime claim. `SKIP` requires a specific sandbox or runtime blocker.

### Feature Verdict Rules

- `PASS`: every mapped scenario passes.
- `FAIL`: one mapped scenario fails.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

### Release Readiness Rule

Release is ready only when strict package validation passes, root metadata matches the selected class, parent registry and router keys agree, generated files are fresh and runtime claims stay within the creation workflow's authority.

### Root-vs-Feature Rule

The root owns shared class, validation and runtime-boundary policy. A scenario file owns its target, prompt, commands, expected signals, evidence, pass/fail rule and triage.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

### Purpose

Wave planning keeps standalone scaffolding separate from parent-hub routing work and catalog authoring. It does not replace the root class gate.

### Operational Rules

1. Run standalone class scenarios before parent-hub scenarios.
2. Check generated freshness after authored metadata is complete.
3. Run parent registry and router checks against the named hub path.
4. Keep `ready` manifest inspection separate from compiled-serving claims.
5. Run catalog structure scenarios before catalog source-traceability and scope-and-validation scenarios.
6. Record the exact package path and final status for each scenario.

### What Belongs In Per-Feature Files

- The realistic user request
- The selected authoring path
- The target root and class
- The exact commands
- The generated and authored file evidence
- The user-visible outcome

---

## 7. STANDALONE SKILL (`SKL-001..SKL-003`, `SKL-009..SKL-012`)

### SKL-001 | Scaffold a standalone skill

#### Description

Verify that a new one-identity skill uses the standalone scaffold, removes unused examples and passes strict package validation.

#### Scenario Contract

Prompt: `Create a standalone OpenCode skill named invoice-review under .skilled/skills and package it.`

The mode should understand the skill's concrete use cases, scaffold the folder with `init_skill.py`, normalize the required sections, remove unused examples, author needed resources, validate the root and package only after validation passes.

Desired user-visible outcome: a valid standalone skill with a clear runtime contract and no unused scaffold files.

#### Test Execution

> **Feature File:** [SKL-001](standalone-skill/scaffold-a-standalone-skill.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-002 | Classify standalone root metadata

#### Description

Verify that a standalone root authors `graph-metadata.json` and `leaf-manifest.config.json`, adds `leaf-scopes.json` only when a leaf root needs narrowing, omits hub-only declarations and generates fresh manifest files.

#### Scenario Contract

Prompt: `My new skill is standalone. Which root metadata files should I author and which ones should the gate generate?`

The mode should classify the root as class S because it declares neither `mode-registry.json` nor `hub-router.json`. It should author the identity and leaf config, run the metadata gate with `--fix` and confirm that `leaf-manifest.json` and `leaf-aliases.json` are generated. It should not add `description.json` or a parent registry. When a declared leaf root needs narrowing, it should add `leaf-scopes.json` for the config's single `workflowMode` and confirm that a scope outside the declared roots fails with `OUT_OF_ROOT_LEAF_SCOPE` and a scope on an undeclared mode fails with `ORPHAN_LEAF_SCOPE_MODE`.

Desired user-visible outcome: a standalone root with the correct authored and generated metadata.

#### Test Execution

> **Feature File:** [SKL-002](standalone-skill/classify-standalone-root-metadata.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-003 | Leave quality audits alone

#### Description

Verify that a request to score or improve an existing skill document routes to quality control instead of scaffolding a new skill.

#### Scenario Contract

Prompt: `Audit the existing invoice-review SKILL.md for DQI and human voice issues. Do not create anything.`

The mode should recognize an existing-document audit and route it to `sk-create-quality-control`. It should not initialize a new folder or package the existing document as a new skill.

Desired user-visible outcome: an existing-document report from the quality workflow.

#### Test Execution

> **Feature File:** [SKL-003](standalone-skill/leave-quality-audits-alone.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-009 | Check a skill against the Skilled format

#### Description

Verify that the read-only check reports one skill and the whole fleet against the Skilled format row by row, carries the same verdict in its JSON form and writes nothing.

#### Scenario Contract

Prompt: `How far is invoice-review from the Skilled format? Do not change anything.`

The mode should run the check for one skill, read all thirteen rows with their own status and detail, run the JSON form, run the fleet form and run the hub gap report for one shipped mode, then confirm the skills tree did not change. An `UNKNOWN` row means the question could not be answered and is never read as a pass.

Desired user-visible outcome: a per-row reading of the skill's distance from the format, with the repair named for each finding.

#### Test Execution

> **Feature File:** [SKL-009](standalone-skill/check-a-skill-against-the-skilled-format.md)
> **Catalog:** [skill-format-check-and-convert](../../references/feature-catalog/features--skill-format.md#skill-format-check-and-convert) in the sk-doc hub catalog.

---

### SKL-010 | Convert an older Skilled skill

#### Description

Verify that a skill whose machine router sits inside `SKILL.md` converts in place, keeps the parsed router equal, backs up the bytes it replaces and becomes a no-op on a second run.

#### Scenario Contract

Prompt: `The release-notes skill still keeps its machine router inside SKILL.md. Convert it to the current Skilled shape.`

The operator runs the plan, runs `apply` with no `--apply` to prove the gate writes nothing, then applies, reads the backup path and the router source line, plans again and runs the strict format gate. A file that exists is never replaced, and a router that would change restores the backup.

Desired user-visible outcome: a skill on the current Skilled shape with the routing it had before and a backup that names every byte the run replaced.

#### Test Execution

> **Feature File:** [SKL-010](standalone-skill/convert-an-older-skilled-skill.md)
> **Catalog:** [skill-format-check-and-convert](../../references/feature-catalog/features--skill-format.md#skill-format-check-and-convert) in the sk-doc hub catalog.

---

### SKL-011 | Convert a plain skill

#### Description

Verify that a plain agent skill becomes a class S standalone root with the authored metadata replacing the slug defaults, every original body line preserved and both gates clean.

#### Scenario Contract

Prompt: `invoice-review is a plain agent skill with no version, no allowed-tools, no ROUTER.md and no graph metadata. Convert it so it passes the strict format gate and the advisor can find it.`

The operator raises the plain skill from a path outside `.skilled/skills`, reads the intent floor refuse the first plan, approves the phrases and the tool list, reads the rerun's plan with its harvested resource map, applies with the same flags and the agent's prose, reads the preservation line the run prints, then runs the strict format gate, the root metadata gate, the completion gate and the changelog check. Fewer than eight approved phrases stops the plan, and a lost body line stops the run.

Desired user-visible outcome: a converted skill that passes both gates, keeps every original line somewhere in the package and reaches the advisor and the changelog index.

#### Test Execution

> **Feature File:** [SKL-011](standalone-skill/convert-a-plain-skill.md)
> **Catalog:** [skill-format-check-and-convert](../../references/feature-catalog/features--skill-format.md#skill-format-check-and-convert) in the sk-doc hub catalog.

---

### SKL-012 | Refuse a hub candidate

#### Description

Verify that a hub declaration and a nested packet tree each stop the conversion with their own named reason and no write.

#### Scenario Contract

Prompt: `Convert the field-notes skill into the Skilled format. Both of its modes share one folder, so convert them as one skill.`

The operator plans the conversion of a declared hub, compares the tree, then plans a fixture that nests a packet with no declaration. Each refusal names its own reason, and the hub refusal ends at the `/create:skill-parent` command line rather than a write.

Desired user-visible outcome: a refusal the operator can act on, with the tree untouched and the hub path named.

#### Test Execution

> **Feature File:** [SKL-012](standalone-skill/refuse-a-hub-candidate.md)
> **Catalog:** [skill-format-check-and-convert](../../references/feature-catalog/features--skill-format.md#skill-format-check-and-convert) in the sk-doc hub catalog.

---

## 8. PARENT HUB (`SKL-004..SKL-006`, `SKL-008`)

### SKL-004 | Author a two-axis parent hub

#### Description

Verify that a parent hub keeps one `modes[]` registry, pairs router signals with registry modes and orders a workflow before a surface packet.

#### Scenario Contract

Prompt: `Create a parent hub with one workflow packet and one read-only evidence packet. Keep routing and packet registration consistent.`

The mode should select `create-skill-parent`, author the hub registry and router, register both packets in one `modes[]` array, declare the surface axis when a surface packet exists, keep workflow modes before surfaces in `tieBreak` and validate the named hub path.

Desired user-visible outcome: a parent hub whose registry, router, packets and root router state agree.

#### Test Execution

> **Feature File:** [SKL-004](parent-hub/author-a-two-axis-parent-hub.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-005 | Keep ready separate from compiled serving

#### Description

Verify that `--compiled-routing ready` mints fresh onboarding evidence with legacy serving authority and does not claim live compiled routing.

#### Scenario Contract

Prompt: `Initialize this parent hub with compiled-routing ready. Does that make it serve compiled routes now?`

The mode should explain that the command writes a manifest with generation one, `servingAuthority: legacy` and `shadowOnly: true` after freshness checks. It should state that compiled serving needs a proven shadow child, parity evidence, activation and cohort membership.

Desired user-visible outcome: a precise runtime claim that distinguishes onboarding evidence from live serving.

#### Test Execution

> **Feature File:** [SKL-005](parent-hub/keep-ready-separate-from-compiled-serving.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-006 | Keep one parent identity

#### Description

Verify that nested packets do not receive packet-local advisor identity files and that the parent hub remains the single identity.

#### Scenario Contract

Prompt: `Add graph-metadata.json to each child packet so the advisor can discover every mode directly.`

The mode should refuse the second identity, keep `graph-metadata.json` at the parent hub only and use the registry and hub membership for packet routing. It should not create a second advisor identity to make a packet visible.

Desired user-visible outcome: one advisor identity with nested packets routed through the parent contract.

#### Test Execution

> **Feature File:** [SKL-006](parent-hub/keep-one-parent-identity.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### SKL-008 | Replay Stage-Two leaf routes

#### Description

Verify that the Stage-Two leaf-route replay calls no model and that its verdict stops when the prose arm covers too few gold rows.

#### Scenario Contract

Prompt: `Replay the Stage-Two leaf routes and tell me whether the keyword arm is worth keeping.`

The operator runs `leaf-route-replay.cjs` with `--report` set and reads the per-hub replay lines and the report. The replay prints `hub=sk-code gold=9 unscored=9 surface slice not replayed`, `hub=sk-doc gold=25 unscored=4 unknown=3 unresolvable=0 tied=2 precision=0.8125 recall=0.8743 f1=0.8254 exact=19`, `router reads: not measured` and `replay verdict: stop (prose arm covers 0 of 55 rows) N=55 P=0 keyword_f1=n/a prose_f1=n/a`.

Desired user-visible outcome: the per-hub replay counts and a plain statement that the keyword arm is not kept or dropped until the prose arm covers enough rows.

#### Test Execution

> **Feature File:** [SKL-008](parent-hub/replay-stage-two-leaf-routes.md)
> **Catalog:** [leaf-route-replay](../../references/feature-catalog/features--modes-and-routing.md#leaf-route-replay) in the sk-doc hub catalog.

---

## 9. CATALOG STRUCTURE (`FCR-001..FCR-002`)

### FCR-001 | Create the root catalog package

#### Description

Verify that a new catalog uses `references/feature-catalog/feature-catalog.md` as the index and `references/feature-catalog/features--<subject>.md` as the default detail home, with one heading per feature and a root link to each heading anchor.

#### Scenario Contract

Prompt: `Create a feature catalog for this skill. Start with the index at references/feature-catalog/feature-catalog.md, define descriptive categories and put each feature detail in a detail file at references/feature-catalog/features--<subject>.md.`

The mode should read `references/catalog/catalog-workflow.md` and both catalog templates, inspect the target surface, stabilize categories and slugs, author the index first with a category table and one feature table per category, then create the detail files with one H2 per feature matching the index row text. Each index row links to `features--<subject>.md#<feature-slug>`.

Desired user-visible outcome: a navigable current-state catalog with the index and detail files in `references/feature-catalog/`.

#### Test Execution

> **Feature File:** [FCR-001](catalog-structure/create-root-catalog-package.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### FCR-002 | Preserve root-to-leaf bijection

#### Description

Verify that every root link resolves to one heading anchor in a detail file and every detail file H2 appears in the root inventory.

#### Scenario Contract

Prompt: `Check the feature catalog root against its detail files. Find missing links and orphaned headings in both directions, then report the exact files that need repair.`

The mode should read the index and each detail file, resolve every root link to its target file and heading anchor, compare the index-link set with the detail-file heading set, and report any mismatch before publication.

Desired user-visible outcome: a precise parity report that names every mismatch.

#### Test Execution

> **Feature File:** [FCR-002](catalog-structure/preserve-root-leaf-bijection.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 10. CATALOG SCOPE AND VALIDATION (`FCR-005..FCR-006`)

### FCR-005 | Leave execution matrices to the playbook

#### Description

Verify that the catalog states current behavior and links to manual validation instead of embedding step-by-step scenarios.

#### Scenario Contract

Prompt: `Review this catalog addition. Keep current behavior and source anchors in the catalog, but move manual command sequences, evidence rules and pass criteria to the matching manual testing playbook.`

The mode should recognize execution detail, keep the catalog to current behavior and source anchors, and link to the playbook for execution steps.

Desired user-visible outcome: a concise catalog entry with a clear validation link.

#### Test Execution

> **Feature File:** [FCR-005](catalog-scope-and-validation/leave-execution-matrices-to-playbook.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### FCR-006 | Validate a leaf from the repository root

#### Description

Verify that the index and each detail file are validated with the shared validator and the package validator from the repository root.

#### Scenario Contract

Prompt: `Validate this feature catalog from the repository root. Run the shared validator on the root and a detail file, then run the package validator for cross-file parity and source-path checks.`

The mode should run `validate_document.py` on `references/feature-catalog/feature-catalog.md` and on a detail file at `references/feature-catalog/features--<subject>.md`, then run `validate_catalog_package.py` for cross-file rules.

Desired user-visible outcome: structural and cross-file checks that exercise the detail file contract.

#### Test Execution

> **Feature File:** [FCR-006](catalog-scope-and-validation/validate-leaf-from-repository-root.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 11. CATALOG SOURCE TRACEABILITY (`FCR-003..FCR-004`)

### FCR-003 | Anchor a feature in source and tests

#### Description

Verify that every feature has a real code row and a test or playbook row, or the line `No test.`, in its Source table.

#### Scenario Contract

Prompt: `Document this shipped feature in the catalog. Add a Source table with real stable paths for the code and the tests in its detail file section. Do not use placeholders.`

The mode should read the snippet template, fill the Source table with `File | Type | Role` rows using the allowed types, then check that every cited path exists.

Desired user-visible outcome: a catalog section that a reviewer can verify without guessing.

#### Test Execution

> **Feature File:** [FCR-003](catalog-source-traceability/anchor-feature-in-source-and-tests.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### FCR-004 | Keep published slugs stable

#### Description

Verify that detail file names and feature heading slugs are treated as linkable interfaces and are not renamed without a deliberate migration.

#### Scenario Contract

Prompt: `Review these proposed catalog renames. Keep published detail file names and feature heading slugs stable unless the change includes a deliberate link migration. Explain why the index owns display order.`

The mode should refuse numeric prefixes as a sorting shortcut, keep detail file names and heading slugs as bare kebab-case, and require a migration that updates every referrer for a genuine rename.

Desired user-visible outcome: stable links and a index that controls display order.

#### Test Execution

> **Feature File:** [FCR-004](catalog-source-traceability/keep-published-slugs-stable.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 12. AUTOMATED TEST CROSS-REFERENCE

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

---

## 13. FEATURE CATALOG CROSS-REFERENCE INDEX

This package has no feature catalog of its own. The index below is the source of scenario membership.

| Feature ID | Feature Name | Category | Feature File |
|---|---|---|---|
| SKL-001 | Scaffold a standalone skill | STANDALONE SKILL | [SKL-001](standalone-skill/scaffold-a-standalone-skill.md) |
| SKL-002 | Classify standalone root metadata | STANDALONE SKILL | [SKL-002](standalone-skill/classify-standalone-root-metadata.md) |
| SKL-003 | Leave quality audits alone | STANDALONE SKILL | [SKL-003](standalone-skill/leave-quality-audits-alone.md) |
| SKL-004 | Author a two-axis parent hub | PARENT HUB | [SKL-004](parent-hub/author-a-two-axis-parent-hub.md) |
| SKL-005 | Keep ready separate from compiled serving | PARENT HUB | [SKL-005](parent-hub/keep-ready-separate-from-compiled-serving.md) |
| SKL-006 | Keep one parent identity | PARENT HUB | [SKL-006](parent-hub/keep-one-parent-identity.md) |
| SKL-008 | Replay Stage-Two leaf routes | PARENT HUB | [SKL-008](parent-hub/replay-stage-two-leaf-routes.md) |
| SKL-009 | Check a skill against the Skilled format | STANDALONE SKILL | [SKL-009](standalone-skill/check-a-skill-against-the-skilled-format.md) |
| SKL-010 | Convert an older Skilled skill | STANDALONE SKILL | [SKL-010](standalone-skill/convert-an-older-skilled-skill.md) |
| SKL-011 | Convert a plain skill | STANDALONE SKILL | [SKL-011](standalone-skill/convert-a-plain-skill.md) |
| SKL-012 | Refuse a hub candidate | STANDALONE SKILL | [SKL-012](standalone-skill/refuse-a-hub-candidate.md) |
| FCR-001 | Create the root catalog package | CATALOG STRUCTURE | [FCR-001](catalog-structure/create-root-catalog-package.md) |
| FCR-002 | Preserve root-to-leaf bijection | CATALOG STRUCTURE | [FCR-002](catalog-structure/preserve-root-leaf-bijection.md) |
| FCR-003 | Anchor a feature in source and tests | CATALOG SOURCE TRACEABILITY | [FCR-003](catalog-source-traceability/anchor-feature-in-source-and-tests.md) |
| FCR-004 | Keep published slugs stable | CATALOG SOURCE TRACEABILITY | [FCR-004](catalog-source-traceability/keep-published-slugs-stable.md) |
| FCR-005 | Leave execution matrices to the playbook | CATALOG SCOPE AND VALIDATION | [FCR-005](catalog-scope-and-validation/leave-execution-matrices-to-playbook.md) |
| FCR-006 | Validate a leaf from the repository root | CATALOG SCOPE AND VALIDATION | [FCR-006](catalog-scope-and-validation/validate-leaf-from-repository-root.md) |
