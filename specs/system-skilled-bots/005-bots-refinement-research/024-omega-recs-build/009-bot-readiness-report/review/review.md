# Adversarial Review: 009-bot-readiness-report (Fix Round 2)

**Round reviewed:** `git show HEAD` (`ae3c75e6afe30c2980c01306b99f46b872aeee6a`, parent `616dadec7f7a97cedf6edae736270dfbb99ee5be`)
**Whole build:** `git diff 9768e2dcfb85ddebe5a2d72c0c809e4ee8a1a22c..HEAD`
**Spec:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/spec.md`
**Acceptance criteria:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/acceptance-criteria.md`

## 1. Verification

All commands ran in `.skilled/skills/system-skilled-bots/runtime` with a new throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR` (removed after each command). No whole-suite run, no network, no real keychain, no real host or message.

| Command | Result |
|---------|--------|
| `npx vitest run --no-coverage tests/readiness.vitest.ts` | 1 file, 21 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/status.vitest.ts` | 1 file, 54 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | 1 file, 1 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/command-assets.vitest.ts` | 1 file, 11 passed, 0 failed, exit 0 |
| `npm run typecheck` | no diagnostics, exit 0 |

A read-only throwaway probe of `bots status --ready --repo <temp>` where `bots/config.json` is `chmod 000` returned exit 4, empty stdout, and `bots: config-unreadable: EACCES` on stderr (plain) or `{"version":1,"reason":"config-unreadable","class":null,"detail":"EACCES"}` on stderr (with `--json`). This confirms the remaining CLI side of F-010 below.

## 2. Carried Findings (F-001 to F-011)

| Finding | Status | File:line evidence |
|---------|--------|--------------------|
| F-001 [P1] manual bots skipped approval | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:594-600` calls `approvalGaps` for every parsed bot, with no manual skip; `readiness.ts:253-275`. Regression: `runtime/tests/readiness.vitest.ts:261-293` (manual bot unapproved then approved). Matches `runner.ts:1770-1772`. |
| F-002 [P1] folder/id disagreement reported ready | Fixed | `readiness.ts:586-593` compares `definition.id !== botId`, emits one `definition` gap with `id-mismatch: bots/<id>/BOT.md`, and continues before other adapters. Test: `readiness.vitest.ts:516-533`. Matches `runner.ts:1775-1778`. |
| F-003 [P1] ntfy reply path read stored secret values / keychain | Fixed | `readiness.ts:300-321` decides only from `readLinks`, `readChannelConfig` (`readiness.ts:546-552`), and `listSecrets` names (`secrets.ts:928-937` reads only the index); no `resolveSecret`/`knownSecretValues` import and no keychain resolution in the reply path. Test: `readiness.vitest.ts:535-569` proves both file and keychain index rows with no value files yield no channel gap. |
| F-004 [P2] unreadable links file produced no channel gap | Fixed | `readiness.ts:291-298` builds `channel-links-invalid`; applied by `replyPathGaps` (`:300-302`), desktop resolution (`:337-345`), and SMS (`:390-393`). Test: `readiness.vitest.ts:571-599`. |
| F-005 [P1] unreadable `bots/` root or bot folder hid bots | Fixed | `readiness.ts:512-535` scans with typed unreadable entries; root failure becomes the `bots-unreadable` definition gap at `:555-561`; unreadable bot folder becomes a per-bot definition gap at `:567-571`. Test: `readiness.vitest.ts:616-657`. |
| F-006 [P1] unreadable installs/agents folder threw out of report | Fixed | `readiness.ts:422-438` catches `checkInstallsFor` throws into `schedule-check-unreadable`; `scheduleGaps` calls it only for an enabled cron bot (`:440-459`). Test: `readiness.vitest.ts:659-707`. |
| F-007 [P2] empty channel address reported no gap | Fixed | `readiness.ts:359-369` emits `channel-conversation-missing` after `splitChatThread` with fix `edit bots/<id>/BOT.md`. Test: `readiness.vitest.ts:601-614`. Matches `delivery.ts:511-517`. |
| F-008 [P1] plain formatter printed host-blocked bots as ready | Fixed | `readiness.ts:611-631` branches on `bot.ready` and prints `host-blocked` when the bot has no own gaps; `:616-625`. Test: `readiness.vitest.ts:411-435`. |
| F-009 [P2] doctor assets said show bots with no gap as ready | Fixed | `.skilled/commands/doctor/assets/doctor-bots-auto.yaml:45,54`, `doctor-bots-confirm.yaml:56,66`, `doctor-bots-presentation.txt:102-108`, `.skilled/commands/doctor/bots.md:76` label from `ready` and document `host-blocked`. Test: `runtime/tests/command-assets.vitest.ts:355-369`. |
| F-010 [P1] unreadable `bots/config.json` rejected `botReadiness` and stopped the report | **Still open (direct path fixed; CLI path still stops the report)** | Direct `botReadiness` is fixed: `readiness.ts:253-275` wraps `checkApproval` and returns one `approval-check-unreadable` gap; test `readiness.vitest.ts:708-735`. The CLI still refuses before readiness at `.skilled/bin/bots.cjs:4263-4267` (`readRepoConfig` returns `config-unreadable` from `runtime/lib/repo-config.ts:461-470`) and returns `EXIT_CODES.refused` (4), producing no per-bot report. See section 3. |
| F-011 [P2] unreadable `bots/` root ignored `--bot`, bypassed unknown-id refusal, invented `bots` pseudo-bot | Fixed | `readiness.ts:555-561` names the row `input.botId ?? 'bots'`, so `--bot wanted` reports only `wanted`; `.skilled/bin/bots.cjs:4287-4289` refuses an id absent from the report (readable-root unknown id exits 2), while an unreadable-root report carries the requested id and exits 1 as now documented in `USER-GUIDE.md:3082`. Tests: `readiness.vitest.ts:737-772` (unreadable root plain/json and readable-root unknown id), `:775-833` (normal `--bot` limit and unknown-id refusal). |

