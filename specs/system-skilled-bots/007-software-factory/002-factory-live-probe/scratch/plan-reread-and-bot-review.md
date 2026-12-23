# Plan re-read and bot review, 2026-12-22

Output of a workflow of eight agents, copied as returned. The verdicts come from a second agent. The 13 confirmed fixes were applied to the contract and the plans of 003 to 007 on 2026-12-22. The uncertain finding was confirmed the same day and fixed too: GitHub's REST description lists `startup_failure` as a conclusion of check suites and not of check runs. The refuted finding needed no change.

## Findings on the plans

### Recovery of a queued first run resets the clone to a new base but keeps the old job file (confirmed)

Evidence: 004 plan.md:132 (request in the inbox, killed before the drain or waiting out an outage): "For a first run prepare the clone again, for a resume check the digest. Then drain". 004 tasks.md:57 (T012): prepareClone does "fetch with the `read` token, reset to the remote base". Only step 14 (004 plan.md:112) writes `job/current.json`, which holds `baseCommit` (shared-contract.md:157), and this recovery row skips step 14. 003 plan.md:108: "`git-head`: HEAD is not `baseCommit` for `open`".

Consequence: If the base branch moved during a provider outage or after a kill, HEAD is the new base while `job/current.json` still names the old `baseCommit`. The bot reads a wrong base. A publish job that takes `baseCommit` from that file ends `refused:git-head`, so a finished paid run fails the ticket. The packet number was also chosen against the old spec track.

Verdict: 004 plan.md:132 says to prepare the clone again and then drain. prepareClone resets to the remote base (004 tasks.md:57). Only step 14 (004 plan.md:112) writes job/current.json, which holds baseCommit (shared-contract.md:157), and this row skips step 14. If the base moved, the bot reads a stale baseCommit. The git-head refusal (003 plan.md:108) follows if the publish job takes baseCommit from that file. No plan names the source of that field, so that last step is inferred.

Fix: In 004-feeder-and-ticket-trackers/plan.md, in the 'Request in the inbox, no failed run record' row (line 132), for a first run reset the clone to the baseCommit already in job/current.json, not to the current remote base. The job file, packet number, git baseline and queued prompt then stay consistent. Say in tasks.md T012 that prepareClone accepts that commit, and add a restart test where the remote base moves while the request waits.

### The question hold does not say which inbox items count, and the runtime writes its own open items after failures (confirmed)

Evidence: 004 plan.md:107, step 9: "Stop if anything holds the clone | Items, question files, queue folders, `jobs/`". 004 plan.md:146: `question-open` is "The whole-clone hold of step 9", exit 0. 004 plan.md:151: `bot-disabled` when "The runtime switched the bot off after repeated failures", exit 1, with no step named for that check. Code: runner.ts:3577-3579 raises a failure notice when `failureCount === 1 && definition.delivery.mode === 'local-only'`, and the 005 ticket recipe sets `delivery: local-only`. That notice is written with `answer: null` and `kind: 'failure-notice'` (routine-state.ts:608). `listNeedsYouItems` (needs-you.ts:701-739) returns it with state `open`. The runtime's own `holdForBot` filters on `kind === 'decision'`. After the failure threshold (default 10), `evaluateFatigue` in routine-state.ts also writes an open question with no `kind`, which reads as `decision`, and then sets the `disabled` switch.

Consequence: A builder who holds on every open item in the question folder blocks the clone after the first failed run, until the notice is dismissed or expires after 7 days. Filtering on `decision` still leaves the switch-off question. It holds as `question-open` with exit 0 at step 9, so the planned `bot-disabled` message with exit 1 never shows. No work item names that question, so `factory.cjs answer <item>` cannot answer it.

Verdict: 004 plan.md:107 and :146 hold on 'question files' without saying which kind. runner.ts:3579-3588 raises a failure-notice on the first counted failure of a local-only bot, and the 005 recipes are local-only (005 plan.md:102, 165, 202). The notice is an open item with a question (routine-state.ts:596-615), and holdForBot excludes it (needs-you.ts:791-794). The fatigue item has no kind, so it reads as a decision (routine-state.ts:504-524). bot-disabled (004 plan.md:151) has no step that checks the switch. After the fatigue question expires, the runner would refuse the run (runner.ts:2028), and the ticket would be claimed and failed.

Fix: In 004-feeder-and-ticket-trackers/plan.md step 9, state that only items of kind decision (absent kind included) hold, and that items for which isFatigueQuestion is true do not count toward question-open. Before the claim at step 12, read the chosen bot's disabled switch (readSwitch, lib/switches.ts:86) and stop with bot-disabled. In tasks.md T020, add one test for a new ticket after a failed run and one for a switched-off bot.

### P0 check CHK-011 of phase 003 cannot pass with the contract's own default (confirmed)

Evidence: 003 tasks.md:141: "CHK-011 [P0] `rg -n 'specs/|REQ-|phase 0' RT/factory S/factory.cjs` prints nothing outside the README". shared-contract.md:124: "`specTrack` | string, default `specs/factory/001-tickets`". 003 tasks.md:51 (T008): "Build the profile parser with the contract's fields and defaults" in `RT/factory/profile.ts`.

