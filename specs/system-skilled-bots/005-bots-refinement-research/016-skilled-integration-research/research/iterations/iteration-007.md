# Iteration 7: Q4 (part B) - Bots and other Skilled skills (sk-code, sk-git, system-deep-loop, CLI orchestration)

## Focus

How sk-code, sk-git, system-deep-loop and the CLI orchestration hub use bots and are used by them: skill pinning, executor reuse, worktrees, deep-loop runs as bots, cross-skill enqueue, commit identity. Also two carry-overs from iteration 6: the body of the advisor command-bridge drift-guard test, and whether a rebase queues one request per rewritten commit per bot.

Interpretation note: the focus names `cli-external-orchestration`, which does not exist in this checkout. The CLI hub is `.skilled/skills/system-cli-orchestration/` (directory listing of `.skilled/skills/`), and this iteration treats that hub as the intended target.

## Actions Taken

1. Read the runtime and executor contract in `definition.ts`, the dispatch header and the command builder in `dispatch.ts`, the worktree isolation header in `isolation.ts`, the chain header in `chain.ts` and the skill-body loader in `skills.ts`.
2. Measured every relevant SKILL.md against the bots skill byte caps (`wc -c`).
3. Read the six recipe gallery bot files, focusing on the three review recipes.
4. Read the drift-guard test's assertions and its `inventoryEntry` function, and the projection row it guards.
5. Read the post-commit hook's bots leg, the post-rewrite hook header, `enqueueCommit`, the CLI's child-refused verbs, and the githooks documentation for post-commit and post-rewrite.

## Findings

1. **P2: The skill pinning caps shut out most of the Skilled skills a bot would want, and the name grammar cannot reach a hub's modes.** A bot's named skill resolves only to `.skilled/skills/<name>/SKILL.md` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:64-65], with names restricted to `^[a-z0-9][a-z0-9-]*$` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:26], so `system-deep-loop/deep-review` or `system-cli-orchestration/cli-codex` cannot be named. One body may hold at most 16,384 bytes and the whole list at most 20,480 bytes, and an oversized body is refused, never cut [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:28-32] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:115-118]. Measured sizes: `sk-git/SKILL.md` 33,735 bytes, `system-deep-loop/deep-research/SKILL.md` 24,604 bytes, `deep-review/SKILL.md` 23,873 bytes, and every `cli-*` child except `cli-deepseek-harness` is between 19,753 and 33,318 bytes (wc -c, this iteration). `sk-code` (14,831 bytes) fits alone, but `sk-code` plus `system-deep-loop` (12,036 bytes) is 26,867 bytes, over the list cap. **Recommendation:** add a reference form, such as `skills: [{path: system-deep-loop/deep-review, mode: reference}]`. The runtime would pin the digest exactly as it does now, but tell the child to read the file instead of inlining it. Effort M, risk low (the digest pin and the refuse-on-change rule stay as they are).

2. **P2: The review recipes hand-roll their own review rubric and pin no skill. The one that edits code runs in the shared tree.** `commit-reviewer` holds its whole rubric inline ("what changed, any bug or risk you see and one fix you suggest") with no `skills:` line [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt:2-12]. `review-then-fix` applies fixes and runs tests after a `[NEEDS-DECISION]`, yet declares `isolation: shared` [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:7] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:11]. A worktree mode already exists, built on sk-git's numbering script [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:5-12] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:47]. **Recommendation:** default `review-then-fix` to `isolation: worktree`, and have the review recipes pin sk-code's review guidance once finding 1 makes that possible. Effort S, risk low.

