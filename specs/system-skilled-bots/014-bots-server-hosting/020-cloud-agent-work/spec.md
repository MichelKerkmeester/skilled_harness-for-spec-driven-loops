---
title: "Feature Specification: Normal agent work on the server"
description: "The bots skill can only run work that is written as a bot file. This phase plans a mode that starts, follows and fetches an ordinary Claude Code session on the server, from the Mac and without a bot file."
trigger_phrases:
  - "cloud agent work"
  - "phase 20 cloud agent work"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Normal agent work on the server

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-28 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 20 of 20 |
| **Predecessor** | 019-public-launch |
| **Successor** | None |
| **Handoff Criteria** | One real job was started from the Mac, ran on with the connection closed, was followed up and came back as commits on the Mac |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 20** of the Bots server hosting specification. The operator asked for it on 2026-12-28: "Upgrade skilled bots with skill or update nested skills so it also properly supports just using it to run normal agent workflows in cloud". The operator approved the build on the same day.

**Scope Boundary**: Ordinary Claude Code sessions on the server that the operator already has. Bots keep their own container, rules and commands.

**Dependencies**:
- The image of phase 005 and the encrypted folder of phase 013
- A Claude Code login and an OpenCode Go login on the server, both made by the operator

**Deliverables**:
- A second container for agent work, beside the bots container and closed off from it
- One command family on the Mac: `bots cloud`
- A fifth mode of the bots skill with the command `/bots:cloud`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The skill runs only work that is written down as a `BOT.md` first. An operator who wants to hand one normal task to an agent on the server has to build the connection, the copy of the repository, the session and the way back by hand. A session started in the bots container today could also read the state of every bot, because both run as the same user.

### Purpose
The operator gives a task from the Mac, closes the laptop and later fetches finished commits.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
In the bots container on the server, 2026-12-28:
$ docker inspect -f "{{.HostConfig.Memory}} {{.HostConfig.ReadonlyRootfs}}" skilled-bots-bots-1
2147483648 true
$ command -v tmux screen; echo multiplexer=$?
multiplexer=127
$ claude --version
2.1.358 (Claude Code)
$ claude agents --json
[]
$ test -r /srv/bots/state && echo state-readable
state-readable
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run a second container `agents` from the same image, with its own home and no bot folder mounted.
- Start a Claude Code session there in the background, in its own copy of the repository, at the commit the Mac has.
- List, read, follow up, open and stop sessions from the Mac.
- Fetch the finished commits to the Mac over the existing private connection.
- Offer a switch, off at first, that lets the operator start and follow sessions from the Claude app.
- Add the mode `skilled-bot-cloud` and its command to the skill, with the docs that D7 of the parent names.

### Out of Scope
- Another tool as the lead. Claude Code leads and may start OpenCode Go workers itself. Another lead has no user yet.
- A GitHub login on the server. The Mac pushes.
- An automatic merge. `fetch` only brings commits in, the operator or the session on the Mac lands them.
- Schedules. Work that repeats is what a bot is for.
- A screen for it in the terminal app. The list on the command line comes first.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Modify | The service `agents`. Without it a session reads the state of the bots |
| `.skilled/skills/system-skilled-bots/docker/compose.vault.yaml` | Modify | Its folders in the encrypted folder |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Create | The start of that container. `start.sh` always starts the bots host process |
| `.skilled/skills/system-skilled-bots/docker/check-image.sh` | Modify | One step that proves the wall between the two containers |
| `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh` | Modify | Make the new folders and start both containers after an unlock |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Create | Start, list, show, tell, open, stop, fetch and remove |
| `.skilled/bin/bots.cjs` | Modify | The verb `cloud` |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/` | Create | The mode packet |
| `.skilled/skills/system-skilled-bots/` hub files | Modify | Registry, router, manifest, advisor words and the mode table |
| `.skilled/commands/bots/cloud.md` | Create | The command, with its mirrors for the other tools |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `README.md`, `USER-GUIDE.md`, `docker/README.md` | Modify | Setup, daily use and removal |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A session cannot read the state, the secrets, the logins or the checkout of the bots |
| REQ-002 | The container `agents` opens no port, has no added capability, keeps the call filter and mounts no Docker socket |
| REQ-003 | A started session keeps working after the connection from the Mac is closed |
| REQ-004 | Each job works in its own copy, and two jobs at once never write in the same folder |
| REQ-005 | `fetch` brings the commits of a job to the Mac without a GitHub login on the server, and changes no branch and no file of the Mac checkout |
| REQ-006 | No job with work that the Mac does not have yet is removed without a clear yes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-007 | `list` names each job with one state: working, asks something, finished, stopped or failed |
| REQ-008 | After a restart of the server each job is listed as stopped, and `tell` continues it with its conversation |
| REQ-009 | While the encrypted folder is locked, each command says so and names the unlock step |
| REQ-010 | A task that starts from a checkout with uncommitted changes says that they do not go along |
| REQ-011 | A request such as "run this on the server" reaches the new mode, and a request about a bot still reaches the old four |
| REQ-012 | The switch for the Claude app is off after setup, turning it on or off is one command, and it opens no port |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The nightly backup of phase 015 is built by a session on the server and lands on `main` from the Mac.
- **SC-002**: From a task to a working session takes one command and less than two minutes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | An agent that nobody watches does something harmful | High | Its own container without bot data or a GitHub login, and the permission mode the operator chooses. What stays reachable is the internet, its own two logins and the copies of the repository |
| Risk | Fetched commits carry a hook or an instruction file that runs on the Mac | High | `fetch` only writes a ref under `refs/cloud/`, and names each changed instruction file, hook and setting before anyone lands it |
| Risk | Background sessions of Claude Code are a research preview and may change | Medium | The image pins the version, and one module holds every call |
| Risk | A follow-up to a session that is still working is not described in the documentation | Medium | A trial decides. If it does not queue, `tell` refuses and names `open` |
| Risk | Several jobs fill the memory or the disk | Medium | A memory limit of its own, and no new job below the free space that bots ask for too |
| Risk | A lost server loses work that was not fetched | Medium | `list` marks each job with commits that the Mac does not have |
| Dependency | The two logins on the server | No live trial is possible | Everything up to the live trials is tested with a stand-in for `claude` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `list` answers within 5 seconds with 20 jobs.

### Security
- **NFR-S01**: No command prints a login, a token or the content of a login file.
- **NFR-S02**: The text of a task reaches the server through standard input, never as part of a shell line.

### Reliability
- **NFR-R01**: A connection that breaks during `start` leaves one job or none, never two.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `start` without a task exits 2 and starts nothing.
- Maximum input: a task of 200 KB arrives whole.
- Failure path: a server that cannot be reached exits 1 within 15 seconds and names the address it tried.
- A job without commits: `fetch` says that there is nothing to fetch, names uncommitted files on the server and exits 0.
- A broken transfer: `fetch` checks the package before it writes a ref, and a second try works.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 17/25 | About 20 files, one new module, one new mode |
| Risk | 18/25 | Logins on a server and commits that come back |
| Research | 10/20 | Three trials with real sessions |
| **Total** | **45/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How free is an agent on the server? Answered on 2026-12-28: the mode `auto`, where a second check of Claude Code reviews each action.
- May the operator also use the Claude app? Answered on 2026-12-28: yes, as a switch that is off at first. The conversation then runs through the servers of Anthropic, and whoever holds the Claude account can start work on the server.
- How much memory may agent work use? The lead chose 12 GB of the 23 GB, with 2 GB for the bots as today.
<!-- /ANCHOR:questions -->

