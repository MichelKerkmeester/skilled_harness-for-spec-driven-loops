---
title: "Implementation Plan: Container disk warning"
description: "The host check gets three more disk types and one question: is this a container? A small table of cases proves it, and one run of the real check in a container shows it outside the tests."
trigger_phrases:
  - "container disk warning plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Container disk warning

<!-- SPECKIT_LEVEL: 1 -->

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
The host check gets three more disk types and one question: is this a container? A small table of cases proves it, and one run of the real check in a container shows it outside the tests.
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
- [x] All acceptance criteria met Evidence: every row of the criteria and every goal box stands proven.
- [x] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux Evidence: GitHub run 52014112671 on commit dd2a3cf713b passed all six vitest shards, three on macOS and three on Linux.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan, tasks and summary carry the closing state of 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One more refusal in an existing check. No new file.

### Key Components
- **`NON_LOCAL_FILESYSTEMS`**: gets three names, because the check passes them today
- **`HostProbes.isContainer`**: a new read, because btrfs and zfs at `/` look like a normal server without it

### Data Flow
The check reads the mount table, finds the disk under the state root and refuses it by type, or by its place at `/` when the host is a container.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup saves the mount tables of Docker, Podman and a volume as fixtures. Implementation changes the check and its text. Verification runs the cases and the real check in a container.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The disk under the state root | vitest |
| Live | `bots setup --check` in a container with and without a volume | Docker |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Docker on the Mac | Internal | Green | The live check moves to CI |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The check refuses a disk that does last
- **Procedure**: Revert the one commit. No stored data changes shape
<!-- /ANCHOR:rollback -->
