---
title: "Feature Specification: Disk use on the server"
description: "Each run of a bot gets its own copy of the repository, kept copies are never cleaned up on a server, and a run starts on a full disk. This phase makes the copies smaller, cleans up daily and refuses a run when the disk is nearly full."
trigger_phrases:
  - "bots disk use"
  - "bots disk use spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Disk use on the server

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 15 |
| **Predecessor** | 013-unlock-from-the-mac |
| **Successor** | 015-nightly-backup |
| **Handoff Criteria** | A changed left-out file keeps its copy, a clean-up removes only finished copies, a low disk refuses a run, and both whole suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the Bots server hosting specification. It lands before the server test of phase 008, although its number is higher.

**Scope Boundary**: The copies a bot works in, their clean-up and the free space check before a run. The data of the bots under the state root keeps its own retention rules.

**Dependencies**:
- None. It needs no server.

**Deliverables**:
- Copies without the folders a repository names in `bots/config.json`
- A daily clean-up that needs no new scheduler
- A refusal by name when the disk is nearly full
- `bots host trees`, a list of kept copies with size and reason
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A run that works in its own copy of this repository writes 3.5 GB. A copy with work in it stays on disk, and on a server nothing removes it later. A run also starts when the disk is almost full, and then fails halfway or damages its own records.

### Purpose
A server that runs bots for months does not fill its disk, and no unsaved work of a bot is lost to win that space.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ bash lean.sh        (throwaway clone of this repository, git 2.54, 2026-12-27)
whole copy              3.5 GB
without research, review, scratch and z_archive folders of specs/
                        1.0 GB in 7 seconds
plain `git status` after a change to a left-out file
                        prints nothing for that file
`git -c core.sparseCheckout=true status` after the same change
                        prints the file
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Leave named folders out of a bot copy, with git's own index marks and no change to the shared git config.
- Keep every change to a left-out file visible to each part that judges, commits or removes a copy.
- Clean up finished copies at the start of a run, at most once a day or when the disk is low.
- Refuse a run with the cause `disk-low` when less than a set space is free, and let a queued request wait.
- List kept copies with size and reason in `bots host trees`.
- Tell in the Docker guide how the host limits its build cache.

### Out of Scope
- Deleting a copy that holds work. Only the operator decides that.
- `git sparse-checkout`, because it changes the config that all copies share.
- A second scheduler or a job on the host.
- Copies that a person made, on the Mac or on a server.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modify | The keys `worktreeLeaveOut` and `minFreeDiskGb` |
| `.skilled/skills/system-skilled-bots/runtime/lib/isolation.ts` | Modify | Lean copies and git calls that see every change |
| `.skilled/skills/system-skilled-bots/runtime/lib/disk-space.ts` | Create | Free space, the clean-up and the list of kept copies |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | The check before a run and the setting for the child |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modify | The cause `disk-low`, which waits |
| `.skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts`, `.skilled/skills/system-skilled-bots/runtime/factory/commit-build.ts` | Modify | See left-out files as they are, never as deleted |
| `.skilled/bin/worktree-reaper.sh` | Modify | `--only <path>` and the same git setting |
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Modify | `create --no-checkout` |
| `.skilled/bin/bots.cjs` | Modify | `bots host trees` |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `.skilled/skills/system-skilled-bots/docker/README.md` | Modify | The keys, the list and the build cache |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A changed, new or deleted-again file in a left-out folder keeps its copy, for the runtime and for the reaper | The cases named `left-out` in `isolation.vitest.ts` and `worktree-reaper.test.sh` pass |
| REQ-002 | A commit made from a lean copy never deletes a left-out file, in a pull request or in the factory | The cases compare the tree of the commit with the base |
| REQ-003 | The clean-up never touches a copy with an open question, a live run, unmerged work or one a person made | One case for each of the four |
| REQ-004 | A run on a disk below the floor is refused as `disk-low` before a copy is made, and a queued request waits with no attempt counted | The cases in `disk-space.vitest.ts` and `request-drain.vitest.ts` pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-005 | Files that steer a bot are never left out: instruction files, `bots/`, the connection config and the bound spec folder | A case names each with a pattern that matches all files |
| REQ-006 | `bots host trees` lists each kept copy with its size and the reason it stays | The case reads both columns |
| REQ-007 | The guide names the setting of Docker that limits the build cache, as its documentation spells it | `rg -n builder docker/README.md` prints the step |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A lean copy of this repository takes at most 1.2 GB where a whole one takes 3.5 GB.
- **SC-002**: With no new key in `bots/config.json` a copy is the same as before.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Plain git hides a change to a left-out file, so a check could call the copy clean | High | Every git call on a copy carries `core.sparseCheckout=true`, and a case proves that the change keeps the copy |
| Risk | The factory builds its commit from a fresh index and would see left-out files as deleted | High | The fresh index takes over the marks of the copy |
| Risk | A bot looks for a file that was left out | Medium | The operator names the folders, and git can still show each file |
| Dependency | git in the image | A version without this behavior would hide changes | The trial runs again in the image |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
