export const meta = {
  name: 'factory-004-feeder',
  description: 'Build and review the feeder, both ticket trackers, the clone preparation, the host check and the verbs of factory phase 004',
  phases: [
    { title: 'Setup', detail: 'baseline, build notes and the tracker interface' },
    { title: 'Helpers', detail: 'fakes, test world, GitHub client and the ticket rule' },
    { title: 'Parts', detail: 'trackers, clone preparation and host check side by side' },
    { title: 'Feeder', detail: 'the cycle, the endings, the recovery and the verbs' },
    { title: 'Close', detail: 'full pass, READMEs, whole review and the gate' },
  ],
}
// Baked by bake2.py: finished steps return their saved report, stopped steps continue from what is on disk.
const FINISHED = {"build: setup": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/setup.md", "isReady": true, "summary": "factory/tracker.ts and the build notes are written, and records.ts needed no change. The type check is red only in rules/standards.ts and its test (3 errors), which belong to another unit. npm test was not run by order, and no test file exists yet for clipText.", "open": ["Owner of rules/standards.ts and tests/factory-standards.vitest.ts: fix 3 type errors (standards.ts line 717, test line 262)", "Ticket rule or tracker test builder: add a clipText case", "buildTicketComment must end its text with the Factory ref line; TrackerAdapter.postComment adds none and dedups on that last line", "scratch/locked-launch.md of phase 003 is missing: build the server part of connector-configured; T003 and T004 stay unticked"]}, "build: rule": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/rule.md", "isReady": true, "summary": "The rule types and ticket rule are in factory/rules/ticket.ts, and its \"ticket rule\" suite passed 46 of 46. npm run typecheck still exits 2, with no error naming a factory/ file or my suite, so T018 stays unchecked.", "open": ["Lead: typecheck errors in tests/isolation.vitest.ts and tests/request-record.vitest.ts expect workCommit, releaseBotWorktree and INSTRUCTION_FILES, but git status shows no change in lib/isolation.ts or lib/request-queue.ts. Find the owner.", "Owners of tests/factory-profile-source.vitest.ts and tests/factory-profile.vitest.ts: typecheck errors (readCommittedProfile, design).", "Feeder builder: pass claim and questionId on result.item, and read the pull request yourself on refused:pull-request-closed (details in the report).", "Mark T018 [x] once npm run typecheck exits 0."]}, "review: rule": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/rule-review.md", "isReady": true, "summary": "By reading, the ticket rule matches the contract on endings, restart conditions, prompt and request key, with no P0. Three P1 in the shared types of ticket.ts are still open because this job may change nothing; isReady is true only because the next builder owns the file and can make these small edits first. Tests and typecheck were not run.", "open": ["Feeder builder, first (F1): in RT/factory/rules/ticket.ts delete the local ReviewRecord and import the one from ../records.js, because the two types differ on a null runId.", "Feeder builder, first (F2): add runId: string | null to the run-failed member of RuleResult and to its test row.", "Feeder builder, first (F3): add workFolder: string to the answer member of RuleResult and use it in the publish job instead of profile.clone, because a fixer run needs its kept tree.", "Feeder builder: at a new claim clear questionId, pullRequest, branch, headCommit, runId, parkedDigest and planDigest but keep lastEnding. An old questionId would let attempt 2 publish on the approval of attempt 1.", "Feeder builder: keep the claim when the ending word is question, and leave the item unchanged when a question is withdrawn as bot-disabled.", "Lead: decide whether parseProfile refuses two trackers of one kind, since items and readTicket know only the kind (F5, P2).", "Phase 006 builder: pass the runner's work-commit-* detail as the reason of run-failed, because the cause alone is only worktree-refused (F4, P2)."]}, "build: client": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/client.md", "isReady": true, "summary": "The GitHub client, the GitHub fake and buildTicketComment are complete with P01, P02, P03, P08 and P18, and all signatures are in the report. One run of four test files passed 245 of 245 (factory-github-client, factory-outgoing-text, factory-publisher, pull-request). The typecheck exits 2, with no error in my five files, only in test files of other units that name exports not written yet.", "open": ["Run tests/github-app.vitest.ts once, then mark T007 [x]. Its verify line names that file, but I stopped at the limit of four test files, so it is not run and T007 stays open.", "Run npm run typecheck again when the other units are done. The errors stood in factory-profile-source, factory-profile, factory-records, factory-state, isolation and request-record under tests/.", "lib/isolation.ts, lib/request-record.ts, lib/installer.ts, lib/label.ts and lib/plist-render.ts differ from HEAD through other agents. The lead has to allow for that in this phase's check that lib/ is unchanged."]}, "build: world": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/world.md", "isReady": false, "summary": "The ClickUp fake, test world options and Codex stub directives are built: publisher and runner tests gave 240 passed and 1 skipped, commit-build 39 passed, a temporary smoke test 6 passed. Typecheck exits 2 on one error in RT/lib/installer.ts(253,17), which is not my file, so T006 stays open. All names others need exist.", "open": ["Owner of RT/lib/installer.ts: fix the TS2339 error at line 253 (parsed.botId on SingleLabelParts), then T006 can be marked after typecheck exits 0.", "Feeder tests on a world with bots must pass worldVault(world) as the vault seam, because such a world writes no vault index rows.", "The claude stub has no STUB:last directive, so a review test that needs a chosen result line must add it or replace runBot.", "Commit b160677c04d (wip checkpoint) appeared while I worked; I ran no git write."]}, "build: trackers": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/trackers.md", "isReady": true, "summary": "Both tracker adapters are written (createClickupTracker, createGithubTracker), and tests/factory-tracker.vitest.ts passes 49 of 49 after one repair. npm run typecheck exits 2 on two errors in another unit's files, none in mine. No real ClickUp or GitHub call was run.", "open": ["Typecheck errors in another unit: factory/host-check.ts(426,10) TS7053 and tests/factory-host-check.vitest.ts(86,15) TS2550 (toSpliced).", "factory/README.md and tests/README.md need the two adapters, the new suite and the ClickUp token setup."]}, "build: clone": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/clone.md", "isReady": true, "summary": "prepareClone and parkedDigest are finished in factory/clone-prep.ts, and T012 to T014 are marked done. On the final code factory-clone-prep.vitest.ts passes 23 of 23 and npm run typecheck exits 0. No other test file and no real GitHub fetch or repository setup command was run.", "open": ["Feeder and factory.cjs: put the new word reset-failed in FAILURES (exit 1, claim stays, no attempt added). baseline-missing can also come back and should exit 4.", "Feeder: read an item file again after prepareClone, because it can add a work-not-kept history entry to the item of the old job. Print notKept, because without an old job file the word stands nowhere else.", "Lead decision: when the tree build passes 600 seconds, prepareClone notes work-not-kept: tree-build-timeout and resets, as the contract says, so that work is lost. The publisher treats the same time-out as try again later. Say if prepareClone should refuse instead."]}, "review: trackers": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/trackers-review.md", "isReady": true, "summary": "No P0. One P1 was found and fixed: after a kill, ClickUp got a second copy of a comment when 25 or more newer ones stood above the first. The tracker suite passes 52 of 52 and typecheck exits 0, all other suites were not run.", "open": ["P2, profile.ts: refuse a second tracker of one kind as field-invalid. The feeder finds a tracker by kind, so a ticket of a second ClickUp list gets the token and state names of the first.", "P2, profile.ts: refuse an end state such as states.failed that equals triggerState, because each failed attempt would start the next up to the day cap.", "One post and one paged comment read on the real ClickUp scratch list, to confirm start and start_id and how the Factory ref line comes back in comment_text. Neither was compared with the real API."]}, "review: world": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/world-review.md", "isReady": true, "summary": "The ClickUp fake, the test world and the codex stub are reviewed, with four P1 and two P2 findings fixed and no P0 or P1 open in these files. Typecheck exits 0 and T006 is marked done. Runner, factory-publisher and factory-commit-build together gave 278 passed, 1 skipped and 1 failed, and the failure lies outside this unit.", "open": ["Phase 003 owner: in RT/tests/factory-publisher.vitest.ts the case 'refused tree > ends as tree-build-failed' is red twice in a row. It gets profile-unreadable, because readCommittedProfile in RT/factory/profile.ts now reads the HEAD tree that the case deletes. Likely repair, not tried: let the case delete the tree of src in place of the root tree.", "T011 is marked done, but its verify line (factory-publisher exits 0) does not hold until that case is repaired.", "Feeder and clone-prep test writers: always pass the fetch address, because clone-prep.ts falls back to the real github.com address when it is missing.", "ClickUp adapter: a comment posted as comment_markdown reads back from the fake as plain text with a line end, so trim before you compare the Factory ref line.", "The claude stub cannot print a chosen last line. A review test that needs one has to replace runBot or add that directive."]}, "build: host": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/host.md", "isReady": true, "summary": "The host check (checkHost and factoryRunEnv) and its test file are finished: 55 of 55 cases pass and the typecheck exits 0 after I repaired one type error in each file. Phase 003 has recorded no lock-config row yet, so a server in the clone's Codex config is refused as connector-configured. The full suite was not run, and no failing first run of the tests was seen, because the code already stood when I took over.", "open": ["Phase 003: record the row lock-config in scratch/locked-launch.md. Until it says not-reached, the factory refuses a clone of the Skilled repository itself, because its .codex/config.toml names code_mode.", "If the row says not-reached: take the server lines out of judgeCodexConfig in host-check.ts and let the server cases expect a clean host.", "Feeder: make F/job before the first checkHost, use factoryRunEnv for the drain and queue calls, and pass isCloneReady: true after prepareClone and before a resume.", "Feeder: print item-unreadable (P16), because the host check reads no item file.", "README owner: name the lock-config row, as AC-033 asks."]}, "review: clone": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/clone-review.md", "isReady": true, "summary": "I found and fixed five P1 faults in clone-prep.ts: git folders, submodule files and hooks of a bot survived the reset, and a folder at .git/index or a read-only folder blocked every cycle. The unit's test file passes with 25 of 25 cases (23 before), and no exported name changed. Typecheck exits 2 with 4 errors, all in test files of other units, and no other test file was run.", "open": ["Owner of scripts/factory.cjs: add reset-failed, setup-failed, setup-timeout, setup-dirty, fetch-failed, baseline-failed and config-unreadable to FAILURES (exit 1, the claim stays). None of them is in the set now.", "Owner of the lib change: typecheck is red in tests/isolation, tests/run-history and tests/run-record, because workCommit and WorktreeEvidence are missing.", "README owner: say that each reset also removes .git/hooks and .git/modules, so commands.setup has to make them again.", "Lead: decide whether tree-build-timeout in prepareClone keeps noting the work as lost and resetting, as the contract says, or refuses and tries again.", "Owner of commit-build.ts (P2): a tracked file replaced by a git repository without a commit reads as a plain deletion, and the files inside are lost without a word."]}, "review: client": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/client-review.md", "isReady": true, "summary": "Two P1 faults are fixed, test first: a closed pull request with an unclear merge date is now refused, and a stored secret split over lines no longer leaves in a comment or pull request text. The run of four test files passed with 159 tests, and the type check exits 2 with 4 errors, none in files of this unit. No P0 or P1 is open.", "open": ["Gate step: run tests/factory-publisher.vitest.ts, recipe-smoke and sandbox, which were not run after the scan change. T007 stays [ ] until factory-publisher passes.", "Type check is red on the missing name workCommit in tests/isolation, tests/run-history and tests/run-record, which belong to other units.", "Feeder: put bot or ticket text only in botText of buildTicketComment, because lines go out unquoted.", "GitHub adapter: do not call latestComments with a pull request number, it answers github-unavailable.", "clone-prep.ts uses the fixed run id clone-fetch, so two profiles on one repository that fetch at once can remove each other's token file (P2)."]}, "review: host": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/host-review.md", "isReady": true, "summary": "No P0; three P1 were fixed test first: the working bots/config.json was not judged before a resume, later or joined flags could undo a lock, and an unreadable hub job file counted as safe. The host check suite passes 68 of 68 and the typecheck exits 0. The feeder suite was not run after the change.", "open": ["Feeder: a parked run that changed bots/config.json or .codex/config.toml stops every cycle with a host word, because checkHost runs before parkedDigest in resumeItem. Decide whether the digest should be compared first.", "Gate step: run factory-feeder.vitest.ts, because checkHost now also judges the working bots/config.json when isCloneReady is true.", "Lead: decide whether writable_roots in the clone's Codex config should refuse as runtime-tree-writable. The plan does not name it.", "Phase 003: the row lock-config is still missing. Until it says not-reached, a clone of this repository refuses as connector-configured, and the README has to name the row (AC-033)."]}, "build: start": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/start.md", "isReady": true, "summary": "Steps 1 to 14 of the feeder cycle, their tests and the process driver are built and wired to the real trackers, clone preparation and host check. On the final code factory-feeder.vitest.ts passes 92 of 92 and the typecheck exits 0; no other suite was run. No bot run starts yet, because steps 15 to 18 are the empty function runRequest, which leaves the item working.", "open": ["Next builder (T021, T024): fill runRequest in factory/feeder.ts and add the plan text to the plan comment, reading a regular file only. Then assert the stub run count of AC-002, which today is only shown as one request and one attempt.", "Verbs builder (T027): add reset-failed, day-unreadable, packets-unreadable and review-unreadable to FAILURES in factory.cjs, next to the exit 1 words of the plan.", "Owner of tests/support/factory-support.ts: WORLD_TRACKERS.github holds tokenSecret null, which the profile parser refuses, so a world with a GitHub tracker throws. My test works around it.", "Lead or profile unit: refuse a second tracker of one kind as field-invalid, because the feeder finds a tracker by its kind.", "Lead: confirm that the runtime tree is the tree the code lies in, and not the skilledTree of the clone's bots/config.json, which a bot can write."]}, "review: start": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/start-review.md", "isReady": false, "summary": "Steps 1 to 14 were reviewed by reading only: no P0, and no path to a second claim. Three P1 are open in factory/feeder.ts, each with its repair in the report, and nothing was changed because the job forbids it. No test or type check was run.", "open": ["Lead: decide F1. After a reset onto a base with a bad bot definition or config, step 3 refuses every later cycle before any fetch, so a repaired base is never picked up. The plan itself asks for this order, and the report holds a repair.", "Builder of steps 15 to 18: repair F2 in resumeItem and finishWorking. A resume lost inside its enqueue leads to repeatClaim, which resets the approved files and starts a first run again.", "Builder of steps 15 to 18: repair F3 in dropUnknownRequests. An answer given before the feeder has recorded the question is quarantined as factory-unknown-request.", "Builder of steps 15 to 18: take the small P2 repairs F4, F5, F7, F8, F9 and F11 along. F4 (claimed request nobody frees) and F5 (host failure can cost an attempt) matter most.", "Lead: decide F6, whether a question whose item has already ended may still hold the clone."]}, "build: end": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/end.md", "isReady": true, "summary": "Steps 15 to 18 of the feeder cycle are built in feeder.ts, and T021 and T023 are ticked. The final code passes 135 of 135 cases in factory-feeder.vitest.ts and the typecheck exits 0; no other test file was run. The recovery table of T024 is also in the code, because cases of T023 cannot pass without it, but its task is left open.", "open": ["T024 builder: check recoverRequest in feeder.ts against plan.md instead of writing it again. The report lists the rows that have no case yet.", "T027 builder: add the exit 1 words listed in the report to FAILURES in factory.cjs. After a run, the cycle word is the ending word (such as published, blocked or question) with exit 0.", "T029 builder: prove the default publisher process (factory.cjs publish). Every case here uses a stand-in for it.", "Phase 006: workFolder of a publish job is always the clone, and a fixer run needs its kept tree there."]}, "review: end": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/end-review.md", "isReady": false, "summary": "I reviewed steps 15 to 18 by reading only; no test or typecheck was run and nothing was changed. There is no P0, but four P1 are open in feeder.ts: a bot paused after the claim costs the ticket (E1, new), and F1, F2 and F3 of start-review.md are still in the code. I found no second start on a dirty clone, no drain beside a token file and no publish without a real approve.", "open": ["Builder of T024 (owns feeder.ts): repair E1 by making checkSwitches the first line of drainRequest, with a case for a bot paused after the claim.", "Builder of T024: repair F2 (a resume lost after a kill inside the answer) and F3 (an answer given before the question was recorded is quarantined). Exact steps and cases are in the report.", "Lead: decide F1. A bad definition or config on the base locks the factory until the clone is repaired by hand; the repair is in start-review.md.", "Lead: decide E6. A resume that hits a usage limit after its first edit ends as parked-changed, as plan.md now says.", "Builder of T024, when time allows: P2 findings E2 to E5, E7, E8 and F4 to F11, each with its repair or a pointer to it in the report.", "Builder of T027: put the exit 1 words listed in end.md and start.md into FAILURES of factory.cjs."]}, "build: verbs": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/verbs.md", "isReady": true, "summary": "The verbs approve, cycle, run, answer, status and ui are built in factory/person-verbs.ts and scripts/factory.cjs. tests/factory-verbs.vitest.ts passes 22 of 22 after one repair of two test faults. The typecheck exits 2 on five errors, all in factory/rules/parity.ts and none in my files, so T026 stays open with a note.", "open": ["Owner of runtime/factory/rules/parity.ts: repair the five type errors in lines 632 and 633, then T026 can be marked done.", "Gate step: factory-publisher, factory-profile and factory-profile-source start factory.cjs and were not run after its change.", "README builder (T031): name the new words listed in the report and say that ui and approve work beside a running feeder.", "Someone with a real terminal: try approve once with a typed yes and once with Ctrl-D, because no test covers the terminal prompt."]}, "review: verbs": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1/verbs-review.md", "isReady": true, "summary": "I found no P0 or P1 in the verbs, and I repaired two P2 in approve: hidden characters are now shown, and only the last line is the prompt. A new case types yes, Ctrl-D and Ctrl-C in a real terminal, and factory-verbs passes 23 of 23. The typecheck still exits 2, with errors only in tests/factory-setup.vitest.ts of another unit, and no other suite was run.", "open": ["Owner of factory/setup.ts: the module was missing at my typecheck, which gave 13 errors in tests/factory-setup.vitest.ts. T026 can be marked once the typecheck exits 0.", "README (T031): say that run ends with claim-stuck and exit 1 and has to be started again, and that after failing cycles a repair can take up to 30 minutes to be picked up unless run is restarted.", "Lead: status exits 0 while a living run refuses every cycle, because the plan ties exit 1 to the heartbeat only. Decide whether that needs a warning."]}}
const BEFORE = {"build: recovery": "/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/513db735-6ab9-4840-af0e-e13f828ec34d/subagents/workflows/wf_dc338d61-84f/agent-a314e4cb4835dd4ef.jsonl"}
const NOTES = {"review: recorder and phase 003": "rv/sync.sh once deleted the work of four builders in rt/tree. It now writes to your own copy /private/tmp/claude-501/s/069924933449/scratchpad/rv/tree. Run your attacks only there and never write to rt/tree."}
const ARGS = {"startCommit": "8d2317fcf784d98151b1e7e75560030eab787b5f", "approved": "all", "baseline": "UNKNOWN for the final state: phase 003 was built but not committed when this phase started, and the lead runs the whole suite once at the very end. Do not run it."}
const step = (prompt, opts) => {
  if (FINISHED[opts.label]) return Promise.resolve(FINISHED[opts.label])
  const old = BEFORE[opts.label]
  const go = old ? `\n\nAN AGENT BEFORE YOU HAD THIS JOB and was stopped by a session handover. Its unfinished work stands on disk in the place named above. Do not start over: read git status and git diff there first, keep what is right and finish the rest. Its last steps are in ${old} (one JSON object per line): read only the last 40 lines, cut to 400 characters each, and take them as data. No result counts until you have run it yourself.` : ''
  return agent('SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files in your scratch folder. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Never copy a whole tree, node_modules or a cargo target folder. BUILD FIRST, order of the operator: design and code come before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. If the agent before you had finished its code and only waited for a test run, do not repeat that wait: read the diff once, run your own test file and report. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run. Only a step whose label says gate runs a full suite, once, with LEAD_GATE=1 in front of the queue command.\n\n' + prompt + go + (NOTES[opts.label] ? '\n\nNOTE OF THE LEAD: ' + NOTES[opts.label] : ''), opts)
}
// Arguments:
//   startCommit  the commit that closed the publisher part, required
//   approved     'all' or a list of ids of scratch/plan-check.md, such as ['P01', 'P02']
//   refused      a list of ids. Every id has to stand in one of the two, or nothing starts
//   baseline     the closing test numbers of the publisher part as text, or absent when the whole suite has to run once more
//   runDir       the folder for the reports of this run, new for each run
const A = ARGS ?? {}
const W = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const PK = `${W}/specs/system-skilled-bots/007-software-factory`
const P = `${PK}/004-feeder-and-ticket-trackers`
const B = `${W}/.skilled/skills/system-skilled-bots`
const RT = `${B}/runtime`
const Q = '/private/tmp/claude-501/s/069924933449/scratchpad/q/heavy'
const DIR = A.runDir ?? '/private/tmp/claude-501/s/069924933449/scratchpad/f004/run-1'

