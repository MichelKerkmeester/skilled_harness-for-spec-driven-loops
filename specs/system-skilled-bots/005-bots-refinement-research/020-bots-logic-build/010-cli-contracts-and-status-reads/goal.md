---
title: "Goal: Phase 10: cli-contracts-and-status-reads"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cli contracts and status reads goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-010"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 10: cli-contracts-and-status-reads

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make every bots refusal machine-readable under --json, separate a crash from a failed run, and let /bots:status run every pure read.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Old verbs keep their own human output; only --json output and the crash exit change. |
| D2 | The exit-code readers are surveyed before the code changes. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/cli-json-error.vitest.ts` prints 0 failed with a usage object case and an internal-error exit case.
- [ ] `npx vitest run --no-coverage tests/cli-run.vitest.ts -t json` prints 0 failed with one case per write verb.
- [ ] `npx vitest run --no-coverage tests/hub-routing.vitest.ts` prints 0 failed with the widened status allowlist.
- [ ] `npx vitest run --no-coverage` in the bots runtime and `cargo test --locked` in bots-tui report 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991`; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
