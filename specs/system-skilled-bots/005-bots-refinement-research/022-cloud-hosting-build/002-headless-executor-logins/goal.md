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
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-002"
      parent_session_id: null
    completion_pct: 100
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/executor-login.vitest.ts)` prints 0 failed.
- [x] An install whose job env names `ANTHROPIC_API_KEY` without `--metered` is refused with `metered-key-in-unit`, pinned by a passing installer test.
- [x] `rg -n setup-token .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md` prints at least one line.
- [x] The whole bots vitest suite and the deep-loop vitest suite each report 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files. Whole deep-loop suite 2026-12-21, same tree: 4,678 passed, 10 skipped, 0 failed, 258 files.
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
| Baseline | Done | Base `54a8389784c`, run from a clean export of that commit with `specs/` linked: `npx vitest run --no-coverage` 2027 passed, 2 failed (2029), 107 files, both failures load timeouts in `queue-property` and `race`. `npm run typecheck` exit 0. A first run inside the worktree was stopped and discarded, because files changed under it |
| Token location | Decided: the vault | A vault secret reaches a dispatch today only as `SKILLED_BOT_SECRET_<NAME>`, which the deep-loop caller-key gate admits and Claude does not read, so the name needed a bridge. The bridge lives in bots dispatch, not in the shared gate: `withLoginToken` reads the vault entry `claude-code-oauth-token` and sets `CLAUDE_CODE_OAUTH_TOKEN` on the environment the dispatch starts from, which the allowlist already admits through the `CLAUDE_CODE_` prefix. No `EnvironmentFile=` was needed |
| Build | Done | Built in worktree `698-r022-002`, see `implementation-summary.md` |
| Final gates | Done 2026-12-21 | The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, and the whole deep-loop suite passed on the same tree: 4,678 passed, 10 skipped, 0 failed. Before the review fixes: bots suite 2044 passed, 0 failed, typecheck exit 0. After them: the 11 affected test files 356 passed, 0 failed, typecheck exit 0, and the whole bots suite was left to the coordinator, because a whole run here hit a full disk. Deep-loop full run 4140 passed, 11 failed, all load-timing cases in `tests/stress/cli-adapter/`, which this phase does not touch. Each failing file passed on rerun |

### Deviations and findings

| Item | Note |
|------|------|
| Files beyond the spec's list | `first-run-setup.ts` holds the setup table, so the step is wired there while its logic sits in `setup-steps.ts`. `runner.ts` and `run-context.ts` carry the vault token, the opt-in and the `vibe-metered-key` refusal record. `definition.ts` and the bot template carry the `metered` key, because a bot has no other config to opt in with. `systemd-seams.ts` reads the user manager's environment. The `/bots:schedule` command doc and its mirrors, `schedule-lifecycle.md`, `bot-definition.md`, `USER-GUIDE.md` and `tests/README.md` describe the new flag, key and refusals |
| What a job's environment is | No code path puts a metered key into a rendered job file today, so a check of the file alone could never fire. The check also reads the scheduler's environment: the systemd user manager's (`systemctl --user show-environment`), which every user unit inherits, and on macOS each metered name through `launchctl getenv`. A failed read refuses `scheduler-env-unreadable` |
| Review fixes | The review of `0ce17cd5f6a` raised F1 to F8. The probe now starts from the scheduled run's environment, not the setup shell's. The metered list gains `ANTHROPIC_AUTH_TOKEN`, `CODEX_API_KEY` and, after the re-check, `AZURE_OPENAI_API_KEY`, as one exported constant. On macOS the probe also keeps the account variables launchd hands a user job, so a Keychain login answers. A run-time guard, `metered-key-in-run`, catches a key added after the install. The probe answer is a computed sum, the probe runs read-only, the CLI flag has its own test and the regenerated routing manifests are named in `implementation-summary.md`. D2 says "a metered key in a rendered unit": the run-time guard widens that to the child's environment, in the decision's spirit |
| The probe's place in the walk | The step is last in the table, after the channels, because it is the only step that spends an executor call. A passed probe is recorded with the kinds it covered, and `--check` reads that record rather than spending a call, so a re-proof happens when the set of kinds changes |
<!-- /ANCHOR:log -->
