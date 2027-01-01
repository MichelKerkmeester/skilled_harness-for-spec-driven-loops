---
title: "Feature Specification: Phase 3: skilled-rollout"
description: "Convert the other 29 Skilled catalogs in five batches and repair the tests, routers and generated files that name the old paths."
trigger_phrases:
  - "skilled rollout"
  - "phase 3 skilled rollout"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: skilled-rollout

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-converter-and-clickup-pilot |
| **Successor** | 004-barter-copies-and-legacy-removal |
| **Handoff Criteria** | All 30 packages pass, the catalog count is 111, and the public export still withholds the factory |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Store each feature catalog category as one file instead of one file per feature specification.

**Scope Boundary**: Catalogs under `.skilled/skills` and the files that name their paths.

**Dependencies**:
- Michel approved the pilot in phase 2
- No other session holds uncommitted work in the batch being converted

**Deliverables**:
- 29 converted catalogs
- Repaired tests, routers and manifests
- A rebuilt trigger index
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The other 29 catalogs hold 563 files. Tests, routers and manifests name some of them by path, and the public bots export withholds its factory entry by path, so a blind rollout would break gates or publish private content.

### Purpose
Every Skilled catalog uses the new layout with all gates green.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ target count at a 40,000 byte limit, factory kept in place, no folding in sk-git
all packages: 681 -> 174 loose files -> 111 in references/feature-catalog/
system-spec-kit: 79 -> 20, system-deep-loop/runtime: 60 -> 14, system-skilled-advisor: 41 -> 13
$ rg -n 'feature-catalog' public-export.mjs
125:  travel(`${BOT_SKILL}/feature-catalog`),
139:  stay(`${BOT_SKILL}/feature-catalog/factory`, 'factory feature entries stay with the factory'),
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Convert 29 packages in five batches with the phase 2 script
- Keep seven feature files that a router or the validator names by path
- Keep `factory/software-factory.md` at its current path, because the export rule matches that folder and would publish a flat `factory.md`
- Update tests, routers and config that name old paths
- Regenerate manifests, aliases, route bytes and the trigger index with their own generators

### Out of Scope
- Repositories outside Skilled - phase 4 and later work
- Changing what any catalog says - conversion only

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/*/feature-catalog/ and .skilled/skills/*/*/feature-catalog/` | Delete | 563 files become 153 in the `references/` folder of each skill |
| `.skilled/skills/**/manual-testing-playbook/` | Modify | Links point to headings |
| `.skilled/skills/system-skilled-bots/backend/tests/public-export.vitest.ts` | Modify | One case that searches the export for factory detail text |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/fixtures/lane-residue-allowlist.json` | Modify | New paths for the ClickUp and spec-kit entries |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-list-alignment.vitest.ts` | Modify | New paths |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/workflow-invariance.vitest.ts` | Modify | New paths in the allowlist |
| `.skilled/skills/*/leaf-manifest.json and leaf-aliases.json` | Modify | Generator output only |
| `.skilled/skills/system-spec-kit/runtime/data/trigger-index.json` | Modify | Generator output only |
| `.skilled/skills/**/README.md, references/ and `.skilled/hooks/goal/goal-plugin.md`` | Modify | Links and plain mentions of old paths |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/fixtures/` | Modify | Three index sidecars, generator output only |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/scripts/public-export.mjs
.skilled/skills/system-skilled-advisor/ROUTER.md
.skilled/skills/mcp-browser-use/leaf-scopes.json
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The public export contains nothing from `factory/software-factory.md`. The short factory summary that the root file already exports today stays as it is |
| REQ-002 | The five advisor feature files and the browser performance file stay files of their own in `references/`, and their routes name the new paths |
| REQ-003 | Each batch passes its loss check and all owned gates before the next one lands |
| REQ-004 | No feature loses a trigger phrase in the rebuilt index |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | The validator fails on a feature file that is neither pinned nor in a category file |
| REQ-006 | The two description warnings of `system-spec-kit` and the one of the deep-loop runtime are resolved |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `.skilled/skills` holds 111 catalog files, down from 681
- **SC-002**: The validator prints 0 fail and 0 warn over 30 packages
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Staged bots work of another session | The bots batch would collide | Convert bots last, after that work is committed |
| Risk | Folding the factory entry into the root would publish it | High | Keep list entry plus an export test that searches for a sentence found only in the detail file |
| Risk | A generator run in a sparse clone drops most of the index | High | Run generators only in a full worktree and read the deletion count before staging |
| Risk | Route bytes change and block pushes | Medium | Land each batch with its regenerated routing in one commit |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a skill without a catalog is skipped
- Maximum input: `tooling-and-scripts` is 256,034 bytes and splits into eight topic files
- Failure path: a failing batch is reverted alone, the others stay
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


