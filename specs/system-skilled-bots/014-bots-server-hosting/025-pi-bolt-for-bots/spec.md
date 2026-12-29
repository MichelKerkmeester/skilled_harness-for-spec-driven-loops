---
title: "Feature Specification: Phase 25: pi-bolt-for-bots"
description: "The bots image holds plain Pi, and the operator wants Pi-Bolt as the only Pi. This phase puts Pi-Bolt under the name pi and updates it each day."
trigger_phrases:
  - "pi bolt for bots"
  - "phase 25 pi bolt for bots"
  - "pi-bolt in the bots image"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 25: pi-bolt-for-bots

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 25 of 25 |
| **Predecessor** | 024-server-disk-care |
| **Successor** | None |
| **Handoff Criteria** | `pi --version` in `bots` on the server names Pi-Bolt, `scratch/server.txt` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 25** of the Bots server hosting specification.

**Scope Boundary**: Which program answers to `pi` in the two containers. The bot kind `cli-pi`, its flags and its login place stay as they are.

**Dependencies**:
- The `tools` service and the starter of phase 022

**Deliverables**:
- An image with Pi-Bolt and without plain Pi
- Daily updates of Pi-Bolt for the bots
- The guides and a changelog entry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The image installs plain Pi, and the scheduled bots run it. The `agents` container has Pi-Bolt beside it, so one server holds two forms of the same tool.

The operator was asked on 2026-12-29 whether scheduled bots must run on Pi-Bolt itself and answered: "uninstall normal pi cli, only keep pi-bolt installed", and as the reason "its more performant and fitting".

### Purpose
Pi-Bolt is the only Pi in the containers, and every `cli-pi` bot runs on it without a change to the bot.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Tried in a throwaway container on the server on 2026-12-29, with the release file of Pi-Bolt 1.7.3 for x64:
```text
pi --version            Pi-Bolt 1.7.3, Pi 1.11.0, linux-x64, JIT off
through a link          answers, also through a link to a link
start of the program    0.04 to 0.11 seconds, as the user bots from a folder of root
login place             ~/.pi/agent/auth.json, the same as plain Pi
pi --help               every flag of plain Pi 1.12.0 is there
```
Pi-Bolt 1.7.3 builds on Pi 1.11.0. The image held plain Pi 1.12.0.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Install Pi-Bolt at a fixed version and checksum in the image, under the name `pi`
- Remove plain Pi from the image
- Update Pi-Bolt for the bots each day through the `tools` service
- Let `pi` in `agents` start the Pi-Bolt that updates itself there

### Out of Scope
- The Macs of users - plain Pi there is the choice of each user
- The bot kind `cli-pi` and the runner - Pi-Bolt takes the same flags
- The faster build of Pi-Bolt with JIT - its installer picks the build without it on this server
- Vibe - it stays at the version of the image

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `docker/versions.env` | Modify | The version and both checksums of Pi-Bolt in place of plain Pi |
| `docker/Dockerfile` | Modify | Installs Pi-Bolt and the starter for `pi` |
| `docker/compose.yaml` | Modify | The build values and `pi` in the `tools` service |
| `docker/update-agent-tools.cjs` | Modify | Pi-Bolt as `pi` for the bots, and the link in `agents` |
| `docker/check-image.sh` | Modify | Checks that `pi` is Pi-Bolt |
| `backend/tests/` two files | Modify | Cases for the updater and the service |
| Guides and changelog | Modify | The tool table, the login and the daily updates |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/docker/versions.env
.skilled/skills/system-skilled-bots/docker/Dockerfile
.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `pi` in `bots` and in `agents` starts Pi-Bolt, and no file of plain Pi is in the image |
| REQ-002 | A `cli-pi` bot run completes on Pi-Bolt with the command the runner builds today |
| REQ-003 | The image build refuses a Pi-Bolt download whose checksum differs |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The `tools` service brings a newer Pi-Bolt to the bots each day and keeps the replaced one for two days |
| REQ-005 | `pi` in `agents` starts the same program as `pi-bolt` there |
| REQ-006 | The guides name Pi-Bolt, its login line and its daily update |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On the server `pi --version` names Pi-Bolt in both containers.
- **SC-002**: One scheduled `cli-pi` bot completes there.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The release page of Pi-Bolt | No update that day | The old release stays and the service looks again after an hour |
| Risk | Pi-Bolt follows Pi with a delay | A model or flag of a newer Pi can be missing | The models the runner allows are checked on the server before the phase closes |
| Risk | A new release breaks a bot at night | Medium, accepted for the other tools | The two commands of the guide go back to the version of the image |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The service stays within 1 GiB of memory

### Security
- **NFR-S01**: Every download matches the checksum of its release before it is used

### Reliability
- **NFR-R01**: A failed update of one tool never stops the others and never removes a release that works
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: with an empty volume the Pi-Bolt of the image answers
- Existing home: an `agents` home from before this change gets the link at its next daily look
- Failure path: a failed update keeps the old release and never stops the other tools
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Seven changed files and the guides |
| Risk | 12/25 | It replaces the program of every `cli-pi` bot |
| Research | 5/20 | One trial in a container |
| **Total** | **25/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


