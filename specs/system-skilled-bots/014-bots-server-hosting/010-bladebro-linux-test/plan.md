---
title: "Implementation Plan: Bladebro with Chromium on Linux"
description: "Four container settings are compared with one image. Bladebro then walks through a small test site in the settings that work, and a report turns the rows into a recommendation."
trigger_phrases:
  - "bladebro linux test plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Bladebro with Chromium on Linux

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash, a Dockerfile and a small Node test site |
| **Framework** | None. Nothing here becomes part of the runtime |
| **Storage** | Logs in `scratch/` |
| **Testing** | Docker on Linux, arm64 here and amd64 under emulation |

### Overview
One image holds Chromium and Bladebro at fixed versions. The same probes run in each setting, so a difference comes from the setting alone. The report then says what works, what it costs and what is recommended.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved this phase and the trial

### Definition of Done
- [x] All acceptance criteria met Evidence: every box of `goal.md` is ticked.
- [x] `docker ps -a --filter name=sw-blade- -q` prints nothing after the last run Evidence: it printed nothing on 2026-12-27.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One image, several settings.

### Key Components
- **The test filter**: a copy of the shipped call filter that also allows `chroot`. It exists because the last measured block is that call
- **The test site**: a page with text, a button and a form, served inside the container
- **The walk**: the same Bladebro commands in each setting and on each processor

### Data Flow
Build the image, start it in one setting, run the probes, write the log, remove the container.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup builds the image and the test filter. Implementation runs the four settings, the walk, the reach checks and the row inside the lock. Verification reads the logs again, writes the report and has it reviewed.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Setting matrix | Chromium alone and the capture suite in four settings | Docker, vitest |
| Walk | Open, read, click, fill, picture, restart | Bladebro CLI |
| Reach | Files, services on the machine and another container | Bladebro CLI against planted targets |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Docker Desktop on this Mac | Internal | Green | No row can run |
| `bladebro` 4.11.0 from npm | External | Green | No walk |
| A plain Linux server | External | Red | That one row stays open |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test container or image is left behind
- **Procedure**: `docker rm -f` and `docker rmi` for the names that start with `sw-blade-`. No shipped file changes, so there is nothing else to undo
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The call filter of phase 005 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The operator's decision |
<!-- /ANCHOR:phase-deps -->
