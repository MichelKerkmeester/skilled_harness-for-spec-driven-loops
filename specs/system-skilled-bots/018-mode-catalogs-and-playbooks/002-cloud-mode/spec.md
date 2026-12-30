---
title: "Feature Specification: Phase 2: cloud-mode"
description: "The cloud mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "cloud mode"
  - "phase 2 cloud mode"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: cloud-mode

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 7 |
| **Predecessor** | 001-homes-and-rules |
| **Successor** | 003-creation-mode |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of 7 in the packet on mode catalogs and playbooks.

**Scope Boundary**: only the paths in the table of section 3.

**Dependencies**:
- Phase 001, which gave every page its home

**Deliverables**:
- Write 3 feature pages
- Write 8 scenarios with ids from BOT-230 to BOT-259
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The eight scenarios all need the server of the operator, and four of them start a paid model run. A person who works in this mode cannot test those parts without a new recipe of their own, and an agent has no page that says what they do.

### Purpose
Every feature area of the cloud mode has a page and a free scenario for its happy path, an edge case and a refusal or failure.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find .skilled/skills/system-skilled-bots/skilled-bot-cloud/feature-catalog -mindepth 2 -name '*.md' | wc -l
4
$ find .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l
8
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write 3 feature pages:
  - The refusal of every cloud verb inside a bot run
  - The project setup script `.bots-cloud-setup.sh`
  - The throwaway list `.bots-cloud-throwaway`
- Write 8 scenarios with ids from BOT-230 to BOT-259:
  - The whole job path on the stand-ins, from start to remove
  - The setup script runs on start, and a failed one is named
  - The throwaway list keeps listed files out of the loss naming
  - A package over the byte limit is refused and nothing is written
  - A follow-up to a working job is refused
  - The app switch is refused without a full login
  - A cloud verb inside a bot run is refused
  - A conversation in which a person hands a task to the server and asks how it went
- Add each page to the index of its package
- Run each new command block on the server before it lands

### Out of Scope
- New behaviour of the bots - a fault found on the way is written down and handled on its own
- Paid runs, runs on the live server and real channel messages - each needs a yes of the operator
- A scenario that repeats one that exists - one home and one proof for each behaviour

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/feature-catalog/` | Create and modify | New feature pages and their index rows |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/` | Create and modify | New scenario pages and their index rows |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/feature-catalog -mindepth 2 -name '*.md' \| wc -l` prints at least 7, and `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook -mindepth 2 -name '*.md' \| wc -l` prints at least 16. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4 |
| REQ-002 | Each new command block ran on the server with `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs` and printed what its page expects |
| REQ-003 | Each claim of a new page agrees with the code, checked by a second fresh run and by the lead |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0 |
| REQ-005 | `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double, and every new id lies between BOT-230 and BOT-259 |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every feature area of the cloud mode has a page and a free scenario for its happy path, an edge case and a refusal or failure.
- **SC-002**: The package, link and count checks of this phase exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Stand-ins: `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs` | A scenario would need a paid or live run | Leave that scenario out and record it |
| Risk | A page names an output the code does not print | High | Each block runs on the server before it lands, and its output is set beside the page |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a world with no bot is part of the refusal scenarios where the verb reads bots
- Maximum input: the size limits named in the scope are read from the code, never guessed
- Failure path: a block that fails on the server keeps its page out of `main`
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

