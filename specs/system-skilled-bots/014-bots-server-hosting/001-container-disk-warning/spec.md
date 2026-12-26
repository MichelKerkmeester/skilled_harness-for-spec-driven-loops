---
title: "Feature Specification: Container disk warning"
description: "The host check approves a container's own temporary disk for the bot data, so open questions and secrets disappear when the container is recreated. This phase makes the check refuse that disk and name the fix."
trigger_phrases:
  - "container disk warning"
  - "container disk warning spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Container disk warning

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 9 |
| **Predecessor** | None |
| **Successor** | 002-private-access-guide |
| **Handoff Criteria** | The host check refuses `overlay` and a container root disk, and the bots suite passes on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Bots server hosting specification.

**Scope Boundary**: The `host:state-root` row of the host check and the guide lines that describe it. No other row changes here.

**Dependencies**:
- None. This phase can start first.

**Deliverables**:
- A host check that fails for a state root on a container's own disk
- Guide text that tells what to do instead
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The host check exists to stop bot data from landing on a disk that does not last. It refuses network and memory disks, but it approves `overlay`, the temporary layer of a container. Whoever runs bots in a container without a mounted volume loses every open question, approval and stored secret when the container is recreated, and the check said `done`.

### Purpose
The host check says no before data is lost, and says which volume to mount.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ hostCheckSteps(...) with the /proc/mounts of `docker run node:22-bookworm`
host:linger {"state":"failed","detail":"loginctl show-user did not answer (spawnSync loginctl ENOENT); fix: sudo loginctl enable-linger 'bots'"}
host:state-root {"state":"done","detail":"overlay at /"}

$ mount type of /data in the same image
bind mount from macOS:  /run/host_mark/private /data fakeowner
named volume:           /dev/vda1 /data ext4
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse the disk types `overlay` and `fuse.fuse-overlayfs`, the temporary layers of Docker and Podman.
- Refuse `fakeowner`, the folder of the Mac that Docker Desktop shares. The check already refuses `virtiofs`, which does the same job.
- Refuse the root disk of a container whatever its type, because Docker on btrfs or zfs shows that type and not `overlay`.
- Print a fix that names a mounted volume when the host is a container.

### Out of Scope
- The `host:linger` and `host:unit-env` rows inside a container - phase 004 replaces the scheduler they check
- Refusing a run or an install on such a disk - the check warns today, and turning it into a stop is a wider change nobody asked for

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Modify | The disk types, one container probe and the fix text |
| `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts` | Modify | Hand in the real container probe |
| `.skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts` | Modify | One case per refused disk and one for a mounted volume |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | Section 3.12, the state root row and step 6 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A state root on `overlay`, `fuse.fuse-overlayfs` or `fakeowner` fails the check | `npx vitest run tests/host-check.vitest.ts` passes with one case per type |
| REQ-002 | In a container a state root on the disk mounted at `/` fails for any disk type | The case with btrfs at `/` and the container mark set fails the row |
| REQ-003 | A named volume and a normal server disk still pass | The cases with ext4 at `/data` in a container and ext4 at `/` on a server read `done` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The failure names a mounted volume as the fix when the host is a container | The case reads the fix text |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The mount table of a plain Docker container gives `failed` where it gives `done` today.
- **SC-002**: No row changes on a server without a container.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A live server that boots with an overlay root (`overlayroot`) now fails | Low | That disk is also emptied at a reboot, so the refusal is right. The guide says so |
| Dependency | `/.dockerenv` or `/run/.containerenv` marks a container | Kubernetes may set neither | The `overlay` type still catches it there |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
