---
title: "Implementation Plan: Factory pictures on Linux"
description: "The capture keeps its steps and gets a second lock. A trial today showed that the lock and the browser's own sandbox work together on Linux, which is tighter than on macOS. The self-test is rewritten first, because it is what makes the rest believable."
trigger_phrases:
  - "linux pictures plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Factory pictures on Linux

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
The capture keeps its steps and gets a second lock. A trial today showed that the lock and the browser's own sandbox work together on Linux, which is tighter than on macOS. The self-test is rewritten first, because it is what makes the rest believable.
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
One capture, two locks behind the same call.

### Key Components
- **`capture-lock-linux.ts`**: new, because `sandbox-exec`, `lsof` paths and `chflags` do not exist on Linux
- **`startConfined`**: becomes the one call both locks answer
- **The self-test**: stays the gate before any code of a branch runs

### Data Flow
Export the commit, open the lock, prove it with the self-test, build, start the preview and the browser inside it, take the pictures through the pipe, close the lock with everything in it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup tries the lock on Ubuntu, Debian and in the image. Implementation writes the Linux self-test, then the lock, then the host check. Verification runs the suite on both systems and tries to break out.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The lock's arguments and the refusals | vitest |
| Integration | Capture of a small local page, twice | vitest on Linux and macOS |
| Break out | A page and a build script that try files, network and processes | vitest on Linux |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `bubblewrap` and Chromium | External | Green | No capture on that host |
| Ubuntu LTS for the trial | External | Yellow | A CI runner takes its place |
| Container settings of phase 005 | Internal | Yellow | Only the run in the image waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The lock has an opening
- **Procedure**: Put the macOS stop back in `captureUnavailable`. macOS never uses the new file
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None on a Linux server, Phase 005 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Closing this phase |
<!-- /ANCHOR:phase-deps -->