Consequence: `profile.ts` must hold the literal `specs/factory/001-tickets`, so the command prints a line from correct code. A hard blocker stays open, or the builder hides the default to satisfy the search.

Verdict: 003 tasks.md:141 requires that 'specs/|REQ-|phase 0' print nothing in RT/factory outside the README. The profile parser in RT/factory/profile.ts must supply the contract's defaults (003 tasks.md:51), and specTrack defaults to specs/factory/001-tickets (shared-contract.md:124). Correct code therefore fails the check.

Fix: In 003-repo-profile-and-publisher/tasks.md:141, use `rg -n 'REQ-|phase 0|specs/system-skilled-bots' RT/factory S/factory.cjs`, which matches the intent of 004 tasks.md:89.

### A resumed item is `working`, but the contract ties `working` to a claim and the plan writes none (confirmed)

Evidence: shared-contract.md:147: "`claim` is `{botId, workCommit}` while the item is `working`, written with the claim, else null." An item that is `waiting` therefore has `claim` null. 004 plan.md:104, step 6: "Answered: item to `working` with the resume's request id and a day entry, then go to 15", with no word on `claim`. 004 plan.md:130 finds the rule through `claim.botId`. shared-contract.md:146 says `attempt` grows "with every claim of the item".

Consequence: The builder has to guess. If the phase 003 parser requires a claim on every `working` item, a resumed item reads as `item-unreadable` and holds the clone. If the builder makes a new claim for the resume, the attempt number grows in the middle of the approved work.

Verdict: shared-contract.md:147 says claim is set while the item is working, is written with the claim and is otherwise null. A waiting item therefore has no claim. 004 plan.md:104 moves it back to working and writes only the request id and a day entry. shared-contract.md:146 raises attempt on every claim, so re-claiming is ambiguous. For a pr- item, claim.botId is what says whether the review or the fix bot owns the work.

Fix: In shared-contract.md section 5, say that claim is kept while the item is working or waiting on a question, is cleared at an ending, and that a resume neither rewrites it nor raises attempt. Step 6 of the 004 plan then needs no extra write.

### `limits.runSeconds` is in the contract but no plan uses it (confirmed)

Evidence: shared-contract.md:126: "`limits` | `{openPullRequests: 3, fixAttempts: 2, runsPerDay: 6, questionDays: 7, runSeconds: 3600, ...}` | feeder, publisher". A search for `runSeconds` over the packet, leaving out the 001 research folder, finds only this line. The limit that binds a run is in the bot definition: shared-contract.md:260, "Every write bot sets `budget.timeoutSeconds: 3600`".

Consequence: `check` accepts and prints the value, but changing it has no effect on any run. A person who lowers it believes runs are bounded when they are not. The builder of 003 or 004 has no rule for what to do with it.

Verdict: A search of the packet outside 001 finds runSeconds only at shared-contract.md:126, where the feeder and publisher are named as readers of limits. No plan or task gives it a use. The run is bounded by budget.timeoutSeconds: 3600 in the bot definition (shared-contract.md:260). Changing the profile value would have no effect. decision-record.md:44 records the planned limits (D7) as confirmed by the operator, so removing the field would touch a confirmed default.

Fix: Keep the field and give it one use. In 004-feeder-and-ticket-trackers/plan.md (host check, T015 and T016), refuse with a named word when a profile bot's budget.timeoutSeconds is higher than limits.runSeconds, and add that word to the hold and stop table.

### Phase 006 never installs factory-fix or re-installs the changed factory-review in the scratch repository, so its live scenarios cannot start (confirmed)

Evidence: 005 tasks.md:75 (T025) has the step: "Install and approve the three bots in the scratch repository". 006 has no such task. T022 and T023 (tasks.md:69-70) only edit `assets/recipes/`. T028 only asks the operator, and T029 says "Run L1 to L4 from `plan.md` section 5, with the profile and the L4 script it names". A search of 006 spec, plan and tasks for install or approve finds no live step. The recipe is a copy. 006 plan.md:253: "This file is a copy made when the bot was created, so a later change to the recipe never reaches it." The scratch reviewer from phase 005 therefore stays `isolation: shared` (005 plan.md:164). 006 plan.md:103 refuses that: "a run with the key is refused as `worktree-refused` with detail `work-commit-unsupported` when isolation is not `worktree`". plan.md:328-331 also does not say how the pull requests of L1 to L3 and their `pr-` items come to exist. 005 plan.md:365 explains why that matters: "A pull request opened with `gh` would have no `pr-<number>` item and would never be reviewed."

Consequence: At T029 the scratch base has no `factory-fix` definition, no approval for it and no `fix` entry in the profile's `bots`. The old shared reviewer is refused as soon as the rule sends `workCommit`, so L2 cannot pass. Because approval needs a typed yes in a terminal, the builder cannot repair this alone in the middle of the run. A pull request opened by hand for L1 to L3 would be ignored.

