---
title: "Feature Specification: Test on a rented server"
description: "The last proof on a real rented server. It starts only when phases 001 to 007 are complete and every check that needs no rented server is green."
trigger_phrases:
  - "ovh server test"
  - "ovh server test spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Test on a rented server

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 9 |
| **Predecessor** | 007-linux-pictures |
| **Successor** | 009-loop-build-and-landing |
| **Handoff Criteria** | Every step of the server test passed on the rented server and the operator accepted the report |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Bots server hosting specification.

**Scope Boundary**: Proof on one rented Ubuntu server. A fault found here is repaired in the phase it belongs to, and the step runs again.

**Dependencies**:
- Phases 001 to 007, all complete
- The trials of phase 013 that need no server, all passed
- The operator rents the server at Contabo and gives access

**Deliverables**:
- A report with one row per step and its printed result
- A guide without steps that nobody ran
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Containers, virtual machines and GitHub runners are close to a server but not the same: they have another kernel setup, no public address and no reboot of a real host. The hosting guide still says `Documented, not run here`. Renting early would cost money while faults that a local test can find are still open.

### Purpose
One pass on the server that matters, after all else is right, shows that an operator can really host bots there.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i -o '.{0,60}not run here.{0,40}' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md
424:Documented, not run here. A channel setup needs a bot token, a p
515: the move with a 7-day soak and a reboot drill. Documented, not run here: it needs a rented host.
613:r OA1; bots never applies it for you, and it is documented, not run here. `socket cgroupv2` needs a cgroup v2 ho
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Check before renting that phases 001 to 007 are complete and their checks are green.
- Set up the server by our own guide, word for word, once with the image and once without it.
- Prove reach, schedule, reboot, crash, backup, move, update, way back and factory pictures on it.
- Leave stub bots running for 24 hours.
- Remove the words `Documented, not run here` from each step that passed.

### Out of Scope
- Renting, paying for and ending the server - the operator does that
- Runs with a real model - each needs its own yes, and the stub executor proves the rest
- Other providers - the guide stays free of steps for one provider, apart from one note where Contabo differs

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | What the server showed, and no untested step left |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Modify | The same for the image |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The server is not rented before phases 001 to 007 are complete | `validate.sh --strict --recursive` passes and all seven say Complete, with the date in `scratch/server-report.md` |
| REQ-002 | The guide alone leads from the empty server to a scheduled bot, with the image and without it | The report has both runs and every place where the text was wrong |
| REQ-003 | From outside, no bots port and after the Tailscale step no SSH port answers | A port scan of our own server from another network, in the report |
| REQ-004 | Bots come back by themselves after a reboot and a hard kill, and nothing runs twice | The run records before and after, in the report |
| REQ-005 | A backup of the server restores on a second machine, and an update and the way back keep all data | The round trip and the drill, in the report |
| REQ-006 | The sandbox of each tool and the lock for pictures work with Ubuntu's own security left on | One row per tool, and the capture suite |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-007 | Stub bots run for 24 hours without a missed or double run | The run count against the schedule |
| REQ-008 | No secret of ours stays behind when the server is given back | Moved out of this phase by the operator on 2026-12-28 to the day the server is cancelled, because it stays in use. The steps stand in `scratch/server-report.md` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every step of the hosting guide was run on a real server.
- **SC-002**: The operator can keep the server for real use without a step left to do by hand.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Closing SSH locks everybody out | High | A second session stays open, and the provider's console is tried before SSH is closed |
| Risk | The server is on the internet from its first minute | High | The firewall and key-only SSH come first, before any login or secret |
| Risk | A fault shows late and the rent runs on | Med | Phase 005 and 007 already ran on Ubuntu LTS elsewhere, so only server-only faults are left |
| Dependency | The size and system of the server | Too small a server fails the build | Before renting, the use of memory and disk measured in phase 005 gives the size to rent |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which size to rent? Answered on 2026-12-27: the Contabo Cloud VPS 8 with 8 cores, 24 GB of memory and 300 GB of SSD. The measured use stands in `scratch/server-report.md`.
- Encrypted disk or not? Answered on 2026-12-27: a normal disk with an encrypted folder that the MacBook unlocks. Phase 013 builds it before this test.
<!-- /ANCHOR:questions -->
