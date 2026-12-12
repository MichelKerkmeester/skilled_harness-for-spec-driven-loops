# Iteration 6: Q4 (part A) - Advisor routing, hooks, spec-kit and goal integration; Q1 close-out

## Focus

Q4 part A: how bots plug into the advisor (scorer projection, command bridges, `mode-registry.json`, `command-metadata.json`, `hub-router.json`), the git hooks (the post-commit bots leg), and spec-kit and goal integration (`spec_folder` injection, `goal.md`). It also settles the question iteration 4 left open, whether the advisor sees a skill installed from a bot skill proposal. A short pass closes Q1 with `recipe-instantiate.cjs` and the checker's workflow-file checks.

Deferred to Q4 part B: how sk-code, sk-git, deep-loop and cli-external-orchestration use bots and are used by them.

## Actions Taken

1. Read the advisor's filesystem projection loop and searched the SQLite indexer, watcher and sync code for how skills are discovered (`graph-metadata.json`).
2. Ran the read-only advisor CLI on eight bots prompts and read the raw output of two of them.
3. Read the hard-coded bots command bridges in `projection.ts`, `command-metadata.json` and the bots `mode-registry.json` aliases, and confirmed a drift-guard test exists.
4. Read the post-commit hook's bots leg, `enqueueCommit` and `commitTriggeredBots`, and searched the checker, runtime and setup for `gitHookTrigger`.
5. Read the spec-folder prompt block in `dispatch.ts` and searched the runtime for any goal wiring.
6. Read `recipe-instantiate.cjs` (fill, gate and write) and the checker's workflow invariant list.

## Findings

1. **P2 (settles iteration 4, finding 4): The advisor cannot see a skill installed from a bot skill proposal.** The filesystem projection walks `.skilled/skills/*` and skips any folder without `graph-metadata.json` (`if (!existsSync(metadataPath)) continue;`) [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:1570-1571]. The SQLite path is built by an indexer that reads only `.skilled/skills/*/graph-metadata.json` files [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tools/skill-graph-tools.ts:23], the watcher keys on the same file name [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts:119], and sync throws when the file is absent [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/derived/sync.ts:38]. The proposal install writes only SKILL.md (iteration 4). So the installed skill is invisible to routing, yet it sits in the shared skills folder where it looks like a first-class skill. Recommendation: install proposals under a bots-owned skills folder that the bots loader reads and the advisor ignores by design, and say so in the review prompt. The alternative is to generate `graph-metadata.json` and `description.json` and run the skill validator before confirm. Effort M, risk med.

2. **P2: Bots routing vocabulary lives in three places that already disagree.** The `/bots:create` bridge keywords are hard-coded in the scorer as `/bots:create`, `author a bot`, `write a bot` and `new bot.md` [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:795]. `command-metadata.json` lists `make a workflow` and `bot recipe` as owned signals for the same command [SOURCE: .skilled/skills/system-skilled-bots/command-metadata.json:10-16]. The mode registry carries nine create aliases, including `create a bot` and `make a bot that triggers when` [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:36]. The bridges for run, schedule and status are equally short [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:813] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:831] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:849]. A drift guard reads both `ownedSignals` and `keywords` [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:24] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:47]. Inferred: it cannot require equality, because the two lists differ today and the suite is not reported failing. What it does assert is UNKNOWN until the test body is read. Recommendation: generate the bots bridge keywords from `command-metadata.json` (or the mode registry) instead of hand-copying them into the scorer, and have the drift guard require that each owned signal reaches a bridge. Effort M, risk low.