3. **Strength with a coupling risk: CLI executors as bot runners already exist. They are reached through deep-loop internals by relative path, with no declared contract.** A bot's runtime kind is checked against deep-loop's `EXECUTOR_KINDS` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:16] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:584]. The command comes from deep-loop's fan-out `buildLineageCommand` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:829-853], and the spawn and environment come from `executor-audit` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:23], so "a bot run is confined and receipted exactly like a loop iteration" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:11-12]. The import reaches into `../../../system-deep-loop/runtime/scripts/fanout-run.cjs` through `requireCjs` and a hand-written `FanoutModule` interface [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:245-259]. Deep-loop records the edge only as graph metadata [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:32-34]. **Recommendation:** add a bots-side contract test that loads `fanout-run.cjs` and asserts the `FanoutModule` shape plus the `EXECUTOR_KINDS` list, so a deep-loop refactor fails a test instead of a nightly bot run. Effort S, risk low.

4. **P2 (inferred): A deep-loop run cannot be expressed as a bot, because a bot run is one headless executor invocation.** The dispatch contract says "One bot run is one headless executor invocation" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:5]. A `/deep:review` loop is a multi-iteration workflow whose reducer, convergence and state are owned by the command's YAML (agent contract, `.claude/agents/deep-research.md` §0 operating boundary). The bot child is told it is a non-interactive child with `AI_SESSION_CHILD=1` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:607] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:692]. No SKILL.md of system-deep-loop, sk-code or system-cli-orchestration mentions bots (grep, this iteration). Iteration 6 already observed that "schedule a nightly bot to run the deep review" routes to `/deep:review`, not to bots. Whether a CLI child can run a full `/deep:review:auto` loop inside one invocation and one `timeoutSeconds` budget is UNKNOWN. **Recommendation (smallest bridge):** add a `scheduled-deep-review` recipe that pins the review target and a budget sized for N iterations, plus a sentence in the system-deep-loop SKILL.md pointing scheduling requests to `/bots:create`. A first-class `runtime: {kind: deep-loop, mode: review, iterations: N}` that the drain drives one iteration at a time is the larger option. Effort S for the recipe and pointer, L for the runtime kind. Risk med, because a long loop inside one lease may hit the 10 min lease TTL that iteration 2 recorded.

5. **Observation: no dispatched child can queue bot work directly, and a commit is the one sanctioned indirect path.** The CLI refuses `enqueue`, `run`, `drain` and the other write verbs to a marked child [SOURCE: .skilled/bin/bots.cjs:328]. So a deep-loop fan-out worker or a cli-* child cannot queue a follow-up bot job. The post-commit leg deliberately clears the marker (`env -u AI_SESSION_CHILD`) so that "a commit made by a dispatched session" still enqueues, and it skips only commits made inside a bot run (`SKILLED_BOT_RUN_ID`) [SOURCE: .skilled/scripts/git-hooks/post-commit:128-137] [SOURCE: .skilled/scripts/git-hooks/post-commit:156]. This is consistent and documented, so no fix is proposed. Any "deep-loop hands work to a bot" design must go through the operator, the hook or a declared chain [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/chain.ts:5-16].

6. **P3: Bot commits carry no bot identity.** A grep of `runtime/lib/*.ts` for `GIT_AUTHOR`, `GIT_COMMITTER`, `user.name` or commit identity finds nothing. The child environment adds only `AI_SESSION_CHILD` and `SKILLED_BOT_RUN_ID` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:691-692]. So a bot's commit in a worktree is authored as the operator and cannot be told from the operator's own work in history (inferred from the absence). Where sk-git's commit-identity rule lives is UNKNOWN: its SKILL.md has no "identity" match. **Recommendation:** have `buildGuardEnv` add a `Skilled-Bot: <id> run <runId>` trailer through a commit-msg template, or set `GIT_COMMITTER_NAME`, after checking sk-git's identity contract. Effort S, risk low.

