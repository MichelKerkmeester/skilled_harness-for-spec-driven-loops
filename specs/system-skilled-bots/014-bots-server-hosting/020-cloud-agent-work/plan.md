---
title: "Implementation Plan: Normal agent work on the server"
description: "A second container from the same image runs Claude Code background sessions. One module on the Mac drives them over the private connection and fetches the commits as a git bundle."
trigger_phrases:
  - "cloud agent work plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Normal agent work on the server

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript in the bots backend, shell in the image |
| **Framework** | None |
| **Storage** | Two folders in the encrypted folder of the server: the home and the copies |
| **Testing** | Vitest with a stand-in for `claude`, `docker/check-image.sh`, then live trials |

### Overview
Claude Code on the server can already start, list, open and stop a background session. This phase wraps those commands and adds what is missing: a closed container, a copy per job and the way back. The first tasks are trials, because three facts are not in the documentation.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build and answered the open questions of `spec.md`

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The whole Mac suite and the whole Linux suite print no failed test on the final commit
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A thin wrapper around the background sessions of Claude Code, driven from the Mac.

### Key Components
- **Container `agents`**: without it a session reads the bots state, as the measured block in `spec.md` shows
- **`cloud.ts`**: without it each step is a hand-written line over `ssh` and `docker exec`
- **Mode `skilled-bot-cloud`**: without it a request that names no bot gets no answer from the skill

### Data Flow
1. `start` packs the current commit of the Mac as a git bundle and sends it through `ssh` into the container. The first job of a repository sends everything, a later one only what is new.
2. The container keeps one bare repository per project and makes one copy per job from it. `claude --bg` starts in that copy with the task from standard input.
3. `list` and `show` read `claude agents --json` and `claude logs`, and add what git says about the copy.
4. `tell` continues a session with a new message. `open` puts the session on the screen of the Mac, which is also where a permission question is answered.
5. `fetch` packs the new commits of the copy, checks the package on the Mac and stores them under `refs/cloud/<job>`.
6. `remove` deletes the copy once the Mac has every commit, and otherwise asks.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup runs the trials that decide how `start`, `tell` and the restart work. Implementation builds the container, the module and the mode. Verification proves the wall, runs the suites and does one real job.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Each verb, each refusal and each state of `cloud.ts` | Vitest with a stand-in for `claude` and a local container name |
| Integration | The wall between the containers, closed ports and the round trip of commits | `docker/check-image.sh` on both processors |
| Routing | Real requests for the new mode and for the old four | `compiled-route.cjs` and the advisor |
| Live | Closed connection, restart, question, follow-up and fetch | The server, after the logins |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| The image and the encrypted folder | Internal | Green | No place to run |
| The two logins on the server | External | Red | The trials of Setup and the live job wait |
| The yes of the operator | External | Green | Given on 2026-12-28 |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A session reaches bot data, or the bots container behaves differently than before
- **Procedure**: Fetch open work, stop the service `agents` with Compose and revert the commits. The bots container and its folders are not touched by either step
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|---|---|---|
| Setup | The yes and the two logins | The shape of `start` and `tell` |
| Implementation | The trials | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

