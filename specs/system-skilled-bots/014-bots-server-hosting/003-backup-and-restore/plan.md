---
title: "Implementation Plan: Backup and restore"
description: "A backup is a packed and encrypted copy with a list of what is in it. The restore is where the thinking is: it treats the copy as old, so it keeps knowledge and drops everything that could act. Proof is a round trip on Linux with waiting work in it."
trigger_phrases:
  - "backup and restore plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Backup and restore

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
A backup is a packed and encrypted copy with a list of what is in it. The restore is where the thinking is: it treats the copy as old, so it keeps knowledge and drops everything that could act. Proof is a round trip on Linux with waiting work in it.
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
Two verbs over one module. The state root stays the one place where bot data lives.

### Key Components
- **`host-backup.ts`**: new, because packing, checking and the rules of a restore belong to no existing module
- **`bots host`**: gets two verbs beside `status`, `role` and `redeploy`
- **The dead letter list**: already exists. Waiting messages go there, because it is the place where an operator decides about sending again

### Data Flow
Backup: check that all is quiet, list the files, `tar`, `age`, file. Restore: open, check every path in a new folder beside the state root, apply the rules, then rename it into place in one step.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists every file kind in the state root and decides keep, drop or change for each. Implementation builds the backup, then the restore, then the text. Verification does the round trip between two Linux containers.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The rule for each file kind, the refusals and bad archives | vitest |
| Integration | Backup in one container, restore in another, with waiting work | Docker, stub executor |
| Manual | The new playbook scenario | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `age` | External | Green | The verb refuses, nothing else changes |
| `tar` on macOS and Linux | External | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A restore loses or repeats something
- **Procedure**: Revert the commit. The verbs change no stored format, so existing data is untouched
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None to build. Phase 006 uses it | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Closing this phase |
<!-- /ANCHOR:phase-deps -->
