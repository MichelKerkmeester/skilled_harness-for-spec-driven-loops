---
title: "Implementation Summary: Phase 2: headless-executor-logins"
description: "Every executor kind a bot uses can now prove its login with one real round trip in the setup walk, a Claude setup token can live in the bots vault, a scheduled job that would start with a metered provider key is refused unless the install says --metered, and a Vibe run off macOS is refused a plain Mistral key unless the bot opts in."
trigger_phrases:
  - "headless executor logins implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/002-headless-executor-logins"
    last_updated_at: "2026-12-12T23:59:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the login probe, the metered-key refusals and the auth policy text"
    next_safe_action: "Review, then merge into the integration branch"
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
    completion_pct: 95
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
| **Completed** | 2026-12-13, deep-loop full-suite criterion open on host load |
| **Level** | 2 |
| **Base commit** | `54a8389784c` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots setup` now ends with an `executor-login` step. After one typed yes it sends one fixed prompt to each executor kind the checkout's bots use, through the same dispatch a bot run uses, bounded at 60 seconds each, and passes only when the answer holds the word `BOTS-LOGIN-OK`. It never asks a status command. It prints one line per kind, probes every kind after a failure, records the proof with the kinds it covered so `--check` spends nothing, and prints `no executors in use` and passes when no bot names an executor. The child's output stays in a private folder that is removed before the probe returns, and a probe line names a fixed word, never output.

A Claude setup token can live in the bots vault as `claude-code-oauth-token`. `withLoginToken` reads it into `CLAUDE_CODE_OAUTH_TOKEN` on the environment a claude dispatch starts from, for runs and probes alike, when the environment carries none. The deep-loop allowlist already admits that name through the `CLAUDE_CODE_` prefix, so the shared filter is unchanged.

`bots schedule install` refuses a job that runs bots and would start with `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `MISTRAL_API_KEY`, with `metered-key-in-unit`, before anything is written, unless the install passes `--metered`. It reads the names the rendered job file sets and, on Linux, the user manager's environment, which every user unit inherits. A `cli-mistral-vibe` dispatch off macOS that would use a plain `MISTRAL_API_KEY` is refused `vibe-metered-key` before any folder or child exists, unless the bot's `BOT.md` sets `metered: true`. The runner records that as a refusal.

