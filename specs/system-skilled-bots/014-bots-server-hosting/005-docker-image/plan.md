---
title: "Implementation Plan: Docker image"
description: "The image holds tools, not the repository, so an update of bots stays a `git pull` and an update of the tools is a new build. Everything that must survive is on volumes. The sandbox question comes first, because it decides whether the image is safe to use."
trigger_phrases:
  - "docker image plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Docker image

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node, with a Dockerfile and YAML where named |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | Files under the bots state root |
| **Testing** | vitest, Docker on Linux and the bots jobs on GitHub |

### Overview
The image holds tools, not the repository, so an update of bots stays a `git pull` and an update of the tools is a new build. Everything that must survive is on volumes. The sandbox question comes first, because it decides whether the image is safe to use.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of `acceptance-criteria.md` reads Met.
- [x] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux Evidence: commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A build in stages, and one small process inside.

### Key Components
- **The image**: new, because a server needs a dozen manual steps today
- **`versions.env`**: new, because five tools at unknown versions cannot be tested
- **`tini`**: a first process that ends lost child processes, which Node does not do

### Data Flow
`compose up` starts `tini`, which starts `bots host serve` from the checkout on its volume. The operator logs in each tool with `docker compose exec`, installs schedules and opens `bots ui` the same way.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup answers the sandbox question. Implementation builds the image, the start file, the guide and the CI job. Verification follows the README on a fresh Linux machine.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Trial | Each tool's sandbox under named settings | Docker |
| Image | Versions, user, rights, health and recreate | A CI job on both processors |
| Manual | The README from start to end | A fresh Linux VM |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phases 001 and 004 | Internal | Yellow | No schedule runs in the container |
| GitHub runners with Docker, both processors | External | Green | The Mac builds ARM, CI only Intel |
| A model login | External | Yellow | A real run waits for the operator, and the stub proves the rest |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A sandbox does not hold or data is lost on recreate
- **Procedure**: Remove the image from the guide. Normal servers do not use any of these files
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 001, Phase 004, Phase 003 before the guide tells people to move to it | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Closing this phase |
<!-- /ANCHOR:phase-deps -->
