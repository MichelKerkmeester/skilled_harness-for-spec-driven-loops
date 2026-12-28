---
title: "Goal: Bots without the rest of Skilled"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots without skilled goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/017-bots-without-skilled"
    last_updated_at: "2026-12-28T07:40:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Wait for a yes to the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-017-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Bots without the rest of Skilled

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A user who has only the bots gets each feature working or a clear refusal before the run starts.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | A part that is not there gives a refusal with its name before the run, never a failure after it. |
| D2 | Inside Skilled nothing changes for a user. |
| D3 | The factory stays out of the first public version. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `scratch/without-skilled.txt` shows setup, a worktree run and both refusals as passed in a container without Skilled.
- [ ] `bots help` in the cut copy does not print `factory`.
- [ ] The tests that travel and `npm run typecheck` exit 0 in the cut copy.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/017-bots-without-skilled --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Plan | Done | The operator said "Make a phase for this so it can be a public repo", "Properly plan it" and "Multi phase if needed" on 2026-12-28 |
| Build | In progress | Operator, 2026-12-28: "Start public repo build", to the question that named a build on this Mac without creating anything on GitHub |
| Refusals, worktree step, factory left out | In one copy, not on main | Merged on 2026-12-28 and reviewed by a second model. Four faults of the worktree step repaired, 206 named tests pass. Two findings rejected: a delegated run never checks the spec folder, and a resumed run sends its saved prompt that holds the goal |

### Deviations and findings

| Item | Note |
|---|---|
| The goal hook is one more reach outside | `dispatch.ts` calls `.skilled/hooks/goal/bin/goal.cjs`. The trial of 2026-12-28 did not name it |
| A missing validator fails late | `runner.ts` looks for `validate.sh` only after the run changed the folder |
| Vibe cannot start without Skilled | `fanout-run.cjs` asks for `.vibe/config.toml`, `.vibe/hooks.toml` and `.vibe/plugins/repo-guards/render-home-hooks.cjs`. The public tree had none of them, so each Vibe bot was refused with `executor-command-invalid`. Repaired in one copy, not on main: the config, the renderer and the guard on dotenv files travel, with a short hooks file of its own |
| Shared paths fall back to `.opencode` | `sourceRootName` in `isolation.ts` looks for `system-spec-kit/SKILL.md`. Without it a worktree run used the wrong folder name. Repaired in one copy, not on main: the bots skill names the folder too |
| Two recipes pin a skill that stays in Skilled | `commit-reviewer` and `review-then-fix` name `sk-code/sk-code-review`. A fill now leaves out a skill whose whole folder is missing and prints that. Inside Skilled the filled file stays the same. In one copy, not on main |
<!-- /ANCHOR:log -->
