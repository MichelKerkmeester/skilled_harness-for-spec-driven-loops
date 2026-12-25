---
title: "Feature Specification: Phase 16: linux-servers"
description: "The bots app and runtime pass their whole suites on Linux, and a prebuilt app for Linux can be released."
trigger_phrases:
  - "linux servers"
  - "phase 16 linux servers"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: linux-servers

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-25 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 of 16 |
| **Predecessor** | 015-six-picture-findings |
| **Successor** | None |
| **Handoff Criteria** | Both suites pass on Linux as a user without root rights |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: What a Linux server needs from the app and the runtime that exist today. No new feature.

**Dependencies**:
- Phase 15, whose Linux job failed
- Docker on this Mac, which the operator agreed to use

**Deliverables**:
- Both suites green on Linux
- CI jobs that run them there
- A static Linux app in the release workflow and in `bots ui --download`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

Most servers run Linux, but the runtime suite had only ever run on macOS. Its first run on Linux failed 399 of 6,130 tests. No ready-built app existed for Linux either, so a server needed Rust.

### Purpose

The operator runs bots on a Linux server with the same certainty as on a Mac.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ tail -4 lin-vit.txt    # the first run on Linux
 Test Files  21 failed | 176 passed | 2 skipped (199)
      Tests  399 failed | 5682 passed | 49 skipped (6130)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Repair each Linux failure at its cause, in the program where a server would meet it and in the test where only the test assumed a Mac
- Send messages of one millisecond in the order they were queued
- Build the app as one static file for Intel, AMD and ARM, and offer it through `bots ui --download`
- Run the runtime suite on Linux in CI

### Out of Scope

- A release of the prebuilt app - it waits for the operator
- The picture capture of the factory - it needs the macOS sandbox and refuses on Linux with a clear reason
- A run with a real model - it waits for the operator

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/` | Modify | Order of the outgoing queue, platform of a delivery and one message |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | Host support for both systems and the order test |
| `.skilled/skills/system-skilled-bots/scripts/bots-ui-release.cjs` | Modify | The two Linux targets |
| `.skilled/bin/bots.cjs` | Modify | Help, messages and the repository of the release |
| `.github/workflows/` | Modify | The Linux test jobs and the static build |
| `.skilled/skills/system-skilled-bots/` | Modify | Guides, catalog, playbook and changelog |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Both suites pass on Linux as a user without root rights |
| REQ-002 | Two messages queued for a chat in one millisecond are sent in the order they were queued |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The app builds as one static file that starts on a Linux without the libraries of the build system |
| REQ-004 | `bots ui --download` installs the build for the processor of a Linux host, and refuses a changed file there too |
| REQ-005 | CI runs the runtime suite on Linux and macOS |
| REQ-006 | The documents say what works on Linux |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run` and `cargo test` in a Debian container with a user without root rights print no failed test.
- **SC-002**: The static app prints its version in an Alpine container, which has another C library.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A test is bent until it passes and hides a fault of the program | High | Each failure was traced first. One was a fault of the program and is repaired there |
| Risk | A container is not a whole server | Med | A CI job of its own starts real systemd units |
| Dependency | Docker on this Mac | Low | It is used for the check only |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a message queued alone keeps the stored form it always had
- Maximum input: a processor with no build is refused by name
- Failure path: a host without linger is named by `bots status --ready` with the command that repairs it
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