3. **P2 (live probe): Two everyday bots requests misroute.** "schedule a nightly bot to run the deep review" ranks `system-deep-loop` `/deep:review` first at 0.95 and `sk-code` second at 0.85. `system-skilled-bots` `/bots:schedule` comes third at 0.82, so the scheduling intent loses to the object of the sentence [SOURCE: advisor_recommend live run, 2026-12-12]. "make my bot post to slack when the commit lands" returns only `sk-git` at 0.86, through the `explicit_author` lane, and bots does not appear at all [SOURCE: advisor_recommend live run, 2026-12-12]. The cause is consistent with finding 2: neither "nightly bot" nor any commit-trigger or channel phrase is in the schedule or create bridge keywords [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:831]. Inferred: the cause is the narrow vocabulary, not a scorer defect. A rerun after the vocabulary is widened would confirm it. Recommendation: add trigger and channel vocabulary (`nightly bot`, `bot on every commit`, `when the commit lands`, `bot posts to slack`) to the bots aliases. Pin these two prompts, plus "grant the bot standing approval to send" (bots skill at 0.82 with no command attached), as advisor regression fixtures. Effort S, risk low.

4. **P3: The advisor returns the same intent in two row shapes.** "show the bot inbox" returns a command-kind row `command-bots-status` with `ownerSkillId: system-skilled-bots` [SOURCE: advisor_recommend live run, 2026-12-12]. "what did my last bot run do" returns the skill row `system-skilled-bots` with `/bots:status` attached, and adds `mcp-browser-use` and `sk-doc` at 0.82 as runners-up [SOURCE: advisor_recommend live run, 2026-12-12]. A caller that filters by `skillId === 'system-skilled-bots'` misses the first case. Recommendation: document `ownerSkillId` as the join key in the bots SKILL routing notes, or fold command rows into their owner skill in the advisor's output. Effort S, risk low.

5. **P2: A git-hook bot whose repository leaves `gitHookTrigger` off is silently never queued, and neither the checker nor doctor says so.** `enqueueCommit` returns an empty success when the flag is false [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:297]. The post-commit leg does not even start the CLI without a text match on the flag [SOURCE: .skilled/scripts/git-hooks/post-commit:134-135]. The flag defaults to false [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:140]. The template only notes the dependency in a comment [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:8]. A search of `scripts/` for `gitHookTrigger` returns no hit in `bot-check.cjs`. Only first-run setup offers a step to set it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:824-845]. Nothing checks that the post-commit hook is installed at all. Recommendation: add a checker invariant `trigger.git-hook-disabled` for a git-hook bot when the flag is false. Also add an advisory `trigger.git-hook-not-installed` when the repository's hooks path holds no Skilled post-commit hook. Effort S, risk low. This also feeds Q1.

6. **P3 (inferred): A rebase or cherry-pick series queues one request per rewritten commit per bot.** Each request's event id is the commit SHA [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:310], so dedupe works only per SHA and there is no coalescing. The bots leg guards on the trust root, the bot-run marker and the opt-in [SOURCE: .skilled/scripts/git-hooks/post-commit:134-137] and has no rebase-in-progress check. Inferred from git behavior: recent git runs `post-commit` for each commit the sequencer creates. To confirm, rebase three commits in a scratch repository that has the flag on and count the queued requests. Recommendation: skip the leg while `rebase-merge` or `rebase-apply` exists in the git dir, or let the drain coalesce commit requests per bot to the newest SHA. Effort S, risk low.

7. **P2: Spec-kit integration is a single prompt line, and goals are not wired in at all.** The run prompt states either "Bound spec folder: none. Write no spec documents." or "Bound spec folder: <path>. Treat it as the answer to the spec folder question." [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:611-617]. The value is unvalidated (iteration 1, finding 4). A search of `runtime/lib/*.ts` for `goal` finds no file, so a bot bound to a packet never sees that packet's `goal.md`. Nothing runs the packet's continuity save or `validate.sh` after a run that wrote spec documents. Recommendation: when `spec_folder` is set, (a) the checker refuses a folder that does not exist or lacks `spec.md`, (b) the run prompt carries the packet's goal slice from `goal.cjs packet` when `goal.md` exists, and (c) an optional postcheck runs `validate.sh <folder> --strict` and records the result. Part (b) is a judgment about value; its cost is prompt budget. Effort M, risk med.

