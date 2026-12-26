---
title: "Feature Specification: Automatic Bladebro update"
description: "Bladebro stays on the version somebody installed by hand. This phase adds a script and a job that check a new release, prove it on a local page, move it in and go back by itself when it fails."
trigger_phrases:
  - "bladebro auto update"
  - "bladebro update job"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Automatic Bladebro update

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 11 |
| **Predecessor** | 010-bladebro-linux-test |
| **Successor** | None |
| **Handoff Criteria** | The job runs on this Mac and the documents of the skill name it, so the browser phase for Linux can point at the same script |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the Bots server hosting specification.

**Scope Boundary**: One script, the health check that reads its record, the documents of the Bladebro skill and one job on this Mac. No browser for bots and nothing in the bots container.

**Dependencies**:
- The npm registry and the release files of Bladebro on GitHub
- Chrome or Chromium on the machine, for the test on a local page

**Deliverables**:
- `scripts/auto-update.sh` in the Bladebro skill, with trial results in `scratch/`
- The job on this Mac, checked with the health check of the skill
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bladebro on this Mac is 4.8.2 while 4.11.0 is out, and nothing moves it forward. Its own updater checks the size and type of a download but no digest, and the skill allows an update only by hand after a yes.

### Purpose
Bladebro stays on the newest release that passed its checks, on this Mac and later in the cloud, without a window on the screen and without a broken install.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
The first trial in a throwaway copy of the 4.8.2 install, `scratch/trial-good.txt`:
```text
$ update --check
2026-12-26T13:52:29Z available: 4.11.0, installed is 4.8.2
$ update
2026-12-26T13:52:49Z updated: 4.8.2 to 4.11.0, the old one stays for a rollback
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A script with the verbs `update`, `rollback`, `status`, `install-job` and `remove-job`.
- A health check that accepts the digests of an update the script checked.
- Trials in throwaway copies of the install, twelve cases on macOS and six on Linux.
- The documents of the Bladebro skill, its safety rule on updates included.
- The job on this Mac, at login and every six hours.

### Out of Scope
- A job in the cloud - the browser phase for Linux names this script as its way to stay current
- Updates of `agent-browser` - a question of its own in that phase
- The first install of Bladebro - it stays a step by hand at the pinned 4.8.2
- The standalone binary that Bladebro also publishes - this machine has the npm install

### Files to Change

Paths without a leading folder are under `.skilled/skills/mcp-browser-use/mcp-bladebro/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `scripts/auto-update.sh` | Create | The updater and its job |
| `scripts/doctor.sh` | Modify | Reads the digests of a checked update |
| `SKILL.md`, `README.md`, `INSTALL-GUIDE.md` | Modify | The rule on updates and how to switch the job on and off |
| `references/install-and-verify.md`, `scripts/README.md` | Modify | The checks, the way back and the exit codes |
| `feature-catalog/` | Create, Modify | One new entry, its line in the catalog and two entries that said "by hand only" |
| `changelog/v1.3.0.0.md` | Create | The release note of the skill |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A new version runs only after its native program matches the digest file of its release and the npm signatures hold |
| REQ-002 | No run of the script shows a browser window or takes the focus |
| REQ-003 | A version that fails its test, before or after the move, leaves the old version in place and working |
| REQ-004 | A run that is killed halfway leaves an install that the next run repairs |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The previous version stays beside the new one and one command brings it back |
| REQ-006 | A version that was taken out is not installed again until a newer one appears |
| REQ-007 | An update waits while a Bladebro daemon is in use |
| REQ-008 | The health check of the skill checks the digests of an updated install and still fails on a changed file |
| REQ-009 | The job runs on this Mac, and the documents of the skill say what it does and how to stop it |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `scratch/` holds the output of each trial case, made by the script version that is committed.
- **SC-002**: `bladebro --version` on this Mac prints the newest release and `scripts/doctor.sh` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The digest file and the program come from the same publisher, so a harmful release can pass every check | High | The documents say it plainly, and `remove-job` stops the updates |
| Risk | A new release changes a flag that the skill describes | Med | The skill says to read `bladebro help --json` when the version is past the pin |
| Risk | The operator works while the job runs | High | The test starts the browser through a script that always adds the switch for no window |
| Dependency | npm and GitHub | No update | The run ends with exit 2 and the install stays as it is |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No Bladebro install gives exit 2 and changes nothing. The script never makes a first install.
- Maximum input: Not relevant, the script takes one verb.
- Failure path: A wrong digest, a failed test and a killed run each have a trial case.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The operator answered "yes" on 2026-12-26 to the question whether the automatic update may go live on this Mac after a passed trial. `goal.md` holds the answer.
<!-- /ANCHOR:questions -->
