---
title: "Goal: Phase 7: push-and-pr-step"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "push and pr step goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: push-and-pr-step

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make an opted-in bot's run end in one reviewable, App-authored pull request.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only a bot that opts in with `deliver: pull-request` pushes; every other bot is unchanged. |
| D2 | The step never pushes the base or default branch and never force-pushes. |
| D3 | Merging is always a person's act. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/pull-request.vitest.ts)` prints 0 failed.
- [x] A fixture run pushes its branch to a local bare remote and the fake API records exactly one create-pull-request call.
- [x] The worktree's remote URL after the step equals the URL before it.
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
| Baseline | Done | Baseline before any edit, targeted files only per the builder brief: `definition`, `delivery`, `runner`, `isolation`, `github-app`, `run-record`, `bot-check` and `approval` vitest files 297 passed (297) |
| Build | Done | Built in worktree `706-r022-007`; `tests/pull-request.vitest.ts` 30 passed (30) after the fifth review round |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The builder brief reserves the whole bots vitest suite for the coordinator's merge gate, so the fourth completion criterion and the whole-suite runs in T001 and T009 are measured on the targeted files here and left to the merge gate |
| run-record.ts | Changed beside the six named files: the record shape owns the new `evidence.pullRequest` field and its one-line form |
| Test support | The fake GitHub API gained a pull request list and a refused create, and the codex stub gained `STUB:commit` |
| Update | Updating an open pull request means finding it and letting the push move it. No PATCH call is made |
| Review | Three P0s (submodule recursion, signature program in the title read, followed tags), one P1 (denylist) and four P2s, all fixed with a test each; see `implementation-summary.md` |
| Fourth round | Merged the runner signal handler and wired its stopping state with three combined signal tests; the config-change notice has its own id. Named set 305 passed (305) |
| Fifth round | Comparison limited to opted-in bots again (REQ-007 is frozen; the every-run comparison is a proposed follow-up), own branch keys exempt, the push refused only by the step's own check. Eight-file set 335 passed (335) |
| Sixth round | Own-branch exemption narrowed to `merge` and a `remote` naming a known remote; a URL-valued remote raises the item. Four-file set 216 passed (216) |
<!-- /ANCHOR:log -->
