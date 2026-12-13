---
title: "Review: 002-headless-executor-logins"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "002-headless-executor-logins review"
importance_tier: "normal"
contextType: "general"
---
# Review: 002-headless-executor-logins

Reviewed commit `0ce17cd5f6a` against base `54a8389784c` in worktree `698-r022-002`, on 2026-12-13. The review judged the code and tests against `spec.md`, `acceptance-criteria.md` and rank 3 of the cloud hosting research. It did not rely on the builder's report.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P1 | `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:536` | The login probe starts from `options.host.env`, which `bots setup` sets to the operator's interactive shell environment (`bots.cjs` `setupHostFor({ env })`). A scheduled job never sees that environment, because its interpreter is started directly by launchd or systemd. | There are two wrong outcomes. (a) If the shell exports `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`), it passes the `ANTHROPIC_` or `OPENAI_` allowlist prefix. The claude or codex probe then answers on metered billing, records `proven for ...`, and spends API budget the operator never chose. (b) A `CLAUDE_CODE_OAUTH_TOKEN` exported only in the shell makes the probe pass, while every scheduled run starts without that token and fails. Either way the proof certifies a login the jobs will not use, which breaks the purpose "metered billing happens only where the operator chose it" (spec section 2). | Build the probe environment the way the job's environment is built: `launchdJobEnv`/`jobEnvironmentVariables` plus the scheduler's environment, then `withLoginToken`. As a minimum, drop the `METERED_KEYS` names from the probe environment, or fail the probe with `metered-key` when one is present and no bot of that kind chose metered billing. Add a case: a fake claude that answers on either `ANTHROPIC_API_KEY` or the token, the shell carrying only the key, and the probe must not report `ok`. |
| F2 | P1 | `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts:240` | `METERED_KEYS` names only `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and `MISTRAL_API_KEY`. The source research records as CONFIRMED that Claude Code takes `ANTHROPIC_AUTH_TOKEN` ahead of both `ANTHROPIC_API_KEY` and `CLAUDE_CODE_OAUTH_TOKEN` (research.md line 134), and the allowlist passes it through the `ANTHROPIC_` prefix. `CODEX_API_KEY`, which `codex exec` reads, passes through the `CODEX_` prefix. That second name is INFERRED from vendor docs and not checked in this repository. | A key under either name in a unit or in `environment.d` moves Claude or Codex runs off the plan with no refusal. This is the exact bypass the guard exists to stop (D2, SC-002). The spec lists three names, but the decision it implements is "no unchosen metered credential reaches a job". | Add `ANTHROPIC_AUTH_TOKEN` and `CODEX_API_KEY` to `METERED_KEYS`. Consider also `CLAUDE_CODE_USE_BEDROCK` and `CLAUDE_CODE_USE_VERTEX`, which move billing to a cloud account. Extend `meteredKeysInJob`'s test to the new names, and the docs' three-name lists with them. |
| F3 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/systemd-seams.ts:207`, `installer.ts:1183` | The check covers less than it appears to. (a) A failed `systemctl --user show-environment` returns null and reads as "no keys", so the check fails open. (b) On macOS the launchd user domain (`launchctl setenv`) is not read. That gap is documented. (c) The check runs only at install, so a key added to `environment.d` after the install reaches every later run, with no dispatch-time guard for claude or codex. | The guard is narrower than the INSTALL-GUIDE wording suggests. A host whose user manager cannot be read installs without the check. | Refuse, or at least warn, when `schedulerEnvironment()` returns null on systemd. Name (b) and (c) in the INSTALL-GUIDE paragraph. A later phase could add a dispatch-time check of the child environment for the metered names when the bot did not choose metered billing. |
| F4 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1208` | The probe passes on `answer.includes(LOGIN_PROBE_WORD)`, and the prompt itself contains that word. | A kind whose final-answer reader returns raw text, and that echoes the prompt or quotes it in a refusal ("I can't reply with BOTS-LOGIN-OK") on a clean exit, passes the probe. The spec says "passes only on the fixed answer word". | Compare the trimmed answer for equality, optionally after stripping trailing punctuation. |
| F5 | P2 | `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-cli-orchestration/manifest.json:1`, `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/013-live-activation/activation/system-cli-orchestration/manifest.json:1` | Both routing manifests change `effectivePolicyHash`, but neither appears in the implementation summary's Files Changed table or in goal.md's deviations. | The change is consistent with the repository's pattern: commits `6abbdee565e` and `e6ce78c771f` updated the same pair after cli SKILL.md edits. It is still an undocumented edit, and one of the two files sits in an archived packet of another track. This review did not recompute the hash. | Add a row: "regenerated routing policy hash after the cli-claude-code and cli-codex SKILL.md edits". Name the command that regenerated it. |
| F6 | P2 | `.skilled/bin/bots.cjs:3118` | No test drives `bots schedule install <id> --metered` through the CLI, or proves that `schedule preview --metered` and `schedule uninstall --metered` are refused. | Dropping the pass-through on line 3118 would fail no test, because the installer tests call `installSchedule` directly. | Add one CLI parse case for the refusal on the other actions, and one for the pass-through. |
| F7 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:543` | The probe runs in the live checkout with the bot's posture, which is capped to workspace-write and never full access. | The prompt asks for no tool use, but a probe needs no write access at all. | Probe with `sandboxMode: 'read-only'` or in a temporary folder. |
| F8 | P2 | `spec.md:25`, `goal.md:59` | `spec.md` and the acceptance criteria say Complete, while goal.md criterion 4 (both full suites 0 failed) is unchecked and `implementation-summary.md` says `completion_pct: 95`. | The packet's documents disagree on its completion state. | After the deep-loop judgement below, either mark criterion 4 met with the load note or record the deviation, and make the four documents agree. |

