# Adversarial Review: 009-bot-readiness-report (Fix Round 1)

**Round reviewed:** `git show HEAD` (`616dadec7f7a97cedf6edae736270dfbb99ee5be`, parent `9768e2dcfb85ddebe5a2d72c0c809e4ee8a1a22c`)
**Whole build:** `git diff 9768e2dcfb85ddebe5a2d72c0c809e4ee8a1a22c..HEAD`
**Spec:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/spec.md`
**Acceptance criteria:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/acceptance-criteria.md`

## 1. Verification

All commands ran in `.skilled/skills/system-skilled-bots/runtime` with `HOME` and `SKILLED_BOTS_STATE_ROOT` pointing at new throwaway folders under `$TMPDIR` (removed after each command). No whole-suite run, no network, no real keychain, no real host or message.

| Command | Result |
|---------|--------|
| `npx vitest run --no-coverage tests/readiness.vitest.ts` | 1 file, 19 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/status.vitest.ts` | 1 file, 54 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | 1 file, 1 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/command-assets.vitest.ts` | 1 file, 11 passed, 0 failed, exit 0 |
| `npm run typecheck` | no diagnostics, exit 0 |

Two read-only probes in throwaway folders confirmed the new findings below: direct `botReadiness` with an approved bot and an unreadable `bots/config.json` threw `EACCES`; `bots status --ready --bot nope` with an unreadable `bots/` folder printed the `bots` pseudo-row and exited 1 instead of a usage refusal at exit 2.

## 2. Carried Findings (F-001 to F-009)

All nine findings from the first review are fixed in the current tree.

| Finding | Status | File:line evidence |
|---------|--------|--------------------|
| F-001 [P1] manual bots skipped approval | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:253-264` calls `checkApproval` for every bot (manual skip removed). Regression covers manual unapproved then approved: `runtime/tests/readiness.vitest.ts:280-292`. Matches `runner.ts:1770-1772`. |
| F-002 [P1] folder/id disagreement reported ready | Fixed | `readiness.ts:576-583` compares `definition.id !== botId`, emits one `definition` gap with `id-mismatch: bots/<id>/BOT.md`, and continues before other adapters. Test: `readiness.vitest.ts:516-533`. Matches `runner.ts:1775-1778`. |
| F-003 [P1] ntfy reply path read stored secret values / keychain | Fixed | `readiness.ts:290-311` decides only from `readLinks`, `readChannelConfig` and the `listSecrets` names (row construction at `readiness.ts:538`, `secrets.ts:928-937` reads the index only). `readiness.ts` imports no `resolveSecret`/`knownSecretValues`; `hostKeychainProgram` is called only in `secretGaps` and only stats/accesses PATH programs (`secrets.ts:255-272,291-304`). Test: `readiness.vitest.ts:535-569` for file and keychain index rows with no value files. |
| F-004 [P2] unreadable links file produced no channel gap | Fixed | `readiness.ts:281-288` builds `channel-links-invalid`; applied to ntfy at `:291-292`, SMS at `:380-382`, and desktop at `:327-334`. Test: `readiness.vitest.ts:571-599` (ntfy and SMS gap, Telegram unaffected). |
| F-005 [P1] unreadable `bots/` root or bot folder hid bots | Fixed | `readiness.ts:502-525` scans with typed unreadable entries; root failure becomes the `bots-unreadable` definition gap at `:545-551`; unreadable bot folder becomes a per-bot definition gap at `:557-561`. Test: `readiness.vitest.ts:616-657`, including CLI exit 1 and no `bots: no bots defined`. |
| F-006 [P1] unreadable installs/agents folder threw out of report | Fixed | `readiness.ts:412-428` makes `checkInstallsFor` lazy and catches throws into `schedule-check-unreadable`; `scheduleGaps` calls it only for an enabled cron bot (`:430-450`). Test: `readiness.vitest.ts:659-707` (installs, agents, and no-cron skip). |
| F-007 [P2] empty channel address reported no gap | Fixed | `readiness.ts:349-359` emits `channel-conversation-missing` after `splitChatThread` with fix `edit bots/<id>/BOT.md`. Test: `readiness.vitest.ts:601-614`. Matches `delivery.ts:511-517`. |
| F-008 [P1] plain formatter printed host-blocked bots as ready | Fixed | `readiness.ts:601-619` branches on `bot.ready` and prints `host-blocked` when the bot has no own gaps. Test: `readiness.vitest.ts:411-435`, including `formatReadiness(failed)`. |
| F-009 [P2] doctor assets said show bots with no gap as ready | Fixed | `.skilled/commands/doctor/assets/doctor-bots-auto.yaml:45,54`, `doctor-bots-confirm.yaml:56,66`, `doctor-bots-presentation.txt:102-108`, `.skilled/commands/doctor/bots.md:76` all label from `ready` and document `host-blocked`. Test: `runtime/tests/command-assets.vitest.ts:355-369`. |

## 3. New Findings

### F-010 [P1] Unreadable `bots/config.json` still rejects `botReadiness` and stops the whole report

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:253-264` calls `checkApproval` without a guard; `runtime/lib/approval.ts:242-248` calls `configDigest` (`:133-136`) inside `changedSince`; `runtime/lib/approval.ts:84-90` rethrows every non-`ENOENT` read error. The CLI pre-read at `.skilled/bin/bots.cjs:4263-4267` also exits 4 with `config-unreadable` before readiness runs, so no per-bot report is produced there either.
- **Failure scenario:** An already-approved bot (any trigger, now including manual bots) sits in a checkout whose `bots/config.json` exists but is unreadable (`chmod 000`). `checkApproval` calls `changedSince` → `configDigest` → `fileDigest`, which throws `EACCES`. `approvalGaps` has no catch, so the `botReadiness` promise rejects instead of returning a report; every other bot is hidden and the CLI caller receives an unhandled rejection (exit 70) if the file changes after the earlier repo-config read. A direct `botReadiness` probe reproduced `THREW EACCES`; via the CLI, an already-unreadable config exits 4 from `readRepoConfig` with no typed per-bot gap. This violates NFR-R01 (`spec.md:192`) and the round's own goal that an unreadable source becomes a typed gap instead of stopping the report.
- **Fix:** Wrap the `checkApproval` call in `approvalGaps` in a `try/catch` (or make an unreadable config digest return a typed unreadable marker rather than throw in `approval.ts`) and emit one typed gap for that bot with a named reason such as `approval-check-unreadable` and the error code, leaving the other bots reported. Add a regression test with an approved bot and an unreadable `bots/config.json`.

