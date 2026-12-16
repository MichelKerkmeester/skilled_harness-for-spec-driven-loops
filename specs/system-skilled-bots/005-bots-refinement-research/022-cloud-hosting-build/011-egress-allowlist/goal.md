---
title: "Goal: Phase 11: egress-allowlist"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "egress allowlist goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/011-egress-allowlist"
    last_updated_at: "2026-12-16T12:00:00Z"
    last_updated_by: "build-753-r022-011"
    recent_action: "Built and verified the phase; egress suite and required gates pass"
    next_safe_action: "Coordinator review, whole-suite merge gate and merge"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/egress.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: egress-allowlist

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let executor runs reach only the domains the operator listed, and record every attempt to reach another.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The proxy runs inside the gateway service and binds loopback only. |
| D2 | Allowlist changes take effect only through an approved definition or config. |
| D3 | The env proxy is advisory for tools that ignore it; the host firewall recipe is the hard boundary. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/egress.vitest.ts)` prints 0 failed. Observed: 19 passed, 0 failed, exit 0.
- [x] A CONNECT to a non-listed host gets 403 and its host appears in the run record, pinned by a passing test. Observed in `tests/egress.vitest.ts` proxy and end-to-end cases.
- [x] `rg -n nftables .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints at least one line. Observed: 3 matching lines (588, 598, 600).
- [ ] The whole bots vitest suite reports 0 failed. Not run: the dispatched worker bans whole-suite runs; the coordinator's merge gate runs it. Required named suites observed: 4 files, 117 passed, 0 failed, exit 0.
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
| Baseline | Done | `npx vitest run tests/gateway.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts --no-coverage`: 3 files passed, 98 tests passed, 0 failed (egress test not yet created) |
| Build | Done | Built in the assigned worktree; tests/egress.vitest.ts added |
| Verification | Done | `tests/egress.vitest.ts` 19 passed; required four-file suite 117 passed, 0 failed; `npm run typecheck` exit 0; validate.sh `RESULT: PASSED` |

### Proxy support

Proxy support recorded before implementation: the executor CLI documentation in this repository states no proxy-variable support for any kind, so compatibility is UNKNOWN and treated as advisory (D3):

| Executor kind | Proxy support in repo docs |
|---------------|----------------------------|
| `cli-claude-code` | not documented (UNKNOWN; treat as advisory) |
| `cli-codex` | not documented (UNKNOWN; treat as advisory) |
| `cli-opencode` | not documented (UNKNOWN; treat as advisory) |
| `cli-pi` | not documented (UNKNOWN; treat as advisory) |
| `cli-mistral-vibe` | not documented (UNKNOWN; treat as advisory) |

### Deviations and findings

| Item | Note |
|------|------|
| Worker test scope | Only the worker-named test files (`egress`, `gateway`, `dispatch`, `repo-config`) plus `npm run typecheck` were run; the whole bots suite was not run because the dispatch bans whole-suite runs. The baseline row above records the named-file baseline instead of the whole-suite count. |
| Shared proxy keyed by per-run token | The shared gateway service proxy resolves each run's allowlist and refusal file from a per-run proxy token in the proxy URL credentials; the token is revoked when the run ends. |
<!-- /ANCHOR:log -->
