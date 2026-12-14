---
title: "Goal: Phase 3: definition-checks"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "definition checks goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/003-definition-checks"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: definition-checks

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the checker refuse unknown runtime keys, git-hook bots that can never fire, and spec folders that do not exist.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only kind, model, reasoningEffort and serviceTier are allowed in the runtime block. |
| D2 | The checker reads the same gitHookTrigger predicate the queue uses. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/definition.vitest.ts -t unknown-key` prints 0 failed with reasoning_effort refused and reasoningEffort suggested.
- [x] `npx vitest run --no-coverage tests/bot-check.vitest.ts -t git-hook-disabled` prints 0 failed.
- [x] `npx vitest run --no-coverage tests/bot-check.vitest.ts -t spec-folder` prints 0 failed.
- [x] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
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
| Suite baseline | Done | On `0b276ed2397` before any change: runtime suite 2 failed / 1998 passed (2000), both 120 s timeouts under parallel load (`queue-property`, `race`); `npm run typecheck` exit 0 |
| Build | Done | Runtime allowlist with hint, spec_folder parse refusal, `checkSpecFolder`, two checker rules, three fixtures, template comment |
| Final gates | Done | Runtime suite 3 failed / 2009 passed (2012) under load, the three rerun alone 21 passed (21); typecheck exit 0; recipe gate 24 passed |

### Deviations and findings

| Item | Note |
|------|------|
| ui-release timeout | `ui-release.vitest.ts` "refuses a gh that does not answer in time" failed once in the full run and passed alone; it reads no file this phase changed |
| posture.ts list | `posture.ts` keeps its own `FORWARDED_RUNTIME_KEYS`; `definition.ts` now exports `RUNTIME_KEYS`. The two lists hold the same three keys but are not yet one source |
<!-- /ANCHOR:log -->