## 3. Open Carried Finding: F-010 [P1]

**File:line:** `.skilled/bin/bots.cjs:4263-4267` calls `repoConfig.readRepoConfig(checkoutRoot)` before the `options.ready === true` branch at `:4270`; `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:461-470` returns `{ ok: false, reason: 'config-unreadable', detail: code }` for a non-`ENOENT` read failure, and `bots.cjs:4264-4266` writes that refusal and returns `rt.runner.EXIT_CODES.refused` (4; `runtime/lib/run-context.ts:44`). The direct readiness path is fixed at `runtime/lib/readiness.ts:253-275`, but the new regression at `runtime/tests/readiness.vitest.ts:708-735` calls `readiness(world)` directly and never exercises the CLI.

**Failure scenario:** A checkout with two bots (one approved, one unapproved) and an unreadable `bots/config.json` (`chmod 000`) runs the documented command `bots status --ready` or `bots status --ready --json`. The CLI exits 4 with `config-unreadable: EACCES` and prints no report at all; every other bot is hidden and the advertised `approval-check-unreadable` gap (`USER-GUIDE.md:3098`) is never emitted for an already-unreadable config. This still violates NFR-R01 (`spec.md:192`) and the round goal that an unreadable source becomes a typed gap instead of stopping the report. The probe above reproduced it (exit 4, empty stdout) for both plain and `--json`.

**Fix:** In `statusVerb`, for `--ready`, do not stop at the `readRepoConfig` refusal: resolve the identity/state root with defaults where possible and let `botReadiness` produce the per-bot `approval-check-unreadable` gaps (or, if identity cannot be resolved without config, surface the unreadable config as a typed report-level gap while still printing whatever bots can be resolved). Add a CLI regression asserting exit 1 and the `approval-check-unreadable` output for an unreadable `bots/config.json`, alongside the existing direct `botReadiness` case.

## 4. New Findings

None. No F-012 or later finding.

## 5. Observations

