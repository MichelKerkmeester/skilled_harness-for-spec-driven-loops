---
title: "Feature Specification: Phase 27: safety-layer-fixes"
description: "Three Codex review rounds over the bots safety layers found defects that let a spent approval run twice, let gateway spend pass its cap, run a sandboxed bot on the host and let a fenced host keep writing. This phase fixes the eleven that were confirmed against the code."
trigger_phrases:
  - "safety layer fixes"
  - "phase 27 safety layer fixes"
  - "gateway spend hold fix"
  - "sandbox approval reuse"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 27: safety-layer-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `worktrees/779-r027-safety-layer-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 27 of 27 |
| **Predecessor** | 026-hapimatic-recs-build |
| **Successor** | None |
| **Handoff Criteria** | Every requirement below has a passing test, and the bots vitest suite, the deep-loop suite and both typechecks pass on the merged tree |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 27** of the bots refinement research packet. It fixes defects that three read-only Codex `gpt-6.3-astra` rounds reported against the credential gateway, the per-bot sandbox and the seams between the safety layers, after each one was checked against the code on main `ddd6fd7ae19`.

**Scope Boundary**: the bots runtime library under `.skilled/skills/system-skilled-bots/runtime/lib/` and its tests. The test-suite slimming proposals from the third round are not in this phase.

**Dependencies**:
- The 022 cloud-hosting build, whose gateway (010) and own-run sandbox (015) phases these fixes change.

**Deliverables**:
- Eleven fixes, each with a test that fails before it and passes after it.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots runtime promises that an approval is spent once, that gateway spend stops at its cap, that a sandboxed bot never runs on the host and that a host which lost its lease or claim stops writing. Each of those promises has a path that breaks it: the E2B and Daytona providers never report a started child, so the runner gives a spent approval back after the action ran, and the gateway reserves a call without counting money already spent. Five more seams let a stale host deliver a pull request, approve a definition no operator saw or count spend on one host only.

### Purpose
Every one of the eleven confirmed paths fails closed, and a test pins each one.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Only the fake sandbox provider reports a started child, so the runner treats every E2B and Daytona run as one that never started.

```text
$ rg -n "onSpawn" lib/sandbox-e2b.ts lib/sandbox-daytona.ts lib/sandbox-fake.ts
lib/sandbox-fake.ts:207:        execOptions.onSpawn?.(child.pid as number);
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Mark a remote sandbox run as started before its first command, so a spent approval stays spent.
- Count settled spend and cut-off calls in the gateway's cap check.
- Take the sandbox decision from the approved checkout config and apply sandbox commits only as a fast-forward of the commit the run started from.
- Stop a run whose shared lease or bridge claim is lost, and skip its pull request.
- Refuse a gateway bot that names a gateway key as its secret, refuse a bridged manual run on a checkout whose approval drifted, refuse a run whose first shared write cannot reach the service, and count other hosts' spend in the rolling window.

### Out of Scope
- The six minor findings (spend-pause write failures, the loopback gateway URL in a cloud sandbox, the token recheck after a body read, the recursion guard on the sandbox path, host `PATH` in the sandbox and the configurable provider origin). They fail closed or sit behind operator approval, and the operator chose the confirmed security set.
- The test-suite slimming proposals - a separate change with its own benchmark.
- Delegated runs and egress enforcement - `INSTALL-GUIDE.md` documents that delegated vendor sandboxes are not routed by the egress switch.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts` | Modify | Report the start of a remote command; apply the returned bundle only as a checked fast-forward |
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modify | Count settled spend in the hold, and charge a cut-off call its hold |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | Take the repository config from the runner and refuse an unreadable one |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Wire the start report, the config, lease loss, the abort signal, the shared side write and the shared spend entries |
| `.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts` | Modify | Abort the run on claim loss, refuse a manual run on a drifted checkout |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modify | Refuse a gateway key as a gateway bot's secret |
| `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts` | Modify | Add other hosts' in-window spend to the sum |
| `.skilled/skills/system-skilled-bots/runtime/tests/*.vitest.ts` | Modify | One regression test per fix |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts
.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts
.skilled/skills/system-skilled-bots/runtime/lib/definition.ts
.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A resumed approval whose run reached a remote sandbox command stays spent: the runner does not release it after an E2B or Daytona dispatch that issued its command. |
| REQ-002 | The gateway refuses a call when settled spend plus live holds plus the call's hold would pass the cap, and a call never holds more than the room left under the cap. |
| REQ-003 | A capped call that ends with no usage figure (cut off, closed early or unreported) is charged the amount it held, not zero. |
| REQ-004 | Dispatch decides the sandbox from the configuration the runner approved, and an unreadable configuration refuses the run instead of running it on the host. |
| REQ-005 | A sandbox's returned commits reach the host only as a fast-forward from the run's starting commit, with the host still at that commit, and anything else fails the run with the host untouched. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | A run whose shared lease renewal is refused ends `lease-fenced` and opens no pull request. |
| REQ-007 | A bridged run whose claim renewal is fenced is aborted and opens no pull request. |
| REQ-008 | A bridged manual run on a checkout whose approval does not match its definition, config or references is refused before the runner starts, and no approval is written. |
| REQ-009 | A definition with `gateway: true` whose `secrets` names a gateway key (`anthropic-api-key` or `openai-api-key`) is refused at parse time. |
| REQ-010 | In shared mode, a run whose lease-side write fails for a reason other than fencing is refused before dispatch with `state-service-unavailable`. |
| REQ-011 | In shared mode, the rolling spend window adds in-window spend that other hosts recorded for the bot, so two hosts' runs together reach the cap. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of REQ-001 to REQ-011 has a named vitest case that passes, and the case fails when its fix is reverted.
- **SC-002**: The bots vitest suite and the deep-loop suite pass with zero failures, and `tsc --noEmit` exits 0 for the bots runtime.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The shared state service's `getState` and `writeState` calls | The shared spend entries need both | Use only those two existing calls, under the run's own fence |
| Risk | Charging a cut-off call its hold over-counts spend | Med | Charge only capped calls, keep the `unreported` mark so the run record still says the figure is an estimate |
| Risk | A fast-forward-only import refuses a sandbox run that rewrote its history | Low | That run fails with the host untouched and its bundle named in the detail, which is the safe side |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The shared spend read and write add two service calls per run in shared mode and none outside it.

### Security
- **NFR-S01**: Every new refusal fails closed: a check that cannot decide refuses the run.

### Reliability
- **NFR-R01**: No existing bots or deep-loop test changes its expectation, except where it asserted the defect.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a sandbox run that made no commit imports nothing, as it does today.
- Maximum input: a call whose estimate exceeds the whole cap holds all the remaining room and runs alone.
- Failure path: an unreadable `bots/config.json` in the run tree refuses the run with `config-invalid` or `config-unreadable`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | Seven runtime files plus tests, about 700 lines |
| Risk | 18/25 | Approval, spend cap and host write boundaries |
| Research | 6/20 | Findings already verified against the code |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose the confirmed security set on 2026-12-18.
<!-- /ANCHOR:questions -->

---
