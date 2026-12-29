---
title: "Feature Specification: Phase 24: server-disk-care"
description: "Nothing keeps the disk of a bots server free or warns before it is full. This phase ships the tools and the guide for any server."
trigger_phrases:
  - "server disk care"
  - "phase 24 server disk care"
  - "server disk full"
  - "docker build cache limit"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 24: server-disk-care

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
| **Phase** | 24 of 25 |
| **Predecessor** | 023-vibe-plan-login |
| **Successor** | 025-pi-bolt-for-bots |
| **Handoff Criteria** | The server of the operator runs with the limits, `scratch/server.txt` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 24** of the Bots server hosting specification.

**Scope Boundary**: Free space on a Linux server that runs the bots containers: what uses it, a limit on the build cache and a warning. The clean-up of bot copies stays as it is.

**Dependencies**:
- The encrypted folder and the unlock job of phase 013, for the warning on a Mac only

**Deliverables**:
- A server script that shows, limits and checks the disk use
- A warning on the Mac through the connection that already exists
- A guide section with sizes and choices for any server
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Docker keeps every build cache, and nothing warns before a server disk is full. A user first notices when a run is refused `disk-low`. The guide shows a cache limit that has to be typed into a settings file by hand, and it gives no advice on sizes.

The operator said on 2026-12-29 "yes to both" about the cache limit and a daily warning, and then: "also make all this server optimization part of skilled bots and not just a local thing. Like the knowledge and assets or scripts to set it up[ like this, but with flexibility and g uidance for repo users".

### Purpose
Any user can keep the disk of a bots server free with one script, limits of their own choice and a warning in time.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
On the server of the operator on 2026-12-29:
```text
$ df -Pk / /srv/bots-vault
/dev/sda1                 303624428 138521648 165086396  46% /
/dev/mapper/server-vault   81971608  12182580  68933948  16% /srv/bots-vault
$ docker system df            build cache 17.4 GB, images 10.5 GB
$ ls /etc/docker/daemon.json  No such file or directory
```
The door of the Mac key accepts the words `status` and `unlock` only.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Show the free space of the server disk and of the bot data, and what Docker uses
- Set the build cache limit in the Docker settings and keep every other setting there
- Store the warning limits on the server, by default a share of each disk
- Answer the check with its own exit code, so any scheduler or alert can use it
- Let the unlock job of the Mac ask once a day and show a notification
- Bring an existing server to the new door without a new setup
- Explain sizes, choices and clean-up in the guide

### Out of Scope
- Deleting images, volumes or job copies by itself - a wrong guess loses work
- Restarting Docker by itself - that stops running jobs, so the script prints the line
- Mail or chat messages - each user has another service, and the exit code connects to it

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh` | Create | `setup`, `check` and `show` on the server |
| `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh` | Modify | The word `space` at the door and the verb `update-door` |
| `.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh` | Modify | One question a day and one notification |
| `.skilled/skills/system-skilled-bots/backend/tests/` | Modify | A new file for the script, cases in `server-vault.vitest.ts` and `mac-unlock.vitest.ts` |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `docker/README.md`, `README.md`, `SKILL.md` and the script and test READMEs | Modify | The guide section and the pointers to it |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The version entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh
.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh
.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `server-space.sh check` exits 0 with enough free space and 3 with too little, and names the disk, the free space and the limit |
| REQ-002 | `server-space.sh setup --cache-gb <n>` keeps every other Docker setting, keeps a copy of the old file and changes nothing when the result is not valid |
| REQ-003 | The door of the Mac key gains one word that only reads. It accepts no other new word and no argument |
| REQ-004 | The unlock job works as before with a server that does not know the new word |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The Mac shows at most one disk notification a day, and none while there is room |
| REQ-006 | Without own limits the check warns below 15 percent free, so it fits each disk size |
| REQ-007 | The script works on a server without the encrypted folder |
| REQ-008 | A user finds sizes, limits, the set up and the clean-up in one guide section, with and without a Mac |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On the server of the operator the cache limit is active and the check reads both disks.
- **SC-002**: With a limit above the free space the Mac shows one notification.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `python3` to merge Docker settings | No merge without it | The script then prints the block to add by hand |
| Risk | A broken Docker settings file stops Docker at its next start | High | `dockerd --validate` checks the new file before it takes the place |
| Risk | The wider door gives the Mac key more rights | High | One fixed command that only reads, and a case per refused word |
| Risk | A Docker restart stops running jobs | Medium | The script never restarts Docker, and the guide says to look for jobs first |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The question of the Mac adds one short command a day

### Security
- **NFR-S01**: The answer at the door holds sizes only, no path of a job and no name

### Reliability
- **NFR-R01**: A failed check never stops or delays an unlock
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `check` without a settings file uses the 15 percent
- Locked folder: the check reports the server disk only and does not measure the empty place below the folder
- Failure path: an answer the Mac cannot read counts as no answer and is asked again the next day
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 11/25 | One new script, two changed ones, tests and guides |
| Risk | 14/25 | The settings of Docker and the door of the encrypted folder |
| Research | 3/20 | The parts are known |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