## What was verified and how

- **Tests run (child's own files only, as instructed on a loaded machine):** `npx vitest run --no-coverage tests/executor-login.vitest.ts tests/installer.vitest.ts tests/systemd-backend.vitest.ts tests/cli-setup.vitest.ts tests/definition.vitest.ts` gave `Test Files 5 passed (5)`, `Tests 198 passed (198)`, exit 0, in 523.70 s. `npm run typecheck` in the bots runtime exited 0. This review did not rerun the full bots suite or the deep-loop suite.
- **AC-001 / REQ-001:** the fake claude answers only when `CLAUDE_CODE_OAUTH_TOKEN` is set. HOME is an empty temp folder. The probe goes through the real `dispatchHeadless`. Met.
- **AC-004 / REQ-004:** the status-only fake returns exit 0 `Logged in` and the probe still fails. Had the probe called a status command, this case would fail. Met.
- **AC-002 / REQ-002:** the refusal comes before any write. The tests assert an empty agents folder, no scheduler verbs and no install record, plus no unit and no job document under systemd. The detail names key names only, never values (`not.toContain('value-never-read')`). Met for the three named keys; see F2.
- **AC-003 / REQ-003:** with `platform: 'linux'` and a plain key the outcome is `vibe-metered-key` with `dispatched: false`. `metered: true` dispatches. The guard runs before the lineage folder is created. Both `dispatchHeadless` call sites (the runner and the probe) pass `metered`, and the runner records the refusal with class `operator`. Met. Vibe gets a fresh `VIBE_HOME` per lineage, so a `~/.vibe/.env` key cannot reach the child around the guard.
- **AC-005 / AC-006:** the doc text was read in the diff. cli-claude-code names `setup-token` as `CLAUDE_CODE_OAUTH_TOKEN` for one operator and an API key for a shared host. cli-codex names a copied `auth.json`, `--device-auth` and an API key. INSTALL-GUIDE 3.10 and `.pi/custom-providers.md` "On A Linux Host" exist. Met.
- **Token never in logs, stderr, records, the unit or a process listing:**
  - The token is read from the vault (`resolveSecret`) into the child's environment only. It is never in argv. `bots secret set` reads its value from a prompt or a pipe, never from argv.
  - The audited runner captures child stderr through `onStderr` and does not echo stdout (`echoStdout: false`).
  - The probe's state log, receipts and stdout log sit in a `mkdtemp` folder that the `finally` removes.
  - Probe lines and records carry fixed words only, and a thrown probe reports `error.name`.
  - Vault values join `knownSecretValues`, so a real run's output is redacted.
  - The test greps the state root and the `bots/` folder for the marker and asserts the probe's TMPDIR is empty.
  - The rendered unit carries only `XDG_STATE_HOME`. The token never enters `jobEnvironmentVariables`.
  - `show-environment` values are read into memory but only names are kept.
  - The token in a child's environment is visible to same-user processes, as on any host. This is inherent to the chosen design, not a regression.
- **Probe uses the normal dispatch with no bypass:**
  - `probeExecutorLogin` calls `dispatchHeadless` with the default command builder and the bot's own `validatePosture` result.
  - That call passes no access grant, so `danger-full-access` is capped to workspace-write (`posture.ts:108`).
  - The added code contains no `dangerously`, `bypassPermissions`, `--yolo`, `--full-auto` or skip-permission text (grep of `dispatch.ts` and the new test).
  - The recursion guard stays on. Only the tests replace the ancestry read.
- **GPT models stay on the GPT provider:** the probe dispatches each bot's own executor config, so model routing is unchanged. The cli-codex text keeps Codex on OpenAI auth. The pi text adds only the host-side `LLMGATEWAY_API_KEY` form for the existing DevPass provider and routes no GPT model to DevPass. No violation found.
- **Files outside the spec's list:** each one was checked against the diff.
  - `first-run-setup.ts` holds the setup table.
  - `runner.ts` and `run-context.ts` carry the token, the opt-in and the refusal record.
  - `definition.ts` and `bot-template.txt` carry the only possible opt-in key.
  - `systemd-seams.ts` provides the scheduler environment read.
  - The command doc, its YAMLs and presentation, `README.txt` and `command-metadata.json` are the `--metered` flag's mirrors.
  - `schedule-lifecycle.md`, `bot-definition.md`, `USER-GUIDE.md` and `tests/README.md` describe the new surface.
  - `cli-setup`, `systemd-backend` and `definition` tests had to follow the new step, the new seam verb and the new field.
  - All are justified. The two manifests are justified by repository precedent but undocumented (F5).
- **Comment hygiene:** the added `.ts` and `.cjs` lines contain no spec paths, phase numbers or REQ, AC, task or OA ids.
- **Backward compatibility:** `metered` defaults to false and older definitions parse unchanged. `schedulerEnvironment` is an optional seam. The new setup step adds one row to `bots setup --check`, and the `cli-setup` test pins the full list. A checkout whose bots use an executor now gets one more prompt at the end of `bots setup`.

## Deep-loop suite judgement

The builder's full deep-loop run showed 11 failures, all timing cases in `tests/stress/cli-adapter/`. My judgement is that this is load, not a regression from this child.

- `git diff --name-only 54a8389784c..HEAD` lists no file under `system-deep-loop`, so every deep-loop source and test file is byte-identical to base.
- No file under `tests/stress/cli-adapter/` (tests, fixtures or shims) references `system-skilled-bots`, a cli SKILL.md, `custom-providers.md`, INSTALL-GUIDE or a routing manifest.
- The one deep-loop mention of `system-skilled-bots` is a string literal in `per-mode-authority-flip/types.ts`, which the cli-adapter tests do not import.
- Nothing this child changed is on the code path of those tests, and timing-only failures that pass in smaller groups match the host load already seen in the bots suite on 679.

This conclusion rests on static evidence plus the builder's rerun claim. This review did not rerun the cli-adapter files, per the instruction to run only the child's own tests. A clean full deep-loop run on an idle host would confirm it.

COUNTS p0=0 p1=2