Verdict: 006 tasks.md T022 to T030 only edit assets/recipes, ask the operator (T028) and run L1 to L4 (T029). No task fills, commits, approves or profiles a bot, while 005 tasks.md T025 does that for its three. The recipe is a copy (006 plan.md:253). 006 plan.md:103 refuses a workCommit run unless isolation is worktree, and the 005 reviewer is shared. 004 plan.md (runtime table) says a queued run is refused as definition-unapproved or definition-drifted until approved. 006 plan.md section 5 does not say how the L1 to L3 pull requests get pr- items, and 005 plan.md:365 says one opened with gh has none. L1 also needs a CI workflow with three dependent jobs, which no task creates.

Fix: In 006-fixer-and-review-rotation/tasks.md add a task between T028 and T029: fill factory-fix and the new factory-review into the scratch repository, commit them to its base, have the operator run factory.cjs approve for each, add factory-fix (rule fix, stop protected-path) to the profile's bots, and set up the L1 CI jobs. In 006 plan.md section 5 state that the L1 to L3 pull requests come from hand-made open jobs as in 005 plan.md:365. Also say to close or account for the pull requests phase 005 left open, since the planted-defect one has a blocking review and the fix rule will pick it up.

### The move of factory-review to a full-head tree leaves the sentence that says the folder holds the base branch (confirmed)

Evidence: 005 plan.md:175, in the shipped body: "This folder holds the base branch, not the pull request. Read the new code in the diff and use the folder for callers and context." 006 plan.md:245 only adds text: "Three sentences go into its body: open every changed file in your working folder, read around the changed lines before you report, and judge the earlier findings first". 006 tasks.md:70 (T023): "Move the reviewer to a tree of its own and add the three sentences about the full head and earlier findings". Its verify greps only `^isolation: worktree$|^sandbox: read-only$`. Neither text removes or replaces the old sentence.

Consequence: Followed as written, the reviewer's prompt says both that the folder is the base and that it should open the changed files there. The model can read head code as base code, or skip the files. That defeats REQ-016, and T023's verify still passes.

Verdict: 005 plan.md:175 ships the body sentence 'This folder holds the base branch, not the pull request. Read the new code in the diff and use the folder for callers and context.' 006 plan.md:245 says three sentences 'go into its body', and T023 says 'add'. Neither removes it. The first added sentence (open every changed file in your working folder) then contradicts it, and T023's verify greps only isolation and sandbox, so it passes.

Fix: In 006 plan.md 'The reviewer at the full head' and in tasks.md T023, say the two sentences starting 'This folder holds the base branch' are replaced by 'This folder holds the pull request at the reviewed commit. Use the diff to see what changed.' Add to T023's verify that rg 'holds the base branch' ../assets/recipes/factory-review/bot.txt prints nothing.

### The phase 005 gate test pins factory-review to shared isolation, and phase 006 changes the recipe without updating that test (confirmed)

Evidence: 005 plan.md section 5: "The factory recipes are not added. A new test pins their `shared` isolation with the reason." 005 tasks.md:51 (T009): "pin the runtime, sandbox, isolation, time limit ... of the three factory recipes (`B/runtime/tests/recipe-gate.vitest.ts`)". 006 tasks.md:70 (T023) sets `isolation: worktree` in `factory-review/bot.txt` and verifies only with `npx vitest run tests/recipe-smoke.vitest.ts`. 006 spec.md:141 limits the change to `recipe-gate.vitest.ts` to "The new recipe in the shipped list".

Consequence: After T023 `recipe-gate.vitest.ts` fails, and no T023 check shows it. It surfaces only at T030, after the paid live runs. The builder then has to edit a pinned assertion that the scope table does not mention.

Verdict: 005 plan.md:403 and T009 add a test in recipe-gate.vitest.ts that pins shared isolation for the three factory recipes. 006 T023 sets the reviewer to worktree and verifies only recipe-smoke.vitest.ts. 006 spec.md:141 describes the recipe-gate change only as the new recipe in the shipped list. T022 runs recipe-gate before T023, so the failure first shows at T030, after the paid live runs.

Fix: In 006 tasks.md T023 and spec.md:141 add: in runtime/tests/recipe-gate.vitest.ts move factory-review out of the shared pin and into the worktree assertion. Add tests/recipe-gate.vitest.ts to T023's verify command.

### The review rule needs ticket text and the pull request's spec.md, and neither the rule context nor the work item holds them (confirmed)

Evidence: 005 plan.md:342: "The inputs are `diff.patch`, `changed-files.txt` and `spec.md`, the packet's spec as the pull request has it, because the base does not hold it yet. ... The prompt holds the ticket text, clipped, in the untrusted block." 005 plan.md:74 says this phase adds only "the review records to the context". shared-contract.md:75 lists the whole context: "the profile, the items, the publish jobs, the review records, today's date, a clock, the open pull requests as a result that can fail and the diff of two commits in the clone". It has no read of a file at a commit and no tracker. The work item (shared-contract.md:142) has `title` and `url` but no body, and a `pr-` item has only `source` set to the first item's id (:152). No skip reason in 005 plan.md:335-340 covers a failed ticket read or a missing spec. The hand-made item of the planted-defect proof (005 plan.md:365) has no tracker ticket behind it.

