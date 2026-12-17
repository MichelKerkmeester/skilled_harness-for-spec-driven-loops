---
title: "Feature Specification: Phase 4: residue-and-machine-cleanup"
description: "Two live Hermes strings survived the deprecation in Skilled, and the user-level Hermes install still sat on the Mac with npm routed through its private Node. This phase removes both."
trigger_phrases:
  - "residue and machine cleanup"
  - "phase 4 residue and machine cleanup"
  - "remove hermes from macbook"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: residue-and-machine-cleanup

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-regeneration-and-alignment-sweep |
| **Successor** | None |
| **Handoff Criteria** | A residue sweep lists only history and third-party mentions |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Hermes deprecation. Phases 1 to 3 removed Hermes from the runtime, the docs and the derived indexes. They left the user-level install and the shell profile out of scope. The operator asked on 2026-12-17 to remove all remnants of Hermes from the Skilled repo and the MacBook.

**Scope Boundary**: live Skilled surfaces and the Mac. `specs/` history and released changelogs stay, by the operator's choice on 2026-12-17.

**Dependencies**:
- The nvm Node 26.13.0 install, which takes over `npm` and `npx` from Hermes's private Node.

**Deliverables**:
- No live Skilled string refers to the Hermes runtime.
- No Hermes Agent file, wrapper or PATH line is left on the Mac.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Two live Skilled strings still named the Hermes runtime: the doctor AGENTS.md manifest gave Hermes as a reason, and a decision-capture test fixture mentioned syncing Hermes. On the Mac, `~/.hermes` still held 3.0 GB, three wrappers in `~/.local/bin` still launched it, and `~/.local/bin/npm` and `npx` pointed into Hermes's private Node, so deleting the folder alone would have broken npm.

### Purpose
Hermes is gone from every live Skilled surface and from the Mac, and npm keeps working.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git grep -in hermes -- . ':!specs' ':!**/changelog/**' ':!**/fixtures/**' ':!**/data/trigger-index.json' ':!**/benchmark/**'
.skilled/commands/doctor/assets/agents-md-manifest.json:684: "why": "Claude reads the root document directly, and Hermes loads both files, ..."
.skilled/hooks/decision-capture/lib/capture-core.test.mjs:443: options: [..., 'Commit orca & sync Hermes', ...]
(plus pi-cache-optimizer, aside-cli-reference, bladebro catalog, org-chart example and cite-drift-redirects, all kept, see Out of Scope)

$ du -sh ~/.hermes
3.0G	/Users/michelkerkmeester/.hermes
$ ls -la ~/.local/bin | grep -i hermes
hermes  hermes-acp  hermes-agent
npm -> /Users/michelkerkmeester/.hermes/node/bin/npm
npx -> /Users/michelkerkmeester/.hermes/node/bin/npx
$ grep -n -i hermes ~/.profile ~/.zshrc
~/.profile:8:# Hermes Agent — ensure ~/.local/bin is on PATH
~/.zshrc:69:# Starts interactive claude, pi, opencode, codex, hermes, devin and cursor-agent sessions
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Drop the Hermes clause from the manifest's `runtime_copies` reason and the Hermes word from the test fixture.
- Repoint `~/.local/bin/npm` and `npx` to nvm Node 26.13.0, then delete the three wrappers and `~/.hermes`.
- Remove the Hermes PATH block from `~/.profile` and the word from the skilled-loop comment in `~/.zshrc`.
- Delete the dangling `.hermes` link folders in the gitignored `barter/fe-partners-app` and `barter/fe-backoffice-app` clones, the Python cache for `~/.hermes` and the macOS recent-documents list for `com.nousresearch.hermes`.

### Out of Scope
- `specs/` history and released changelogs - the operator chose to keep them as the record.
- `derived/history/23` in the manifest - a copy of a released body that the generator rebuilds from tags.
- pi-cache-optimizer's Hermes cache label - it names the Nous Hermes model family, not the runtime.
- The Aside `--agent hermes` value and the `bladebro hermes` command - they document third-party CLIs as they ship.
- The org-chart example's Hermes node and the cite-drift redirect for packet 071 - a fictional agent name and a redirect to history.
- ReactNative and CocoaPods `hermes-engine` caches - Meta's Hermes JavaScript engine, unrelated.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Drop the Hermes clause |
| `.skilled/hooks/decision-capture/lib/capture-core.test.mjs` | Modify | Neutral fixture option |
| `~/.hermes`, `~/.local/bin/hermes*`, `~/.profile`, `~/.zshrc`, `~/.local/bin/npm`, `~/.local/bin/npx` | Delete/Modify | Mac install, outside the repo |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | No Hermes Agent file is left on the Mac | `ls ~/.hermes` fails, `command -v hermes` prints nothing |
| REQ-002 | npm keeps working | `zsh -i -c 'npm --version'` prints 11.20.0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | No live Skilled string names the Hermes runtime | The sweep above lists only the kept third-party and history mentions |
| REQ-004 | The edited surfaces still pass their gates | `agents-md-manifest.cjs --check` passes and the agents-md suites report 0 failures |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `grep -ic hermes ~/.profile ~/.zshrc` prints 0 for both.
- **SC-002**: The manifest check and the agents-md suites pass after the edit.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | nvm Node 26.13.0 | npm breaks if it moves | The `node` shim already points there, so both move together |
| Risk | Deleting `~/.hermes` cannot be undone | High | The operator chose permanent deletion. No process or launchd job used it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