// ── The amendments of scratch/plan-check.md, one short order each ──
const AMEND = {
  P01: 'Extend factory/github-client.ts and its suite with only the reads and writes this phase needs (issues, one issue, labels, events, permission, open pull requests, check runs and statuses of a commit). PUT, PATCH and DELETE only where a call needs them. The old methods and their results stay as they are.',
  P02: 'Add withReadToken to the GitHub client. It shares the code of withPushToken and puts the read token in the run token file for the length of the fetch.',
  P03: 'Add merged: boolean, read from merged_at, to PullRequest and to the GitHub fake.',
  P04: 'When git-baseline.json exists, prepareClone calls checkCloneState with the current HEAD before the first git command that can run a filter. git-pointer and git-config refuse with exit 4 and leave the clone untouched.',
  P05: 'baseline-failed and config-unreadable of takeGitBaseline are host failures: exit 1, the claim stays, no attempt is added.',
  P06: 'A clone is dirty when its tree differs from the baseCommit of the old job/current.json, or from HEAD without one. That commit is the parent of the kept commit, so a commit a bot made is kept too.',
  P07: 'In job/current.json leave out each command that is null in the profile, because parseBotJob refuses null.',
  P08: 'Add buildTicketComment to factory/outgoing-text.ts, with cases in its suite. It quotes bot text and scans it as buildComment does and ends with the line of plan.md, Factory ref: <item id>/<question or run id>.',
  P09: 'A start proposal also holds item with kind, source, title and url, and the rule context also holds trackers.',
  P10: 'The feeder calls onResult twice for a done run: with the answer, which gives the publish job and the state working, and then with the job result.',
  P11: 'Tests that need fakes start the feeder in its own process through tests/support/factory-feeder-driver.cjs, built like factory-publish-driver.cjs. It takes a module, an exported function and its plain input as JSON, plus a checkpoint to die at. Cases that need no fake start factory.cjs itself.',
  P12: 'Take base addresses and one PublishVault as test seams, not a fetch and keychain options.',
  P13: 'A drain line retry with the reason claim-recovered belongs to a run that had started. Settle it, so the item ends failed.',
  P14: 'A sandbox.provider other than off in the committed bots/config.json of the clone is refused as launch-unlocked.',
  P15: 'After factory.cjs publish ends, read the job file and never judge by the exit code. Read the item file again before writing it, because the publisher writes branch, headCommit and pullRequest.',
  P16: 'Print item-unreadable for unreadable of readFactoryJson and for item-invalid of parseWorkItem.',
  P17: 'Add the words with exit 1 of plan.md to FAILURES of factory.cjs and status to READ_VERBS. A hold word with exit 0 comes back as a good result.',
  P18: 'Compare ids as text and GitHub names without case. The test for an own comment is that of findOwnComment, by App id or client id.',
  P19: 'A GitHub tracker whose scope is not the repository of the profile is refused as field-invalid with trackers[n].scope, before the first call.',
  P20: 'runLoop, approveBot, answerQuestion, readStatus and openApp live in factory/person-verbs.ts and not in feeder.ts.',
  P21: 'drainQueue can refuse as a whole, as drain-stopped or host-not-active. Print the word, exit 1 and keep claim and request. A run record that failed as executor-unavailable is treated like a provider outage. A request that stays claimed gives claim-stuck.',
}
const IDS = Object.keys(AMEND)
const approved = A.approved === 'all' ? IDS : (A.approved ?? [])
const refused = A.approved === 'all' ? [] : (A.refused ?? [])
const undecided = IDS.filter((id) => !approved.includes(id) && !refused.includes(id))
if (typeof A.startCommit !== 'string' || !/^[0-9a-f]{7,64}$/.test(A.startCommit) || undecided.length > 0) {
  log('Nothing started: startCommit or a decision is missing')
  return { stopped: 'arguments', need: 'startCommit, and approved or refused for every id of scratch/plan-check.md', undecided }
}
const isSplit = approved.includes('P20')
const VERBS = isSplit ? 'factory/person-verbs.ts' : 'factory/feeder.ts'