### F-011 [P2] Unreadable `bots/` root ignores `--bot`, bypasses unknown-id refusal, and invents a `bots` pseudo-bot

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:533` filters `scan.ids` by `input.botId`, but `readiness.ts:545-551` prepends `{botId: 'bots', ready: false, ...}` whenever `scan.rootError` is non-null regardless of `input.botId`; `.skilled/bin/bots.cjs:4287-4289` only refuses an unknown `--bot` when `report.bots.length === 0`.
- **Failure scenario:** A checkout with a valid identity config and an unreadable `bots/` folder (`chmod 0111`) is queried with `bots status --ready --bot nope`. The pseudo-row makes `report.bots.length === 1`, so the unknown-id refusal is skipped; the command prints `bots definition definition-unreadable bots-unreadable: ...` and exits 1. It neither limits the report to the requested bot nor refuses the unknown id with exit 2 as REQ-007, AC-007, and `USER-GUIDE.md:3082` promise. The same happens for any `--bot <id>`, which never sees its requested id in the output.
- **Fix:** When `input.botId` is set and `scan.rootError` is non-null, either attach the `bots-unreadable` definition gap to the requested bot id or suppress the pseudo-row so `--bot` output contains only the requested bot; make the CLI unknown-id check match the requested id (for example `report.bots.some(bot => bot.botId === options.bot)` or an explicit root-unreadable path) so `--bot <unknown>` still exits 2. Add a test for `--bot` against an unreadable `bots/` root.

## 4. Observations

- **O-1 (deliberate trade, dropped reply-unlinked check):** `readiness.ts:293,305-310` only requires a link record for the channel and the two index names, whereas `channel-approval.ts:606-608` also requires the link key `${channel}:${resolved topic}`. A linked ntfy path whose stored topic differs from the linked chat id can report ready while `replyPathState` returns `ntfy-reply-unlinked`. This is the trade the round recorded; not counted as a finding.
- **O-2 (residual metadata-only false-ready on reply path):** Because the reply path checks index names only (`readiness.ts:305-310`), index rows whose value files are missing/unreadable, whose keychain backend is unavailable on the host, or whose answer-key value is shorter than `ANSWER_KEY_MIN` report no channel gap, while `channel-approval.ts:606-611` resolves them and reports `ntfy-reply-unset`, `ntfy-answer-key-unset`, or `ntfy-answer-key-invalid`. `acceptance-criteria.md` AC-014 deliberately asserts no gap with no value files; this residual is the same metadata-only trade as O-1 and should stay documented as a limitation.
- **O-3 (USER-GUIDE pre-existing empty-checkout wording):** `USER-GUIDE.md:3084` still says an empty checkout prints `bots: no bots defined` and exits 0; with an open host gap it prints only the host line and exits 1. The new host-blocked/approval/channel/schedule/definition wording at `USER-GUIDE.md:3082,3088,3098` otherwise matches the code and assets. The `--bot` exit-2 promise is qualified by F-011.
- **O-4 (schedule reason precedence):** `readiness.ts:432-451` runs `installCheckFor` before the `record === null` branch, so an enabled cron bot with no install record and an unreadable installs/agents folder reports `schedule-check-unreadable` instead of `schedule-not-installed`. It is still a gap and non-ready, only the reason priority changes.
- **O-5 (new tests without round code):** By inspection against the pre-round tree (`HEAD^`, where `approvalGaps` skipped manual bots, `channelGapsForTarget` used `replyPathState`/`targetLinkedWhereRequired`, `botReadiness` used `listBotIds` with eager `checkInstallsFor`, `formatReadiness` checked only `gaps.length`, and the assets said "show each bot with no gap as ready"), every new regression assertion would fail: manual approval, id-mismatch, ntfy index-only reply path, unreadable links, empty address, unreadable bots root/folder, unreadable installs/agents, host-blocked format, and asset wording. The added `approve()` calls in existing tests are setup adjustments for F-001, not new assertions. The reply-path test proves no value resolution indirectly by omitting value files rather than by spying directly on file reads or keychain execution.

## 5. Round Checklist Answers

- **Reply-path secret/keychain safety:** clean on every path. `replyPathGaps` (`readiness.ts:290-311`) reads only `readLinks`, the channel config entry secret name, and `listSecrets` index names; `listSecrets` returns names/backend/timestamps only (`secrets.ts:928-937`), and no `resolveSecret`, `knownSecretValues`, or keychain spawn is reachable from it.
- **Gap parity with runner/approval/channel-approval/delivery:** approval now matches `runner.ts:1770-1772`; id mismatch matches `runner.ts:1775-1778`; empty conversation and SMS link failures match `delivery.ts:511-517`; links-invalid and index-only reply status are as designed (with O-1/O-2 residual). No other mismatch that would make a gap kind report ready or report a non-existent gap was found beyond F-010/F-011.
- **Unreadable sources:** unreadable bots root/bot folder, installs/agents folder, links file, vault index, channel config and setup record now yield gaps; unreadable `bots/config.json` still crashes `botReadiness` (F-010).
- **Exit code 1 for any open gap:** `readinessExit` (`readiness.ts:625-627`) and the CLI return (`bots.cjs:4295`) return 1 whenever `host` is non-empty or any bot is not ready; the `bots-unreadable` pseudo-row is `ready: false` (`readiness.ts:548-549`), so it exits 1. No exit-0 path with an open gap was found; F-011 concerns usage exit 2 being bypassed, not a 0 exit.
- **Doctor assets and USER-GUIDE:** the four doctor assets match the JSON contract and `command-assets.vitest.ts` passes; USER-GUIDE wording matches the code apart from the pre-existing line 3084 caveat (O-3) and the `--bot` promise affected by F-011.
- **New tests fail without the round's code:** yes, see O-5.

Review status: changes-needed
COUNTS p0=0 p1=1 p2=1
