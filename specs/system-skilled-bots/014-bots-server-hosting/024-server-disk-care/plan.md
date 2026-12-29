---
title: "Implementation Plan: Phase 24: server-disk-care"
description: "One server script measures and limits the disk use, and the unlock job of the Mac passes the warning on."
trigger_phrases:
  - "server disk care plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 24: server-disk-care

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash 3.2 on the Mac, Bash 5 on the server |
| **Framework** | None |
| **Storage** | `/etc/server-space.conf` and `/etc/docker/daemon.json` on the server, one time stamp on the Mac |
| **Testing** | Vitest with stand-in programs, then the server |

### Overview
The server decides whether space is low, with limits that its owner sets. The Mac only asks and shows. So a user without a Mac uses the same check from a scheduler of their own.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The whole bots suite prints no failed test on the Mac and on Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One script owns the measuring and the limits. The door and the Mac only pass its answer on.

### Key Components
- **`server-space.sh setup [--server-gb <n>] [--bots-gb <n>] [--cache-gb <n>] [--bots-path <dir>]`**: installs itself in `/usr/local/sbin`, writes the limits and sets the cache limit
- **`server-space.sh check [--short]`**: compares and exits 0 or 3. `--short` prints one line for the Mac
- **`server-space.sh show`**: free space, limits and what Docker uses, with the clean-up line for each part
- **`server-vault.sh`**: the door word `space` runs `server-space check --short`. `update-door` renews the installed files and keeps the key
- **`mac-unlock.sh`**: asks once in 24 hours, after it saw an open folder

### Data Flow
1. The job of the Mac sees `unlocked` and its last question is a day old.
2. It sends `space` through the open connection.
3. The server answers `ok` or `low` with the sizes, and the Mac shows a notification for `low`.

### Ways that were rejected
- Limits on the Mac: a server without a Mac would have none
- A timer and a mail program on the server: one more login on the server, and each user has another service
- A percentage of a fixed 40 GB: it warns each day on a small server
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

A worker builds in a copy of its own, a second model reviews and the lead lands it. Then come both whole suites and the server.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Limits, exit codes, merge of the Docker settings, refusals | Vitest, `server-space.vitest.ts` |
| Integration | The door word and the question of the Mac | Vitest, `server-vault.vitest.ts` and `mac-unlock.vitest.ts` |
| Live | Limits, restart and one notification | The server and the Mac of the operator |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Restart of Docker on the server | External | Approved on 2026-12-29, with no job running | The cache limit is not active |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Docker does not start, or the unlock job fails
- **Procedure**: Put the kept copy of `/etc/docker/daemon.json` back and restart Docker. Run `update-door` from the commit before to get the old door. `mac-unlock.sh install-job` from that commit brings the old job back
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The measured server | The design |
| Implementation | The design | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

---