- **O-1/O-2 (documented reply-path limitation, not findings):** The round's `USER-GUIDE.md:3100` paragraph and `implementation-summary.md` limitation 4 match the code. `replyPathGaps` (`readiness.ts:300-321`) only checks that a link record for the channel exists and that index rows named `<secret>-reply` (`channel-approval.ts:70`) and `<secret>-answer-key` (`:73`) exist; it never calls `resolveSecret`, never checks the link key `${channel}:<topic>`, never inspects the keychain backend, and never validates the answer-key length (`ANSWER_KEY_MIN = 32`, `channel-approval.ts:76,611`). By contrast `replyPathState` (`channel-approval.ts:587-613`) resolves both values, requires the exact topic-key link, and rejects short keys. So a stored value that is missing/unreadable, a keychain row on a host without a keychain program, a wrong or unlinked topic, and a missing/unreadable/short answer key can all read ready here while a real reply refuses. The wording's "stored ... missing" refers to the stored value when the index row exists; a missing index row is still caught as `ntfy-reply-unset`/`ntfy-answer-key-unset` (`readiness.ts:315-319`).
- **O-3 (empty-checkout wording fixed):** `USER-GUIDE.md:3084` now says an empty checkout prints `bots: no bots defined` and exits 0 with no host gap, and with an open host gap prints only the host lines and exits 1. That matches `formatReadiness` (`readiness.ts:611-632`: the no-bots line is emitted only when both `report.bots` and `report.host` are empty) and `readinessExit` (`:635-637`). The prior O-3 is closed.
- **O-4 (schedule reason precedence, unchanged):** `readiness.ts:443-468` still checks `installCheckFor` before the missing-install-record branch, so an enabled cron bot with an unreadable installs/agents folder and no install record reports `schedule-check-unreadable` rather than `schedule-not-installed`; it remains a gap and non-ready.
- **O-5 (new tests fail without the round's code):** By inspection against `HEAD^`: the new unreadable-config test (`readiness.vitest.ts:708-735`) fails because the old `approvalGaps` called `checkApproval` unguarded, `changedSince` -> `configDigest` -> `fileDigest` threw `EACCES`, and `readiness(world)` rejected. The new `--bot`/unreadable-root test (`readiness.vitest.ts:737-772`) fails at `expect(report.bots.map(...)).toEqual(['wanted'])` because old `botReadiness` pushed `botId: 'bots'`; its readable-root `--bot nosuch` assertion alone would also have passed on `HEAD^` (old `report.bots.length === 0` was true there), so the failure comes from the unreadable-root assertions. Both tests pass on the round.
- **O-6 (`approval-check-unreadable` detail accuracy):** Every read reachable inside `checkApproval` (`approval.ts:291-311`) is either caught or is `configDigest`: `readApproval` wraps read/parse in `try/catch` and returns null (`:201-210`); `agentsDigest` catches every error and returns a marker (`:98-110`); `referencePin`/`readSkillReference` return typed `Result`s and catch filesystem errors (`skills.ts:149-245`, apart from an exceptional `closeSync` error in `finally`); only `configDigest` -> `fileDigest` rethrows non-`ENOENT` read errors (`approval.ts:84-90,134-136,245`). The catch detail at `readiness.ts:269` naming `bots/config.json` with the error code is therefore accurate for the read failures that can throw inside `checkApproval`.
- **O-7 (`--bot` documented behavior matches code):** Unreadable root with `--bot wanted` prints only `wanted` with the `bots-unreadable` definition gap and exits 1 (`readiness.ts:555-561`; `bots.cjs:4287-4289`; test `readiness.vitest.ts:737-772`); readable root with a known id limits output and exits by readiness (`readiness.vitest.ts:775-819`); unknown id on a readable root refuses with exit 2 and `no bot named nosuch` (`bots.cjs:4287-4289`; tests `readiness.vitest.ts:737-772,821-833`); unknown id with an unreadable root follows the documented special case (requested id gap, exit 1). One doc observation: `spec.md:140` still states "an unknown id is a usage refusal" without the unreadable-root qualification now in `USER-GUIDE.md:3082` and AC-022; the implementation matches the updated guide/AC.
- **O-8 (fix line for `approval-check-unreadable`):** The gap keeps the approval convention `fix: bots enable <botId>` (`readiness.ts:270`). While `bots/config.json` remains unreadable, `bots enable` itself resolves the bot context through `readConfig` (`run-context.ts:134-135`) and refuses `config-unreadable` before approving; the detail's path and error code are what tell the operator to make the config readable first. Not counted as a separate finding because the detail already names the unreadable source and existing gap fixes follow the same repair-then-command convention.

## 6. Round Checklist Answers

- **Approval-check read failure throwing out of `botReadiness`:** No direct `botReadiness` path remains; `approvalGaps` (`readiness.ts:253-275`) catches every `checkApproval` throw. The CLI still stops before `botReadiness` on an already-unreadable config, tracked as open F-010.
- **`approval-check-unreadable` detail accuracy:** Accurate for every read that can throw inside `checkApproval` (O-6: only `configDigest` throws for non-`ENOENT` reads).
- **`--bot` unreadable root / readable root / unknown id:** Matches the documented output and exit codes in all three cases (O-7); spec REQ-007 wording remains slightly stale (O-7).
- **USER-GUIDE limitation and empty-checkout sentences:** Both accurate to the code (O-1/O-2, O-3).
- **Index-names-only reply path:** Documented limitation, not a finding.
- **New tests fail without the round's code:** Yes, both new cases fail on `HEAD^` for the reasons in O-5.

Review status: changes-needed
COUNTS p0=0 p1=1 p2=0
