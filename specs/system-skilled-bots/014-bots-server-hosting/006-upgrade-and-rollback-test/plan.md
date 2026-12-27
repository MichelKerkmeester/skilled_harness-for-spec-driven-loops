---
title: "Implementation Plan: Upgrade and rollback test"
description: "The drill works in a temp folder with two checkouts and one state root. It uses only the commands an operator has. A planted fault proves that it can fail."
trigger_phrases:
  - "upgrade and rollback test plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Upgrade and rollback test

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
The drill works in a temp folder with two checkouts and one state root. It uses only the commands an operator has. A planted fault proves that it can fail.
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
- [x] All acceptance criteria met Evidence: every row of the criteria and every goal box stands proven.
- [x] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux Evidence: GitHub run 52014112671 on commit dd2a3cf713b passed all six vitest shards, three on macOS and three on Linux.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan, tasks and summary carry the closing state of 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One script that drives two checkouts of the same repository.

### Key Components
- **`upgrade-drill.cjs`**: new, because no test runs two versions over one state root

### Data Flow
Release checkout, fill, backup, switch to the new commit, check, switch back, check, restore where needed, report.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes the list of data kinds and how each is checked. Implementation builds the drill and its CI job. Verification runs it both ways and with a planted fault.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Drill | Last release to main and back | Node, stub executor |
| Planted fault | One changed schema number | A scratch copy |
| Image | The same drill in the image of phase 005 | Docker |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 003 | Internal | Yellow | Going back is checked without a restore |
| Release tags in CI | Internal | Green | The job fetches them |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The drill blocks work with false alarms
- **Procedure**: Take the job out of the workflow and keep the script
<!-- /ANCHOR:rollback -->
