---
title: "Feature Specification: Unlock from the Mac"
description: "The logins and data of the bots sit readable on the disk of a rented server. This phase keeps them in an encrypted folder that the Mac of the operator unlocks after a restart, without typing."
trigger_phrases:
  - "unlock from the mac"
  - "encrypted bots data on a server"
  - "server unlock key"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Unlock from the Mac

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 13 |
| **Predecessor** | 012-browser-for-bots |
| **Successor** | None |
| **Handoff Criteria** | A Linux host restarts, the Mac unlocks its data without a typed word, and each missed job runs once |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the Bots server hosting specification.

**Scope Boundary**: The encrypted folder on a server that runs the bots image, and the small job on the Mac that unlocks it. Phase 008 proves both on the rented server.

**Dependencies**:
- Phase 002 for the private connection and phase 005 for the image
- The Mac of the operator, with FileVault on and Tailscale signed in

**Deliverables**:
- One script for the server and one for the Mac
- A compose file that keeps the bots data in the encrypted folder
- A guide part with the setup, the recovery key and the steps for a lost Mac or server
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The logins, secrets and run history of the bots sit readable on the disk of the server, and OVH copies that disk every week. The install guide asks for an encrypted disk, but a disk that waits for a typed passphrase keeps the bots down after every restart.

### Purpose
A copied disk of the server shows no login and no bot data, and after a restart the bots come back without a word typed by the operator.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Measured on 2026-12-27 on arm64 with `scratch/lock-trial.sh` in a throwaway container. The secrets in it are made up. Output from `scratch/lock-trial.txt`:
```text
cryptsetup 2.7.5 flags: UDEV BLKID KEYRING KERNEL_CAPI HW_OPAL
make the locked file              | exit 0 |
add the recovery key              | exit 0 |
open with key on stdin            | exit 0 | 2061 ms
lock again                        | exit 0 |
marker in the locked file         | exit 0 | 0 hits
folder state while locked         | exit 0 | missing
open with a wrong key             | exit 2 |
open with the recovery key        | exit 0 | SECRET-MARKER-4711
take the key of the mac away      | exit 0 |
open with the removed key         | exit 2 |
```
Docker refused to start a container whose volume points at a folder that is missing, `no such file or directory`, exit 127. A locked folder therefore stops the bots instead of letting them write to the open disk.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Keep the state, the logins, the checkout and the temporary files of the container in one encrypted file on the server.
- Unlock it from the Mac over Tailscale, by a job that runs every minute and opens no window.
- Keep a second key that the operator stores in a password manager.
- Start the bots only after the folder is open.
- Describe how to stop the unlock at once, and what to do when the Mac or the server is lost.

### Out of Scope
- Protection against somebody who controls the running server - the bots need their logins there, so an open folder is readable
- Protection against somebody who changes the system disk and waits for the next unlock - that needs a verified start of the machine
- A second machine that is always on - the operator chose the MacBook on 2026-12-27
- A server without the image - its timers belong to the login of the user and need another design
- Spending limits - the operator uses subscriptions only and has no paid use beyond them switched on

### Files to Change

Paths without a leading folder are under `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `scripts/server-vault.sh` | Create | On the server: make, open, close and report the encrypted folder, and add or remove a key |
| `scripts/mac-unlock.sh` | Create | On the Mac: set up the key, install and remove the job, unlock and report |
| `docker/compose.vault.yaml` | Create | Puts the three volumes and the temporary files into the encrypted folder |
| `runtime/tests/server-vault.vitest.ts`, `runtime/tests/mac-unlock.vitest.ts` | Create | The cases of the two scripts, one file for each, with stand-ins for `ssh`, `tailscale`, `cryptsetup` and `docker` |
| `.github/workflows/bots-runtime.yml` | Modify | One job that opens a real encrypted file on Ubuntu |
| `INSTALL-GUIDE.md`, `docker/README.md` | Modify | Setup, recovery, limits and the corrected row about an encrypted disk |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | While locked, no login, secret or bot data can be read from any disk of the server, swap and container logs included |
| REQ-002 | After a restart the Mac opens the folder and starts the bots within two minutes of both being online, with nothing typed |
| REQ-003 | No bot starts and nothing is written in place of the folder while it is locked |
| REQ-004 | The server holds no key and no way to fetch one |
| REQ-005 | The SSH key of the job can only ask for the state and hand over the key. It opens no shell and forwards nothing |
| REQ-006 | The Mac sends the key only to the server whose host key and public address it stored at setup, and only over its Tailscale address |
| REQ-007 | The recovery key opens the folder without the Mac |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | A job whose time passed while the folder was locked runs once after the unlock |
| REQ-009 | One command on the Mac stops the unlock at once, and one on the server takes the key of the Mac away |
| REQ-010 | The key appears in no process list, log or error message on either machine |
| REQ-011 | The job shows no window and asks the keychain for nothing. Each unlock leaves one line in its log and one notification |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A search for a planted marker over the whole disk of a locked host finds nothing.
- **SC-002**: Three restarts in a row end with running bots, nothing typed and no job run twice.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A full copy of the disk also holds the Tailscale login and the host key of the server. Started elsewhere, it can pose as the server and receive the key | High | Each unlock gives a notification, so one without a restart you know of is a warning. The guide says to stop the job first and then to remove the server from Tailscale. The Mac also compares the public address that Tailscale reports, which a copy at another place cannot have (`scratch/copy-trial.txt`) |
| Risk | The Mac sleeps when the server restarts | Med | The bots wait. System updates that restart the server get a fixed time in working hours |
| Risk | The Mac and the recovery key are both lost | High | Setup ends only after the operator typed the recovery key back once. The encrypted backup of phase 003 is the second way back |
| Risk | Old readable copies stay on the disk after a move into the folder | Med | The folder is made before the first login. The guide moves no existing login, it makes new ones |
| Dependency | `cryptsetup` on Ubuntu | No folder | It is a standard package, version 2.7.5 worked in the trial on Debian |
| Dependency | A real restart of a Linux host | REQ-002 and REQ-008 stay open | Containers prove the parts, phase 008 proves the whole |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An empty key is refused on both sides, before `cryptsetup` starts.
- Maximum input: A full folder stops new runs with the free disk check of the start script. The guide shows how to make the file larger.
- No direct way to the server, for example behind a hotel network: The Mac cannot see the public address, so it sends no key and says so. The recovery key still works.
- Failure path: A wrong key leaves the folder locked, exits non-zero and waits before the next try, so the job does not hammer the server.
- Two unlocks at the same moment: One waits for the other and then finds the folder open.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- May the build start? Answered on 2026-12-27: yes, quoted in `goal.md`.
- Can the Mac tell the real server from a started copy of its disk? Answered by `scratch/copy-trial.txt` on 2026-12-27. The host key, the Tailscale address and the machine id are the same, so SSH alone hands the key to the copy. The public address that Tailscale reports on the Mac differs, so the Mac compares it. Still open to an attacker: a copy started behind the same public address, which means control of the OVH account or of the server.
<!-- /ANCHOR:questions -->
