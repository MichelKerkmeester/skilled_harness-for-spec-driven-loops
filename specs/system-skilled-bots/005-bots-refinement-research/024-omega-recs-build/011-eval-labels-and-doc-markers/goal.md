---
title: "Goal: Phase 11: eval-labels-and-doc-markers"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "eval labels and doc markers goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers"
    last_updated_at: "2026-12-13T08:27:47Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: eval-labels-and-doc-markers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the bots guides and the bots benchmark carry checked doc-truth markers and run labels by reusing the deep-loop rule and the shared recorder flags, never a bots copy of either.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The `verified-by` rule and the label flags are loaded from the deep-loop checker and the sk-doc recorder as merged. No bots file parses a marker or writes a label row. |
| D2 | No bots runtime library, script, CLI verb, mode or recipe changes. The phase edits five docs and adds one test file. |
| D3 | The build starts only after the deep-loop 010/011 and 010/012 work is in this checkout, proven by the gate in `plan.md` section 2. |
| D4 | The bots evidence classes are the 010/011 values `fake-executor` and `live-provider`, and a mixed replay is two run folders, never one blended row. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The dependency gate in `plan.md` section 2 exits 0 in the build worktree.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/doc-truth-markers.vitest.ts)` prints 0 failed, after it failed on the base.
- [ ] `grep -c verified-by` prints 1, 3 and 6 for `README.md`, `INSTALL-GUIDE.md` and `USER-GUIDE.md`.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0 and no file under the bots `runtime/lib`, `scripts` or `.skilled/bin` changed.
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
| Phase planned | Done | Spec docs written 2026-12-13 at HEAD `3dde91c9091` |
| Dependency gate | Pending | Exits 1 at planning HEAD, as neither deep-loop merge is here |
| Baseline | Pending | Recorded by T003 before any edit |
| Build | Pending | Built in this phase's own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| 010/012 recipe count | 010/012 plans its bots edits against six recipes, but this branch ships seven, including `scheduled-deep-review`. Its merge needs reconciling by the coordinator before this phase starts |
<!-- /ANCHOR:log -->
