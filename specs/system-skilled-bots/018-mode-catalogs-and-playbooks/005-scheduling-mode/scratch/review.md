# Review — scheduling mode docs (run r2, gate 3)

Model: mistral-5-flash (session meta model_name). Fresh reviewer, changed no file. Root /srv/agents/lead/m-scheduling/repo.

## Findings

| # | Grade | Page and line | What is wrong | Proof | Repair |
|---|---|---|---|---|---|
| 1 | P2 | schedule-lifecycle/intake-job-held-and-bad-provider.md:124 | Anchor table cites installer.vitest.ts for the intake job but omits event-intake.vitest.ts, where the bad-provider refusal is actually tested | `intake-provider-invalid` occurs 0 times in installer.vitest.ts; event-intake.vitest.ts:1008-1009 tests it on buildIntakeLabel and installSchedule | Add an event-intake.vitest.ts anchor row |
| 2 | P2 | manual-testing-playbook.md:54 (pre-existing, unchanged by this diff) | Exit-status list omits exit 7 | bots.cjs:418 lists "7 host too busy for a backup" beside the codes the page names | Add "7 host too busy for a backup" |

No P0, no P1. Every factual sentence I checked in the new and changed pages matched the code.

## Scenario runs (block-lane, from the repo root, output vs Expected line by line)

| Scenario | Verdict | Proof from my run |
|---|---|---|
| BOT-290 schedule-preview-and-not-cron-refusal.md | PASS | preview line + five slots exit=0; both schedule-not-cron refusals exit=4; calls: none; counts 0, 0 |
| BOT-291 listener-job-held-and-bad-channel.md | PASS | installed + held exit=0; args channel/listen/telegram; "hold": "first-install"; listen-channel-invalid exit=4; counts 0, 0 |
| BOT-292 intake-job-held-and-bad-provider.md | PASS | installed + held exit=0; args intake/listen/github/--port/47800; "agent": "intake"; intake-provider-invalid exit=4; counts 0, 0 |
| BOT-293 intake-port-taken-refusal.md | PASS | both intake-port-taken lines verbatim exit=4; counts 0 then 1; free port held exit=0; count 2 |
| BOT-294 metered-key-refusal.md | PASS | metered-key-in-unit names MISTRAL_API_KEY exit=4; count 0; --metered held exit=0; log holds one ["--user","show-environment"] |
| BOT-295 tool-path-refusal.md | PASS | tool-path-invalid verbatim exit=4; count 0; second install held exit=0; grep prints the world's absolute tool path |
| BOT-296 full-access-grant.md | PASS | "fullAccess": false, marker 0 grep-exit=1; uninstall exit=0; no-tty refusal + usage exit=2, count 0; tty install "fullAccess": true, marker 1 grep-exit=0 |
| BOT-297 weekday-schedule-conversation-pause.md | PASS | preview + install held exit=0; paused exit=0; run refused (paused) exit=4; switch file .../switches/pb-weekday.paused.json; "hold": "first-install" |
| BOT-181 systemd-timer-backend.md (changed) | PASS | every Expected line matched; systemctl calls list matches the new order exactly, show-environment first; 0 non-user calls, non-user calls: exit=1 |

Each scenario would fail if its behaviour broke: refusal exits, zero counts, held state and marker counts are all asserted in Expected and Pass/Fail. The other three changed pages carry no bash block, so nothing to run.

## Fact checks against the code (all confirmed)

- Refusal prose verbatim: bots.cjs:4615,4624 (schedule-not-cron); label.ts:175,217 with channel.ts:30 and event-adapters.ts:23 (channel and provider lists); installer.ts:1186,1539,1554 (intake-port-taken, holders, tool-path-invalid); installer.ts:1771 (metered-key-in-unit); bots.cjs:6545 with usageExit bots.cjs:706 (--full-access needs a tty, exit 2).
- Exit codes run-context.ts:39-47, INTERNAL_ERROR_EXIT=70 bots.cjs:641; identity slug label.ts identitySlug (local/bots-playbook -> local_2fbots-playbook); record keys installer.ts:232; hold first-install installer.ts:1811; six metered keys dispatch.ts:126; port 47800 event-intake.ts:47; Signal daemon 8080 plist-render.ts:48 with SERVICE_PORTS installer.ts:182; show-environment systemd-seams.ts:206 (runner prepends --user, systemd-seams.ts:60); launchctl getenv one name at a time installer.ts:613-622; scheduler-env-unreadable installer.ts:1759-1765; daemon/tunnel/gateway excluded installer.ts:1756; pause bots.cjs:6767, run refusal bots.cjs:5987, switch file switches.ts:44; sandbox cap posture.ts:167; marker plist-render.ts:45. Cited test files all exist and cover what section 9 claims.
- Dropped pages: launchd-installer.md:32 heading, :34 paragraph names both reserved ids, their labels and listen-channel-invalid, intake-provider-invalid, tool-path-invalid, intake-port-taken; :44 Metered Key Refusal; root catalog feature-catalog.md:49 mirrors them. Both coverage claims hold.
- Code faults: the writer reports none, and I found none; the code matches every new page. The writer's BOT-181 diagnosis holds: systemd-seams.ts:206 calls show-environment, a failed read maps to scheduler-env-unreadable (installer.ts:1759), and the old fake systemctl's catch-all exit 64 would have surfaced it.
- Language: no em dash, no packet/phase/task/finding label, no real address or key in any new or changed page; semicolons sit only inside quoted product output, as in the pre-existing pages.

## Checks (block-lane /srv/agents/lead/bin/checks.md)

- "PASS package=system-skilled-bots/skilled-bot-scheduling tier=FAIL_CLOSED scenarios=17 categories=2 operator=17 routing_gold_excluded=0 violations=0 warnings=0"; every other bots package PASS too.
- "catalog check exit=0"; all six PACKAGE lines "PASS tier=fail violations=0".
- "broken links of the bots skill" printed no lines. Remaining warnings sit on the hub (7) and skilled-bot-execution (3), not this package. Matches report.md.

## Not checked

- macOS paths: the launchctl getenv read, BOT-294's macOS log line, BOT-296's macOS script flags. Linux lane only.
- BOT-181's external variant (real host, network). Old pages BOT-020/035/037/039/208 not re-run (not new or changed). BOT-021/036/038 need the real launchd domain.
- runs.md history rows beyond the scenarios I re-ran myself.

Open: P0 0, P1 0, P2 2
