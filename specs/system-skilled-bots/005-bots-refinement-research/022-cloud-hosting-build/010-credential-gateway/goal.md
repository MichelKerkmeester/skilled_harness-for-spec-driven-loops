---
title: "Goal: Phase 10: credential-gateway"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "credential gateway goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-010"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 10: credential-gateway

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep real model keys out of every bots run on the API-key path and stop any run at its declared spend.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The gateway is loopback only and fails closed; a routed run never falls back to a direct key. |
| D2 | Subscription credentials are never loaded or proxied. |
| D3 | GPT is reached only through the OpenAI API, never DevPass. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/gateway.vitest.ts)` prints 0 failed.
- [ ] A run past a 0.01 `maxCostUsd` ends `cost-capped`, pinned by a passing test.
- [ ] The env test shows no real key variable in a gateway-routed child.
- [ ] The whole bots vitest suite and the deep-loop vitest suite each report 0 failed.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-12 |
| Amendment | Done | Coordinator added REQ-008 to REQ-010 from the Omega research, committed alone as `db84f0bb77a` |
| Baseline | Done | Integration head `3dde91c9091`, before any runtime edit: 12 targeted files, 595 passed, 0 failed, exit 0. The whole suite was not run, per the coordinator's rule |
| Build | Done | Built in worktree `736-r022-010`; see `implementation-summary.md` for the gate numbers |

### Deviations and findings

| Item | Note |
|------|------|
| Whole-suite gates | T001, T010 and T011 name the whole bots and deep-loop suites. The coordinator's brief replaces them with the targeted files and the type check, and runs the whole suite at merge. No deep-loop file changed |
| Routing switch | A bot routes through the gateway with `gateway: true` beside `metered: true`, a key the plan did not name. It is the feature switch CHK-120 asks for |
| Price table | It prices OpenAI models only, so a capped Claude bot is refused `unpriced:<model>` until Claude prices are added |
<!-- /ANCHOR:log -->