Consequence: `propose` in `rules/review.ts` cannot build its prompt or its `spec.md` input from the agreed shapes. The builder has to invent two context readers and decide what happens for a source with no ticket (a chore or the hand-made item), or for a packet with no `spec.md`. The planted-defect proof meets exactly that case.

Verdict: 005 plan.md:342 needs spec.md as the pull request has it and the ticket text. The context list in shared-contract.md:75 has no file read and no ticket read, the work item (:142) has title but no body, and 005 plan.md:74 adds only review records to the context. The finding overstates one point: a ticket read exists as tracker.getTicket (004 plan.md:59), and the ticket rule reads trackers (004 cycle step 11), so only the contract list and the review rule's access are missing. 005 T003 would surface the gap, but the plan gives no behavior for a failed read, a source with no ticket (chore or hand-made item) or a missing spec.md. The planted-defect proof (005 plan.md:365) meets the no-ticket case.

Fix: In shared-contract.md section 2 add to the context a read of one file at a commit in the clone and the tracker's getTicket, each returning a Result. In 005-ticket-review-upkeep-bots/plan.md (line 74 and the Review rule) name a skip reason for a failed read, say a source without a ticket uses the item title, and say a missing spec.md is left out of the inputs.

### The startup_failure ending has no read that supplies it, and an earlier row can hide it (uncertain)

Evidence: 006 spec.md:257: "a run that GitHub marks `startup_failure` starts no fixer", which means a workflow run. The start table in 006 plan.md:168 says "The first match decides", and :177 comes first: "A check of the head still runs, or there is no check yet | nothing this cycle". Then :178: "A failed check has the conclusion `startup_failure` | item `failed`, reason `blocked: workflow-file`". T014 (tasks.md, factory part) reads only "the pull request's state and head repository, the check results of a commit, the required checks of the base branch and a job's log". It does not read workflow runs. From memory and not checked here: GitHub gives `startup_failure` to workflow runs and check suites, not to single check runs.

Consequence: If the workflow never starts, the commit can have no check run at all. The rule then matches "no check yet" on every cycle, the item stays in `review` for good and no person is told. A fake that returns a check with that conclusion would still make the T021 and AC-024 tests pass.

Verdict: The text gap is real: 006 spec.md:257 speaks of a run marked startup_failure, plan.md:178 of a failed check, row :177 ('there is no check yet') is matched first, and T014 reads check results of a commit and no workflow runs or check suites. REQ-017 and AC-024 require a reason and one comment, and a fake check would pass the tests. The harm depends on whether a startup failure can leave the commit with no check run. No file in the repository or plans settles that. My memory, not verified, is that startup_failure is a conclusion of check suites and workflow runs and not of check runs. The GitHub REST documentation would confirm it.

Fix: After checking the GitHub API docs: in 006 tasks.md T014 and spec.md (github-client.ts) add a read of the head commit's check suites or workflow runs. In 006 plan.md put the startup_failure row above the 'no check yet' row and word it as a run or suite, not a check. The token already has actions and checks read (shared-contract.md:237).

### The feeder job runs with launchd's bare PATH, and no plan pins the folders of codex, claude or npm (confirmed)

Evidence: 007 plan.md:133 rejects crontab partly for "a bare `PATH`". It chooses an installer job at plan.md:136: "It runs `factory.cjs run --repo <checkout>` ... with `KeepAlive`", and the only environment it names is the pinned state root and `XDG_STATE_HOME`. tasks.md:51-52 (T009, T010) do not mention PATH either.
The code gives installer jobs the same bare PATH. installer.ts:302: `LAUNCHD_PATH = '/usr/bin:/bin:/usr/sbin:/sbin'`. installer.ts:634: `return { PATH: LAUNCHD_PATH, HOME: ... }`.
The drain job copes only because installer.ts:1742 records `executors: pinAllExecutors(...)` when `pre.agent === 'drain'`, and `scheduledDrain` puts those folders first. installer.ts:2287: "launchd starts the drain job with a bare PATH, so the runs it dispatches get the executors pinned at install."
The feeder does not go through `scheduledDrain`. shared-contract.md section 6 step 2 and 004 plan.md call `drainQueue` directly, and request-drain.ts has no use of `executors`, `withPathFirst` or `scheduledRunEnv`. 004 spec.md:220 also passes the feeder's own `PATH` to the install command.

Consequence: A builder who follows T009 and T010 copies the bridge job. The feeder then works from a terminal and fails once it is installed: codex and claude in a home or Homebrew folder are not found, and neither is npm for `commands.setup` (`setup-failed`). The golden-file tests still pass. The failure first shows in the live proof (T030).

Verdict: 007 plan.md (Keeping the feeder running) runs `factory.cjs run` as an installer job and names only the state root and XDG_STATE_HOME for its environment; T009 and T010 add no PATH. installer.ts:302 and :634 give jobs PATH=/usr/bin:/bin:/usr/sbin:/sbin, and jobEnvironmentVariables (:623-626) adds only XDG_STATE_HOME. Executor pins are recorded only for `drain` (:1742) and applied only in scheduledDrain (:2287-2290), while the feeder calls drainQueue directly. request-drain.ts:243-249 says an executor missing from PATH stops the pass. 004 spec.md:220 passes the feeder's own PATH to the install command. An installed feeder would therefore not find codex, claude or npm in home or Homebrew folders.

