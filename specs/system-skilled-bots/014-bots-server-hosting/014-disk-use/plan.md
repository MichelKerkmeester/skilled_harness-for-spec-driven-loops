---
title: "Implementation Plan: Disk use on the server"
description: "Two parts are built side by side in their own clones: lean copies, and the clean-up with the disk check. The lead joins them and tests both suites once."
trigger_phrases:
  - "bots disk use plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Disk use on the server

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript, Node and bash |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | Git worktrees below the worktree base, one small stamp under the state root |
| **Testing** | vitest, shell tests and Docker on Linux |

### Overview
A copy is made without its files, the named folders are marked in its own index and the rest is written. The clean-up runs at the start of a run and hands named copies to the reaper that exists. The same place reads the free space and refuses a run when it is low.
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
- [ ] All acceptance criteria met
- [ ] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reuse of the reaper and of git's index marks. One new module, because the runner is long already.

### Key Components
- **Lean copies in `isolation.ts`**: today every copy holds the whole repository
- **`disk-space.ts`**: today nothing reads the free space before a run and nothing cleans up on a server
- **`worktree-reaper.sh --only`**: today it judges every worktree of the repository, a person's own included

### Data Flow
A run wants a copy. The runtime reads the free space of the state root and the worktree base. When a day has passed or the space is low, it names its finished copies to the reaper. It reads the space again, then refuses or makes the copy.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup repeats the git trial with the version of the image. Implementation builds two parts and joins them. Verification proves the hidden change, a low disk and the size in a container, then runs both suites once.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Lean copies, judging, clean-up, refusal and waiting | vitest, `worktree-reaper.test.sh`, `worktree-naming.test.sh` |
| Live | A run of a stub bot on a small disk in a container, size of a lean copy | Docker, one container at a time |
| Whole suites | macOS and Linux once, at the end | `heavy-run` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| git in the image | Internal | Yellow | The trial with its version comes first |
| Docker on the Mac | Internal | Green | The live check moves to CI |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A copy misses files a bot needs, or the clean-up removes a copy that should stay
- **Procedure**: Remove `worktreeLeaveOut` from `bots/config.json` for whole copies. Revert the commit for the rest. No stored data changes shape
<!-- /ANCHOR:rollback -->
