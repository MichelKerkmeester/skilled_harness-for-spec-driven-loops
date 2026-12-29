---
title: "Feature Specification: Phase 22: bots-tool-updates"
description: "The bots container keeps the AI tools of its image until a person builds a new one. This phase brings three of them to their newest release each day."
trigger_phrases:
  - "bots tool updates"
  - "phase 22 bots tool updates"
  - "daily tools of the bots container"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 22: bots-tool-updates

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 22 of 23 |
| **Predecessor** | 021-same-extensions |
| **Successor** | 023-vibe-plan-login |
| **Handoff Criteria** | The `bots` container on the server answers with the newest releases, `scratch/server.txt` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 22** of the Bots server hosting specification.

**Scope Boundary**: Which release of an AI tool a bot run in the `bots` container starts. How a bot runs stays as it is.

**Dependencies**:
- The updater and the second container of phase 020

**Deliverables**:
- A small service that fetches the newest releases each day
- A fixed place on `PATH` that starts the newest release
- The guides and a changelog entry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The `agents` container updates its tools each day, but the `bots` container keeps the versions of its image. The scheduled bots fall behind until a person edits `versions.env` and builds a new image.

The operator was asked on 2026-12-29 whether the container of the scheduled bots must also update its AI tools every day and answered: "Yes, update daily". The option said that a bad release can then break a run at night.

### Purpose
A scheduled bot runs on the newest release of its AI tool without a person building an image.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Where a schedule finds its tool, read from the code on 2026-12-29:
```text
backend/lib/serve.ts:464       SERVE_JOB_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'
backend/lib/installer.ts       scheduledRunEnv puts the folder of the pinned tool first on PATH
executor-config.ts:99          timeoutSeconds: at most 3600
```
So a new folder on `PATH` would not reach a schedule that is already installed.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fetch the newest Claude Code, Codex and OpenCode each day in a service of its own, named `tools`
- Mount the result read only in `bots`, so no bot can change the program of the next run
- Start the newest release from the same path as before, and the one of the image when there is none
- Keep a replaced release for two days, so a run that started on it can end

### Out of Scope
- Pi and Vibe - the updater of the `agents` container does not cover them either, and they stay at the version of the image
- Pi-Bolt - no bot kind uses it
- A test of a new release against the bots before it is used - the operator accepted that risk

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `docker/start-tool.sh` | Create | Stands on `PATH` under the name of a tool and starts the right release |
| `docker/compose.yaml` | Modify | The `tools` service, its volume and its network |
| `docker/Dockerfile` | Modify | Installs the starter and the folder of the volume |
| `docker/update-agent-tools.cjs` | Modify | Takes tool names and keeps a replaced release for two days |
| `docker/check-image.sh` | Modify | Checks that a newer release answers and that `bots` cannot write it |
| `backend/tests/` two files | Modify | Cases for the names, the two days and the service |
| Guides and changelog | Modify | What updates, how to look at once and how to keep the fixed versions |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/docker/start-tool.sh
.skilled/skills/system-skilled-bots/docker/compose.yaml
.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `claude`, `codex` and `opencode` in `bots` answer with the newest release after the service looked, and with the version of the image when the volume is empty |
| REQ-002 | A process in `bots` cannot write the volume with the tools |
| REQ-003 | A running tool is never replaced under it, and a replaced release stays for at least two days |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A schedule that was installed before this change uses the newest release without a reinstall |
| REQ-005 | The service has no login, no bot data, no open port and no added capability |
| REQ-006 | The guides say what updates, how to look at once and how to go back to the fixed versions |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On the server the three tools in `bots` print the version of their newest release.
- **SC-002**: With the volume emptied they print the versions of `versions.env`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The release pages on GitHub | No update that day | The old release stays and the service looks again after an hour |
| Risk | A new release breaks a bot at night | Medium, accepted by the operator | The release must print its version first. Two commands go back to the fixed versions |
| Risk | A bot with full access plants a program | High | The volume is read only in `bots`, and only the `tools` service writes it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The service stays within 1 GiB of memory

### Security
- **NFR-S01**: Every download matches the checksum of its release before it is used

### Reliability
- **NFR-R01**: A failed update of one tool never stops the others and never removes a release that works
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: with an empty volume each tool of the image answers
- Maximum input: several releases within two days all stay on disk until they are two days old
- Failure path: a failed update keeps the old release, writes one line and is tried again after an hour
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One new file and five changed ones |
| Risk | 14/25 | It decides which program every scheduled bot runs |
| Research | 6/20 | How a schedule finds its tool |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