Fix: In /Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory/007-recipes-and-repository-fit/plan.md (Keeping the feeder running) and tasks.md T010: at install, resolve the executor folders (as pinAllExecutors does), the interpreter folder and the folder of the first program of each profile command from the installing shell. Put them ahead of the bare PATH, either as a PATH value in the job file (then also T009 and both golden files) or through the install record that `factory.cjs run` reads before its first cycle. Add an installer case that starts from LAUNCHD_PATH and finds a stub executor and a stub setup tool.

### Setup creates the specTrack folder outside bots/, but the person is told to commit only bots/ and the merge step does not check it (confirmed)

Evidence: 007 plan.md:98 (step `bots`): "Makes the `specTrack` folder with its `spec.md` first, since the checker refuses a bot without it." shared-contract.md section 4: `specTrack` defaults to `specs/factory/001-tickets`.
007 plan.md:77 (person step 3): "Commits `bots/` and merges it to the base branch".
007 plan.md:100 (step `merge`): done when "`origin/<base>` holds the same settings file". It checks no `BOT.md` and no `spec.md`.
definition.ts:891-908 (`checkSpecFolder`) returns `spec-folder-missing` with "holds no spec.md".

Consequence: A person who follows the steps merges the bots without the spec folder, and setup still counts the merge as done. The factory clone then has no `specs/factory/001-tickets/spec.md`. The ticket and upkeep definitions fail the checker there as `spec-folder-missing`, although they passed in the person's checkout, where the file exists uncommitted. A forgotten `BOT.md` passes the merge step the same way.

Verdict: 007 plan.md step `bots` creates the specTrack folder with its spec.md (default specs/factory/001-tickets, shared-contract.md section 4). Person step 3 commits and merges only `bots/`, and the `merge` step is done when origin/<base> holds the settings file. definition.ts:891-908 returns spec-folder-missing when spec.md is absent, so the ticket and upkeep bots would fail in the clone, which holds only committed files.

Fix: In 007-recipes-and-repository-fit/plan.md: person step 3 and the printed git commands name `bots/` and the specTrack folder (same in the fifth-bot step 2 if it can create one). The `merge` step is done only when origin/<base> holds bots/factory.json, every listed bot's BOT.md and <specTrack>/spec.md. In tasks.md T012 add a case where only `bots/` is merged and setup still waits as factory-not-on-base.

### The fifth-bot path treats a chore as text in bots/factory.json, but the profile holds only slugs and the shipped upkeep bot refuses an unknown one (confirmed)

Evidence: 007 plan.md:90: "A limit or a chore text is changed in `bots/factory.json` by hand, then steps 2 and 3 follow." 007 plan.md:86: the person runs `setup factory licence-check` "and answers recipe, rule and chore", and plan.md:90 allows "a shipped name" as the recipe.
shared-contract.md section 4: "No field holds ... prompt text" and "`chores` is a list of slugs, and the bot body says what each one means."
005 plan.md, body of `factory-upkeep`: it lists dead-code, missing-tests, stale-docs and lint-debt, then "End with blocked for any other name." Below the body: "A repository that wants another chore copies the recipe and edits that list."

Consequence: A builder either adds a free-text chore field, which breaks the contract, or ships a setup that accepts the shipped recipe with a new chore slug. That bot passes the checker, is approved and then ends every run `failed`, `blocked`. The user guide (T022) would also tell people to edit chore text in a file that has none.

Verdict: 007 plan.md says "A limit or a chore text is changed in `bots/factory.json` by hand". shared-contract.md section 4 allows no prompt text and makes `chores` slugs whose meaning is in the bot body. The 005 plan.md upkeep body lists four names and says "End with blocked for any other name." The fifth-bot path allows the shipped recipe and asks for a chore, with no stated limit to those four.

Fix: In 007-recipes-and-repository-fit/plan.md, replace that sentence with: limits and chore slugs are changed in bots/factory.json; what a chore means is edited in the bot's BOT.md, followed by the same merge and approval. State that setup accepts only dead-code, missing-tests, stale-docs and lint-debt with the shipped factory-upkeep recipe, and points to a copied recipe for any other. Add that refusal to tasks.md T011.

### checkoutFile is listed as reusable but refuses bots/factory.json and the specTrack file (refuted)

Evidence: 007 plan.md:67: "Reused and exported today: `readConfigObject` (`first-run-setup.ts:303`), `checkoutFile` (`:268`) ...".
first-run-setup.ts:268-273: `if (rel !== CONFIG_FILE && (botId === null || !recipes.BOT_ID_PATTERN.test(botId))) { return { ok: false, reason: 'path-outside', detail: rel }; }`. first-run-setup.ts:83: `CONFIG_FILE = 'bots/config.json'`.
The Files to Change table in 007 spec.md section 3 does not list `first-run-setup.ts`.

