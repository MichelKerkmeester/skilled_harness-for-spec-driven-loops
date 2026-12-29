---
title: "Implementation Plan: Nightly backup to the Mac"
description: "The server packs on request and gives its role back by itself. The Mac asks once a night through the door it has already, checks the file and keeps the newest."
trigger_phrases:
  - "bots nightly backup plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Nightly backup to the Mac

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript, bash and `launchd` |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | Encrypted files in a folder on the Mac |
| **Testing** | vitest, throwaway containers and seven nights on the server |

### Overview
The Mac starts each backup, so the server needs no key and no way to reach the Mac. The server lowers its role, waits, packs, raises its role and sends the encrypted bytes. The Mac writes the stream to a temporary name and renames it once it is complete.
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
- [ ] All acceptance criteria met
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The Mac pulls. The server only answers one more word at its door.

### Key Components
- **`bots host backup --give-role-back`** (`.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts`): before it two hand steps and a typed yes stood around each backup
- **The mark** (`.skilled/skills/system-skilled-bots/backend/lib/host-hold.ts`): the serve process holds its jobs while the mark stands and gives the role back when its backup died
- **The door word `backup`** (`.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh`): the bytes, then one line with their length and SHA-256
- **`mac-backup.sh`** (`.skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh`): the nightly job on the Mac

### Data Flow
The job on the Mac wakes at night and says `backup` at the door. The server marks the role, holds its jobs, stands down, waits for a busy run, packs into an encrypted file, stands up and then sends that file. The Mac checks the length and the checksum, renames the file and removes old ones.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup measures how long a host stands still and which listeners have to stop. Implementation writes the command, the door word and the job. Verification kills it at each step, restores one file and counts seven nights.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Role mark, a kill at each step, a due job, a cut stream, the newest 14 | vitest with stand-ins |
| Trial | Backup and restore between two containers | Docker |
| Live | Seven nights | The server of phase 008 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| The server test of phase 008 | External | Red | The seven nights wait |
| A yes to the build | External | Green | Given on 2026-12-28 |
| The door of phase 013 | Internal | Green | The Mac would need a second key |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A host stays on standby, or the bots stand still too long
- **Procedure**: Remove the job on the Mac with its `remove-job` and set the role active by hand. Backups by hand keep working
<!-- /ANCHOR:rollback -->