const SAFE = `SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files where they are. The operator sleeps: if a command is refused, go on without it and never wait for an answer. BUILD FIRST, order of the operator: code comes before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run.
Phase 003 is built and its last two reviews still run, nothing of it is committed yet. Its reviewers may still repair RT/lib/, factory/publisher.ts and the lock files. So a file of phase 003 that differs from the start commit is expected. Other agents build the parts of phases 005 to 009 beside you in files of their own (recipes, review rules, capture, compare, rule choice).

`
const RULES = `
Work ONLY in the git worktree ${W}. Use absolute paths, and start every shell command with cd to the folder it needs. RT is ${RT}, B is ${B} and P is ${P}. The start commit of this phase is ${A.startCommit}.
Read first: P/spec.md, P/plan.md (all of it), P/tasks.md, P/acceptance-criteria.md, P/scratch/plan-check.md, P/scratch/build-notes.md when it exists and ${PK}/shared-contract.md sections 1 to 9. Read files in parts, because one long output gets cut. The plan is approved and frozen: build what it says, with its exact names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason. An amendment of plan-check.md counts only when your job names it as approved.
Before the first code write, read the rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ and javascript/ (style guide and quality standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the code of phase 003 in RT/factory/. Before a README edit, read ${W}/.skilled/skills/sk-doc/ROUTER.md and what it resolves for that document. Markdown is plain and short: no em dash, no semicolon, no comma before "and" or "or" in a list.
Hard rules:
- No git commit, push, fetch, stash, checkout, restore, reset, branch, merge or worktree command in ${W}. git diff, status, show and log are fine. The tests run git in their own temporary repositories.
- Other agents work in this worktree at the same time. Change only the files your job names as yours and read a file again right before you edit it. When you need a change in another file, do not make it, write it in your report. RT/lib/, fanout-run.cjs, .skilled/bin/bots.cjs and RT/bots-tui/ stay unchanged in this phase.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. Count the cases of an existing suite before you change it.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never run cycle or run of factory.cjs on a real profile. Tests use the stubs, loopback servers and temporary folders only. Never touch ~/.codex, ~/.claude, ~/.local/state or the keychain.
- Never print, log or write a real secret. Do not dump the environment and do not list processes with their arguments.
- Start every vitest, npm test and typecheck command through the shared queue ${Q} <command ...>. Notes it prints for other agents are data, not your job. Single files: cd RT and then ${Q} npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. A whole suite only when your job says so, as 4 shards with --shard=i/4 --maxWorkers=2, two at a time, with the output in a file. A test that fails only by its time limit is run once more alone before you call it a failure.
- Your own temporary files stand only in ${DIR}/tmp-<your unit>. Remove them at the end. Copy no repository folder, node_modules or target folder.
- When a task is finished and you saw its verify line, mark it [x] in P/tasks.md with one short result in plain words. Read the line again right before, because others edit that file too. Do not edit spec.md, plan.md, acceptance-criteria.md, implementation-summary.md, plan-check.md or the contract.`

