---
title: "Implementation Plan: Jobs without systemd"
description: "The installer already speaks to two schedulers through one set of calls. This adds a third that needs only Node. The hard part is time, so its cases are checked against systemd's own answers."
trigger_phrases:
  - "jobs without systemd plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Jobs without systemd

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
The installer already speaks to two schedulers through one set of calls. This adds a third that needs only Node. The hard part is time, so its cases are checked against systemd's own answers.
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
A third form behind the seam that launchd and systemd already share.

### Key Components
- **`serve-seams.ts`**: new, because the installer needs an answer where neither `launchctl` nor `systemctl` exists
- **`serve.ts`**: new, because someone must start the jobs
- **The property list reader**: exists and is used as it is

### Data Flow
`bots schedule install` writes the job document and marks it loaded. The process sees the change, works out the next time and starts the command. Its state file answers `print` for the installer and `bots status`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup collects the job documents of all kinds and their systemd times. Implementation builds the calls, then the process, then the check. Verification runs a real hour in a container.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Next time, catch up, restart wait and stop, with a fixed clock | vitest |
| Parity | The same job documents through both Linux forms | vitest, `systemd-analyze` in CI |
| Integration | One hour with the stub executor, a kill and a stop | Docker |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 | Internal | Yellow | The host check would approve the wrong disk |
| Node child processes and signals | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A job runs at a wrong time or twice
- **Procedure**: Unset the setting. Without it no code path of this phase runs
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 001 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Closing this phase |
<!-- /ANCHOR:phase-deps -->
