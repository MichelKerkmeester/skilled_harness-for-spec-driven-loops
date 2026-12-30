# Review — cloud mode doc worker (r2)

Model: mistral-5-flash (from the session parent process cmdline, pid 614935). Reviewer changed no repository file, started no agent, committed nothing.

## Findings

| # | Grade | Page and line | What is wrong | Proof | Repair |
|---|---|---|---|---|---|
| 1 | P1 | feature-catalog/feature-catalog.md:97 | Says "Every word that starts with `cloud` is refused inside a bot run before the parser." Only the exact first word `cloud` is refused. | bots.cjs:3607-3611 tests `barWords(argv)[0] !== 'cloud'`. Ran `AI_SESSION_CHILD=1 node .skilled/bin/bots.cjs cloudy`: parser answers `bots: unknown verb: cloudy`, not the refusal. Exact `cloud` does get `bots: child-write-refused: cloud runs no command inside a bot run` exit 2. | Say "Every call whose first word is `cloud` is refused inside a bot run before the parser." The per-feature page already words it correctly. |
| 2 | P2 | manual-testing-playbook/cloud-work/conversation-hands-task-to-server.md:33,47-64,120 | BOT-237's conversation turns are prose written by the same author as the Expected answers, so "every agent answer matches" is true by construction. The block proves only the CLI end state, which BOT-230 already covers, so the scenario cannot fail if the agent-turn behavior it claims to validate breaks. | Ran the block: it ends `errand finished` with the three answers, but no command in it executes or checks a single turn. The writer discloses this in report.md. | State in Pass/Fail that the turn matching is an operator judgment outside the block, or narrow the objective to what the block proves. |

No P0. No page leaks private data: only reserved example domains (`operator@server.example`, `test@example.com`), no keys, no real addresses, nothing about private packets or home devices. Language clean: zero semicolons, zero em dashes, no packet/phase/task/finding labels in any new or changed page.

## Scenarios I ran in the lane (block-lane, from the repository root)

| Scenario | Verdict | Proof against Expected |
|---|---|---|
| BOT-230 whole-job-path-on-stand-ins.md | PASS | Every Expected line matched: setup ok lines + OpenCode Go warning exit 0, started line, `demo-job finished <time>`, full show block with the three answers, fetch `(1 commits)` + `1 changed files in all.`, ref read, `removed demo-job.`, final `no jobs on the server...`, BLOCK_EXIT=0 |
| BOT-231 setup-script-runs-on-start.md | PASS | Marker and setup-made record present, note before the second started line, `job-fail working <time> (setup failed)`, show `reason setup failed` + `setup boom`, both removes exit 0, BLOCK_EXIT=0 |
| BOT-232 throwaway-list-keeps-files-out.md | PASS | Remove exit 2, header + only `lost ignored folder .other-state/ (1 file)`, ends `nothing was removed...`, hook-state count 0 exit 1, BLOCK_EXIT=0 |
| BOT-233 package-over-byte-limit.md | PASS | Fetch exit 1 `the package from demo-job is 2200671469 bytes and over the 2147483648 byte limit. Nothing was written.`, ref read exit 1, empty ref list exit 0, BLOCK_EXIT=0. Byte count differs from the writer's run, as the page says |
| BOT-234 follow-up-to-working-job-refused.md | PASS | Tell exit 2 with the exact refusal line, resume count 0 exit 1, list still working, BLOCK_EXIT=0 |
| BOT-235 app-switch-without-full-login.md | PASS | Status `app off.` + `process not running.` exit 0, app on exit 1 with the exact login refusal, switch file and app copy absent, BLOCK_EXIT=0 |
| BOT-236 cloud-verb-inside-bot-run.md | PASS | Three marked calls each refusal line exit 2 (made-up verb included), unmarked list exit 0 with the job row, BLOCK_EXIT=0. The lane carries no AI session marker |
| BOT-237 conversation-hands-task-to-server.md | PASS (block) | Block ends `errand finished` + three answers in show, BLOCK_EXIT=0. Turn matching not exercisable, see finding 2 |
| feature page cloud-verbs-refused-in-bot-run.md | PASS | Three refusal lines exit 2, BLOCK_EXIT=0 |
| feature page project-setup-script.md | PASS | Marker + record present, remove exit 0, BLOCK_EXIT=0 |
| feature page throwaway-list.md | PASS | Refusal names only `.other-state/`, `hook-state named: no`, BLOCK_EXIT=0 |

Each scenario would fail if its behavior broke: every one asserts exact exit codes and exact lines (BOT-232 fails if the listed folder is named, BOT-234 if any resume call appears, BOT-236 if a marked call exits 0).

## Code facts checked against source

All cited functions and lines exist and say what the pages claim: isBotChild/cloudBarRefusal before parseArgs (bots.cjs:784,3607,6411 vs 6435), runSetup/withoutThrowaway/setupTail (cloud-server.cjs:1379,1421,1464), SETUP_LIMIT_MS=600000 (cloud-server.cjs:56), FETCH_BUNDLE_MAX_BYTES=2147483648 (cloud.ts:169), recordReason/displayState/pushAndStart note/verbTell/verbApp/verbRemove/verbFetch formats (cloud.ts:878,869,1146,1455,1790,1624,1533), fixture events/log/answers/login words (cloud-fake-claude.cjs). The writer's one code fault is CONFIRMED: `--repo` is accepted for cloud verbs (COMMON_OPTIONS bots.cjs:481, misplaced check ~1206) but runCloudVerb (bots.cjs:4103-4125) never maps it and checkoutRoot (cloud.ts:726-736) reads only `options.checkoutRoot` or the cwd, so `bots cloud list --repo <path>` silently reads the cwd repo. No pages dropped; the two overlap claims verified accurate (follow-up-to-a-finished-job.md:115, claude-app-switch.md:68). I judge BOT-234/BOT-235 not duplicates: they prove the same refusals free on the stand-ins plus negative proofs the paid pages lack.

## What checks.md printed

BLOCK_EXIT=0. Playbook: `PASS package=system-skilled-bots/skilled-bot-cloud ... scenarios=16 ... violations=0 warnings=0`; the warnings shown belong to the hub and skilled-bot-execution packages, pre-existing. Catalog: exit=0, all six bots packages PASS, two pre-existing gitignored-path notes. Broken links of the bots skill: empty. All match the writer's report.

## What I did not check

- BOT-210..217 not run (operator's real server, per dispatch); I verified only the two overlap claims against those pages.
- The writer's claim about what the dispatch ordered (BOT-234/BOT-235) is not verifiable from the repo.
- No benchmark/reports record exists in the repo for these runs; runs.md lives outside the repo, so the playbook COMPLETION recording contract was not exercised.
- The ten-minute setup timeout and the node_modules rule were read in code, not exercised by a run.
- Network isolation of the lane taken from the block-lane header, not tested independently.

Open: P0 0, P1 1, P2 1