8. **P3 (closes Q1): Recipe instantiation is well guarded, but the operator's own filled bot is not checked.** Filled values are limited to a safe character set and may hold no newline or braces [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:53] [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:221-224]. The write refuses a symlink on the path and an existing BOT.md, and uses an exclusive create [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:408-413]. The `--check` gate fills every recipe's samples into a temp checkout and runs the checker [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:254-256]. Instantiate itself, though, prints `WROTE` and the follow-up `COMMAND` lines and exits 0 without checking the file it wrote [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:413-416]. A value that passes the character set but is wrong for its field, such as a malformed cron expression, therefore surfaces only at the later `/doctor:bots` hand-off. Recommendation: run the checker scoped to the new bot after the write and print its verdict, which pairs with iteration 1, finding 6. Effort S, risk low.

9. **Confirmed strengths (no recommendation):** The checker carries seven workflow-file invariants: file-invalid, duplicate id, unknown step bot, precheck mismatch, unknown `needs`, `needs` cycle and unknown event source. It also has two advisory ones, quarantined events and a large seen folder [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:77-83] [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:92]. The post-commit leg is careful: the CLI is reached only through the trusted source root and never through PATH. A commit made inside a bot run is skipped. The dispatched child marker is cleared so the CLI accepts the write. A refusal prints one line and never fails the commit [SOURCE: .skilled/scripts/git-hooks/post-commit:120-170]. The hub router has an explicit tie-break order and defers on no-mode requests rather than guessing [SOURCE: .skilled/skills/system-skilled-bots/hub-router.json:1].

## Ruled Out

- Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`.
- Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights.

## Dead Ends

- None this iteration.

## Edge Cases

- Ambiguous input: "hooks" was read as both runtime session hooks and git hooks. Only the git post-commit hook touches bots. Session-hook interplay is deferred.
- Contradictory evidence: three alias sources disagree (finding 2). All three are cited, and which list is authoritative is left to the recommendation.
- Missing dependencies: the drift-guard test body was not read, so what it asserts is UNKNOWN.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:770-860, 1549-1620
- .skilled/skills/system-skilled-advisor/runtime/tools/skill-graph-tools.ts:23
- .skilled/skills/system-skilled-advisor/runtime/lib/daemon/watcher.ts:119
- .skilled/skills/system-skilled-advisor/runtime/lib/derived/sync.ts:38-105
- .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:24-47
- .skilled/skills/system-skilled-bots/mode-registry.json, command-metadata.json, hub-router.json
- .skilled/scripts/git-hooks/post-commit:118-170
- .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:267-316
- .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:824-862
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:600-625
- .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs (full survey), bot-check.cjs:70-95
- Live `node .skilled/bin/skill-advisor.cjs advisor_recommend` runs on eight prompts

## Assessment

- New information ratio: 0.83
- Questions addressed: Q1 (close-out), Q4 (part A)
- Questions answered: Q1

## Reflection

- What worked and why: live advisor probes turned a vocabulary review into concrete misroutes, and reading the projection loop settled iteration 4's open question with one line of code.
- What did not work and why: the generic hooks folder held no bots wiring. The seam is a git hook, so a search for the CLI verb (`enqueue --git-commit`) found it faster.
- What I would do differently: read the drift-guard test body to pin down what it asserts, and run a scratch rebase to confirm finding 6.

## Questions Answered

- Q1 is now answered, together with iteration 1: format, checker, doctor and the create flow, recipe instantiation and the workflow-file checks.

## Questions Remaining

- Q2, Q4 (part B: sk-code, sk-git, deep-loop and cli-external-orchestration as consumers and providers), Q5.

## Recommended Next Focus

Q4 (part B): how sk-code, sk-git, deep-loop and cli-external-orchestration can use bots and be used by them. Examples are a deep-loop iteration run as a queued bot job, a bot run dispatched through cli-external executors, and sk-git commit identity for bot commits. Include the drift-guard body from finding 2 and the rebase confirmation from finding 6 if budget allows.
