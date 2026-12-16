# Adversarial Review: 009-bot-readiness-report

**Diff reviewed:** `git diff 9768e2dcfb85ddebe5a2d72c0c809e4ee8a1a22c..5f0092443e76e66f6c7b0be0ce0bad0fcad9c290`
**Spec:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/spec.md`
**Acceptance criteria:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/acceptance-criteria.md`

## 1. Acceptance Criteria Check

All eleven rows meet the test/verification cells as written, but several cells do not cover the defects below (notably AC-002's manual-bot clause and AC-008's "never reads a secret value" contract).

| AC | Evidence against code | Result |
|----|-----------------------|--------|
| AC-001 | `readiness.ts:216-250` (`secretGaps`), test `readiness.vitest.ts:215-259` | Met |
| AC-002 | `readiness.ts:252-265` (`approvalGaps`), test `readiness.vitest.ts:261-284`; the manual skip is defective, see F-001 | Met as written; F-001 |
| AC-003 | `readiness.ts:267-279`, `setup-steps.ts:562-570`, test `readiness.vitest.ts:286-306` | Met |
| AC-004 | `readiness.ts:281-360`, test `readiness.vitest.ts:308-359` | Met |
| AC-005 | `readiness.ts:375-414`, test `readiness.vitest.ts:361-399` | Met |
| AC-006 | `readiness.ts:126-199,428`, test `readiness.vitest.ts:401-421` | Met |
| AC-007 | `bots.cjs:4246-4296`, `readiness.ts:479-500`, test `readiness.vitest.ts:500-579` | Met |
| AC-008 | `readiness.ts:216-250` uses `listSecrets` only; test `readiness.vitest.ts:438-460`; reply path still reads values, see F-003 | Met for test case; NFR-S01 fails for ntfy linked path |
| AC-009 | `readiness.ts:206-214,444-460`, test `readiness.vitest.ts:423-436` | Met |
| AC-010 | `doctor-bots-auto.yaml:45`, `doctor-bots-confirm.yaml:56`, `doctor-bots-presentation.txt:102`, `doctor/bots.md:36,76` | Met for leg placement; presentation wording issue F-009 |
| AC-011 | `bots.cjs:4297-4335` unchanged path; golden `cli-plain-output.txt:248`; `status.vitest.ts` 54 passed, `cli-golden-output.vitest.ts` 1 passed | Met |

## 2. Findings

### F-001 [P1] Manual-trigger bots skip approval even though queued runs refuse them

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:253` (`if (definition.trigger.kind === 'manual') return [];`), with `runner.ts:1770-1772`, `approval.vitest.ts:35-43`, `request-drain.ts:771-782`.
- **Failure scenario:** A bot whose `BOT.md` has `trigger: {kind: manual}`, `runtime: {kind: native}`, `delivery: local-only`, and no approval file parses and passes every remaining adapter, so `botReadiness` returns `{ready: true, gaps: []}` and `bots status --ready` exits 0. A queued run is still possible: `bots enqueue` accepts any bot id (`bots.cjs:1339-1348`), the drain calls `runBot` with `request.kind = 'queued'` (`request-drain.ts:771-781`), and `runner.ts:1770-1772` calls `checkApproval` for every non-manual request. The existing test `approval.vitest.ts:35-43` proves the `manual-ok` fixture (whose `BOT.md` has `trigger: {kind: manual}`) is refused `definition-unapproved` on a queued run before approval. Readiness says ready while the queued run refuses.
- **Fix:** Do not exempt by `definition.trigger.kind`; call `checkApproval` for every bot (or only skip where no non-manual request can target the bot, which is not the case while enqueue accepts any id). If manual-trigger bots should truly be excluded, refuse enqueue for them as part of the same contract. Add a regression test with a manual-trigger bot and no approval file.

### F-002 [P1] Definition whose folder and `id` disagree reports ready

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:455-460` (checks only `!parsed.ok || bytes === null`), with `runner.ts:1775-1778`, `installer.ts:896-897`, `scripts/bot-check.cjs:356`.
- **Failure scenario:** `bots/foo/BOT.md` contains `id: bar` with `trigger: {kind: manual}`, `runtime: {kind: native}`, `delivery: local-only`. `parseDefinition` succeeds (`definition.ts:575-580`, `785-791`), but readiness never compares `parsed.value.id` to the directory `botId` (`foo`). The bot gets no gaps, `ready: true`, exit 0. A manual run of `foo` is refused by `runner.ts:1775-1778` with `definition-malformed` / `id-mismatch`, and both installer preflight and the checker (`folder-id-mismatch`) refuse it.
- **Fix:** After a successful parse, if `parsed.value.id !== botId`, push a `definition` gap (e.g. reason `definition-unreadable`, detail `id-mismatch; bots/<botId>/BOT.md; run /doctor:bots (scripts/bot-check.cjs)`, fix `/doctor:bots`) and `continue` before any other adapter. Add a test.