7. **Settles iteration 6, finding 6 (partially): amends queue a second request, and rebase behaviour is not covered by the documentation.** The githooks documentation says post-commit "is invoked by git-commit" and names no other command [SOURCE: https://git-scm.com/docs/githooks]. `git commit --amend` is a git-commit call, so an amend fires the leg with a new HEAD SHA. The request's event id is that SHA [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:305-309], so an amend queues a fresh request per git-hook bot next to the one for the pre-amend commit. Whether `git rebase` or `cherry-pick` fire post-commit per replayed commit is not stated in the documentation. It is UNKNOWN here because git was not run, per the run's constraint. The repository's post-rewrite hook, which receives `<old> <new>` pairs on stdin for amend and rebase [SOURCE: https://git-scm.com/docs/githooks], has no bots leg and ignores those pairs [SOURCE: .skilled/scripts/git-hooks/post-rewrite:5-10]. **Recommendation:** add a bots leg to post-rewrite that marks requests for rewritten old SHAs as superseded, or key commit requests by `git patch-id` instead of the SHA. Effort M, risk low.

8. **Settles iteration 6's UNKNOWN: the drift guard checks each routing source against its own projection, not that the sources agree.** The main assertion compares the generated `command-bridges.generated.json` with the inventory derived from command metadata and doctor routes [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:375-388]. `inventoryEntry` drops only the derived `runtime` block, so `ownedSignals` are compared [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:223-228]. The hand-written `/bots:create` row, with its own keyword list [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:785-797], is held to a separate compatibility snapshot, and the Python bridges are held to that snapshot byte for byte [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:447-473]. No assertion found requires the hand-written keywords to match `command-metadata.json`'s `ownedSignals`, so the three-way disagreement from iteration 6 passes the guard (inferred from the assertions read; the remaining tests between lines 90 and 360 are helper code). **Recommendation:** one added assertion that each hand-written bridge's keywords are a subset of the owning command's `ownedSignals`, or derive the row from metadata. Effort S, risk low.

## Ruled Out

- Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata).
- Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git").

## Dead Ends

- A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`.

## Edge Cases

- Ambiguous input: `cli-external-orchestration` was read as `system-cli-orchestration`.
- Contradictory evidence: none.
- Missing dependencies: git could not be run, so the rebase half of finding 7 stays UNKNOWN. The location of sk-git's commit-identity rule is UNKNOWN.
- Partial success: the drift-guard lines between 90 and 360 were not read in full. Finding 8 is inferred from the assertion blocks.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/{definition,dispatch,isolation,chain,skills,request-queue}.ts
- .skilled/skills/system-skilled-bots/assets/recipes/{commit-reviewer,review-then-fix,clickup-code-review}/bot.txt
- .skilled/bin/bots.cjs:52-55, 328, 448-461
- .skilled/scripts/git-hooks/post-commit:120-172; .skilled/scripts/git-hooks/post-rewrite:1-23
- .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts; runtime/lib/scorer/projection.ts:785-797
- .skilled/skills/system-deep-loop/graph-metadata.json:32-34
- wc -c of the SKILL.md files under sk-code, sk-git, system-deep-loop, system-cli-orchestration and system-skilled-bots
- https://git-scm.com/docs/githooks

## Assessment

- New information ratio: 0.88 (8 findings: 6 new, 2 partially new because they settle iteration 6 carry-overs)
- Questions addressed: Q4
- Questions answered: Q4, together with iteration 6 (advisor, hooks, spec-kit and goals in part A, and the skill-to-skill contracts here)

## Questions Answered

- Q4 (fully, with iteration 6).

## Questions Remaining

- Q1 (partially covered by iterations 1 and 6), Q2, Q5.

## Reflection

- What worked and why: measuring real SKILL.md sizes against the caps turned a design limit into a concrete blocker. Reading the hook alongside the CLI's refusal list showed the one sanctioned cross-skill trigger path.
- What did not work and why: the rebase question needs live git behaviour, which the documentation does not cover and the constraints forbid running.
- What I would do differently: run a scratch-repo rebase in a later, git-permitted step, or read git's sequencer source, to close finding 7.

## Recommended Next Focus

Q5: reliability, security, observability and test-coverage gaps. Start with the test inventory under `system-skilled-bots/runtime/tests` against the P1/P2 findings of iterations 1-7, to see which ones have no failing-capable test. Then compare reference-repo ideas not yet adopted.