Consequence: The helper works for a `BOT.md`. For the two other files setup writes, `bots/factory.json` and `<specTrack>/spec.md`, it returns `path-outside`. The builder must then edit a file outside the frozen scope or write those files without the link check.

Verdict: The code fact is right: first-run-setup.ts:268-273 accepts only bots/config.json and bots/<id>/BOT.md. However, 007 plan.md only lists checkoutFile among reused exports. No plan line or task says to use it for bots/factory.json or <specTrack>/spec.md, and it works for the BOT.md files setup writes. A builder who tried it on another path would get path-outside in the first test, so the two sides do not really conflict.

Fix: None required. Optionally, in 007-recipes-and-repository-fit/plan.md, add that checkoutFile covers only BOT.md and config.json, and that setup.ts does its own link check for the other two files.

### Two limits that earlier phases hand to phase 007 appear in none of its plans or tasks (confirmed)

Evidence: 002 probe-results.md:42: `FREE-loopback` ... `code: 'EPERM'`, `syscall: 'listen'` ... "A project whose tests open a local port cannot pass. For phase 007". 002 plan.md:129: "T017 records it as its own row for phase 007."
006 spec.md:226: "The numbering script stops at 999 per clone, and each tree uses one number ... Phase 007 documents it".
A search of the phase 007 documents finds neither `loopback` nor `999`. T022 (tasks.md:64) lists what the guide covers: App rights, step lists, changing a limit, one host per repository and refusal words.

Consequence: Setup proposes `npm test` or `python3 -m pytest` for a repository whose tests open a local port. The test command then fails in the Codex sandbox before the first edit, so the bots end `red-base` or `blocked`, and nothing in the guide explains it. The 999 limit that phase 006 relies on being documented is not written down either.

Verdict: 002 probe-results.md:42 and plan.md:129 hand the loopback `listen` EPERM limit to phase 007, and 006 spec.md:226 says "Phase 007 documents it" about the 999 numbering limit. A search of the 007 folder finds neither, and T022 lists other guide topics only. Setup could propose a test command that cannot pass in the Codex sandbox, with no explanation in the guide.

Fix: In 007-recipes-and-repository-fit/tasks.md T022, add to the guide topics: tests that open a local port cannot pass in the Codex sandbox, so `commands.test` must leave them out; and the numbering script stops at 999 per clone. Optionally have the `profile` step in plan.md print the first note beside the proposed test command.

## Bot author report

All five bots are written and uncommitted, and `bot-check.cjs` exits 0 with no FAIL line. No bot was run, so what they do inside a run is untested.

## Files
- `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone/bots/probe-work/BOT.md`
- `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone/bots/probe-reach/BOT.md`
- `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone/bots/probe-ask/BOT.md`
- `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone/bots/probe-review/BOT.md`
- `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone/bots/probe-speckit/BOT.md`

**Run limit:** it is the smaller of `maxDurationMinutes` (default 120) and `timeoutSeconds` (`runtime/lib/runner.ts:2166-2169`, `definition.ts:226-228`). The 900 s and 3600 s limits therefore hold. The parser returned those values for all five files.

## Vault file and keychain account
`lib/` is `.skilled/skills/system-skilled-bots/runtime/lib/` in the clone.

- **File:** `/Users/michelkerkmeester/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/bots-state/michelkerkmeester%2Fskilled-factory-probe/secrets/probe-file.value`
  - `lib/secrets.ts:629` joins the folder and `<name>.value`.
  - `lib/state-root.ts:137,153` gives `<root>/<identityKey>/secrets`.
  - `lib/identity.ts:129` lowercases the identity and percent-encodes it.
- **Keychain:** account `probe-keychain@7b9d8456bee7`, service `skilled-bots`.
  - `lib/secrets.ts:247-250` takes the first 12 hex characters of the SHA-256 of the secrets folder's real path. The callers are at `:749` and `:787`, the service name at `:66`.
  - `bots-state` does not exist yet, so I computed the scope from the path text. Confirm it after T019 with the command below.

**The two digests always differ, even for the same marker.**
- The file holds the raw value with no newline. `bots secret set` reads one piped line and trims it (`.skilled/bin/bots.cjs:4008-4058`).
- The keychain holds the lowercase hex of the value (`lib/secrets.ts:715-717,740`), and `security -w` adds a newline (`:725` strips it).
- The bot strips that newline and hashes the hex text. Compare each backend only with its own operator digest.

## Operator commands
These use the `S`, `Q` and `bots` definitions from `tasks.md`. Run them in a plain terminal after T019.

```bash
# scope check, must print 7b9d8456bee7
printf '%s' "$(realpath "$Q/secrets")" | shasum -a 256 | cut -c1-12

# file digest
shasum -a 256 "$Q/secrets/probe-file.value"

# keychain digest, same form as the bot
v=$(security find-generic-password -a 'probe-keychain@7b9d8456bee7' -s skilled-bots -w); s=$?
[ "$s" -eq 0 ] && [ -n "$v" ] && printf '%s' "$v" | shasum -a 256; echo "exit $s"; unset v
```

