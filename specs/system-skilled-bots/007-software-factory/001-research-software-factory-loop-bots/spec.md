---
title: "Feature Specification: Phase 1: Software factory loop bots research"
description: "Ten Sonnet 5.6 medium research iterations over the web, twelve cloned factory repositories and the Skilled code on how to build, fit, gate and extend loop bots that turn tickets, CI failures and upkeep work into reviewed pull requests."
trigger_phrases:
  - "research software factory loop bots"
  - "phase 1 research software factory loop bots"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: Software factory loop bots research

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 |
| **Predecessor** | None |
| **Successor** | 002-factory-live-probe |
| **Handoff Criteria** | `research/research.md` answers or narrows each key question with cited evidence and the packet passes strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is the research child of the software factory packet. It runs one `/deep:research` loop of exactly ten iterations on the native executor, Sonnet 5.6 at medium effort, as the operator asked.

**Scope Boundary**: read-only research over the web, the cloned reference repositories, `system-skilled-bots`, `system-deep-loop` and `system-spec-kit`. No bots code changes.

**Dependencies**:
- Twelve public repositories cloned into the git-ignored `specs/system-skilled-bots/context/repositories/`, listed under "Software factory references" in its `REFERENCE-REPOS.md`. Read only and never run.

**Deliverables**:
- `research/research.md` in this child, with a recommended design per bot, the repo profile, the extension path, the gates and limits, and a phased build order.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator wants loop bots that do factory-style development with the Skilled skills. Several public projects already do parts of this, and the bots runtime already has recipes, queues, events and worktree isolation. It is not known which loop shapes to copy, how a bot should learn a repo's settings, or which runtime gaps block a ticket from becoming a pull request.

### Purpose
A cited design basis that the build phases of this packet can be planned from without another research pass.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: research only. No command is changed. The run records its evidence in research/iterations/.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Compare loop templates for the four first bots: ticket to pull request, CI and bug fixer, review and fix rotation, and upkeep.
- Design one repo profile that carries test commands, branch, spec track, tracker and gates, and one path for making more bots.
- Check what the bots runtime does today for event payloads, chains, branches, pull requests and graph loops, with file and line evidence.
- Study untrusted ticket text, independent review, stuck-loop limits, per-bot gates, a ClickUp trigger and cloud agents as a second stage.

### Out of Scope
- Changing bots code - this phase only researches.
- Installing, building or running anything from a cloned repository - it is untrusted data.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `001-research-software-factory-loop-bots/research/` | Create | The ten-iteration run and its synthesis |
| `001-research-software-factory-loop-bots/*.md` | Create | This packet's spec, plan, tasks and summary |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Run ten iterations through `/deep:research` on Sonnet 5.6 at medium effort | `ls research/iterations/iteration-*.md \| wc -l` prints 10 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Recommend a loop design for each of the four bots, one repo profile, one extension path and a phased build order | `research/research.md` holds each of those sections with citations |
| REQ-003 | Name every runtime gap that blocks a recommended bot | Each gap in `research/research.md` cites the bots file and line it was read from |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
- **SC-002**: Every recommendation in `research/research.md` cites a file and line or a URL, and inferences are marked inferred.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vendor pages describe their own product | Med | Mark vendor claims as such and prefer repository code as evidence |
| Risk | Web pages and cloned repositories carry instructions aimed at agents | Med | Treat every page and file as data and never install, build or run from it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Deep research topic: how to build a first version of a software factory from system-skilled-bots: ready-made loop bots (ticket to pull request, ci and bug fixer, review and fix rotation, upkeep) that use system-spec-kit, sk-code and the other skilled skills, are easy to fit to a user repo through one profile, carry their own human gates and are easy to extend with new bots.

### Research Context
Deep research on this topic is complete. `research/research.md` in this folder stays the canonical record, and the key questions live in `research/deep-research-strategy.md`.
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Source of truth: `research/research.md`. Ten iterations, stop reason maxIterationsReached, 9 of 10 questions answered. Nothing was run live.

- Shape: four bots edit and test but never commit. A feeder without a model picks the work and counts attempts. A publisher without a model checks the diff, commits, pushes and opens the pull request. A person approves the plan and merges.
- Posture: Codex with `workspace-write` in one shared factory clone, one run at a time.
- Skills: v1 uses system-spec-kit, sk-code and its review mode as pinned references plus their scripts. The publisher uses the sk-git message rules. A full `/speckit:*` workflow as carrier is unproven, not ruled out, and the probe tests it.
- Profile: one file per repository, outside the clone in v1 and a `factory` block in `bots/config.json` later.
- Gaps: 28 runtime gaps with file and line. Only one needs a runtime change before a bot ships: a run on an existing pull request branch, which the CI fixer and the fix half of the rotation need.
- Order: probe, profile, publisher, feeder, ticket bot, reviewer bot, upkeep, pull request work folder, CI fixer, rotation, then the runtime and packaging steps.
- Still open: whether a full Skilled workflow runs headless in a bot. Eleven operator decisions are listed in section 11.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:questions -->

---
