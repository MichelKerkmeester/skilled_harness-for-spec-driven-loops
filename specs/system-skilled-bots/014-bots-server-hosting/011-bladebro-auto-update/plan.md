---
title: "Implementation Plan: Automatic Bladebro update"
description: "A new version is staged apart from the install, checked, tested on a local page and moved in with two renames. The old version stays for the way back."
trigger_phrases:
  - "bladebro auto update plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Automatic Bladebro update

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash that also runs on the version 3.2 of macOS, with npm and Node |
| **Framework** | None. launchd starts the job on macOS |
| **Storage** | `~/.local/share/bladebro-auto-update` for the record, the held version and the log. The lock and the mark of a move lie in the npm folder beside the install |
| **Testing** | Twelve real cases on macOS and six on Linux, each in its own copy of a 4.8.2 install |

### Overview
Everything that can fail happens in a work folder first. Only a version that passed its checks and its test takes the place of the old one. The same test runs once more through the command people use, and a failure there puts the old version back.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the job on this Mac after a passed trial

### Definition of Done
- [x] All acceptance criteria met Evidence: every box of `goal.md` is ticked.
- [x] A second model found no P0 and no P1 in the script
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Stage, prove, swap, prove again.

### Key Components
- **The stage**: `npm install` without lifecycle scripts into a work folder, then the digest file of the release and `npm audit signatures`
- **The test**: opens a local page, presses its button, reads the changed title and takes a picture, always without a window
- **The swap**: two renames inside the npm folder, with a mark that tells a killed run from a removed install
- **The record**: the version and digests that `doctor.sh` compares with the install

### Data Flow
Read the newest version, stage it, prove it, swap it in, prove it again and write the record. A failure before the swap changes nothing. A failure after it puts the old version back and holds the new one.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup measures the release and writes the script. Implementation runs the trials, has the script reviewed and changes the documents. Verification installs the job on this Mac and reads the health check.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Trial | Good update with rollback, wrong digest, failed test before and after the move, daemon in use, two runs at once, missing install and five states a killed or older run left | `scratch/trial.sh` |
| Window watch | The windows on screen and the front app during a run | `scratch/win.swift` |
| Live | The job, the status and the health check on this Mac | `auto-update.sh status`, `doctor.sh`, `bladebro --version` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| npm registry | External | Green | No update, the install stays |
| Release files on GitHub | External | Green | No update, the install stays |
| Chrome on this Mac | Internal | Green | No test, so no update |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A new version misbehaves, or the operator wants no automatic updates
- **Procedure**: `auto-update.sh rollback` brings the previous version back and holds the new one. `auto-update.sh remove-job` stops the job. `git revert` takes back the documents
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The browser phase for Linux |
<!-- /ANCHOR:phase-deps -->
