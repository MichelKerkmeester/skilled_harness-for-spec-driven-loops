---
title: "Goal: Phase 2: headless-executor-logins"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "headless executor logins goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/002-headless-executor-logins"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: headless-executor-logins

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let every bots executor kind log in on a Linux host without the macOS Keychain, with metered billing only where the operator chose it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A login is proven only by a model round trip, never by a status or auth-check command. |
| D2 | A metered key in a rendered unit, or a plain Mistral key for Vibe off macOS, is refused unless the operator opted in. |
| D3 | The shared deep-loop allowlist is not changed; every guard lives in bots code. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/executor-login.vitest.ts)` prints 0 failed.
- [ ] An install whose job env names `ANTHROPIC_API_KEY` without `--metered` is refused with `metered-key-in-unit`, pinned by a passing installer test.
- [ ] `rg -n setup-token .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md` prints at least one line.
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
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in worktree `*-r022-002` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