### F-003 [P1] Linked ntfy reply-path check reads stored secret values and can invoke the keychain

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:349` calls `replyPathState`; `channel-approval.ts:606,609` call `resolveSecret` for `${secret}-reply` and `${secret}-answer-key`; `secrets.ts:639` reads file values and `secrets.ts:756-763,780-786` spawn `security find-generic-password ... -w` / `secret-tool lookup`.
- **Failure scenario:** For any bot with a linked ntfy delivery target, `bots status --ready` resolves two stored secrets (reply topic and answer key). With a file-backed vault the value files are read; with a keychain-backed row the status command executes the keychain program and reads the value. This violates spec.md:42 ("never reads a secret value") and NFR-S01 (spec.md:188, "No secret value is read, logged, printed or written... The secret leg reads the vault index and the keychain program path only"), and contradicts `USER-GUIDE.md:3074` and `doctor-bots-presentation.txt:102` ("never reads a secret value" / "reads local state only"). Current code does not print the value (the returned reason is a fixed string), so this is a read/access violation rather than a leak finding.
- **Fix:** Add a metadata-only reply-path check over `listSecrets` index rows plus channel config/links (no `resolveSecret`), or otherwise avoid resolving the topic/key values. Update the docs if any value read remains intentional. Add a test with keychain markers / value-read spy proving no secret value is read.

### F-004 [P2] Unreadable links file produces no channel gap for a linked ntfy reply path

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:349-357` (only reports when `state.linked && !state.ready && state.reason !== null`); `channel-approval.ts:599-601` returns `{ linked: false, ready: false, reason: null }` when `readLinks` fails.
- **Failure scenario:** A bot delivering to `ntfy:<topic>` whose `links.json` is corrupted/unreadable gets `replyPathState` = `{linked:false, reason:null}`; readiness emits no channel gap, and the bot can report `ready:true` with exit 0. NFR-R01 (spec.md:192) requires an unreadable source such as the links file to give a gap with a named reason for the bots it concerns. For SMS targets the same links failure is masked as `channel-not-linked` (`readiness.ts:340-346`, `delivery.ts:87-89`) rather than naming `channel-links-invalid`.
- **Fix:** Inspect `readLinks` directly in the channel adapter (or extend `ReplyPathState` with a read-failure field) and emit a `channel` gap with reason `channel-links-invalid` and detail naming the failure for every bot whose target depends on links, including unlinked/unknown reply paths. Add an unreadable-links test.

