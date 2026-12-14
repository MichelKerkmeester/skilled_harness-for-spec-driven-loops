---
title: "Feature Specification: Phase 3: packets-folders-and-docs"
description: "Delete the cli-devin, cli-cursor and cli-deepseek-harness mode packets and the .devin, .cursor and .dsh runtime folders, cut the hub from eight modes to five, and clear every live document that names them."
trigger_phrases:
  - "packets folders and docs"
  - "phase 3 packets folders and docs"
  - "remove devin cursor dsh docs"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: packets-folders-and-docs

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/747-deprecate-devin-cursor-dsh` |
| **Parent Spec** | `../spec.md` |
| **Phase** | 3 of 4 |
| **Predecessor** | `002-runtime-hosting-support` |
| **Successor** | `004-regeneration-changelog-and-sweep` |
| **Handoff Criteria** | The six folders are gone, the hub gate passes with five modes, and residue area `docs` reports `hits=0` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled specification.

**Scope Boundary**: The three executor packets, the three runtime folders, the hub's registries and its own surfaces, and every live document, agent mirror and workflow that names them.

**Dependencies**:
- Phase 1 removed the executor kinds these packets document, and its residue areas report `hits=0`
- Phase 2 removed the hosting support these runtime folders describe, and its residue areas report `hits=0`

**Deliverables**:
- The three mode packets and the three runtime folders deleted
- The hub at five modes, with its conformance gate passing
- Every live document describing five executors and five runtimes
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The hub still advertises eight executor modes, and three of them exist only because Devin, Cursor and DeepSeek Harness ship as runtimes. The three mode packets and the three runtime folders are still on disk, and the docs area holds 9,723 live reference lines that advertise them across the hub surfaces, the root documents, the agent mirrors and the skill docs.

### Purpose
Delete the three mode packets and the three runtime folders, cut the hub to five modes, and clear every live document so nothing advertises a runtime or an executor that no longer exists.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area docs
residue area=docs hits=9723
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '3b:'
PASS: 3b: mode-registry.json declares 8 modes
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete the executor packets `cli-devin`, `cli-cursor` and `cli-deepseek-harness`, and the runtime folders `.devin/`, `.cursor/` and `.dsh/`
- Cut the hub from eight modes to five across its registries, router, leaf manifest, graph metadata, description, `SKILL.md`, `ROUTER.md`, `README.md`, feature catalog, manual-testing playbook and benchmark
- Clear the cross-CLI documents, the five surviving `cli-*` packets, the root documents, the agent sources and their runtime mirrors
- Clear the skill and playbook docs in repo-rules, sk-prompt, sk-doc, sk-code, sk-git, system-skilled-doctor and system-spec-kit

### Out of Scope
- The executor code and hosting support the two earlier phases remove - this phase deletes what documents and registers them, not the behaviour behind them
- The trigger index, compiled routing, the advisor skill graph, retrieval fixtures and new changelog entries - the sweep phase regenerates and writes those
- `specs/` history, released changelog entries and pinned fixtures - rewriting them would falsify the record
- User-level installs (`~/.cursor`, `~/.devin`, a `dsh` binary) - outside this repository

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-cli-orchestration/cli-devin/`, `cli-cursor/`, `cli-deepseek-harness/` | Delete | The three executor packets |
| `.devin/`, `.cursor/`, `.dsh/` | Delete | The three runtime folders |
| `.skilled/skills/system-cli-orchestration/` hub surfaces | Modify | Registry, router, leaf manifest, graph metadata, description, `SKILL.md`, `ROUTER.md`, `README.md`, feature catalog, playbook, benchmark |
| `.skilled/CROSS-CLI.md`, `AGENTS.md`, `README.md`, `SECURITY.md`, `INSTALL-SKILLED.md`, `PUBLIC-RELEASE.md`, `.env.example`, `.gitignore` | Modify | Cross-CLI map and operator-facing documents |
| `.skilled/agents/*`, `.claude/agents/`, `.codex/agents/`, `.opencode/agents/`, `.pi/agents/`, `.vibe/agents/` | Modify | Agent sources and their runtime copies |
| `.skilled/repo-rules/`, `.skilled/skills/{sk-prompt,sk-doc,sk-code,sk-git}/`, `.skilled/skills/system-skilled-doctor/`, `.skilled/skills/system-spec-kit/` | Modify | Skill docs, playbooks and rule cards |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The three executor packets and the three runtime folders no longer exist |
| REQ-002 | The hub declares exactly five modes, and its conformance gate passes |
| REQ-003 | Residue area `docs` reports `hits=0` and exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Every live document describes five executors and five runtimes, and names none of the removed three |
| REQ-005 | The sk-doc validators pass on the hub surfaces this phase edits |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `ls -d .devin .cursor .dsh` and `ls -d .skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}` report no such file for all six paths
- **SC-002**: `parent-skill-check.cjs` prints `OK` and `3b: mode-registry.json declares 5 modes`
- **SC-003**: The residue command prints `residue area=docs hits=0` and exits 0
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 1 and 2 outputs | The docs area still names executor and hosting code they own | Start only when their four residue areas report `hits=0` |
| Risk | A mode left on one hub surface | The hub stays half-routed and one surface still advertises it | Walk every surface the hub gate names, then rerun the gate and the docs residue command |
| Risk | Hand-edited derived JSON | The leaf manifest drifts from its generator | Regenerate the manifest with its own script and let the gate prove byte equality |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase deletes files and rewrites documentation and runs no service, so it sets no performance, security or uptime target.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a hub with five modes still passes its gate; nothing requires a row for a mode that no longer exists.
- Maximum input: the three runtime folders carry the bulk of the deleted files, and the docs area starts at 9,723 reference lines.
- Failure path: a stale mode row on one hub surface fails the gate at `3b`, `5b` or `6b`, and the rule names the surface that still lists it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 22/25 | Six folders deleted, plus the hub surfaces and every live document |
| Risk | 9/25 | Documentation and registry edits, reversible from git |
| Research | 6/20 | Inventory comes from the residue checker and the hub gate |
| **Total** | **37/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose full removal with no backup on 2026-12-13, and the parent decisions D1-D5 bind this phase.
<!-- /ANCHOR:questions -->

---
