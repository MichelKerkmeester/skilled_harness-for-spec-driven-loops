---
title: "Feature Specification: Phase 10: credential-gateway"
description: "On the API-key path the real model key sits in the executor's environment where any tool the agent runs can read it, and nothing stops a run from spending past a limit. This phase adds a loopback gateway that holds the keys, gives each run a short-lived token and stops it at its cost cap."
trigger_phrases:
  - "credential gateway"
  - "phase 10 credential gateway"
  - "credential and cost gateway"
  - "loopback model proxy max cost"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Phase 10: credential-gateway

<!-- SPECKIT_LEVEL: 3 -->


---

## EXECUTIVE SUMMARY

On the API-key path a real model key sits in the executor's environment and no run can be stopped at a spend limit. A loopback gateway holds the keys, gives each run a short-lived token and base URL, and stops a run at its declared `maxCostUsd`. Tests against a fake upstream show the child env holds no real key and a run over its cap is stopped.

**Key Decisions**: Loopback only and fail closed; subscription credentials are never proxied

**Critical Dependencies**: 002 (the API-key decision) and 003 (the price table)

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P2 |
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 15 |
| **Predecessor** | 009-approval-narrowing |
| **Successor** | 011-egress-allowlist |
| **Handoff Criteria** | With a fake upstream, a run reaches the model only through the loopback gateway with a short-lived token, and a run over its maxCostUsd is stopped |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 8 (the gateway half) of the cloud hosting research (wave 3, effort M (1 to 2 weeks), risk Medium).

**Scope Boundary**: A loopback credential and cost gateway for the API-key path only. Subscription tokens are never proxied, and egress control is phase 011.

**Dependencies**:
- 002-headless-executor-logins (the API-key decision and the metered-key guard)
- 003-run-cost-capture (the price table and usage parsing the cap reads)
- Live use waits for operator action OA11, choosing API keys for an executor

**Deliverables**:
- `lib/gateway.ts`, a 127.0.0.1 proxy for the Anthropic and OpenAI APIs holding the real keys
- Per-run bearer tokens and base URLs injected at dispatch, with the real keys removed from the child environment
- `budget.maxCostUsd` enforced at the gateway, with spend recorded as `costSource: "gateway"`
- A kept-alive `gateway` job with golden units, failing closed
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When an executor runs on an API key, that key sits in the child's environment, where any tool the agent runs can read and send it. The declared budget covers iterations, minutes and a timeout but no cost, and nothing in bots or deep-loop sets `ANTHROPIC_BASE_URL`, so no run can be stopped at a spend limit or kept from its real key.

### Purpose
On the API-key path, the real model keys stay in a loopback gateway, each run gets a short-lived token and base URL, and a run is stopped when its declared `maxCostUsd` is reached.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c 'ANTHROPIC_BASE_URL' .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-deep-loop/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `lib/gateway.ts`, an HTTP proxy bound to 127.0.0.1 that forwards the Anthropic Messages API and the OpenAI Responses API with the real key read from the vault.
- Mint a per-run bearer token at dispatch, valid until the run ends plus a short grace, and set `ANTHROPIC_BASE_URL` with `ANTHROPIC_AUTH_TOKEN` (or the OpenAI equivalents) on the child, removing the real key variables.
- Add `maxCostUsd` to the declared budget; the gateway sums usage per run with the 003 price table and refuses further calls once the cap is reached, ending the run `cost-capped`.
- Add a kept-alive `gateway` job for launchd and systemd with golden units; if the gateway is down, a gateway-routed run is refused, never sent direct.

### Out of Scope
- Proxying a Claude subscription or `setup-token` credential - eliminated, since the terms forbid making an account available to anyone else.
- The egress allowlist - phase 011.
- Remote Control - unavailable behind a gateway by design; bots approvals do not use it.
- GPT through any provider other than OpenAI, including DevPass.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/gateway.ts | Create | The loopback proxy, tokens, spend and cap |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Inject the run token and base URL, drop the real key |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Modify | `maxCostUsd` in the budget |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Modify | The `gateway` job kind |
| .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts | Modify | Render the gateway unit |
| .skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts | Create | Forwarding, token expiry, cap, fail closed |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/ | Create | Golden gateway units |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | Running the gateway on the API-key path |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With a fake upstream on loopback, a call through the gateway with a valid run token reaches the upstream carrying the real key, and the child's environment holds no real key variable. |
| REQ-002 | A call with an expired, unknown or other run's token is refused 401 and never forwarded. |
| REQ-003 | A run whose summed spend reaches `maxCostUsd` gets a refusal on its next call, ends `cost-capped`, and its record shows `costSource: "gateway"`. |
| REQ-004 | With the gateway down, a gateway-routed run is refused `gateway-unavailable` and no call goes direct to the upstream. |
| REQ-005 | The gateway binds only 127.0.0.1 and refuses to start on any other address. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The `gateway` job renders golden launchd and systemd units. |
| REQ-007 | A subscription credential (`CLAUDE_CODE_OAUTH_TOKEN`) is never loaded into or forwarded by the gateway. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No executor environment on the API-key path holds a real model key, matching the research's wave 3 exit.
- **SC-002**: A run over its cap is stopped in a test.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator chooses API keys for an executor (OA11) | Without it the gateway has nothing to hold | Built and tested against fakes; the install guide says when to turn it on |
| Risk | One more service to keep running | Med | Kept-alive job, loopback only, fail closed |
<!-- /ANCHOR:risks -->

---


## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The gateway adds under 20 ms per call against a loopback fake, measured over 100 calls.

### Security
- **NFR-S01**: Real keys never leave the gateway process; run tokens are 256-bit random and scoped to one run.

### Reliability
- **NFR-R01**: A gateway restart keeps per-run spend, written to the state root after every call.

---

## 8. EDGE CASES

- Empty input: A run with no `maxCostUsd`: calls are forwarded and spend recorded with no cap.
- Maximum input: A streaming response: usage is read from the final event and the cap applies from the next call.
- Failure path: The upstream is down: the gateway answers 502 with the upstream error and the run records it.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 16/25 | Files: 8, LOC: about 650, Systems: gateway service, dispatch, installer |
| Risk | 16/25 | Auth: Y, API: Y, Breaking: N |
| Research | 8/20 | Streaming usage events and both API shapes |
| Multi-Agent | 4/15 | Workstreams: 1 |
| Coordination | 8/15 | Dependencies: 002, 003, OA11 |
| **Total** | **52/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | A key leaks through a log line | H | L | No request body or header is logged; a test greps written files for the fake key |
| R-002 | The cap is passed by one call in flight | M | M | The cap applies from the next call; the declared cap is a ceiling the docs describe as approximate by one call |
| R-003 | The gateway dies mid-run | M | L | Kept-alive job; the run gets connection errors and ends failed, never falls back direct |

---

## 11. USER STORIES

### US-001: Keys stay out of the run (Priority: P0)

**As a** operator running bots on API keys, **I want** each run to reach the model through a short-lived token, **so that** a prompt-injected run cannot read or send my real key.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Runs stop at a spend limit (Priority: P1)

**As a** operator paying per token, **I want** a declared `maxCostUsd` per bot, **so that** one runaway run cannot spend past what I chose.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Should the gateway also front pi and opencode providers? Not in this phase: their keys go through 002's host-side forms, and a provider is added here only when it runs on an API key the operator chose.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
