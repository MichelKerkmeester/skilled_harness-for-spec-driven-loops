---
title: "Goal: Codex connectors and code_mode approval"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "codex connectors and mcp approval goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/dispatch-surface-maintenance/007-codex-connectors-and-mcp-approval"
    last_updated_at: "2026-12-16T16:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "All completion criteria met"
    next_safe_action: "Commit the six files with the packet docs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-codex-connectors-and-mcp-approval"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Codex connectors and code_mode approval

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Repo Codex runs reach external tools through code mode only, and the cli-codex stdin hook judges the redirect the shell actually applies.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No third-party provider configuration enters the repo. Provider profiles stay in personal user config. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] A stub-captured repo request with connectors on in the user config holds no `mcp__codex_apps__` tool.
- [x] A headless `codex exec` `code_mode` call ends `completed`.
- [x] `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints `fail 0`.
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
| Config, resolver, install step, docs | Done | Stub capture 104,263 bytes with 13 tools. `list_tools` completed with 336 tools. Suites 59/59 and 132/132 |

### Deviations and findings

| Item | Note |
|------|------|
| Packet written after the work | The spec gate opened only at the changelog step, so the packet records work already verified in the same session |
<!-- /ANCHOR:log -->
