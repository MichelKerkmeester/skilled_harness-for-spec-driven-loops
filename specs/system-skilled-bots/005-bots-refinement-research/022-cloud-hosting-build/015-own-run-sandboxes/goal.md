---
title: "Goal: Phase 15: own-run-sandboxes"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "own run sandboxes goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/015-own-run-sandboxes"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 15: own-run-sandboxes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Run a bot on untrusted input in a fresh per-run sandbox that holds nothing from the host.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Sandboxes are off by default; the operator turns them on once untrusted input is in scope. |
| D2 | Only run-scoped tokens enter a sandbox, and every sandbox is destroyed when its run ends. |
| D3 | The build uses only the local fake and loopback fakes of the vendor APIs. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/sandbox.vitest.ts tests/sandbox-adapters.vitest.ts)` prints 0 failed.
- [ ] A sandboxed fixture run leaves a pushed branch and no sandbox directory, pinned by a passing test.
- [ ] The isolation test finds no state-root path, vault file or real key inside the sandbox.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in worktree `*-r022-015` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