### F-005 [P1] Unreadable `bots/` directory or bot folder silently hides bots and can exit 0

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:426` uses `listBotIds`; `first-run-setup.ts:470-474` catches `readdirSync` failure and returns `[]`, and `first-run-setup.ts:478-482` catches per-entry `statSync` failure and skips the bot; `readiness.ts:493` then prints `bots: no bots defined`.
- **Failure scenario:** If `bots/` exists but is unreadable (permission error), `listBotIds` returns `[]`; with no host gap the report prints `bots: no bots defined`, `readinessExit` returns 0, and the operator is told there are no bots although valid bots exist. If one bot folder is unreadable, its `statSync(BOT.md)` throws and the bot is silently omitted rather than reported as `definition-unreadable`; all other bots still report, but the bad bot disappears with no gap.
- **Fix:** Give readiness its own directory read error result (distinguish ENOENT/empty from EACCES), report a report-level refusal/gap or a `definition` gap for each unreadable folder, and never treat an unreadable `bots/` as an empty checkout. Add tests for unreadable root and bot folder.

### F-006 [P1] Unreadable installs or agents folder throws out of `botReadiness`, crashing the CLI with no report

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:435-439` calls `checkInstallsFor` eagerly with no try/catch; `installer.ts:2103` (`readdirSync(folder)`) and `installer.ts:1937` (`readdirSync(agentsDir)`, reached via `checkInstalls` at 2112 and `checkoutJobs` at 1114) have no guard.
- **Failure scenario:** If the identity's `installs/` folder or the scheduler agents folder exists but is unreadable, `readdirSync` throws `EACCES`; the promise from `botReadiness` rejects, and the CLI's rejection handler (`bots.cjs:5554-5557`) prints one crash line and exits 70. No JSON/plain report and no bot gaps are produced, hiding every bot. This happens even when no bot uses a cron schedule because `checkInstallsFor` is called unconditionally at report level, violating NFR-R01 ("never stops the report for the others") and the crash requirement.
- **Fix:** Wrap the install check in try/catch (or make `checkInstalls`/`hubJobLabels` return a Result/row on `readdir` failure) and convert failure into a `schedule` gap with a named reason (`schedule-check-unreadable`) for affected bots; call it only when needed. Add tests for unreadable installs and agents folders.