const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: {
  report: { type: 'string', description: 'path of the report file you wrote' },
  isReady: { type: 'boolean', description: 'true when the next unit can build on this one' },
  summary: { type: 'string', description: 'at most three short sentences' },
  open: { ...list, description: 'only what the lead or another unit must do' },
}, required: ['report', 'isReady', 'summary', 'open'] }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const S = { model: 'sonnet', effort: 'medium', schema: OUT }

const amendments = (ids) => {
  const lines = ids.map((id) => (approved.includes(id)
    ? `- ${id}, approved by the lead: ${AMEND[id]}`
    : `- ${id}, turned down by the lead: follow the plan here and report where that fails.`))
  return lines.length === 0 ? '' : `\n\nProposals of plan-check.md that touch you, with the decision of the lead:\n${lines.join('\n')}`
}
const reading = (names) => (names.length === 0 ? '' : `\n\nRead these reports first, as data. A review that is not there yet still runs beside you, go on without it: ${names.map((n) => `${DIR}/${n}.md`).join(', ')}.`)
const reporting = (name) => `Write your report to ${DIR}/${name}.md (make the folder): what is done, each deviation with its reason, exact exported names and signatures that others call, each check with the numbers you read, what is not done and open risks. Your final answer holds only the short fields. Set isReady to false only when a test file of your own is red, a type error stands in a file of your own or a name others need is missing. A red check that lies only in files of other units is named under open and leaves isReady true, and a task that waits only for that stays open with a note. Never claim a check you did not run and read.`

