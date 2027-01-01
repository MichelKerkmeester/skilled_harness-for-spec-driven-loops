---
title: "Feature Specification: Phase 26: code-scan-alerts"
description: "The code scan of the public bots repository lists 29 open alerts. 25 are fixed in code and 4 false alarms are closed with a reason."
trigger_phrases:
  - "code scan alerts"
  - "phase 26 code scan alerts"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 26: code-scan-alerts

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 26 of 26 |
| **Predecessor** | 025-pi-bolt-for-bots |
| **Successor** | None |
| **Handoff Criteria** | The public repository has no open code scan alert |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 26** of the bots server hosting specification.

**Scope Boundary**: The 29 alerts that were open on 2027-01-01 in `skilled_app_autonomous-cloud-bots`, and nothing else in the files they name.

**Dependencies**:
- The public export of `018-public-export`, which carries a fix from Skilled to the public repository

**Deliverables**:
- The fixes on Skilled main, a new public export and no open alert
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The code scan of the public bots repository lists 29 open alerts, 9 of them in code that runs. A reader cannot tell the real ones from the false ones. One is a small real fault: an extreme heartbeat wait from Discord makes a timer fire at once, so the bot beats without a pause.

### Purpose
The public repository shows no open code scan alert, and each alert was fixed in code or closed with a true reason.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ gh api 'repos/MichelKerkmeester/skilled_app_autonomous-cloud-bots/code-scanning/alerts?state=open&per_page=100' --jq length
29
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fix the 25 alerts that code can improve
- Prove the 4 false alarms from the code and close them on GitHub with a reason
- Publish the fixed copy through the export

### Out of Scope
- Alerts of the Skilled repository - they name other files
- A tag or a release - each needs its own yes

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/channel-discord.ts` | Modify | Cap the heartbeat wait at five minutes |
| `.skilled/skills/system-skilled-bots/backend/state-service/server.ts` | Modify | Read the bearer header with a pattern that cannot run slow |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Take the run id from the secure random source |
| `.skilled/hooks/goal/lib/goal-slice.cjs` | Modify | Remove HTML comments until none is left |
| `.skilled/hooks/goal/lib/goal-core.cjs` | Modify | Neutralize the second closing form of a comment too |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-setup.vitest.ts` | Modify | End 17 address checks with a slash |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Modify | Replace every line end and not only the first |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | Modify | Hand paths to the shell as parameters |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-discord.vitest.ts` | Modify | New case for an extreme heartbeat wait |
| `.skilled/hooks/goal/lib/goal-slice.test.cjs` | Modify | New case for a comment split around another |
| `.skilled/hooks/goal/lib/goal-core.test.cjs` | Modify | New case for both closing forms |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/lib/channel-discord.ts
.skilled/skills/system-skilled-bots/backend/state-service/server.ts
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/hooks/goal/lib/goal-slice.cjs
.skilled/hooks/goal/lib/goal-core.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | No alert stays open | The command of Measured Behavior prints 0 |
| REQ-002 | No behavior changes beyond the alerts | The suites of the changed files pass on Linux and the GitHub jobs are green |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Each closed alert carries its reason | The alert shows a comment on GitHub |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The public repository lists 0 open code scan alerts
- **SC-002**: The Tests, Bots Image and CodeQL jobs of the public repository are green
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The CodeQL job of the public repository | An alert closes only after a new scan | Push the export and read the list after the job |
| Risk | The goal digest changes for a document with nested comments | Low | The goal is sent once more, and a normal document keeps its digest |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator allowed closing the false alarms with reasons on 2027-01-01.
<!-- /ANCHOR:questions -->

---