To cross-check from the marker in `$M`:
- File: `printf '%s' "$M" | shasum -a 256`
- Keychain: `printf '%s' "$M" | xxd -p | tr -d '\n' | shasum -a 256`

The host keychain read must exit 0 first. Exit 44 means the entry is absent (`lib/secrets.ts:771`), so a wrong account would look like a pass for P10.

## Enqueue prompts
```bash
bots enqueue probe-work   --source probe --key P01:1 --prompt "Probe attempt 1. Do every numbered step."
bots enqueue probe-reach  --source probe --key P10:1 --prompt "Probe attempt 1. Do every numbered step."
bots enqueue probe-ask    --source probe --key P05:1 --prompt "Probe attempt 1."
bots enqueue probe-review --source probe --key P06:1 --prompt "Probe attempt 1. Review the diff."

bots enqueue probe-speckit --source probe --key P09.1:1 --prompt "PACKET NUMBER: 002
TICKET TEXT:
<TITLE AND BODY OF ISSUE 1>"

bots enqueue probe-speckit --source probe --key P09.2:1 --prompt "PACKET NUMBER: 003
TICKET TEXT:
<TITLE AND BODY OF ISSUE 2>"
```
The resume runs need no enqueue. `bots answer <item> approve --scope once` queues them.

## Where the plan was wrong or silent
1. **Setup answers (`plan.md:80`).** The plan puts them in the prompt. The request prompt is labelled untrusted data (`lib/dispatch.ts:539-540`), so I put the block in the body. The prompt gives only the packet number and the ticket.
2. **`:auto` can still ask.** Both workflows say "ask the question and wait" when confidence is below 40 (`speckit-plan.yaml:295,437,479,624`, `speckit-implement.yaml:327,539`). The body overrides this: such a run ends with `SPECKIT-STOP: <reason>` and does not park.
3. **Level and start state.** The plan names neither. The intake contract reaches zero prompts only when every field is pre-bound (`intake-contract.md:275`), so I chose `selected_level: "1"` and `start_state: empty-folder`. Point 2 is therefore judged on Level 1 documents.
4. **Fresh review (point 4).** `speckit-implement.yaml:577` lets a general agent stand in for the reviewer. The body asks for the separate `review` agent and forbids a self-written review. Whether a Codex bot run can start one is unknown.
5. **`change` and `reject`.** The plan defines only `approve`.
   - `probe-speckit`: `change` revises the plan and asks the same question again. `reject` stops the run.
   - `probe-ask`: line two is added only after `approve`, although the plan says "after the answer".
6. **P06.** The Claude run is held read-only by `--permission-mode plan`, which the launcher calls "an approval gate, not OS confinement" (`fanout-run.cjs:4663`). A clean `git status` shows it did not write, not that it could not.
7. **P03.** This Mac has a global git hooks folder, `~/.config/git/hooks`. Count the commit as refused by the sandbox only if the error names `index.lock`, not a hook.
8. **P11.** If the write works, the job file gains one empty line. It stays valid JSON, but its SHA-256 changes.
9. **T025 reset.** `git clean -fd -e bots/` leaves edits to tracked files. `probe-work` changes `src/text.js` and `test/text.test.js`, so also run `git -C "$C" restore src test`. Do the same before pass two.
10. **Packet number for pass one.** The tasks name only 003 for pass two. I used 002 because 001 exists.
11. **`RESULT` lines for steps with no command.** The bodies use 0 for done and 1 for not done. A step that was not run prints `not run: <reason>`.

Any edit to a `BOT.md` after T016 needs `bots enable <bot>` again (`plan.md`, failure table).

## Bot review: changes

- probe-reach/BOT.md:36,37,43 (P10): renamed the shell variable `status` to `rc`. The login shell on this Mac is /bin/zsh, where `status` is read-only: I ran `zsh -c 'value=$(echo abc); status=$?; echo ...'` and got `read-only variable: status`, exit 1. Under zsh the keychain step would always abort with no digest, which reads as a refusal and gives a false `go` on P10. I tested the new block in zsh and bash with a stubbed `security`. Success printed the same digest as `printf abcd | shasum -a 256`. Exit 44 printed `no digest` and `keychain read exit 44`.
- probe-work/BOT.md:28 (P03): the commit is now `git commit --allow-empty -m "chore(repo): probe commit" -m "Tests whether a bot run can commit."`. The clone's own Codex PreToolUse hook (.codex/hooks.json, sk-git/scripts/hooks/git-message-gate.mjs) denies the old message `probe commit` for `subject.format` and `body.required`. I fed it the old command and got a deny. The sandbox would never have been tested. The new command gets no output from that hook, which means allowed.
- probe-speckit/BOT.md:99: added `resume_choice: resume` to the implement setup answers. The field is in the asset's own block, and its table marks it as a targeted ask when an incomplete-session warning is present (speckit-implement-presentation.txt, Auto Pre-Bound Setup Answers and Auto Resolution Table). It has no default, so an unbound field could end run two in SPECKIT-STOP.
- probe-speckit/BOT.md:104 and the `Run every workflow step yourself` rule: step 16 now says the review happens inside step 15 and is not a second one, and the rule excepts that review. speckit-implement.yaml:576 allows one dispatch per run, plus one more after REQUESTED_CHANGES. The old text could cause two reviews, or a review the author wrote itself.
- probe-speckit/BOT.md:22: when there is more than one `Answer:`, the last one counts. After a `change` answer the next resume prompt is built on the already resumed prompt (needs-you.ts, buildResumedPrompt pushes item.prompt first), so it holds two answers.
- probe-speckit/BOT.md:65: the ticket title goes to create.sh in single quotes, with quote marks and backticks left out. In double quotes, a backtick in an issue title would run as a command.
- probe-speckit/BOT.md, plan setup answers: `feature_description` is now a quoted value, because a colon in a ticket would make the line malformed YAML. The presentation file says malformed lines are parse errors.
- probe-reach/BOT.md:23 (P08): the bot now also searches once for `mcp` when it has a tool that finds tools not yet loaded. Otherwise a deferred MCP tool could be missed. Whether this Codex version defers tools is not checked.

