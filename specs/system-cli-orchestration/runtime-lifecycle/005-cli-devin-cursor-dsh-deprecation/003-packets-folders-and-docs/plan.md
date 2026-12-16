---
title: "Implementation Plan: Phase 3: packets-folders-and-docs"
description: "Delete the three executor packets and three runtime folders, cut every hub surface from eight modes to five, and clear the live documents, agent mirrors and skill docs that name them."
trigger_phrases:
  - "packets folders and docs plan"
  - "phase 3 packets folders and docs plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: packets-folders-and-docs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON, YAML |
| **Framework** | None |
| **Storage** | None |
| **Testing** | parent-skill-check, the docs residue checker, the sk-doc catalog and playbook validators |

### Overview
Delete the six folders first, so the remaining edges are visible. Then cut every hub surface to five modes, regenerating the leaf manifest with its own script. Clear the live documents last and prove the result with the same gate and validator commands that were run before the first edit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `parent-skill-check.cjs` prints `3b: mode-registry.json declares 5 modes` and `OK: parent-skill-check`
- [ ] The residue command prints `residue area=docs hits=0` and exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Removal, five-mode roster.

### Key Components
- **Hub registries**: `mode-registry.json` and `hub-router.json` decide which modes exist and which route
- **Hub derived surfaces**: `leaf-manifest.json` and `graph-metadata.json` project the registry and are regenerated, never shaped by hand
- **Live documents and mirrors**: the root documents, hub documents, skill docs and the generated runtime copies

### Data Flow
A request reaches the hub through the advisor, and the hub router picks a mode from its intent signals. With three modes removed from the registry, the router signals, tie-break order and bundles cover five, and a request naming a removed runtime gets no route instead of a dead one.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `mode-registry.json`, `hub-router.json` | Declare and route the eight-mode roster | update | Gate rules `3b` and `5b` report five |
| `leaf-manifest.json`, `graph-metadata.json`, `description.json` | Project the registry | update | Gate rules `1a`, `10b-byte-drift` and `10d-reachability` pass with five modes |
| `feature-catalog/`, `manual-testing-playbook/`, `benchmark/` | Describe and exercise the modes | update | Catalog and playbook validators report zero violations |
| Root documents, hub documents, skill docs | Operator-facing description | update | Residue area `docs` reaches zero |
| `.skilled/agents/` and the runtime mirrors | Agent roster and its generated copies | update | Agent-mirror check prints `OK`, runtime-mirror check prints `PASS` |

Required inventories:
- Same-class producers: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area docs --summary`.
- Consumers of changed symbols: the hub gate and the two sk-doc validators named in the Testing Strategy, run before and after.
- Matrix axes: one axis, the executor and runtime roster; every roster that listed a removed mode loses exactly one row.
- Algorithm invariant: no remaining mode's command, environment or routing changes.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the gate, residue and validator baselines. Implementation deletes the six folders, cuts the hub surfaces to five modes and clears the live documents. Verification reruns the gate, both validators and the docs residue command.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Hub registry, router signals, leaf manifest, catalog and playbook packages | `parent-skill-check.cjs`, `validate_catalog_package.py`, `validate-playbook-package.cjs` |
| Integration | Runtime mirrors, agent mirrors, live-document residue | `sync-runtime-mirrors.cjs --check`, `check-agent-mirror-sync.cjs`, `residue-check.cjs` |
| Manual | A request naming a removed executor returns no route, while a Pi request still routes | The hub router and the advisor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 1 and Phase 2 outputs | Internal | Yellow until both phases close | The docs area keeps hits for code this phase does not own |
| Hub generators (`generate-leaf-manifest.cjs`) | Internal | Green | The leaf manifest would have to be hand-shaped, and byte drift would fail |
| sk-doc validators | Internal | Green | The catalog and playbook cannot be proven clean after the cut |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A remaining mode or runtime breaks because of the removal, or the operator reverses the decision.
- **Procedure**: The work lives on branch `worktrees/747-deprecate-devin-cursor-dsh`. Before merge, discard the branch. After merge, `git revert` the merge commit; every deleted file returns from git history.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baseline, phases 1 and 2 | Verification |
| Verification | Implementation | Next phase |
<!-- /ANCHOR:phase-deps -->

---
