---
title: "Feature Specification: Bladebro with Chromium on Linux"
description: "Bots on a Linux server have no browser, and Chromium fails inside the shipped container. This phase measures why, tries Bladebro with Chromium in throwaway containers and gives the operator a recommendation."
trigger_phrases:
  - "bladebro linux test"
  - "chromium in the bots container"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Bladebro with Chromium on Linux

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 10 |
| **Predecessor** | 009-loop-build-and-landing |
| **Successor** | None |
| **Handoff Criteria** | The report holds every measured row and the operator has a recommendation to decide on |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the Bots server hosting specification.

**Scope Boundary**: Measurement in throwaway containers with test pages. No login, no paid run and no change to what ships.

**Dependencies**:
- The call filter that phase 005 ships
- The capture lock of phase 007, for the row inside the lock

**Deliverables**:
- The test scripts and their logs in `scratch/`
- `scratch/report.md` with a recommendation
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots on a Linux server cannot use a browser. Aside has an app for macOS and Windows only, and Chromium ends early inside the shipped container, so the factory takes no pictures there either.

### Purpose
The operator knows which browser a bot on Linux can use, which container setting it needs and what that setting costs in safety.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Capture suite in the shipped container settings, first alone and then with an open `/proc`:
```text
row a, shipped settings:            Tests  16 failed | 7 passed (23)
row b, systempaths=unconfined:      Tests  12 failed | 11 passed (23)
row b, last words of Chromium:      Check failed: sys_chroot("/proc/self/fdinfo/") == 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Measure Chromium and the capture suite in four settings: shipped, with `chroot` allowed, with an open `/proc` and with both.
- Walk through Bladebro 4.11.0 with Chromium on arm64 and amd64.
- Measure what a page can reach through Bladebro.
- Try Bladebro inside the capture lock and beside it.
- Write the report with a recommendation.

### Out of Scope
- A looser setting in the shipped container - the operator decides that after the report
- A browser in the bots runtime - a later build with its own yes
- An install or update on this Mac - Bladebro 4.8.2 stays here as it is
- A signed-in site, a real browser profile or a site of others - test pages only
- A plain Linux host without a container - that row waits for the operator's server

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `scratch/Dockerfile` | Create | The throwaway image with Chromium and Bladebro |
| `scratch/run-matrix.sh` | Create | The four settings for Chromium and for the capture suite |
| `scratch/walk.sh` | Create | The Bladebro walk and the reach checks |
| `scratch/report.md` | Create | Every row, what it means and the recommendation |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Chromium with its own sandbox is measured under the shipped container settings and under each looser test setting, and the first block of each failed row is named |
| REQ-002 | No test turns off the sandbox of Chromium, adds a capability or uses `privileged`, and the report says which start flags Bladebro itself gives Chromium |
| REQ-003 | The report says what a page can reach through Bladebro: files, services on the same machine and other containers |
| REQ-004 | Nothing in the shipped container, the bots runtime or the Bladebro of this Mac changes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | One fixed Bladebro version opens a page, reads it, clicks, fills a form, takes a picture and keeps its state after a restart on Linux |
| REQ-006 | The walk ran on arm64 and on amd64, or the report says why a processor is missing |
| REQ-007 | The report says whether Bladebro runs inside the capture lock or beside it |
| REQ-008 | The report ends with one recommendation on the container setting and one on a later browser for bots |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `scratch/report.md` has a row with an exit code for each setting, processor and walk step, or the reason why a row is open.
- **SC-002**: The operator can answer the setting question from the first paragraph of the report.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Docker Desktop has its own kernel, so a server can behave differently | Med | The report marks each row with its kernel and leaves the plain host open |
| Risk | amd64 runs under emulation on this Mac, where Chromium can fail for reasons a server does not have | Med | A failed amd64 row names emulation as a possible cause and is not read as a verdict |
| Risk | Bladebro may start Chromium without its sandbox in a container | High | The walk reads the start flags of the running Chromium and reports them |
| Dependency | The npm registry and Debian packages | No image | The versions are fixed in the image and the digest of the Bladebro program is checked |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A page with no text gives an empty read and no crash.
- Maximum input: Not measured, because the walk is about whether it runs and not about its limits.
- Failure path: A browser that cannot start gives a non-zero exit code and its last words in the log.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The operator answered on 2026-12-26 that the shipped container may allow the `chroot` call, asked with the recommendation to allow it only once a browser for bots is built. `goal.md` holds the answer.
<!-- /ANCHOR:questions -->
