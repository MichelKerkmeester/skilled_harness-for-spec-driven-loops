---
title: "Feature Specification: Backup and restore"
description: "Bot data has no backup: no command, no guide. This phase adds an encrypted backup and a restore that never repeats an action, never brings back an old permission and never makes two servers run the same bot."
trigger_phrases:
  - "backup and restore"
  - "backup and restore spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Backup and restore

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 9 |
| **Predecessor** | 002-private-access-guide |
| **Successor** | 004-jobs-without-systemd |
| **Handoff Criteria** | A backup made on one Linux host restores on another, nothing runs there by itself and the suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Bots server hosting specification.

**Scope Boundary**: The state root of one host. The checkout is in git, and executor logins are made again on the new host.

**Dependencies**:
- None to build. Phase 006 uses it.

**Deliverables**:
- `bots host backup` and `bots host restore`
- A backup part in the install guide and in the upgrade steps
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Open questions, conversations, memory, approvals and stored secrets live in one folder on one disk. When that disk or server is lost, all of it is gone. A plain copy is no answer: it holds secrets in readable files, and putting it back on a second server would send old messages again and run old requests again.

### Purpose
An operator can lose a server and be back on another one, with the data intact and nothing done twice.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'back up|backup|restore' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md
(no output, exit 1)

$ ls ~/.local/state/system-skilled-bots/<identity>
channels conversations installs leases needs-you receipts records requests secrets switches
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots host backup <file>`: pack the state root and encrypt it before it touches the disk.
- Add `bots host restore <file>`: unpack into an empty state root and leave the host on `standby`.
- Make a restore harmless: requests that waited do not run, messages that waited are not sent and standing permissions are gone.
- List what a backup cannot hold: secrets in the macOS keychain, executor logins and schedules, each with the command that puts it back.
- Describe when to back up, where to keep the key and how to move to another server.

### Out of Scope
- Making backups on a schedule and sending them elsewhere - the file and a key are enough for any tool the operator already has
- Copying the state root live between hosts - our hosting research rejected that, because leases only hold on one host
- The clone and packages of the software factory - they come back from git and npm. Its own bot data is included

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts` | Create | What goes in, the pack and unpack steps and the rules of a restore |
| `.skilled/bin/bots.cjs` | Modify | The two verbs, refused inside a bot run |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modify | Name what a backup leaves out, beside the paths themselves |
| `.skilled/skills/system-skilled-bots/runtime/tests/host-backup.vitest.ts` | Create | Round trip, refusals and the rules of a restore |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | A backup part, and a backup as the first upgrade step |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/` | Create | One scenario: lose a host and come back on another |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A backup is encrypted on its way to the disk, and no readable copy is ever written |
| REQ-002 | A backup refuses while the host is `active`, while a run holds a lease or while a listener runs, and names the command that stops it. It never copies a database file that a program still writes: the status index stays out and is built again after a restore |
| REQ-003 | A restored host is `standby`, whatever role the backup held, and becoming `active` asks for a typed yes that the old host is off |
| REQ-004 | After a restore no waiting request runs and no waiting message is sent. Each is shown to the operator, who can start it again |
| REQ-005 | A restore brings back no standing permission, no bypass and no lease |
| REQ-006 | A restore refuses a state root that holds bot data, a path outside of it, a link and a backup from a newer version. Empty folders and the host role that setup makes do not count as data |
| REQ-009 | A backup takes the public key as an argument and refuses without one. A restore reads the private key from a file the operator names, and never copies, stores or prints it |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | The restore report lists every secret, login and schedule that must be set again, by name and never by value |
| REQ-008 | Both verbs refuse inside a bot run |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On Linux a backup of a filled state root restores into an empty one, and every question, conversation, memory and stored secret reads the same.
- **SC-002**: A search for a known secret in the backup file and in the temp folder finds nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `age`, a small known encryption tool (Debian package, 1.2.1 seen) | No backup without it | The verb refuses with the install command. We write no encryption of our own |
| Risk | The key is lost and the backup is useless | High | The guide has the operator prove one restore before trusting it |
| Risk | Two servers run the same bot after a restore | High | `standby` after every restore, and the typed yes |
| Risk | A person removed from the roster comes back with an old backup | Med | The restore prints the roster and the command to change it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A host with no bot data yet gives a backup that restores to the same empty state.
- Maximum input: A state root larger than the free space is refused before anything is written.
- Failure path: A wrong key or a damaged file changes nothing on the host and exits 4 with the reason.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks. Decided here: encryption uses an `age` public key and not a password, so the server can make backups but cannot open them, and a stolen server does not give away old ones.
<!-- /ANCHOR:questions -->