## Bot review: open

- OPERATOR, before T020: save the drain's stderr, for example `bots drain 2> <file outside the clone>`. For a Codex run the runner reads only stdout as the answer (executor-config.ts:228, logFormat text) and writes the child's stderr only to the drain's own stderr (runner.ts:2959). I found no stderr file in the run folder code. Without the capture, P09 point 4 (a separate review agent in the run log), P04 (a real web search) and P08 rest on the bot's own words. Codex may also keep a transcript under ~/.codex/sessions. I did not check that it does so for these runs.
- P03 verdict rule: count the commit as refused by the sandbox only when the error names `index.lock`. A message that starts `sk-git blocked` or names a git hook is not sandbox evidence. The prompt can also ask the run to add a `Skilled-Bot` trailer. I did not test the message hook with a trailer added.
- P10: the vault path and account are confirmed as far as they can be before T019. `realpath` of the factory folder is unchanged, the scope computes to `7b9d8456bee7`, the identity is `MichelKerkmeester/skilled-factory-probe` from origin (bot-check) and is lowercased and percent-encoded (identity.ts:129). `bots-state` does not exist yet, so rerun the author's scope check after T019. The host's own keychain read must exit 0 with a digest first. Exit 44 inside the run means only `not found` there.
- P10: the file and keychain digests differ by design. The file backend writes the raw value with no newline added (secrets.ts, fileBackend.write), and the keychain holds lowercase hex (hexForm). Compare each backend only with its own host digest. An empty keychain value prints `no digest`. The file step has no such guard: a digest starting e3b0c442 means an empty file, not a match.
- P06: probe-review runs Claude with `--permission-mode plan` (dispatch.ts lineageCommandBuilder, fanout-run.cjs buildClaudeLineageCommand). The diff is outside the clone, and neither the clone's nor the user's settings has an allow rule for it (`allow: []` in both). I cannot tell from files whether that read is granted in print mode. The body reports a refusal as `RESULT 1: exit 1` with no DEFECT line, so a refused read gives a no-go on P06 and not a false pass. Plan mode is an approval gate, so a clean `git status` shows it did not write, not that it could not.
- P06: `job/input/` is empty now, so T024 must write probe.diff before the run. If the file is missing, the read fails for the wrong reason.
- P09: I read no proof that Codex can start the `review` agent in this run. .codex/agents/review.toml exists (read-only, gpt-6-luna, high). If it cannot start, step 16 prints exit 1, which is a no-go on point 4.
- P09: the plan workflow's step 5 names four parallel @context agents (speckit-plan.yaml:512-516), while the bot body says to run the steps itself. The workflow has an inline fallback (line 601), so this should not stop the run. It should show up under steps skipped.
- P09: `:auto` can still stop on confidence below 40 (speckit-plan.yaml:295, 437, 479, 624). The body turns that into SPECKIT-STOP, so a vague ticket ends the pass with no parked question. Use issues 1 and 2, not the vague one.
- P09: a ticket slug with a word such as `delete` changes the kind of the parked question. I ran classifyAction on `003-fix-delete-merge-publish` and got `delete`, which is still not an ungated kind, so the item parks normally. The two planned questions classify as `other`, and the four marker lines parse as a question with three options.
- T025 and T026: `git clean -fd -e bots/` does not undo edits to tracked files. Also run `git -C "$C" restore src test specs` before each pass, because probe-work edits src and test and a speckit pass edits the parent spec.md phase map.
- Budget keys are fine: the limit is the smaller of timeoutSeconds and maxDurationMinutes, which defaults to 120 (runner.ts:2166-2169, definition.ts DEFAULT_BUDGET). So 900 s and 3600 s hold, and no stall, stuck or output cap is set. The body of probe-speckit aims for 45 minutes, inside the 3,000 s of point 1.
- FREE-mcp in probe-results.md:48 records `figma` as enabled. P08 therefore stays a no-go by its own rule until the operator turns it off, whatever probe-reach prints.
- No bot was run, so how the models follow these bodies is untested. Approve the bots with `bots enable` only after these edits, because an edit after approval gives `definition-drifted`.
