---
title: "Feature Specification: Phase 15: own-run-sandboxes"
description: "When bots acts on untrusted input, running the executor on the host exposes the state root, the vault and other repositories, and vendor sandboxes may not fit every executor kind. This phase adds a provider adapter that runs one bot run in a fresh per-run sandbox, off until untrusted input is in scope."
trigger_phrases:
  - "own run sandboxes"
  - "phase 15 own run sandboxes"
  - "own per run sandbox"
  - "e2b daytona sandbox provider"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Phase 15: own-run-sandboxes

<!-- SPECKIT_LEVEL: 3 -->


---

## EXECUTIVE SUMMARY

A run on untrusted input sits beside the host's state root and vault, and vendor sandboxes do not cover every executor. A provider adapter runs each run in a fresh sandbox with only run-scoped tokens inside, and destroys it on every path. A local fake provider proves the path end to end, and the E2B and Daytona adapters are tested against recorded request shapes.

**Key Decisions**: Default off; only run-scoped tokens enter a sandbox; destroy on every path

**Critical Dependencies**: 007 push step, 010 and 011 gateway and egress, 014 control plane, OA8 and OA10

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 15 of 15 |
| **Predecessor** | 014-executor-bridge |
| **Successor** | None |
| **Handoff Criteria** | A fixture run through the local fake sandbox provider clones, runs, pushes through 007 and is destroyed, with no state-root path inside the sandbox |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 12 of the cloud hosting research (wave 4, effort L (6 weeks or more), risk High).

**Scope Boundary**: A sandbox provider interface, a local fake provider, and E2B and Daytona adapters behind config. Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on.

**Dependencies**:
- 007-push-and-pr-step (results leave the sandbox as a pushed branch)
- 011-egress-allowlist (with 010, model access and egress from inside the sandbox)
- 014-executor-bridge (the research orders own sandboxes after the control plane)
- Live adapters wait for operator actions OA8 (untrusted input) and OA10 (a sandbox vendor account)

**Deliverables**:
- A `SandboxProvider` interface: create, upload, exec, download, destroy
- A local fake provider (a temp directory and a child process) for every test
- E2B and Daytona adapters behind `sandbox.provider`, default off
- A sandboxed dispatch path that clones, injects only run-scoped credentials, runs, collects commits and always destroys
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
If bots acts on untrusted input such as public issues or external webhooks, a prompt-injected run on the host sits beside the state root, the secret vault and every other checkout. Vendor cloud sandboxes (008) cover only Claude Code and Codex, are owned per account and carry no opencode, pi or Vibe route, so they may not fit every bot.

### Purpose
A provider adapter runs one bot run in a fresh per-run sandbox with the repository cloned inside, model access through the gateway token, git through the App token helper, and nothing from the host's state root inside.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -i -e 'e2b' -e 'daytona' -e 'sandbox provider' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `SandboxProvider` interface with create, upload, exec, download and destroy, and a local fake provider built on a temp directory and a child process.
- Add a sandboxed dispatch path: clone at the run's base commit inside the sandbox, inject only a 010 run token and the 006 credential helper with its run token, run the executor, download new commits, hand them to 007, destroy the sandbox on every path.
- Add E2B and Daytona adapters behind `sandbox.provider` in `bots/config.json`, tested only through recorded request shapes against a loopback fake of each API.
- Bound each sandbox by the bot's `maxDurationMinutes` and the gateway's `maxCostUsd`, destroying it at the bound.

### Out of Scope
- Creating vendor accounts or running the live adapters - operator action OA10, which is spend.
- Deciding that bots acts on untrusted input - operator action OA8.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts | Create | The provider interface and the sandboxed dispatch path |
| .skilled/skills/system-skilled-bots/runtime/lib/sandbox-fake.ts | Create | The local fake provider |
| .skilled/skills/system-skilled-bots/runtime/lib/sandbox-e2b.ts | Create | E2B adapter |
| .skilled/skills/system-skilled-bots/runtime/lib/sandbox-daytona.ts | Create | Daytona adapter |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Route a sandboxed bot |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Modify | The `sandbox` block |
| .skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts | Create | Fake provider end to end, destroy on failure, no state root inside |
| .skilled/skills/system-skilled-bots/runtime/tests/sandbox-adapters.vitest.ts | Create | Adapter request shapes against loopback fakes |
| .skilled/skills/system-skilled-bots/ARCHITECTURE.md | Modify | The sandboxed path |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A fixture bot with `sandbox.provider: fake` runs end to end: the repository is cloned in the sandbox, the fake executor commits, the commit reaches the 007 step and the sandbox directory is gone afterwards. |
| REQ-002 | No path under the host state root and no vault file exists inside the sandbox, and the sandbox environment holds no real model key or App private key. |
| REQ-003 | A run that fails, times out or is stopped still destroys its sandbox. |
| REQ-004 | With `sandbox.provider` absent, dispatch is exactly as before. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The E2B and Daytona adapters send the documented create, exec and destroy requests to a loopback fake, and read their API keys only from the vault. |
| REQ-006 | A sandbox past the bot's `maxDurationMinutes` is destroyed and the run ends `timeout`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A sandboxed fixture run leaves a pushed branch and no sandbox behind.
- **SC-002**: Nothing from the host state root reaches the sandbox.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Untrusted input in scope (OA8) and a vendor account (OA10) | Nothing to isolate, nothing to run on | Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on. |
| Risk | Cost and operator time | High | Default off, bounded by duration and the gateway cap, and destroyed on every path |
<!-- /ANCHOR:risks -->

---


## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The fake provider adds under 3 s per run over a host run of the same fixture.

### Security
- **NFR-S01**: Only run-scoped tokens enter the sandbox; the vault and the state root never do.

### Reliability
- **NFR-R01**: A provider error during destroy is retried and, after 3 tries, recorded as `sandbox-leaked` with its id for the operator.

---

## 8. EDGE CASES

- Empty input: No new commits: nothing is downloaded or pushed, and the sandbox is destroyed.
- Maximum input: A repository near the provider's disk limit: create fails with the provider's error and the run is refused.
- Failure path: The provider API is down: `sandbox-unavailable`, no run starts.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 18/25 | Files: 9, LOC: about 800, Systems: provider adapters, dispatch, push step, gateway |
| Risk | 20/25 | Auth: Y, API: Y, Breaking: N with the default off |
| Research | 10/20 | Two vendor APIs and the isolation boundary |
| Multi-Agent | 6/15 | Workstreams: 2 |
| Coordination | 10/15 | Dependencies: 007, 010, 011, 014, OA8, OA10 |
| **Total** | **64/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | A credential leaks into the sandbox | H | L | Only run-scoped tokens are injected; the isolation case lists files and env |
| R-002 | A sandbox is never destroyed and bills | M | M | Destroy on every path, retries, and `sandbox-leaked` recorded with the id |
| R-003 | A vendor API changes | M | M | Adapters are thin and tested against recorded shapes; default off |

---

## 11. USER STORIES

### US-001: Run hostile input away from the host (Priority: P0)

**As a** operator whose bots read public issues, **I want** each run in a fresh sandbox with nothing of my host inside, **so that** a prompt-injected run cannot read my vault or other repositories.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Never pay for a forgotten sandbox (Priority: P1)

**As a** operator paying per sandbox hour, **I want** every sandbox destroyed when its run ends, whatever happened, **so that** a failed run does not keep billing.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Should a sandbox persist between runs of one bot to save clone time? Not in this phase: one sandbox per run, so no state crosses runs.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
