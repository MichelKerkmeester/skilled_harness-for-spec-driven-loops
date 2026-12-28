---
title: "Implementation Plan: Unlock from the Mac"
description: "An encrypted file holds everything the bots keep. The Mac asks the server every minute whether it is locked and hands the key over when it is. The server never holds the key."
trigger_phrases:
  - "unlock from the mac plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Unlock from the Mac

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash on both machines, YAML for compose |
| **Framework** | None. `cryptsetup`, `ssh` and `launchd` are standard parts |
| **Storage** | One LUKS2 file on the server, one owner-only key file on the Mac |
| **Testing** | Vitest with stand-ins, a container trial and one Ubuntu job on GitHub |

### Overview
An encrypted file holds everything the bots keep. The Mac asks the server every minute whether it is locked and hands the key over when it is. The key goes through the encrypted connection straight into `cryptsetup`, so the server never stores it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build. Evidence: quoted in `goal.md` on 2026-12-27.

### Definition of Done
- [x] All acceptance criteria met Evidence: all rows of `acceptance-criteria.md` say Met.
- [x] A second model found no P0 and no P1, at most 3 rounds Evidence: `scratch/review.md` ends with `COUNTS p0=0 p1=0` after 3 whole rounds and 2 narrow checks.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan and tasks say the same status.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The Mac pushes the key.

### Key Components
- **The encrypted folder**: a LUKS2 file, mounted at a fixed place. State, logins, checkout and temporary files lie in subfolders of it. Those subfolders do not exist while it is locked, so Docker refuses to start the container
- **`server-vault.sh`**: makes the file, opens it from a key on standard input, mounts it and starts the container. Setup refuses a server with swap that is not encrypted
- **The narrow door**: a system user of its own on the server. Its SSH key is tied to one command that knows only `status` and `unlock`, with `restrict` in front. One sudo rule allows that one command
- **`mac-unlock.sh`**: a `launchd` job every 60 seconds. It holds the host key and the public address of the server and refuses any other, because a started copy of the disk has the same host key. It follows the install and remove pattern of `browser-auto-update.sh`
- **The key on the Mac**: a random key in a file that only the operator can read, on the FileVault disk. The keychain is left out, because it can ask in a window
- **The recovery key**: a second key slot, shown once and typed back once at setup

### Data Flow
The server starts and stays locked. The job on the Mac asks `status` and reads `locked`. It sends the key over SSH. The server opens and mounts the file, starts the container and answers `unlocked`. The host process then runs what was missed, once.

### Rejected ways

| Way | Why not |
|-----|---------|
| The server fetches the key from a second machine | It needs a machine that is always on, and a copied disk could fetch as well |
| The key lies on the server | A copy of the disk would hold the lock and its key |
| Encryption of the whole disk | It needs an unlock before the network of the system is up and a new install at OVH |
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup proves the door, the lock on Ubuntu and what a copied server can do. Implementation writes both scripts, the compose file and the guide. Verification searches a locked disk, restarts and takes the key away.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Refusals, wrong host key, wrong key, two unlocks at once, no key in output | `npx vitest run` in `runtime`, with stand-ins |
| Trial | Lock, unlock and marker search with the real image | Throwaway containers on the Mac |
| Real Ubuntu | The script with real `cryptsetup` and AppArmor on | The bots job on GitHub, after a yes to a push |
| Real restart | Three restarts and one with the Mac asleep | The OVH server in phase 008 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The image of phase 005 | Internal | Green | No container to start |
| FileVault and Tailscale on the Mac | External | Green | Read on 2026-12-27: FileVault is on and Tailscale is signed in |
| A push for the job on GitHub | External | Red | The proof on Ubuntu waits |
| The OVH server | External | Red | The real restart waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The folder does not open, or the bots do not come back after a restart
- **Procedure**: Open it with the recovery key. To leave the feature, back up with `bots host backup`, start the container with `compose.yaml` alone and restore. Remove the job on the Mac with its `remove-job`
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | A yes of the operator | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The encrypted part of the server test |
<!-- /ANCHOR:phase-deps -->
