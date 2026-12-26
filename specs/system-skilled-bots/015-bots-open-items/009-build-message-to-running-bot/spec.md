---
title: "Feature Specification: Build a message to a running bot"
description: "An operator cannot correct a running bot, only stop it. This phase builds the Pi first version from the plan of phase 006 with one steer verb and one control file beside the lease."
trigger_phrases:
  - "build message to running bot"
  - "build message to running bot spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Build a message to a running bot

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
| **Phase** | 9 of 9 |
| **Predecessor** | 008-build-many-questions |
| **Successor** | None |
| **Handoff Criteria** | A Pi host run with live steps takes a steered message before the next model call and an undelivered message lands in the next run |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the Bots open items specification.

**Scope Boundary**: The first version of `plan-steering.md` from phase 006 for Pi on the host dispatch path with the narrow gate.

**Dependencies**:
- The plan of phase 006 with all seven operator choices accepted on 2026-12-26
- The build of phase 008 landed before this build starts

**Deliverables**:
- The `bots steer` verb and the steer control file
- The Pi RPC transform and the settled watcher
- The fallback enqueue for an undelivered steer
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runtime writes the prompt and closes the input of the AI program. A wrong turn can only be stopped. Pi documents a steer command on stdin JSON lines and a clean shutdown on stdin end.

### Purpose
The operator sends `bots steer <bot> --message <text>` and a running Pi bot reads the message before its next model call.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'child.stdin' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
2203:    child.stdin?.end();
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the steer verb with `--message` and `--run-id` and `--follow-up` and `--conversation` and `--json`.
- Write one steer request line beside the lease of the selected live run with a cap of 20 pending lines.
- Poll steer lines in the runner control tick before the early return for a bot with neither bound.
- Rewrite a Pi print command to RPC shape and hold stdin open and close it on the settled line.
- Enqueue an undelivered steer as a normal chat request with the same conversation id.

### Out of Scope
- Steering for Claude Code and Codex and OpenCode and Vibe - their verdicts of the plan stand
- The sandbox provider branch and the fan-out runner and cross host steering - the first version leaves them out
- A push and paid live runs - the spike questions of the plan wait for their own yes each

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | The keep input open flag and the input ready callback |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | The Pi RPC transform and the stdout watcher |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` | Modify | The RPC argument transform and pure line helpers |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | Modify | The steer file and selection and offset reader and acknowledgment writer |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | The steer poll and the holder pass and the fallback enqueue |
| `.skilled/bin/bots.cjs` | Modify | The steer verb and both usage lines and the golden refresh |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts
.skilled/bin/bots.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The transformed Pi arguments carry `--mode rpc` exactly once and no trailing prompt in argv |
| REQ-002 | The first stdin line parses as a prompt command with the initial prompt text |
| REQ-003 | A steer written during a run reaches the stand-in program and the final answer names the steer text |
| REQ-004 | An undelivered steer enqueues exactly one chat request with the same conversation id |
| REQ-005 | A steer text with a stored secret is refused with no send and no fallback queued |
| REQ-006 | A bot child call to the verb meets `child-write-refused` with nothing written |
| REQ-007 | Several live runs with no run id refuse and list the run ids and write nothing |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | A run with no steer exits clean on the settled and close sequence |
| REQ-009 | A command outside the known Pi print shape keeps the print command unchanged |
| REQ-010 | The help loops and the owner check name `steer` with the golden fixture refreshed |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The stand-in cases deliver one steer and one follow-up through recorded stdin lines.
- **SC-002**: The settled race queues exactly one fallback request for the message id.
- **SC-003**: The targeted suites pass in the one test run at the end.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The run bound kills a Pi process that never settles | Med | The watcher tick and the close on settled stand in the plan |
| Risk | Pi extension dialogs block a steered run | Med | The narrow gate keeps read-only runs with no extensions loaded |
| Dependency | The build of phase 008 | File drift in runner and dispatch | This build starts after that landing per the plan order |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The steer poll adds one offset read per control tick of one second.

### Security
- **NFR-S01**: The steer text passes the stored secret check in the verb and once more in the runner.
- **NFR-S02**: A refusal never repeats the secret value.

### Reliability
- **NFR-R01**: Callers that omit the keep flag keep the current stdin behaviour byte for byte.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run with no steer line still settles and closes stdin and exits clean.
- Maximum input: twenty pending steer lines stand per run and the next verb call refuses past the cap.
- Failure path: a run that ends between selection and steer line queues the fallback request with the message id key.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | Seven product files and the test records of the plan |
| Risk | 15/25 | Live stdin ownership and audit and final answer reading |
| Research | 5/20 | The plan of phase 006 settles the mechanism per program |
| **Total** | **35/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None for the first version. The Claude Code timing question and the Codex queue reach question stay UNKNOWN in the plan and each needs one approved live run.
<!-- /ANCHOR:questions -->

---