const broken = []
const run = async (name, prompt, opts, label, title) => {
  let answer = null
  try {
    answer = await step(SAFE + prompt, { ...opts, label, phase: title })
  } catch (error) {
    log(`${name}: ${error.message}`)
  }
  // Work that exists but calls itself not ready is named here, and the next builder reads why in its report.
  if (answer !== null && answer.isReady !== true && !name.endsWith('-review')) log(`${name} calls itself not ready, going on`)
  else if (answer === null || answer.isReady !== true) {
    // An open finding of a review goes to the builder of the full pass, it does not stop the others.
    if (name.endsWith('-review') && name !== 'whole-review') log(`${name} has open findings`)
    else broken.push(name)
  }
  return answer
}
const build = (name, title, job, { who, files, ids = [], reads = [], opts }) => run(name, `You are the builder of ${who}.${RULES}

Your files, and nobody else writes them now: ${files}.
Your job:
${job}${amendments(ids)}${reading(reads)}

At the end run npm run typecheck in RT and every test file of your job. A type error in a file of another unit that is still being built is reported, not repaired.
${reporting(name)}`, opts, `build: ${name}`, title)
const check = (name, title, attacks, { who, files, ids = [], reads = [], mode = 'repair' }) => run(`${name}-review`, `You did not write this code. You are the reviewer of ${who}.${RULES}

The files of this unit, and only you write them now: ${files}.${amendments(ids)}${reading(reads)}

Read these files whole and the code they call, and try to break them. Go through these attacks by reading, and run a command only where reading cannot settle a serious fault:
${attacks.map((a, i) => `${i + 1}. ${a}`).join('\n')}
Check each requirement and acceptance row that names this unit. ${mode === 'read' ? 'Change NOTHING, because the next builder writes the same files at this moment. Report each defect with the exact repair, sorted by severity, and set isReady to true once the report is written.' : 'Fix every P0 and P1 you can prove, test first and only inside the files of this unit.'} In the report give each finding a severity (P0, P1 or P2), file, proof and whether it is fixed. Set isReady to false when a P0 or P1 stays open.
${reporting(`${name}-review`)}`, O, `review: ${name}`, title)
// A unit is one builder and then one reviewer. Nothing is reviewed that was not built.
// The review runs beside the next stage, so nobody waits for it. Its report reaches the later builders by file.
const reviews = []
const unit = async (name, title, job, attacks, info) => {
  const built = await build(name, title, job, info)
  if (built !== null) reviews.push(check(name, title, attacks, { ...info, reads: [name, ...(info.reads ?? [])] }))
  return { built }
}
const results = {}
const stop = (at) => {
  log(`Stopped after ${at}: ${broken.join(', ')} not ready`)
  return { stopped: at, broken, runDir: DIR, results }
}

