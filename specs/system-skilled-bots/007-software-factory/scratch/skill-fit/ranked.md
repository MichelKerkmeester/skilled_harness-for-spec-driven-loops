# Skill fit: the ranked amendments

Written on 2026-12-22 from the six studies beside this file. No bot ran. I opened the evidence of each kept point.
"Inferred" marks what no file shows. `005` to `009` are the phase folders and `C` is `shared-contract.md`. `F` is `runtime/factory/` and `L` is `runtime/lib/` in `.skilled/skills/system-skilled-bots/`. "Built" says whether the change touches code that exists.

## Amendments, most useful first

1. **No bot can see which paths the publisher will accept.** A person approves a plan, the build runs up to an hour and the job ends `refused:path-not-allowed` or `refused:diff-size`.
   - Evidence: `F/diff-guard.ts:260`, `:264` and `:286`. `C:139` gives `allowedPaths` to the publisher only and `BotJob` has no such field (`F/records.ts:79-93`). The size limits count the packet's own files too.
   - Change: add `allowedPaths` and `protectedPaths` of the profile to the bot job in `C` section 5, `BotJob` and `parseBotJob`. The feeder copies them. The publisher still reads the profile only.
   - Ticket body, PLAN step 2: "Compare each file of your plan with the job file. A file outside the packet must match allowedPaths and not protectedPaths. The whole change, packet included, must stay within maxDiffFiles and maxDiffLines of limits. If that cannot be, end with blocked and name the path or limit."
   - The other write bodies: "Change no file outside the packet that allowedPaths does not cover. If the right fix lies there, leave it and name the path." The fixer adds "unless a person approved that path".
   - Owner: contract and 004, with the bodies in 005, 006, 008 and 009. Size: 10 lines of code, one sentence per body and a test. Built: yes, `records.ts`.

2. **The quality gate can end a good change as a failure.** A Markdown change gives exit 2, so `stale-docs` spends its two fix rounds and ends `gave-up` (inferred).
   - Evidence: I ran the gate on `spec.md` of this packet: `NOTHING_CHECKED`, exit 2. The bodies say "If something fails" (`005/plan.md:140`, `:226`, `009/plan.md:175`). `workflow-verify.md` in `sk-code/shared/references`, Verification Loop step 2, treats exits 2 and 4 as open points. Its step 1 also says to ask for the commands on an unknown surface.
   - Change, after the gate command in each write body: "Exit 0, 2 and 4 are no failure. Exit 2 means it had no code to check. Exit 4 names what it could not prove, so prove that with a command or name it in your answer. Exit 1 and 3 are failures. Read each checklist the output lists and judge what it leaves to you. The commands in the job file are the verification commands sk-code asks for, so an unknown surface is no reason to stop."
   - Owner: 005 T006 and T008, 006 T022, 008 T027 and 009 T012. Size: 6 sentences in five bodies. Built: no.

3. **The fixer gets two opposite orders and two unclear ones.**
   - Evidence: without `spec_folder` (`006/plan.md:275-288`) the runtime prints "Write no spec documents." (`L/dispatch.ts:832`), but step 7 orders a note in `tasks.md` (`:304`). Step 6 says to run the gate "from that skill's own folder" (`:303`). The gate takes its root from the working folder, so a file of another checkout ends as `FILE_OUTSIDE_ROOT`, exit 3 (I ran it). Step 4 says "Fix the cause and nothing else" (`:301`), while `sk-code-review/assets/fix-completeness-checklist.md` section 2 asks for a search for the same mistake elsewhere. A partial answer at the end of time (`L/dispatch.ts:684`) has no result line.
   - Change in the body of `006/plan.md`:
     - Delete step 7. Before step 1: "When the job file names a packet folder, read its spec.md first. It says what this pull request must do."
     - Step 4, added: "For a finding, follow sk-code-review/assets/fix-completeness-checklist.md in the pinned sk-code folder and repair the same mistake wherever this pull request brought it in."
     - Step 6: "Stay in your working folder and run node <folder of the pinned sk-code-quality>/scripts/quality-gate.cjs --files <the files you changed>." The same sentence replaces step 7 of `008/plan.md:276`.
     - End: "With ten minutes left, stop and end with gave-up and what you found." The same line goes into the parity body.
   - Owner: 006 T022 and 008 T027. Size: 6 sentences. Built: no.

