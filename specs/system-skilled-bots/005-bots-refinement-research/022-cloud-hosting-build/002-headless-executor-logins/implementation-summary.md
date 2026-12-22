---
title: "Implementation Summary: Phase 2: headless-executor-logins"
description: "Every executor kind a bot uses can now prove its login with one real round trip from the environment a scheduled run gets, a Claude setup token can live in the bots vault, and a metered provider key is refused at install and again before each run unless the operator chose metered billing."
trigger_phrases:
  - "headless executor logins implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/002-headless-executor-logins"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/installer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/executor-login.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-002"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Does Anthropic permit one operator's setup-token on an always-on host? UNKNOWN; operator action OA4."
    answered_questions:
      - "Where does the Claude token live on the host? In the bots vault as claude-code-oauth-token, read into CLAUDE_CODE_OAUTH_TOKEN by bots dispatch when the environment carries none."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-headless-executor-logins |
| **Completed** | 2026-12-13 for the build, 2026-12-21 for the whole-suite criterion |
| **Level** | 2 |
| **Base commit** | `54a8389784c` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots setup` now ends with an `executor-login` step. After one typed yes it sends one fixed prompt to each executor kind the checkout's bots use, through the same dispatch a bot run uses, bounded at 60 seconds each, and passes only when the answer is the sum the prompt asks for (`5555`), which the prompt never states, so an echo cannot pass. Each probe starts from the environment a scheduled run gets: the scheduler's PATH and environment, the account home, the executor's and the interpreter's folders first on PATH, and the vault's login token. On macOS it also keeps the account variables launchd hands every user job, `USER`, `LOGNAME`, `SHELL`, `TMPDIR` and `__CF_USER_TEXT_ENCODING`, because a Keychain login is not found without `USER` and `LOGNAME`. Nothing the setup shell exports is kept, so a key or token only the shell holds never proves a login. A kind that honors the read-only sandbox is probed read-only. It never asks a status command. It prints one line per kind, probes every kind after a failure, records the proof with the kinds it covered so `--check` spends nothing, and prints `no executors in use` and passes when no bot names an executor. The child's output stays in a private folder that is removed before the probe returns, and a probe line names a fixed word, never output.

A Claude setup token can live in the bots vault as `claude-code-oauth-token`. `withLoginToken` reads it into `CLAUDE_CODE_OAUTH_TOKEN` on the environment a claude dispatch starts from, for runs and probes alike, when the environment carries none. The deep-loop allowlist already admits that name through the `CLAUDE_CODE_` prefix, so the shared filter is unchanged.

One exported list, `METERED_KEYS` in `dispatch.ts`, names the six metered provider keys: `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AZURE_OPENAI_API_KEY`, `CODEX_API_KEY`, `MISTRAL_API_KEY` and `OPENAI_API_KEY`. The install check, the run guard and the probe all read it. `bots schedule install` refuses a job that runs bots and would start with one of them, with `metered-key-in-unit`, before anything is written, unless the install passes `--metered`. It reads the names the rendered job file sets and the scheduler's own environment: the user manager's on Linux and each name through `launchctl getenv` on macOS. A failed read refuses `scheduler-env-unreadable` rather than reading as no keys. A key added after the install is caught at run time: `dispatchHeadless` refuses a child that would start with a metered key its kind's allowlist admits, `metered-key-in-run`, or `vibe-metered-key` for a plain Mistral key off macOS, before any folder or child exists, unless the bot's `BOT.md` sets `metered: true`. The runner records either as a refusal.

The cli-claude-code and cli-codex auth policy text now names the headless paths: a setup token for a host one operator runs and an API key for a shared one, and for Codex a copied `auth.json`, `codex login --device-auth` or an API key. The install guide gains a Linux executor logins section, and `.pi/custom-providers.md` the host-side `${VAR}` form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/setup-steps.ts` | Modified | The `executor-login` step, `probeLogins` and the probe line |
| `runtime/lib/dispatch.ts` | Modified | `METERED_KEYS`, `probeExecutorLogin`, `withLoginToken`, `meteredKeysReaching`, `meteredKeyRefusal` and the guard at the top of `dispatchHeadless` |
| `runtime/lib/first-run-setup.ts` | Modified | The step wired last in the setup table, the kinds in use, `scheduledProbeEnv` and the read-only probe |
| `runtime/lib/installer.ts` | Modified | `metered-key-in-unit`, `scheduler-env-unreadable`, `meteredKeysInJob`, `launchdEnvironment`, the `metered` install input and the optional `schedulerEnvironment` seam |
| `runtime/lib/systemd-seams.ts` | Modified | `schedulerEnvironment` through `systemctl --user show-environment` |
| `runtime/lib/runner.ts`, `runtime/lib/run-context.ts` | Modified | The vault token and the opt-in passed to dispatch, and the `vibe-metered-key` and `metered-key-in-run` refusal records |
| `runtime/lib/definition.ts`, `assets/bot-template.txt` | Modified | The `metered` key, refused `metered-invalid` for a non-boolean |
| `.skilled/bin/bots.cjs` | Modified | `--metered` on `schedule install`, refused on the other schedule actions, `scheduleVerb` exported for its test, and a `schedulerEnv` setup seam a test hands in |
| `runtime/tests/executor-login.vitest.ts` | Created | The probe, the vault token, the run guard per metered name, the setup step, the probe environment and the `--metered` CLI cases |
| `runtime/tests/installer.vitest.ts`, `runtime/tests/systemd-backend.vitest.ts` | Modified | The metered-key refusal per name on both backends, the unreadable scheduler refusal, the launchd read and the install under `--metered` |
| `runtime/tests/cli-setup.vitest.ts`, `runtime/tests/definition.vitest.ts` | Modified | The step in the check document, a fake codex so a full setup ends on a passed login, and the new definition field |
| `runtime/tests/README.md` | Modified | A row for the new file and the installer refusal |
| `cli-claude-code/SKILL.md`, `cli-codex/SKILL.md` | Modified | Auth policy text |
| `INSTALL-GUIDE.md` | Modified | Section 3.10, Linux executor logins |
| `.pi/custom-providers.md` | Modified | The host-side `${VAR}` form for a Linux host |
| `/bots:schedule` command doc, its presentation, both workflow YAMLs, `commands/README.txt`, `command-metadata.json` | Modified | The `--metered` flag |
| `schedule-lifecycle.md`, `bot-definition.md`, `USER-GUIDE.md` | Modified | The flag, the key and the `vibe-metered-key` and `metered-key-in-run` refusal rows |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-cli-orchestration/manifest.json`, `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/013-live-activation/activation/system-cli-orchestration/manifest.json` | Regenerated | The routing policy hash after the cli-claude-code and cli-codex SKILL.md edits. The pre-commit hook's `gate:route-remint` step (`.skilled/bin/compiled-route-guard.cjs`) re-minted and staged both, as it did for the same pair in `6abbdee565e` and `e6ce78c771f`. No hand edit |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline was measured on a clean export of the base commit, with `specs/` linked for the test fixtures, because a first run inside the worktree overlapped the first edits and was discarded. The new tests were then run against that base tree: the Vibe refusal case dispatched clean and the systemd case installed a job under a user manager holding `OPENAI_API_KEY`, which is the defect each guards. Every probe runs against a fake executor first on PATH with HOME an empty folder. No real executor, account, token or network was used. The whole runtime suite, the type check and the deep-loop suite ran once from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The token lives in the vault, bridged in bots dispatch | The spec chose the vault. A vault secret reaches a child only as `SKILLED_BOT_SECRET_<NAME>`, and widening the shared caller-key gate is out of scope, so bots sets `CLAUDE_CODE_OAUTH_TOKEN` on the starting environment, which the allowlist already admits. A vault value is also a known secret, so the run's redaction covers it |
| The installer check reads the scheduler's environment | No code path puts a metered key in a rendered job file, so a file-only check could never fire. A key in an `environment.d` file reaches every user unit, which is the trap the research names. On macOS the default seams read each metered name with `launchctl getenv`. A caller that stands in for `launchctl` without its own environment read gets none, so the installer suite never reaches the real scheduler |
| A failed scheduler read refuses | A read that fails cannot rule a key out, so it refuses `scheduler-env-unreadable`, and `--metered` installs anyway |
| A run-time guard backs the install check | A key added to the scheduler's environment after the install reaches every later run. The guard reads the environment the child would start from through the same allowlist, so it refuses only a key that kind's child would actually see |
| The probe starts from the scheduled run's environment | A probe from the setup shell certified a login a job would not use: a shell key passed on metered billing, a shell-only token passed while jobs start without it |
| On macOS the probe keeps launchd's account variables | A launchd user job gets `USER`, `LOGNAME`, `SHELL`, `TMPDIR` and `__CF_USER_TEXT_ENCODING` from launchd, and `claude auth status` reports no login without `USER` and `LOGNAME` on this host, so a probe without them failed a laptop signed in through the Keychain. The values are taken from the setup shell, because they name the same account. No other shell export and no metered key comes along |
| The probe answer is computed | The prompt asks for the sum of two numbers and states no answer, and the trimmed answer must equal it, so an echo or a quoted refusal cannot pass |
| `CODEX_API_KEY` is a metered name | `codex exec --help` (codex-cli 0.177.3) does not list it. The installed binary's own text does: `Not logged in. Run \`codex login\` or set CODEX_API_KEY.`, read with `strings` on the Homebrew binary, no sign-in |
| Daemon and tunnel jobs are not checked | They run `signal-cli` and `cloudflared`, never an executor, so a key in their environment bills nothing |
| The opt-in is a `BOT.md` key, `metered: true` | The spec names the bot's config, and a bot has no other config file of its own |
| The probe step is last in the table | It is the only step that spends an executor call, and a walk that stops at a channel never spends one |
| `--check` reads the recorded proof | A check makes no network call, so it trusts the proof until the set of kinds in use changes |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, clean export of `54a8389784c`: `npx vitest run --no-coverage` | 2027 passed, 2 failed (2029), 107 files. Both failures are load timeouts in `queue-property` and `race`, files this child does not touch |
| Baseline `npm run typecheck` | exit 0 |
| New tests against the base tree | All 11 new probe cases fail there. The two that test behaviour rather than a new export fail for the defect: a linux Vibe run with a plain key dispatches clean, and the systemd install with `OPENAI_API_KEY` in the manager environment succeeds |
| `npx vitest run --no-coverage tests/executor-login.vitest.ts` | 11 passed, 0 failed |
| `npx vitest run --no-coverage tests/installer.vitest.ts -t metered` | 3 passed, 116 skipped |
| `npx vitest run --no-coverage tests/systemd-backend.vitest.ts` | 14 passed |
| Final `npx vitest run --no-coverage` | 2044 passed, 0 failed (2044), 108 files, exit 0. Delta against the baseline: +15 tests (11 probe, 3 installer, 1 systemd), +1 file, failures 2 to 0. The two baseline failures were load timeouts and passed in this run |
| Final `npm run typecheck` | exit 0 |
| Deep-loop suite `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage)` | The full run reported 4140 passed, 11 failed (4162), 240 files, exit 1. All 11 are in `tests/stress/cli-adapter/`, ten of them timing assertions (`expected 5304 to be less than 5000` and the like) and one a fixture `git init` failure, at a load average near 9. No deep-loop file changed in this phase. Rerun in three smaller groups, the nine failing files passed: 37 of 37, 60 of 60 and 78 of 78 run, skips aside. The base export's own run of that folder also failed one case, a different one |
| CHK-011, CHK-013 and CHK-030 diff checks | each prints nothing, and the new test file matches none of the three patterns |
| Review fixes, each fix undone in turn and restored | The cases written for it fail: F1 4 (shell key, shell token, scheduler key, probe environment), F2 4, F3 3, F4 1 (the echo), F6 1, F7 1 (the read-only sandbox) |
| Review fixes, affected files | `npx vitest run --no-coverage` on executor-login, installer, systemd-backend, cli-setup, cli-intake, cli-json-error, cli-verb-aliases, command-assets, definition, first-run-setup and setup-steps: 11 files, 356 passed, 0 failed, exit 0 |
| Review fixes, `npm run typecheck` | exit 0 |
| Re-check fixes, macOS probe environment | With the launchd account variables left out, the new macOS-style case fails: the Keychain fake reports `not logged in`. With them it passes, and `tests/executor-login.vitest.ts` runs 19 passed, 0 failed |
| Re-check fixes, affected files | The same 11 files: 357 passed, 0 failed, exit 0. `npm run typecheck` exit 0 |
| After merging the integration branch (`f8cef094476`) | Six conflicts resolved keeping both sides: the `metered` and `retry_timeout` definition keys, their template and reference text, the `bots.cjs` exports and two doc versions. The 13 affected files ran 419 passed, 1 failed: the probe-folder check read the shared system temp folder, which another process was using. The test world now hands the probe its own TMPDIR through the scheduler environment and checks that folder, and `tests/executor-login.vitest.ts` runs 19 passed. `npm run typecheck` exit 0 |
| Review fixes, whole bots suite | One run before the coordinator's stop rule: 2023 passed, 32 failed (2055), 108 files, exit 1. Every failure reads `ENOSPC`, `disk I/O error`, a failed `git init` in a temp folder, `index-unreadable` or a load timeout: the machine's disk was full (121 MiB free during the run), and no failure names `metered-key-in-run` or `scheduler-env-unreadable`. The coordinator then stopped whole-suite runs in builder worktrees and runs the suite once on the integration branch at merge, so no clean whole run exists from this worktree |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live probe ran.** Every probe here runs against a fake executor. The live probe on the VM waits for the operator's tokens (OA3).
2. **The setup-token terms are UNKNOWN.** Whether Anthropic permits one operator's setup token on an always-on host is operator action OA4. The policy text says so.
3. **A proof is not re-run on a token's expiry.** `--check` reads the recorded proof until the set of kinds changes. Only a changed set of kinds, or `bots setup --remove`, which undoes the whole first run, makes a later walk probe again. A re-probe verb would close this.
4. **A custom Codex key name is not detectable.** A Codex provider config can name any variable as its key through `env_key`. The guard knows only the six names in `METERED_KEYS`, so a key under a custom name reaches the child unrefused.
5. **Vibe on macOS with a plain `MISTRAL_API_KEY` is outside this spec.** On a Mac with no stored Vibe sign-in key such a key also bills the Mistral API budget, and the guard does not refuse it there, as the spec limits that guard to hosts off macOS.
6. **Bedrock and Vertex switches are not in the list.** `CLAUDE_CODE_USE_BEDROCK` and `CLAUDE_CODE_USE_VERTEX` move Claude billing to a cloud account. The review raised them as a consideration. They are switches, not keys, and the list holds keys only.
7. **The setup token covers headless print-mode runs only.** A lead from the vendor sandbox spike, passed on by the coordinator and not confirmed here: the one-year `claude setup-token` token reportedly cannot control Claude cloud sessions, which need `claude auth login` renewed within 30 days, and upstream Codex removed `codex cloud` on 2026-12-02 in favour of `codex exec --cloud`. Nothing in this phase uses cloud sessions or `codex cloud`: the probe and the policy text cover `claude -p` and `codex exec` on the host. The vendor sandbox delegation phase should confirm both against the vendor docs before it relies on the setup token.
8. **The one whole bots run after the review fixes hit a full disk.** A clean run followed at closeout. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0.
9. **The deep-loop suite did not exit 0 in one full run at build time.** Its 11 failures were load-timing cases in `tests/stress/cli-adapter/`, a folder this phase does not touch, and every failing file passed when rerun. The criterion closed on 2026-12-21, when both whole suites passed on `82630f56658` plus the open-ends closeout edits: bots 3,558 passed, 10 skipped, 0 failed, 148 files, deep-loop 4,678 passed, 10 skipped, 0 failed, 258 files.

### Seams for the merge

- `InstallerSeams.schedulerEnvironment` is optional and now returns names with values. The Linux host move and the deploy routine may want the same environment read.
- `METERED_KEYS` lives in `dispatch.ts`, re-exported from `installer.ts`. A sibling adding a metered name adds it there once.
- `FirstRunOptions.schedulerEnv` and the `bots.cjs` `schedulerEnv` setup seam let a test hand in the scheduler environment.
- A claude or codex bot run by hand from a shell that exports `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` is now refused `metered-key-in-run` unless the bot sets `metered: true`. This is intended, and the USER-GUIDE refusal row says how to choose it.
- `DispatchInput` gains `metered` and `platform`. Run cost capture edits `runner.ts` near the dispatch call and the run record.
- Files likely to conflict with siblings: `runner.ts` around `dispatchHeadless`, `installer.ts` near the render step and `InstallerSeams`, `systemd-seams.ts`, `INSTALL-GUIDE.md` after section 3.9, the `/bots:schedule` argument hint and its five mirrors, `bots.cjs` usage and `FLAG_OPTIONS`, and the end of `installer.vitest.ts`.

### Screenshots

None retaken: the change draws nothing on the terminal screen.
<!-- /ANCHOR:limitations -->