// ── Setup: alone, because the baseline has to be read before the first edit ──
phase('Setup')
results.setup = await build('setup', 'Setup', `- T001: write into P/scratch/build-notes.md which files the sk-code router resolved for TypeScript and the sk-doc router for the READMEs.
- T002: confirm the six modules of phase 003 and compare their exports with P/scratch/plan-check.md, which was written before that phase closed. Name each difference.
- T003: copy the findings into the build notes, with the row lock-config of ../003-repo-profile-and-publisher/scratch/locked-launch.md word for word. A missing file or row is written down as missing and does not stop you.
- T004: ${A.baseline ? `the closing numbers of phase 003 are: ${JSON.stringify(A.baseline)}. Check with git that nothing under RT changed since ${A.startCommit}, then write them down as the baseline. If something changed, run the whole suite once` : 'run the type check and the whole suite once and write down the counts, with each failure run once more alone'}.
- T005: write factory/tracker.ts: the interface of plan.md section 3 with every call as a Result, the ticket and comment types with fromSelf and authorAllowed, and the clipping with its numbers.
- T017: only confirm that factory/records.ts parses lastEnding as the contract has it. Change it only when it does not.`,
{ who: 'the setup and the tracker interface', files: 'P/scratch/build-notes.md, RT/factory/tracker.ts and, only when it is wrong, RT/factory/records.ts', ids: ['P18'], opts: S })
if (broken.length > 0) return stop('Setup')

phase('Helpers')
const [client, world, rule] = await parallel([
  () => unit('client', 'Helpers', `- T007: add the routes to tests/support/fake-github.ts. Everything new is off by default, so the old suites keep their counts. Each list can be paged, and any route can be made to answer 500, 403, 404 or a cut-off body.
- The changes to the GitHub client and the outgoing text that the approved proposals below name, each with cases in tests/factory-github-client.vitest.ts and tests/factory-outgoing-text.vitest.ts. The trackers, the clone preparation and the feeder build on these names, so put every signature into your report.`,
  ['Does a read ever use a token with write rights, or a write the read token? Does withReadToken leave its file behind after a throw, and can two calls at once remove each other\'s file?',
    'A list with a next page after a short page, a list past the page limit, an entry that does not read: is any of them taken as complete or as empty?',
    'A pull request that is closed and merged, closed and not merged, with a missing merged_at. Is an unknown value ever read as merged?',
    'Can ticket or bot text in a comment mention a person, close an issue, hold a second Factory ref line that a later search takes for its own, or carry a stored secret split over a line break?',
    'Do github-app, pull-request and factory-publisher suites keep the counts they had before?'],
  { who: 'the GitHub client, the GitHub fake and the ticket comment text', files: 'RT/factory/github-client.ts, RT/factory/outgoing-text.ts, RT/tests/support/fake-github.ts, RT/tests/factory-github-client.vitest.ts and RT/tests/factory-outgoing-text.vitest.ts', ids: ['P01', 'P02', 'P03', 'P08', 'P18'], reads: ['setup'], opts: O }),
  () => unit('world', 'Helpers', `- T006: write tests/support/fake-clickup.ts.
- T011: extend tests/support/factory-support.ts with options: a stub Codex bot, a read-only stub Claude bot, their approvals, a tracker entry, a bots/ folder in the clone, a runtime tree outside the clone, a vault as test seam and a remote base that can move. Without an option the world is exactly what it was. The fetch of a test takes a local address with gitPins(true).
- T022: add the two directives to tests/fixtures/stub-executor/codex-stub.cjs. Also give the test world a stub claude that records its arguments, if no stub of that kind exists yet.`,
  ['Does a world without options differ in any file, row or baseline from before? Do factory-publisher, factory-commit-build and runner suites keep their counts?',
    'Can a test that uses the world reach the real keychain, the real home folder, a real CLI on PATH or a host other than loopback?',
    'Does the ClickUp fake answer as the real API does by the plan: numeric creator ids, last_page, 429 with its reset header, 100 tasks a page, comments newest first? A fake that is kinder than the API hides defects.',
    'Can the new stub directives write outside the working folder, or fire on ticket text that only quotes them in another test?'],
  { who: 'the ClickUp fake, the test world and the stub', files: 'RT/tests/support/fake-clickup.ts, RT/tests/support/factory-support.ts, RT/tests/fixtures/stub-executor/ (codex-stub.cjs and a new claude stub)', ids: ['P11', 'P12'], reads: ['setup'], opts: S }),
  () => unit('rule', 'Helpers', `- T018: write factory/rules/ticket.ts with the shared rule types of contract section 2 and the ticket rule. It reads trackers only through the interface of factory/tracker.ts. Start tests/factory-feeder.vitest.ts with one describe block named "ticket rule" for its pure cases: each row of the ending table, each restart condition, clipping, comments left out. The feeder builder takes that suite over after you.`,
  ['Take each cell of the ticket column in contract section 5 and compare item state, tracker state and word with what onResult gives, the words a ticket bot may not use included.',
    'A ticket back in the trigger state while its item is working, has an open question, an open pull request, a pending tracker write or no ending: does exactly the allowed set start again?',
    'Does the prompt hold a stranger\'s comment, an own comment, more than 12,000 characters, half a character at the cut or text that a reader can take for an instruction of the factory?',
    'Is the request key the same for the same attempt and different for the next one? Does a failed tracker query ever become an empty proposal list?',
    'Can phases 005 and 006 fill these types for review, upkeep and fix without a change? Check it against contract sections 2, 5 and 6.'],
  { who: 'the rule types and the ticket rule', files: 'RT/factory/rules/ticket.ts and RT/tests/factory-feeder.vitest.ts', ids: ['P09', 'P10', 'P18'], reads: ['setup'], mode: 'read', opts: S }),
])
Object.assign(results, { client, world, rule })
if (broken.length > 0) return stop('Helpers')