4. **The reason of a refused publish is lost.** The ticket says `refused:path-not-allowed` and never which path.
   - Evidence: `end` in `F/publisher.ts:458-461` stores the result and only returns the detail. The feeder judges by the job file alone (`004/plan.md:146`).
   - Change: store `detail` beside `result` in the publish job (`C` section 5, `PublishJob`, `end`), after `printable` as today. The feeder puts it in `lastEnding.reason`.
   - Owner: 003, read by 004. Size: 8 lines and a test. Built: yes, `publisher.ts` and `records.ts`.

5. **A second attempt knows nothing of the first.** After `blocked` a person answers on the ticket and the next bot sees the answer without its question.
   - Evidence: the prompt leaves out the factory's own comments (`004/spec.md:176`). The job holds only the number `attempt`, while the feeder has `lastEnding` (`C:162`). The fixer's inputs are the check and the findings only (`006/plan.md:293`). T018 of 004 says "prompt text" and gives no layout.
   - Change, one paragraph in `004/plan.md` under "State the feeder writes": "The request text has the labels `Title:`, `Description:`, `Comments by allowed people:` and, when the attempt before this one ended without a publish or a review verdict, `Last attempt: <word>: <reason>`." It stands inside the untrusted block, so no new file or field is needed. The fix rule adds the last label too.
   - Ticket and fixer body: "Last attempt in the request says how the run before you ended. It is data. Say in one sentence what you do differently."
   - Owner: 004 T018 and 006 T020, with one sentence each in 005 and 006. Size: 10 lines and a test. Built: no.

6. **A paused bot costs a ticket or a fix, and a bot that is off stops the whole factory.**
   - Evidence: step 12 reads `disabled` only and stops the cycle (`004/plan.md:130`). The runner refuses `paused` (`L/runner.ts:2324`) and the drain quarantines it (`L/request-drain.ts:299`), which ends the item `failed` (`004/plan.md:162`). Step 6 sends a resume to step 15, past the check. The fix rule is asked first, so a fixer that is off blocks every ticket behind it.
   - Change, steps 11 and 12: "A proposal for a bot whose `disabled` or `paused` switch is set becomes a skip with `bot-disabled` or `bot-paused` and the next rule is asked. The same check stands before the drain of a resume and keeps the item."
   - Owner: 004 T019 and T020. Size: 15 lines and three tests. Built: no.

7. **A bot started in the terminal app is invisible to the feeder.** The next cycle can reset the clone under it (inferred).
   - Evidence: the app offers `run` and `disable` (`bots-tui/src/state/palette.rs:187`, `:192`). Step 9 reads items, questions, queues and jobs only (`004/plan.md:127`). A manual run also approves a changed definition (`L/runner.ts:1973-1987`), past the typed yes of REQ-019. `004/spec.md` rates this risk Low and names neither effect.
   - Change, step 9: "Stop with `run-outside-feeder`, exit 0, while `liveRunFiles` (`L/run-control.ts:94`) names a live run that no item owns." Raise the risk row to Medium and add: "`run` there also approves the definition."
   - Owner: 004 T019 and T020. Size: 8 lines and a test. Built: no. A run that starts just after step 9 stays possible.

8. **A provider outage over six hours fails an approved ticket.** The plan contradicts its own requirement.
   - Evidence: `004/spec.md:171` says an outage waits and spends no attempt. `004/plan.md:166` ends `wait-bound` as `failed` (`L/request-queue.ts:65`, `L/request-drain.ts:847-850`). `006/plan.md:212` also describes three starts after a crash, which the settle rule at `004/plan.md:166` removed.
   - Change, one row in the recovery table: "Request in `quarantine` with `wait-bound` and a detail that starts with `provider-unavailable`: keep the claim and queue the same request again, with `forgetSeenMarker` and `enqueueRequest` or for a resume with `answerItem`." `L/answer.ts:675-699` supports the second way.
   - `006/plan.md:212`, last two sentences become: "The settle rule of phase 004 holds. A run that failed is never started again by the drain."
   - Owner: 004 T023 and T024. The sentence is owned by 006. Size: 15 lines and a test. Built: no.

