---
title: "Feature Specification: Upgrade and rollback test"
description: "No test shows that data of an older version still works after an update, or that you can go back. This phase adds one drill: fill the old version, update, check, go back and check again."
trigger_phrases:
  - "upgrade and rollback test"
  - "upgrade and rollback test spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Upgrade and rollback test

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 9 |
| **Predecessor** | 005-docker-image |
| **Successor** | 007-linux-pictures |
| **Handoff Criteria** | The drill passes from the last release to main and back |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Bots server hosting specification.

**Scope Boundary**: One drill with the stub executor. It repairs nothing by itself. A fault it finds gets its own fix.

**Dependencies**:
- Phase 003, because going back can need the backup
- Phase 005, for the run in the image

**Deliverables**:
- A drill script
- A CI job that runs it from the last release
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
We test that a few old files still read, but not that a host with real data survives an update. An operator who updates finds out by doing it, and has no proven way back.

### Purpose
Before a release we know that a host with open work survives the update and the way back.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/system-skilled-bots/runtime/tests/fixtures | rg 'v1'
approval-index-v1.json
queue-v1-entry.json

$ git tag | tail -1
v4.2.2.2
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fill a state root with the last release: an open question, a waiting message, a conversation, a memory fact, a stored secret, a schedule and a run.
- Update the checkout to the tested commit and check that each of them still reads and can be used.
- Go back to the release with the backup made before the update. Also try the old version on the new data once, to learn whether it reads, refuses or skips.
- Run the drill in CI before a release and by hand on demand.
- Do the same with the image: the old and the new image, one after the other, on the same volumes.

### Out of Scope
- Every old version - the last release is what people update from. Another tag can be named by hand
- Real models - the stub executor is enough, and paid runs wait for the operator
- Repairing what the drill finds - a finding gets its own change, so the drill stays a judge

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs` | Create | Fill, update, check, go back, check |
| `.skilled/skills/system-skilled-bots/scripts/README.md` | Modify | What it does and how to run it |
| `.github/workflows/bots-runtime.yml` | Modify | One Linux job that runs it |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | The way back, in the upgrade section |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The drill fills seven kinds of data with the old version's own commands | Its report lists the seven kinds |
| REQ-002 | After the update every kind reads the same and the open question can be answered | The drill exits 0 from the last release to main |
| REQ-003 | The way back is the old version with the backup from before the update. Without the backup the old version either reads a kind in full or refuses it by name, and never skips it in silence | The report has two rows per kind for the way back, one with and one without the backup |
| REQ-004 | The drill can fail | With one changed schema number in a scratch copy it exits 1 and names the kind |
| REQ-006 | Going from the old image to the new one and back keeps the seven kinds, also when the Node version changes | The drill with `--image` exits 0. The first drill builds both images from two versions files, since no released image exists yet |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | It touches nothing outside its own temp folder | The real state root has the same listing before and after |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node upgrade-drill.cjs --from v4.2.2.2` exits 0 on Linux.
- **SC-002**: The guide's way back is the one the drill walks.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The old release lacks `bots host backup` | Certain for the first drill | The first drill copies the folder itself. From the next release on it uses the verb |
| Risk | It makes CI slower | Low | One job, only when bots files change, with a limit of ten minutes |
| Dependency | Both versions install with `npm ci` | An old package is gone | The job keeps the npm cache of the release |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
