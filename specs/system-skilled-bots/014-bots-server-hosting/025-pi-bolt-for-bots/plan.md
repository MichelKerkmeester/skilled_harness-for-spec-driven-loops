---
title: "Implementation Plan: Phase 25: pi-bolt-for-bots"
description: "Pi-Bolt takes the place of plain Pi in the image, behind the starter of phase 022, and the daily updater learns its release files."
trigger_phrases:
  - "pi bolt for bots plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 25: pi-bolt-for-bots

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Docker, sh, Node 24 |
| **Framework** | None |
| **Storage** | The volume `tools` of phase 022 |
| **Testing** | Vitest, `docker/check-image.sh` and the server |

### Overview
The image unpacks the release file of Pi-Bolt and puts it behind the starter under the name `pi`. The updater gets a row for it, which the `tools` service asks for by name.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `docker/check-image.sh` exits 0 and both whole suites print no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The same as phase 022: a fixed release in the image and a newer one in a volume that `bots` can only read.

### Key Components
- **The row `pi` of the updater**: it uses the checked download of the other tools. The own update of Pi-Bolt replaces its folder in place, which could change the files of a run that is busy
- **The link in `agents`**: Pi-Bolt updates itself there, so `pi` points at that program and no second copy lands in the home. The updater therefore skips the row `pi` unless it is named

### Data Flow
1. `tools` runs `update-agent-tools.cjs claude codex opencode pi` each day.
2. A `cli-pi` run starts `/usr/local/bin/pi`. The starter runs the release in the volume, or the one of the image.
3. In `agents` the daily look updates `pi-bolt` and points `pi` at it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup tries the release in a container. Implementation changes the image, the service, the updater and the guides. Verification runs the cases, the image check, a second model and the server.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The row `pi`, the link in `agents`, the names of the service | Vitest, `agent-tools-update.vitest.ts` and `docker-agents.vitest.ts` |
| Integration | `pi` of the image is Pi-Bolt | `docker/check-image.sh` |
| Live | One `cli-pi` bot on the server | The server, after its login |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The starter and the service of phase 022 | Internal | Green | No daily update |
| The release page of Pi-Bolt | External | Green | No build of the image |
| The Pi login of the operator in `bots` | External | Open | No live run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A `cli-pi` bot fails on Pi-Bolt and ran on plain Pi
- **Procedure**: Revert the commit, build the image and run `up -d`. The login file stays, both programs read the same one
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The starter of phase 022 | The design |
| Implementation | The design | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

---

