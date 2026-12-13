---
title: "Review: 002-headless-executor-logins"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "002-headless-executor-logins review"
importance_tier: "normal"
contextType: "general"
---
# Review: 002-headless-executor-logins

The first pass reviewed commit `0ce17cd5f6a` against base `54a8389784c`. The re-check reviewed fix commit `caaf1da6873` (`git diff 0ce17cd5f6a..HEAD`). Both ran in worktree `698-r022-002` on 2026-12-13. The review judged the code and tests against `spec.md`, `acceptance-criteria.md` and rank 3 of the cloud hosting research. It did not rely on the builder's report.

## Findings

| ID | Severity | Status | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|--------|-----------|---------------|----------------|---------------|
| F1 | P1 | Fixed on Linux; see N1 for macOS | `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:535` | The probe started from the setup shell's environment. | A key exported in the shell could prove a login on metered billing, and a token exported only in the shell could prove a login that scheduled jobs never get. | `scheduledProbeEnv` now builds the probe environment from the scheduler's PATH and environment, the account home, the pinned executor and interpreter folders (as `scheduledRunEnv` does) and the vault token, and drops every shell export. The new cases fail it when only the shell carries the key or token. |
| F2 | P1 | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:85` | `METERED_KEYS` lacked `ANTHROPIC_AUTH_TOKEN` and `CODEX_API_KEY`. | Either name moved runs off the plan with no refusal. | The single exported list now holds five names, and the install check, the run guard and the probe all read it. The test pins each name to the kind whose child receives it. |
| F3 | P2 | Fixed | `installer.ts:1429`, `installer.ts:533`, `dispatch.ts:909` | The install check failed open when the scheduler read failed, did not read launchd's environment, and ran only at install. | The guard was narrower than the docs said. | A failed read now refuses `scheduler-env-unreadable`. On macOS `launchctl getenv` reads each metered name: on this host it exits 0 with empty output for an unset name, so an unset key never reads as a failure. `dispatchHeadless` now refuses `metered-key-in-run` before any child starts. |
| F4 | P2 | Fixed | `dispatch.ts:1244` | The probe passed on `includes` of a word the prompt contained. | An echoed prompt passed the probe. | The probe now asks 1234 plus 4321 and compares the normalized answer to `5555` for equality. An echo fake fails `no answer word`. |
| F5 | P2 | Fixed | `implementation-summary.md:85` | Both routing manifests were missing from Files Changed. | The edit was undocumented. | Both are now listed, credited to the pre-commit hook's `gate:route-remint` step. This review did not recompute the hash. |
| F6 | P2 | Fixed | `executor-login.vitest.ts`, "bots schedule install --metered" | No CLI test covered `--metered`. | Dropping the pass-through would have failed no test. | `scheduleVerb` is exported, the test asserts `metered` reaches the installer as `true` and `false`, and preview and uninstall refuse the flag with exit 2. |
| F7 | P2 | Fixed | `first-run-setup.ts:575` | The probe ran with workspace-write. | The probe needs no write access. | It now runs read-only on any kind that honors that sandbox, falling back to the bot's own capped posture only on `read-only-unconfined`. The test asserts `--sandbox read-only` in the fake's argv. |
| F8 | P2 | Fixed | `spec.md:25` | Completion statuses disagreed across the packet's documents. | Each document claimed a different completion state. | `spec.md`, `goal.md` and the closure note now all read In Review until goal criterion 4 (one full deep-loop run, 0 failed) holds. |
| N1 | P1 | Open | `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:540` | On macOS the probe environment is `launchdJobEnv` (PATH and HOME only) plus the metered names `launchctl getenv` finds. It never carries `USER`, `LOGNAME`, `__CF_USER_TEXT_ENCODING`, `SHELL` or `TMPDIR`. The deep-loop allowlist admits `USER`, `LOGNAME` and `__CF_USER_TEXT_ENCODING` because claude's Keychain OAuth lookup needs them (`executor-audit.ts:157`). | Confirmed on this host: `claude auth status` under `env -i HOME PATH` reports `"loggedIn": false`, and with `USER` and `LOGNAME` added reports `"loggedIn": true`. On the laptop, then, the claude probe of an operator who signed in through the Keychain and stored no vault token fails `not logged in`, and `bots setup` exits 1. Scheduled runs, by contrast, log in. That part is INFERRED: launchd gives per-user agents `USER` and `LOGNAME`, as the laptop's working scheduled claude bots imply. A host env-dump guard blocked a direct read of a launchd job's environment. The probe environment therefore matches a systemd job on Linux but not a launchd job on macOS, so F1's "probe the environment the job gets" holds on one platform only. | On darwin, add the variables launchd gives a per-user agent to the probe's base environment: `USER` and `LOGNAME` from `os.userInfo().username`, `SHELL`, a `TMPDIR`, and `__CF_USER_TEXT_ENCODING` (`0x<UID>:0:0`). Leave `launchdJobEnv` alone, because the `job-env-diverges` check relies on it. Add a case that `scheduledProbeEnv` on darwin carries `USER` and `LOGNAME`. Every current probe-environment case uses a Linux-shaped scheduler, so none covers this. |
| N2 | P2 | Open | `dispatch.ts:1137` | `meteredKeysReaching` drops `MISTRAL_API_KEY` for Vibe on darwin unconditionally, and passes `mistralSignInKey: () => null`. | A Mac whose Keychain holds no Vibe sign-in key hands the plain key to the child, and it bills the API budget with no refusal. The spec scopes the Vibe guard to "off macOS", so this is outside the criterion but inside the same billing trap. | On darwin, count the key only when `readMistralVibeSignInKey()` returns null. |
| N3 | P2 | Open | `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:176` | The cli-codex allowlist passes the `AZURE_OPENAI_` prefix and any `CODEX_` or `OPENAI_` name. `AZURE_OPENAI_API_KEY`, or a custom `env_key` named in a Codex provider config, is a metered credential that `METERED_KEYS` does not list. | The run guard can be sidestepped by a name outside the list. Doing so takes a deliberate provider config, so this is not a stray-key trap. | Add `AZURE_OPENAI_API_KEY`, or record in the INSTALL-GUIDE paragraph that the guard covers the five default names only. |
| N4 | P2 | Open | `dispatch.ts:909` | The run guard now refuses a claude or codex bot run by hand from any shell that exports `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` (common on a laptop), unless the bot's `BOT.md` sets `metered: true`. | This is intended and documented in the USER-GUIDE row for `metered-key-in-run`. It still changes behavior for manual runs that worked before the merge, so the operator should hear about it. | Name it in the merge note. No code change needed. |

## Re-check: probe environment against the scheduled job

- **Linux (systemd):** a user unit starts with the user manager's environment plus its own `Environment=` lines, and the rendered unit sets only `XDG_STATE_HOME`. `scheduledProbeEnv` takes `systemctl --user show-environment` whole, so it gets the same PATH, HOME and any `environment.d` keys. It puts the pinned executor and interpreter folders first, as `scheduledRunEnv` (`installer.ts:1890`) does for a fired job, and fills the vault token the runner fills. It matches. The one approximation is that the probe uses the setup shell's `process.execPath` folder rather than the install record's interpreter. Those are normally the same node.
- **macOS (launchd):** the probe gets PATH and HOME from `launchdJobEnv`, plus only the metered names `launchctl getenv` reports. A launchd agent also gets the session variables listed under N1, and any non-metered `launchctl setenv` value. The first gap breaks the claude Keychain login, which is N1. The second matters only for a token set with `launchctl setenv`, which the docs do not suggest.

## Re-check: can the run-time guard be sidestepped

- **The guard sees exactly what the child gets:** the child's environment is `buildExecutorDispatchEnv(guardEnv)` plus `dispatchEnv` (`executor-audit.ts:1651` and `:1848`). `guardEnv` is `parentEnv` plus two markers. `dispatchEnv` keys are bounded to the kind's fixed list and the `UTCP_CONFIG_FILE`, `SKILLED_BOT_CURSOR` and `SKILLED_BOT_SECRET_*` namespace (`assertDispatchEnvAllowed`, `executor-audit.ts:1543`). `meteredKeysReaching` runs the same filter over `parentEnv`, so no admitted key escapes it, and a caller cannot inject a metered name through `extraEnv`.
- **Every path is covered:** both `dispatchHeadless` call sites (the runner and the probe) go through the guard, and no other call site exists.
- **Remaining routes:**
  - the Vibe-on-darwin exception (N2)
  - names outside the list (N3)
  - a bot whose approved `BOT.md` sets `metered: true`, which is the operator's documented choice and not a bypass
- **The install check and the run guard are separate opt-ins:** `--metered` at install and `metered: true` per bot, so a job installed with `--metered` still refuses a bot that did not choose metered billing.

## What was verified and how

- **Tests run (affected files only):** `npx vitest run --no-coverage tests/executor-login.vitest.ts tests/installer.vitest.ts tests/systemd-backend.vitest.ts tests/cli-setup.vitest.ts tests/definition.vitest.ts` gave `Test Files 5 passed (5)`, `Tests 209 passed (209)`, exit 0. That is 11 more tests than the first pass. `npm run typecheck` exited 0. Per the coordinator, whole-suite runs happen only on the integration branch.
- **Host checks:**
  - `launchctl getenv <unset name>` printed nothing and exited 0, so `launchdEnvironment` does not refuse every macOS install.
  - `claude auth status` with and without `USER` and `LOGNAME` gave the result quoted in N1. It is a status read, with no model call and no spend.
- **Tests that would fail with each fix undone:** I read all of these, but did not revert anything to watch them fail.
  - Shell-only key: `never proves a login with a key only the setup shell exports`.
  - Shell-only token: `fails a claude probe whose only login is a token the setup shell exports`.
  - Scheduler key: `refuses the probe when a job would start with a metered key`.
  - Unreadable scheduler: `scheduler-env-unreadable`, on both the launchd and systemd backends.
  - Echoed prompt: `fails a clean exit that only echoes the prompt back`.
  - The flag: the `--metered` pass-through and the refusal on preview and uninstall.
  - Read-only: `--sandbox read-only` in the fake's argv.
- **Secrets:**
  - Refusal details name keys and never values; the tests assert `not.toContain(MARKER)` and `value-never-read`.
  - `launchdEnvironment` and the systemd read hold values in memory only.
  - Probe scratch folders are removed, and the tests compare the `skilled-bot-login-` folders under `tmpdir()` before and after the walk.
- **No bypass flags:** the probe still goes through `dispatchHeadless` with the default builder, now read-only where the kind honors it. The fix adds no bypass, skip-permission or auto-approve flag.
- **GPT routing:** no change routes a GPT model to DevPass. Each probe uses its bot's own executor config.
- **Comment hygiene:** the new code comments carry no spec paths, phase numbers or ids.
- **Earlier checks:** the first pass's verification of AC-001 to AC-006, token handling, files outside the spec list and the deep-loop judgement still stands. The fix commit touches no `system-deep-loop` file, so the deep-loop judgement (host load, not a regression) is unchanged.

COUNTS p0=0 p1=1
