---
title: "Feature Specification: Nightly backup to the Mac"
description: "The bots can make an encrypted backup, but only by hand and only after the host is stood down. A forgotten backup means that a lost server takes its questions and logins with it. This phase plans a nightly backup that the Mac fetches."
trigger_phrases:
  - "bots nightly backup"
  - "bots nightly backup spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Nightly backup to the Mac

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
| **Phase** | 15 of 19 |
| **Predecessor** | 014-disk-use |
| **Successor** | 016-engine-package |
| **Handoff Criteria** | A backup of last night lies on the Mac, was opened there once and the bots ran again without a hand on the server |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the Bots server hosting specification. The operator approved the plan on 2026-12-27. The operator approved the build on 2026-12-28. The code is built and the live trials on the server are open.

**Scope Boundary**: Making a backup on a schedule, fetching it and saying so when it fails. The format of the backup and the restore stay as phase 003 made them.

**Dependencies**:
- The server test of phase 008 passed
- The door for the Mac from phase 013

**Deliverables**:
- One command on the server that stands the host down, packs, and stands it up again
- A job on the Mac that fetches the file and keeps the newest ones
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`bots host backup` refuses while the host is active, so an operator has to stand it down, pack, copy the file away and stand it up again. Nobody does that each night. A lost server then loses each open question, approval and login since the last backup.

### Purpose
A lost server costs at most one day of bot data, and nobody has to think of the backup.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "backup-host-active" .skilled/skills/system-skilled-bots/backend/lib/host-backup.ts
384:    return { ok: false, reason: 'backup-host-active', detail: 'this host is active; stand it down with bots host role standby, then run the backup again' };
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Stand the host down, wait for a run that is busy, pack and stand it up again in one command.
- Give the role back after a crash or a restart in the middle.
- Fetch the file through the door that the Mac has already, and keep the newest files.
- Tell the operator when no good backup came for two nights.

### Out of Scope
- Another storage service. The Mac is the only target the operator asked for.
- A change to the backup format or to the restore.
- A copy of the private key on the server. The server can never open its own backup.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts` | Modify | One command that packs and gives the role back |
| `.skilled/skills/system-skilled-bots/backend/lib/host-hold.ts` | Create | The mark that names the backup and holds the old role |
| `.skilled/skills/system-skilled-bots/backend/lib/serve.ts` | Modify | Hold the jobs during a backup and give the role back after a crash |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts`, `request-drain.ts` and `installer.ts` beside it | Modify | A role set by hand ends the mark, and a drain pass stops on a host that went to standby |
| `.skilled/skills/system-skilled-bots/backend/lib/bridge.ts` | Modify | A scheduled run claimed on a standby host goes back to the service |
| `.skilled/bin/bots.cjs` | Modify | The verb for it |
| `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh` | Modify | One more word at the door: `backup` |
| `.skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh` | Create | The nightly job on the Mac. Before it no script fetched a file from the server |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | Setup, restore test and removal |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A backup never leaves the host on standby, also after a kill at any moment | A case kills the command at each step and starts the host again |
| REQ-002 | No run starts and no listener writes while the files are packed | The case starts a due job during the packing |
| REQ-003 | The private key never reaches the server and the file is encrypted before it leaves | The door trial searches the server and the stream |
| REQ-004 | The Mac keeps a file only when it is complete, and never overwrites a good one with a broken one | The case cuts the stream in the middle |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-005 | The Mac keeps the newest 14 files | The case holds 16 files and leaves 14 |
| REQ-006 | Two nights without a good file give one notice | The case sets the clock on |
| REQ-007 | A restore from a fetched file works in a fresh container | The trial restores and lists the open questions |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Seven nights on the server give seven files on the Mac.
- **SC-002**: The bots stand still for less than two minutes a night.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | The host stays on standby and no bot runs any more | High | A mark names the backup that lowered the role, and each start of the host gives the role back |
| Risk | A sleeping Mac misses the night | Medium | The job runs at the next wake, as the unlock job does |
| Dependency | `age` on the Mac | The Mac can fetch but not open a file | Fetching needs no `age`. Its install waits for a yes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

The operator accepted both proposed answers on 2026-12-28.

- How long may the bots stand still at night? Answer: wait at most 10 minutes for a busy run, then skip this night and try again in an hour.
- Where does the private key lie? Answer: on the Mac, with a copy in the password manager of the operator.
<!-- /ANCHOR:questions -->