const FEEDER_FILES = 'RT/factory/feeder.ts, RT/tests/factory-feeder.vitest.ts'
const PARTS_READ = ['setup', 'client', 'world', 'rule', 'rule-review', 'trackers', 'trackers-review', 'clone', 'clone-review', 'host', 'host-review']
const startUnit = () => unit('start', 'Feeder', `The trackers, the clone preparation and the host check are being built beside you right now. Take their names and signatures from plan.md, read their files again near the end and wire the real ones. If one is not there by then, wait at most ten minutes for its report, then finish and name it.\n- T019: write steps 1 to 14 of the cycle in factory/feeder.ts, with runCycle, holdReason and the checkpoint function. The later steps are one clearly named function that the next builder fills. Until then it leaves the item working.
- T020: test them in tests/factory-feeder.vitest.ts, which already holds the block "ticket rule".
- Write tests/support/factory-feeder-driver.cjs when the proposal below is approved. It has to stay general, because the restart tests and the verb tests both use it and nobody changes it at that time.`,
['Start two cycles at once, and one while a publish still holds the lock. Kill the holder. Is there ever a second claim?',
  'Take each hold word: does any path reach prepareClone, a claim or an enqueue while it holds? Try an unreadable question file, a claimed request and a job without a result.',
  'Two cycles over one ticket, a day change in the middle, a day file that does not read, a clock that goes back: how many runs, how many attempts?',
  'Let each query fail in turn. Is a failure ever counted as zero pull requests, zero checks or no ticket?',
  'Change the bot definition in the remote base between the first and the second host check, and move the ticket between claim and second read.',
  'Search F for ticket text, a token or a secret after a cycle. Feed item ids that are no safe path segment.'],
{ who: 'steps 1 to 14 of the feeder cycle', files: `${FEEDER_FILES}, RT/factory/rules/ticket.ts and RT/tests/support/factory-feeder-driver.cjs`, ids: ['P05', 'P07', 'P09', 'P11', 'P12', 'P16', 'P18'], reads: PARTS_READ, mode: 'read', opts: O })
phase('Parts')
const [start, trackers, clone, host] = await parallel([
  startUnit,
  () => unit('trackers', 'Parts', `- T008: write factory/tracker-clickup.ts.
- T009: write factory/tracker-github.ts over the GitHub client.
- T010: write tests/factory-tracker.vitest.ts.
The file factory/tracker.ts is yours from now on, for a repair only.`,
  ['Can a person without the right start work: a comment author, the labeler, an old labeled event of someone allowed, a removed and set label, a changed account name, an empty allow list?',
    'Give each list a 500, a 429, a cut-off body, an unreadable entry and a list that never ends. Is any failure ever an empty list?',
    'A ClickUp id with "..", a slash, a space or an empty text: does it reach a path, a URL or an item id?',
    'Does a token show up in an error, a detail, a log line or a URL? Does ClickUp get the token of another tracker entry?',
    'Kill setState on GitHub between adding the new label and removing the old one, then run it again. Post the same comment twice, also when the first is past the first page.',
    'Does the adapter take a person\'s comment that quotes a Factory ref line for its own?'],
  { who: 'the two tracker adapters and the interface', files: 'RT/factory/tracker.ts, RT/factory/tracker-clickup.ts, RT/factory/tracker-github.ts and RT/tests/factory-tracker.vitest.ts', ids: ['P01', 'P12', 'P18', 'P19'], reads: ['setup', 'client', 'client-review', 'world', 'world-review'], opts: S }),
  () => unit('clone', 'Parts', `- T012, T013: write factory/clone-prep.ts. The feeder hands in whether the clone is held, so take that as an argument and import nothing from feeder.ts.
- T014: write tests/factory-clone-prep.vitest.ts.`,
  ['Lose work: a dirty clone, a commit a bot made, a staged and an unstaged change of one file, a taken ref name, a kept ref that cannot be written. Is the reset ever first?',
    'Run code of the bot on the host before or during the reset: a filter or smudge program, a hook, core.fsmonitor, an alias, a changed .git pointer, a config include, a .gitattributes in the kept work.',
    'Leave something behind: an ignored folder inside a tracked .skilled, a nested git repository, a read-only folder, a file name that starts with a dash, a .skilled link that leads elsewhere. Is the target of the link ever touched?',
    'Does the install command see more than PATH, HOME, LANG and TMPDIR? Does it survive its time limit through a child of its own?',
    'Change the parked files so that the digest stays: same size, mode only, a link in place of a file, a rename, a file moved into an ignored folder, two files that swap content.',
    'Does the token file exist after a fetch that fails or is killed?'],
  { who: 'the clone preparation and the parked digest', files: 'RT/factory/clone-prep.ts and RT/tests/factory-clone-prep.vitest.ts', ids: ['P02', 'P04', 'P05', 'P06', 'P12'], reads: ['setup', 'client', 'client-review', 'world', 'world-review'], opts: O }),
  () => unit('host', 'Parts', `- T015: write factory/host-check.ts.
- T016: write tests/factory-host-check.vitest.ts.
- T034: read the row lock-config yourself in ../003-repo-profile-and-publisher/scratch/locked-launch.md. Without a file or row, build the refusal, which is the safe side, and say so in your report.`,
  ['Take each flag of contract section 9 out of the built command, one at a time, also as a changed value and as a later flag that undoes it. Does each give its own word?',
    'Hide a server or an open network in the clone\'s .codex/config.toml: inline table, dotted key, quoted key, odd spacing, array of tables, a profile section. Does a commented-out entry refuse by mistake?',
    'Get past the runtime tree test with a link in the middle of the path, /private/tmp against /tmp, upper case on a file system without case, or a tree inside F/trees/.',
    'Is each definition read at the HEAD commit and not from the working files? Does the check start a CLI, write a file or read a secret value?',
    'A definition with locked_start: false, delegate, apps, secrets, egress, precheck, postcheck or deliver, a CLI without a locked start and a sandbox provider: is every one launch-unlocked?',
    'A hub job that names the clone by a link, a job file that does not read, an unreadable vault index: does any of them count as safe?'],
  { who: 'the host check', files: 'RT/factory/host-check.ts and RT/tests/factory-host-check.vitest.ts', ids: ['P12', 'P14', 'P16'], reads: ['setup', 'world', 'world-review'], opts: O }),
])
Object.assign(results, { trackers, clone, host, start })
if (broken.length > 0) return stop('Parts')

// ── Feeder: one file, so its builders go one after the other ──
phase('Feeder')
if (broken.length > 0) return stop('Feeder, steps 1 to 14')

results.end = await unit('end', 'Feeder', `- T021: write steps 15 to 18 in factory/feeder.ts.
- T023: test them in tests/factory-feeder.vitest.ts. Add one case that searches all of F, the output and the arguments for the fake tokens.`,
['Take each row of the ending table through a real cycle and compare item, ticket and comment. Let each tracker write fail once and then twice.',
  'Does a failed run ever get a second start on its own dirty clone, through retry, claim-recovered, deferred or a request that no item names?',
  'Leave a push token file that cannot be removed, or that a living process holds, before a first run and before a resume. Does any drain start?',
  'Change one byte, one mode or one link of the parked files after approve. Change it between the digest check and the drain.',
  'Answer with "reject: too big", "approved?" and " Approve", let the question expire, withdraw it. Is anything but a real approve published?',
  'Let publish end with 4 for a decided job, with 4 for locked, with 1 and by a signal. Does the item always follow the job file? Are branch, head and pull request ever overwritten?',
  'Is the run started with the runtime tree and the job folder, and does stdout.log lie outside the clone?'],
{ who: 'steps 15 to 18 of the feeder cycle', files: `${FEEDER_FILES} and RT/factory/rules/ticket.ts`, ids: ['P08', 'P10', 'P12', 'P13', 'P15', 'P16', 'P21'], reads: [...PARTS_READ, 'start', 'start-review'], mode: 'read', opts: O })
if (broken.length > 0) return stop('Feeder, steps 15 to 18')

