---
title: "Goal: Hapimatic learnings: five spec-kit improvement phases"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings"
    last_updated_at: "2026-12-17T06:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned all five children, recursive strict validate passed"
    next_safe_action: "Pick a child phase and run /speckit:implement on it"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "fa5768b6-dd6e-41e2-b8b7-4306534f8a40"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Hapimatic learnings: five spec-kit improvement phases

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Plan all five Hapimatic-learning phases fully, each with spec, plan, tasks, acceptance criteria and goal, so the whole packet validates strict, without building any of them.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | This pass is planning only. No code, hook, command or validator file changes, and every child stays Draft. |
| D2 | All five phases are in scope and each is planned fully. None is deferred or merged into another. |
| D3 | Each new check starts warn-first or advisory. A phase that wants a blocking mode says so as a strict-only or opt-in switch. |
| D4 | Child docs cite only files and lines the author opened. Hapimatic itself is inspiration, never a fetched source. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-phase-map-status-drift | `001-phase-map-status-drift/goal.md` |
| 002-evidence-state-fingerprint | `002-evidence-state-fingerprint/goal.md` |
| 003-cli-fanout-output-audit | `003-cli-fanout-output-audit/goal.md` |
| 004-parallel-task-overlap-check | `004-parallel-task-overlap-check/goal.md` |
| 005-retry-loop-stall-detector | `005-retry-loop-stall-detector/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings --recursive --strict` prints `RESULT: PASSED` for the parent and all five children
- [x] `rg -l '\[YOUR_VALUE[_]HERE' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings --glob '!**/implementation-summary.md'` prints nothing
- [x] Each child folder holds a filled `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `goal.md`
- [x] `git status --short` lists no changed path outside this packet folder beyond those present before the planning pass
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
| Scaffold parent and five children | Done | `create.sh --phase --phases 5 --level 2 --with-goal` exited 0 |
| Plan each child | Done | Five vibe workers exited 0, 129 file:line citations resolve, scopes match the briefs |
| Recursive strict validate | Done | `validate.sh --recursive --strict` printed `RESULT: PASSED` on all six folders |

### Deviations and findings

| Item | Note |
|------|------|
| Authoring route | The operator chose cli-vibe workers for the child docs in place of the `/speckit:plan` create step |
| Operator answers 2026-12-17 | Commit and push the plan. Build phase 001 first. Phase 005 keeps five runtimes, and its T001 and T002 capture each failure marker before any adapter. Phase 002 keeps one test location in `runtime/cli/tests/`. |
<!-- /ANCHOR:log -->