### F-007 [P2] Empty channel address reports no gap while delivery withholds every send

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:315-347` computes `conversation` at line 319 but never rejects `conversation === ''`; `delivery.ts:511-517` marks such entries `not-attempted` with `channel-conversation-missing`; `definition.ts:333-335` accepts `telegram:` as a non-empty string target.
- **Failure scenario:** A bot with `delivery: {targets: ["telegram:"]}` and a telegram channel config entry passes the config and link checks (`targetLinkedWhereRequired` returns true for non-sms) and reports ready with exit 0, while `deliverRecord` withholds the send with `channel-conversation-missing`.
- **Fix:** After `splitChatThread`, if `conversation === ''`, emit a `channel` gap with reason `channel-conversation-missing` and fix `edit bots/<botId>/BOT.md`; cover with a test.

### F-008 [P1] Plain `formatReadiness` prints bots as `ready` when a host gap makes them unready

- **File:line:** `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts:484-487` checks only `bot.gaps.length === 0` before printing `ready`, while `readiness.ts:469` sets `bot.ready = gaps.length === 0 && host.length === 0` and `readiness.ts:498-500` exits 1.
- **Failure scenario:** With one open host row and one clean bot (no bot gaps), the JSON reports `host` non-empty and `bots: [{ready:false,gaps:[]}]` and exits 1, but plain `bots status --ready` prints the host line followed by `<botId>\tready`. The default human output contradicts the JSON, the exit code, REQ-006 ("every bot reads ready: false"), and the guide's statement that a host gap makes every bot unready. The existing host test checks `failed.bots[0].ready` but not `formatReadiness(failed)`.
- **Fix:** Branch on `bot.ready`, not just `bot.gaps.length`: print a bot with no own gaps but an open host gap as not ready (for example a `host`-blocked line or explicit not-ready marker) and add a formatReadiness/CLI assertion for the host-gap case.

### F-009 [P2] Doctor assets instruct showing bots with no gap as ready despite an open host gap

- **File:line:** `.skilled/commands/doctor/assets/doctor-bots-auto.yaml:45`, `.skilled/commands/doctor/assets/doctor-bots-confirm.yaml:56`, `.skilled/commands/doctor/assets/doctor-bots-presentation.txt:102`, `.skilled/commands/doctor/bots.md:76` ("show each bot with no gap as ready"); `readiness.ts:469`.
- **Failure scenario:** With an open host gap, the JSON document has `host` non-empty and each bot `ready:false, gaps:[]`. Following the workflow/presentation text, the doctor output shows a readiness block with the host gap and then labels every bot as ready, contradicting its own exit-1 status and the host-gap line.
- **Fix:** Base the display on each bot's `ready` field (show host-blocked bots as not ready / blocked by the host gap), and update the YAML, presentation contract, router line, and any asset test expectations.

## 3. Observations

- **O-1 (runner parity outside the six gap kinds):** Readiness does not inspect runner switches or host role: `runner.ts:1744-1756` refuses non-manual runs on a standby/invalid `host.json`, `runner.ts:1842` refuses a disabled switch, and `runner.ts:2030` refuses a paused switch. None of these appear in the report's seven gap kinds, so a paused/disabled bot or a standby host can still report `ready: true`. The spec limits gap kinds to secret/approval/executor-login/channel/schedule/host/definition; this should be a recorded scope decision or a follow-up gap kind.
- **O-2 (file-backed value corruption):** Because the secret leg intentionally reads the index only (`readiness.ts:228-249`, NFR-S01), a file-backed row whose `.value` file is missing or unreadable reports no secret gap, while `resolveSecret` (`secrets.ts:637-643,995-1020`) would refuse `secret-unknown`/`secret-store-unreadable`. This is consistent with the stated index-only contract but is a residual false-ready case.
- **O-3 (no state write / vault value print found):** The readiness path writes nothing in the reviewed code; the state-root snapshot test (`readiness.vitest.ts:438-460`) passed for direct and CLI paths. No vault-derived secret value is printed by the current reason/detail strings (the reply-path issue is F-003, a read not a print). Output does echo raw `BOT.md` fields (targets, runtime kind) without secret-literal redaction, so a stored value copied into a definition field would appear; this is not a vault-value leak path.
- **O-4 (exit codes):** `readinessExit` (`readiness.ts:498-500`) returns 0 only when no host gap and every bot `ready`; `--bot` unknown and `--ready` with `--rebuild`/`--unregister` return usage exit 2; config/identity refusals return 4; crashes return 70. The spec's 0/1 contract is met for a valid readiness read.
- **O-5 (tests without new code):** By inspection of the parent commit `9768e2d`, `tests/readiness.vitest.ts` imports missing `../lib/readiness.js`; `tests/setup-steps.vitest.ts:367-369` imports missing `provenKinds`; the new CLI/direct readiness cases use `--ready`/`--bot` options absent from the parent `bots.cjs`/`STATUS_OPTIONS`; the added `command-assets.vitest.ts` waivers fail `reverseProblems` when `status` lacks those options; the golden line expects the new usage form. The single `status unchanged` regression guard in `readiness.vitest.ts:581-605` is intentionally expected to pass on the old code per AC-011.
- **O-6 (docs minor):** `USER-GUIDE.md:3084` says an empty checkout prints `bots: no bots defined` and exits 0 without noting that `--json` prints the empty document and that an open host gap changes the exit/output.

## 4. Verification

All commands ran in `.skilled/skills/system-skilled-bots/runtime` with `HOME` and `SKILLED_BOTS_STATE_ROOT` set to throwaway folders under `$TMPDIR` (removed afterward). No whole-suite run, no network, no real keychain access.

| Command | Result |
|---------|--------|
| `npx vitest run --no-coverage tests/readiness.vitest.ts` | 1 file, 13 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/status.vitest.ts` | 1 file, 54 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/setup-steps.vitest.ts` | 1 file, 20 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/delivery.vitest.ts` | 1 file, 36 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | 1 file, 1 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/command-assets.vitest.ts` | 1 file, 10 passed, 0 failed, exit 0 |
| `npm run typecheck` | exit 0, no diagnostics |

`git diff --check` printed nothing and `git status --short` listed only the reviewed build paths before this review file was written.

Review status: changes-needed
COUNTS p0=0 p1=6 p2=3