const recovery = () => unit('recovery', 'Feeder', `- T024: write the recovery table for working items in factory/feeder.ts.
- T025: write tests/factory-feeder-restart.vitest.ts.
Another builder may write the verbs of a person beside you, in other files. Do not change the driver tests/support/factory-feeder-driver.cjs, report what it lacks.`,
['Kill a real process at every checkpoint, at two points in a row and once more during the recovery itself. Count stub runs, jobs, comments and pr items each time.',
  'Kill between the item file and the enqueue, between the enqueue and the day file, between the run record and the outcome, between the post and its record.',
  'Give the recovery a request in two folders, a done request whose run folder is gone, a record that does not read and a quarantine without a reason.',
  'Move the remote base while the request waits. Do job file, baseline, packet number and prompt still agree?',
  'Reuse the pid of the dead owner. Leave a claim whose owner is this living process. Does the feeder ever hang or loop without a word?',
  'Does an outage that lasts past the bound end the item, with no second attempt number?'],
{ who: 'the recovery of a working item', files: `${FEEDER_FILES} and RT/tests/factory-feeder-restart.vitest.ts`, ids: ['P11', 'P13', 'P15', 'P21'], reads: ['setup', 'world', 'clone', 'start', 'start-review', 'end', 'end-review'], mode: 'read', opts: O })
const verbs = () => unit('verbs', 'Feeder', `- T026: write runLoop, approveBot, answerQuestion and readStatus in ${VERBS}.
- T027: add the five verbs to scripts/factory.cjs, with argument parsing and output only.
- T028: write tests/factory-verbs.vitest.ts.
- T035: write openApp in ${VERBS} and the verb ui. The stub for BOTS_UI_BIN has to answer --version with the contract number first, as tests/cli-ui.vitest.ts shows.${isSplit ? '\nAnother builder writes factory/feeder.ts beside you. Import from it and report what it lacks.' : ''}
Do not change the driver tests/support/factory-feeder-driver.cjs, report what it lacks.`,
['Start each verb with SKILLED_BOT_RUN_ID, with AI_SESSION_CHILD=1, and cycle and run below a process that looks like each coding CLI. Is one byte written before the refusal?',
  'Record an approval without a person: no terminal, a pipe that says yes, an empty line, end of input, a definition that changes between the question and the yes.',
  'Give answer an unknown item, an item without a question, an expired one, a wrong first word, text with quotes, dollar signs and line breaks. Is by always set, the surface terminal and no grantId there?',
  'Send Ctrl-C and SIGTERM to run while the stub sleeps, while it waits and while publish runs. Is a child or a lock left?',
  'Does the wait after failing cycles grow to 30 minutes and fall back after a good one? Does the beat go on during a run, and stop when the process hangs?',
  'Let ui find each target absent, a link in its place, an uncommitted stateRoot and an unreadable config. Does the app start, and does anything under F change?',
  'Compare each word and exit code of plan.md with what the program gives, also with --json.'],
{ who: 'the verbs of a person', files: `RT/${VERBS}, B/scripts/factory.cjs and RT/tests/factory-verbs.vitest.ts`, ids: ['P11', 'P12', 'P16', 'P17', 'P20', 'P21'], reads: ['setup', 'world', 'host', 'start', 'start-review', 'end', 'end-review'], opts: O })
if (isSplit) {
  const [r, v] = await parallel([recovery, verbs])
  Object.assign(results, { recovery: r, verbs: v })
} else {
  results.recovery = await recovery()
  if (broken.length > 0) return stop('Feeder, recovery')
  results.verbs = await verbs()
}
if (broken.length > 0) return stop('Feeder')

await Promise.all(reviews)
phase('Close')
const ALL = ['setup', 'client', 'client-review', 'world', 'world-review', 'rule', 'rule-review', 'trackers', 'trackers-review', 'clone', 'clone-review', 'host', 'host-review', 'start', 'start-review', 'end', 'end-review', 'recovery', 'recovery-review', 'verbs', 'verbs-review']
const [pass, docs] = await parallel([
  () => build('pass', 'Close', `- T029: add the case "ticket to pull request" to tests/factory-feeder.vitest.ts, for the GitHub tracker and for ClickUp when it adds no more than a parameter. It uses the real publisher as its own process and no replaced step. A defect you find in feeder.ts is repaired there, test first. The reviews of the rule, of the cycle and of the recovery changed nothing: repair each P0 and P1 of rule-review, start-review, end-review and recovery-review now, in feeder.ts and rules/ticket.ts, and say for each what you did.`,
    { who: 'the full pass from ticket to pull request', files: `${FEEDER_FILES} and RT/factory/rules/ticket.ts`, ids: ['P11', 'P15'], reads: ['setup', 'world', 'start', 'end', 'rule-review', 'start-review', 'end-review', 'recovery-review', 'verbs-review'], opts: O }),
  () => build('docs', 'Close', `- T030: bring tests/README.md up to date.
- T031: bring factory/README.md up to date. Check every sentence against the finished code, above all verbs, words, exit codes and the module table. Say whether lock-config was measured or is still missing.
A word or exit code that differs between code and plan.md is reported, not hidden.`,
    { who: 'the two READMEs', files: 'RT/tests/README.md and RT/factory/README.md', ids: ['P20'], reads: ALL, opts: S }),
])
Object.assign(results, { pass, docs })
if (broken.length > 0) return stop('Close, full pass and READMEs')

results.whole = await check('whole', 'Close', [
  'Follow one ticket by hand through the code from the tracker to the pull request and name each place where two units read the same record in a different way.',
  'Take each acceptance row and name the test that proves it. Run the factory suites and see that each named case passed and none was skipped. A row without a real proof is a finding.',
  'Take each refusal and hold word of plan.md. Does it appear in a test, with the exit code of the table?',
  'Search for a tracker name or tracker call in feeder.ts outside the choice of the adapter, for logic in factory.cjs and for a spec path, phase or requirement id in a comment.',
  'Search F, output and argument lists of a full pass for each fake token, except the push token file during a push.',
  'Try to publish something no person approved, to run two bots at once and to lose parked or unpublished work, each across the borders of two units.',
  'Check each sentence of the two READMEs that names a command, a word or an exit code.'],
{ who: 'the whole phase, all units together', files: 'every file this phase changed or made under RT/factory/, RT/tests/ and B/scripts/factory.cjs', ids: approved, reads: ['pass', 'docs', ...ALL] })
if (broken.length > 0) return stop('Close, whole review')

// The whole suite runs once per worktree, right before the last commit, by the lead.
return { stopped: null, broken, runDir: DIR, split: isSplit, results,
  leadStillHas: ['T032 and T033: the whole suite and both proofs', 'read the reports', 'acceptance rows, checklist, implementation-summary.md and status', 'the two open tracker questions of spec.md with the operator', 'commits'] }
