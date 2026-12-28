---
title: "Implementation Plan: Test on a rented server"
description: "Everything is first made right without a rented server. Then one pass by the guide shows what only a real server can show. Nobody fixes a fault on the server alone: the fix goes into the repository and the step runs again."
trigger_phrases:
  - "ovh server test plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Test on a rented server

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node, with a Dockerfile and YAML where named |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | Files under the bots state root |
| **Testing** | vitest, Docker on Linux and the bots jobs on GitHub |

### Overview
Everything is first made right without a rented server. Then one pass by the guide shows what only a real server can show. Nobody fixes a fault on the server alone: the fix goes into the repository and the step runs again.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase Evidence: the operator rented the server on 2026-12-27, `scratch/server-report.md`.

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of `scratch/server-report.md` says passed, REQ-008 moved out by the operator.
- [x] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux Evidence: T011 in `tasks.md`.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan and tasks say the same status.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One test day by the guide, with a report.

### Key Components
- **`scratch/server-report.md`**: one row per step, because the guide may only claim what was seen

### Data Flow
All phases complete, size advice, the operator rents, set up by the guide, prove, 24 hours, report, keep or clean up.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms that all else is done and advises a size. Implementation sets the server up by the guide and corrects the text. Verification proves the hard cases and waits 24 hours.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Guide run | From empty server to scheduled bot, twice | The rented server |
| Hard cases | Reboot, kill, move, update and way back | The rented server and a local machine |
| Endurance | 24 hours with stub bots | The rented server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phases 001 to 007 | Internal | Yellow | The server is not rented yet |
| The Contabo server with Ubuntu LTS | External | Yellow | This phase waits, and no other one does |
| A Tailscale account | External | Yellow | The private access step stays untested |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The server is unsafe or cannot be used
- **Procedure**: Stop the bots, revoke the logins used there and have the operator reinstall or end the server
<!-- /ANCHOR:rollback -->