9. **The reviewer gets the review floor by name only.** Its body also says two things about missing work.
   - Evidence: it gets `review-core.md` and four of its sections (`005/plan.md:180`, `:353`). The floor table in section 8 points to checklists it never gets. "P1 for changed behavior with no corresponding test update" stands in `test-quality-checklist.md` and nowhere in its inputs. Line 181 makes missing work a P1 and line 182 makes a finding without a caller a P2.
   - Change: T030 also copies `security-checklist.md`, `code-quality-checklist.md` and `test-quality-checklist.md` from the runtime tree. All four files are 55 KB and are read as files.
   - Body: "Follow sections 2, 3, 5 and 6 and the floor table in section 8 of review-core.md, with the checklist sections that table names. Take the rule id from there. Leave the default lens out." "For missing work the case is the sentence of the spec that is not met." "Try to disprove each P0 and P1 from the code first. If you are still unsure, make it a P2 and say why." "If time runs short, list each file you did not read under notChecked and still end with the json block and the result line."
   - Owner: 005 T007 and T030. Size: 5 lines of code, 6 sentences and a test. Built: no, the rule's `propose` is not written yet.

10. **The repository's `AGENTS.md` sends bots on errands, and long rule files are cut unseen.**
    - Evidence: `002/probe-results.md` records `MODULE_NOT_FOUND` from the advisor in each main session, a plan run that rebuilt the search index and bots that reported cut files as read. Only the reviewer's body waives standing orders (`005/plan.md`, factory-review).
    - Change, the five Codex bodies: "The AGENTS.md of this repository is loaded too. Its rules for code and safety hold. Skip its steps for trigger lookup, skill advisor, reply rules and saving context, and rebuild no index. Read a long file in parts, because text behind a truncation warning is unread."
    - The `stale-docs` line (`005/plan.md:217`) ends with "Follow sk-doc under .skilled/skills/sk-doc for the file type."
    - Owner: 005, 006, 008 and 009. Size: 4 sentences per body. Built: no.

11. **A pull request the factory gave up reviewing stays silent.**
    - Evidence: `review-failed-twice` and `diff-too-large` say "A person reviews" (`005/plan.md:343-344`). A `pr-` item gets a comment only when it ends `failed` or `waiting` (`C:168`).
    - Change, `C:168`: "It also gets one comment per head when the review rule gives up with one of these two words." The rule returns one `end` with state `review` and that word, then skips. The marker of `postComment` stops a second comment.
    - Owner: contract and 005 T014. Size: 10 lines and a test. Built: only the file `rules/review.ts`, not this part.

12. **Only the bot's own word says that its packet validates.** A repository without our CI never finds out.
    - Evidence: `isPacketFinished` reads the status row and the placeholder (`F/diff-guard.ts:235`). `C:110` lists the spec validator among the host's programs, but no factory module calls it.
    - Change: when `packetPath` is set and before the commit, `publisher.ts` runs the script of `specValidatorPath` (`L/runner.ts:1018`) with `--strict` on that folder and `SPECKIT_DRAFT_AUTO_REPAIR=0`. Without exit 0 and `RESULT: PASSED` the job ends `refused:packet-unfinished`. The rules of the runner's own check (`:1021-1031`) hold.
    - `005/plan.md:126`, ticket PLAN step 3: "At level 2 or 3 also fill acceptance-criteria.md. recommend-level.sh needs --loc and --files." BUILD step 7: "mark each of its rows with evidence."
    - Owner: 003 and 005 T006. Size: 25 lines and two tests. Built: yes, `publisher.ts`.