The cli-claude-code and cli-codex auth policy text now names the headless paths: a setup token for a host one operator runs and an API key for a shared one, and for Codex a copied `auth.json`, `codex login --device-auth` or an API key. The install guide gains a Linux executor logins section, and `.pi/custom-providers.md` the host-side `${VAR}` form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/setup-steps.ts` | Modified | The `executor-login` step, `probeLogins` and the probe line |
| `runtime/lib/dispatch.ts` | Modified | `probeExecutorLogin`, `withLoginToken`, `vibeMeteredKeyRefusal` and the guard at the top of `dispatchHeadless` |
| `runtime/lib/first-run-setup.ts` | Modified | The step wired last in the setup table, the kinds in use and the real probe |
| `runtime/lib/installer.ts` | Modified | `metered-key-in-unit`, `meteredKeysInJob`, the `metered` install input and the optional `schedulerEnvironment` seam |
| `runtime/lib/systemd-seams.ts` | Modified | `schedulerEnvironment` through `systemctl --user show-environment`, names only |
| `runtime/lib/runner.ts`, `runtime/lib/run-context.ts` | Modified | The vault token and the opt-in passed to dispatch, and the `vibe-metered-key` refusal record |
| `runtime/lib/definition.ts`, `assets/bot-template.txt` | Modified | The `metered` key, refused `metered-invalid` for a non-boolean |
| `.skilled/bin/bots.cjs` | Modified | `--metered` on `schedule install`, refused on the other schedule actions |
| `runtime/tests/executor-login.vitest.ts` | Created | The probe, the vault token, the Vibe guard and the setup step |
| `runtime/tests/installer.vitest.ts`, `runtime/tests/systemd-backend.vitest.ts` | Modified | The metered-key refusal on both backends, and the install under `--metered` |
| `runtime/tests/cli-setup.vitest.ts`, `runtime/tests/definition.vitest.ts` | Modified | The step in the check document, a fake codex so a full setup ends on a passed login, and the new definition field |
| `runtime/tests/README.md` | Modified | A row for the new file and the installer refusal |
| `cli-claude-code/SKILL.md`, `cli-codex/SKILL.md` | Modified | Auth policy text |
| `INSTALL-GUIDE.md` | Modified | Section 3.10, Linux executor logins |
| `.pi/custom-providers.md` | Modified | The host-side `${VAR}` form for a Linux host |
| `/bots:schedule` command doc, its presentation, both workflow YAMLs, `commands/README.txt`, `command-metadata.json` | Modified | The `--metered` flag |
| `schedule-lifecycle.md`, `bot-definition.md`, `USER-GUIDE.md` | Modified | The flag, the key and the `vibe-metered-key` refusal row |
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
| The installer check reads the user manager's environment on Linux | No code path puts a metered key in a rendered job file, so a file-only check could never fire. A key in an `environment.d` file reaches every user unit, which is the trap the research names |
| macOS reads the job file only | Reading launchd's environment would need a real `launchctl getenv`, and the installer suite must never reach the real scheduler |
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
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live probe ran.** Every probe here runs against a fake executor. The live probe on the VM waits for the operator's tokens (OA3).
2. **The setup-token terms are UNKNOWN.** Whether Anthropic permits one operator's setup token on an always-on host is operator action OA4. The policy text says so.
3. **A proof is not re-run on a token's expiry.** `--check` reads the recorded proof until the set of kinds changes. Only a changed set of kinds, or `bots setup --remove`, which undoes the whole first run, makes a later walk probe again. A re-probe verb would close this.
4. **macOS reads only the job file.** A key set with `launchctl setenv` reaches launchd jobs and is not seen. The target host is Linux.
5. **The setup token covers headless print-mode runs only.** A lead from the vendor sandbox spike, passed on by the coordinator and not confirmed here: the one-year `claude setup-token` token reportedly cannot control Claude cloud sessions, which need `claude auth login` renewed within 30 days, and upstream Codex removed `codex cloud` on 2026-12-02 in favour of `codex exec --cloud`. Nothing in this phase uses cloud sessions or `codex cloud`: the probe and the policy text cover `claude -p` and `codex exec` on the host. The vendor sandbox delegation phase should confirm both against the vendor docs before it relies on the setup token.
6. **The deep-loop suite did not exit 0 in one full run on this host.** Its 11 failures are load-timing cases in `tests/stress/cli-adapter/`, a folder this phase does not touch, and every failing file passed when rerun. The goal criterion for both suites stays open, so completion reads 95 percent here and in goal.md.
7. **The Vibe guard trusts the platform.** On macOS without a stored sign-in key a plain `MISTRAL_API_KEY` also bills the API budget. The spec limits the guard to hosts off macOS.

### Seams for the merge

- `InstallerSeams.schedulerEnvironment` is optional. The Linux host move and the deploy routine may want the same environment read.
- `DispatchInput` gains `metered` and `platform`. Run cost capture edits `runner.ts` near the dispatch call and the run record.
- Files likely to conflict with siblings: `runner.ts` around `dispatchHeadless`, `installer.ts` near the render step and `InstallerSeams`, `systemd-seams.ts`, `INSTALL-GUIDE.md` after section 3.9, the `/bots:schedule` argument hint and its five mirrors, `bots.cjs` usage and `FLAG_OPTIONS`, and the end of `installer.vitest.ts`.

### Screenshots

None retaken: the change draws nothing on the terminal screen.
<!-- /ANCHOR:limitations -->