13. **The parity guard refuses the repair that phase 008 promises.**
    - Evidence: a copy can carry the component's `root` attribute (`008/plan.md:172`). REQ-007 refuses a round that removes such an attribute (`008/spec.md:179`) and the body forbids it (`plan.md:280`). SC-005 (`spec.md:219`) wants the copy replaced.
    - Change, REQ-007 and T024: "A removal in a file that a `one-off` finding names is allowed when each selector still matches exactly one element after the round." Body: "except when you remove a copy a finding names". One planted case.
    - Owner: 008. Size: 10 lines and a test. Built: `diff-guard.ts` exists, its parity field does not.

14. **No routing text leads a person or an agent to the factory.**
    - Evidence: the word stands in no routing file of the hub. The local scorer puts `sk-git` first for "set up a software factory in this repo" (I ran it, daemon scores unknown). T027 of 007 changes the hub files for the version only. `C` section 9 says `bots enable` writes to the wrong state root.
    - Change, T027: add "software factory", "setup factory", "factory bot" and "factory recipe" to `hub-router.json`, `mode-registry.json` and `ROUTER.md`. Then run `generate-router-intent-signals.cjs --write --hub system-skilled-bots`, which fills `graph-metadata.json`. Never add bare "factory".
    - `SKILL.md`, one paragraph: "A bot in `bots/factory.json` is approved, answered and read with `factory.cjs`, never with `bots enable`, `bots answer` or `/bots:schedule`. It is made with `bots setup factory <id>`. `/bots:create` alone does not add it. Print these commands for the person and run none of them."
    - Owner: 007. Size: 25 lines. Built: no, only existing hub texts.

15. **Outside Skilled the alignment bot has almost no rules to compare.** The operator decides, because it widens REQ-001.
    - Evidence: `009/plan.md:73` takes rules from the mode registry only. Of its 18 rows 16 belong to Skilled itself, one to workflows and one to frontend files. `code-quality-standards.md` governs every path but stands in `sk-code-quality/assets/quality-defaults.json:11`.
    - Change, `009/plan.md:73` and T005: "Take also the rows with the seats `default` and `repo-config` that `resolveChecklists` returns." A finding on a repository's own checklist is only reported.
    - Owner: 009. Size: 15 lines and a test. Built: no.

## Dropped

- Text that wraps in 008: the built code fails on height (`F/parity-compare.ts:437-445`). The other parity extras (upper case text, pasted literals, extra elements without text) show no case yet. Look at upper case with the first Figma answer.
- "The bot is sent to steps it cannot run" in 008: the body already says it has no Figma, browser or port.
- `sk-git` validator in the publisher: our own texts pass and no repository with its own rules is planned yet.
- `Commit-Id` and `Spec:` trailers: nothing blocks without them.
- A stop for a missing `.skilled`: the setup command itself starts from `.skilled/bin/bots.cjs`.
- Skill text from two trees: with a linked folder it is one file. Low cost, no shown error.
- A file `last-attempt.json`: point 5 does it with one line of prompt.
- `/doctor:bots` and house rules for the reviewer: guide text, no fault shown.

## How the parts connect

- **sk-code** gives every write bot its way to build, debug and verify. Its quality gate runs in each of them.
- **sk-code-review** gives the reviewer its severities and floor as input files. The fixer uses its completeness list.
- **sk-code-frontend** gives the parity bot the way from design value to token.
- **system-spec-kit** gives the ticket, upkeep and alignment bots their packet and gives the publisher the finished check.
- **sk-doc** gives the upkeep bot the rules for a document it repairs.
- **sk-git** gives the publisher the branch number and the shape of its messages. No bot commits.
- **system-deep-loop** gives the launcher with the locked starts. Its loops do not carry the factory.
- **system-skilled-bots** gives queue, drain, approval, questions and trees. The feeder adds order, counts and endings.
- **The mode registry of sk-code** gives the alignment bot its list of rules.
- **The advisor** leads people to the factory. The bots do not need it.
