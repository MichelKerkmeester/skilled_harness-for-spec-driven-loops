# Iteration 3: Headless fit of Skilled workflows in one bot run and the carrier for each factory bot

## Focus
Can a bot run plan, implement, review or a loop graph headless, and what should carry a factory loop.

## Actions Taken
- Read the bots budget, dispatch, posture, seatbelt, resume and routine code.
- Read the speckit and deep command documents and setup assets; checked executor argv and env allowlist.
- Searched implementation summaries for live bot runs of speckit or deep commands. Nothing was run.

## Findings
1. Run time: maxDurationMinutes accepts any positive integer (default 120, no upper bound found in the budget parser), timeoutSeconds is capped at 3600 (default 900), and a local run is bounded by the smaller of the two. So one local bot run can never exceed one hour. A delegated run passes maxDurationMinutes to the vendor instead. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:473] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:99] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2169] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2839]
2. Child environment: AI_SESSION_CHILD=1 and the run marker are added, then an allowlist filters the parent env (PATH, HOME, identity basics, SYSTEM_SPEC_GATE_ENFORCE if the parent had it, AI_SESSION_CHILD, SKILLED_BOT_RUN_ID, per-kind prefixes, named bot keys). The spec folder is not an env variable: it is one prompt line. A search for SPEC_GATE and SPEC_FOLDER in bots runtime/lib found only that prompt-line constant, so bots set no spec-gate variable; the spec gate core is a no-op under AI_SESSION_CHILD=1. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:912] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:143] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1653] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:826] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:125]
3. speckit plan and implement under :auto still need answers that have no default: plan needs feature_description (no Tier 2), research_intent and sometimes spec_folder (Tier 2); implement needs spec_folder when several folders are viable and resume_choice on an incomplete session. Headless, these must be in a PRE-BOUND SETUP ANSWERS block or the run fails fast. [SOURCE: .skilled/commands/speckit/assets/speckit-plan-presentation.txt:45] [SOURCE: .skilled/commands/speckit/assets/speckit-plan-presentation.txt:49] [SOURCE: .skilled/commands/speckit/assets/speckit-implement-presentation.txt:32] [SOURCE: .skilled/commands/speckit/assets/speckit-implement-presentation.txt:37] [SOURCE: .skilled/commands/speckit/assets/speckit-plan-presentation.txt:18]
4. speckit :autopilot asks nothing after startup and, with AI_SESSION_CHILD=1, takes current_branch, so the workspace question does not block a bot. It skips confirm checkpoints and never merges or pushes. A search of the plan, implement and complete YAML for git commit, git push and gh pr found only the forbidding lines, so the bot body must order the commit itself. Consequence (inference): a plan approval stop has to be written in the bot body between plan and implement. [SOURCE: .skilled/commands/speckit/assets/speckit-implement.yaml:70] [SOURCE: .skilled/commands/speckit/assets/speckit-implement.yaml:93] [SOURCE: .skilled/commands/speckit/assets/speckit-implement.yaml:95] [SOURCE: .skilled/commands/speckit/assets/speckit-implement.yaml:10]
5. deep:review :auto has no autopilot mode and needs review_target, a spec_folder that is a child phase of a phase parent (a plain packet is refused) and maxIterations, which has no default. All three can be passed as arguments, so none blocks a well-written bot body. [SOURCE: .skilled/commands/deep/review.md:59] [SOURCE: .skilled/commands/deep/review.md:91]
6. deep:loop needs a situation and, for a new loop, a round cap even under :auto. :confirm stops at an approval gate. :auto with a mutating item needs a second executor to review the verify cells before the pin, and protected-file, goal, cap and binding changes stay operator-only. No file shows /deep:loop running inside a bot, and a word search for bot or bots in deep-loop.yaml and loop.cjs found nothing, so a loop graph cannot run bots as items except through ordinary shell verbs (inference). [SOURCE: .skilled/commands/deep/loop.md:15] [SOURCE: .skilled/commands/deep/loop.md:18] [SOURCE: .skilled/commands/deep/loop.md:77] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:129]
7. Commit in a linked worktree: the default sandbox is workspace-write. cli-codex applies its own sandbox and is never wrapped, and the research strategy records a test where codex workspace-write refused git add and git commit in a linked worktree. claude-code, opencode and pi can only take a write run when the repo config sets seatbelt: required on macOS; that profile makes the worktree and common git folders writable and a real commit was proven with a stub child. danger-full-access needs the operator's install-time flag. vibe accepts no write mode. [SOURCE: specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/deep-research-strategy.md:252] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:173] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:314] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md:54] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:166] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md:66]
8. A wrapped claude-code workspace-write run still gets --permission-mode acceptEdits, an approval gate. Whether its Bash git commit is approved in print mode inside a bot is UNKNOWN (inference: it depends on the repo's permission allow rules). The seatbelt commit proof used a stub, not a live claude child. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:529] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1072] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md:54]
9. Push and pull request are not the child's job for speckit (autopilot forbids push). The bots runner opens the pull request after a completed run from commits in its own tree. [SOURCE: .skilled/commands/speckit/assets/speckit-implement.yaml:95] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md:51]
10. Subagents: the claude child command denies only AskUserQuestion by name, so the Task tool is not denied by argv. A codex bot cannot start a codex inside its own run (recursion guard), so its deep:review recipe runs iterations in-process, which removes the fresh-context reviewer. Whether speckit's @review and parallel Task steps work under codex, opencode or pi bots is UNKNOWN. [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4638] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:12] [SOURCE: .skilled/commands/speckit/assets/speckit-complete.yaml:694]
11. Resume context is the parked run's exact prompt plus the question, offered options, answer text, approved arguments and grant scope. No output or transcript of the earlier run is added to the prompt. Only cli-pi and cli-claude-code have session resume flags; other kinds rely on the files in the reopened tree. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:859] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:288]
12. Routine is a block inside one bot definition that renders its trigger, with does, until_check and at most 10 continuations. It does not run other bots. Since every non-resume run gets a new branch from HEAD (iteration 2), a continuation does not build on the previous run's commits (inference). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:650] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/routine.ts:25] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:522]
13. Live evidence: none found that a bot ran a speckit or deep command. Recipes exist that call /deep:review and /deep:{mode}:auto, but their packets say whether a full loop fits one run is UNKNOWN and the manual bot run is not done. Search: implementation summaries under specs/system-skilled-bots and specs/system-deep-loop for bot near /speckit: or /deep:, and for the two recipe names. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/implementation-summary.md:146] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling/implementation-summary.md:154] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:12]

### Carrier recommendation
| Bot | Carrier (inference) | Why the others lose |
|---|---|---|
| Ticket to pull request | One bot, one run per stage of the gate: plan, NEEDS DECISION, then resume into implement, review, commit; `:autopilot` or pre-bound `:auto`; claude-code, opencode or pi with seatbelt | Chain: no payload, new branch per step, stalls after an answer. Routine: a trigger block, carries no second stage. Loop graph: unproven in a bot, needs operator pin and second executor |
| CI and bug fixer | One bot, one run, fix rounds counted inside the body; no full speckit workflow | Chain: the fix step would not see the diagnosis tree. Routine `continue`: each run starts a new branch. Loop graph: setup and pin cost more than a short fix |
| Review and fix rotation | One bot, one run: bounded `/deep:review` (small `--max-iterations`) then fix and commit, on a seatbelt-wrapped kind | Chain: the fix bot's new tree lacks the uncommitted report. Routine: fine as the cron trigger, not as the step carrier. Loop graph: rotation mode fits in shape, but no bot run of it exists. Codex: cannot commit in the worktree |
| Upkeep | One cron bot (routine block, `does: act` or `tell`), one bounded task per fire | Chain: no payload needed or carried. Long speckit run: one-hour ceiling. Loop graph: needs a fresh operator-approved contract |

Main risk for all four: every stage between two human gates must finish inside 3,600 s, and no live run shows that a full speckit or deep workflow does.

## Questions Answered
- None in full. Setup, sandbox and time limits are settled from code; whether a full workflow fits and completes in one bot run is UNKNOWN without a live run.

## Questions Remaining
- Can a bot run a Skilled workflow such as /speckit:plan, /speckit:implement, /deep:review or a /deep:loop graph headless inside its time and sandbox limits, and which building block should carry a multi-step factory loop? (partly answered)
- How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today? (resume context settled; ClickUp and GitHub answering open)
- The other seven open questions, unchanged.

## Ruled Out
- Chain, routine continuation and loop graph as v1 carriers, for the reasons in the table.

## Dead Ends
- None definitive.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: the seatbelt implementation summary speaks of four wrappable kinds while the code lists three; the code is followed. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:65]
- Missing dependencies: no live bot run of a workflow; the codex commit refusal is taken from the strategy record and was not re-tested.
- Partial success: none. The complete workflow's auto setup table was not read row by row.

## Sources Consulted
- .skilled/commands/deep/assets/deep-loop.yaml
- .skilled/commands/deep/loop.md
- .skilled/commands/deep/review.md
- .skilled/commands/speckit/assets/speckit-complete.yaml
- .skilled/commands/speckit/assets/speckit-implement-presentation.txt
- .skilled/commands/speckit/assets/speckit-implement.yaml
- .skilled/commands/speckit/assets/speckit-plan-presentation.txt
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
- .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
- .skilled/skills/system-skilled-bots/runtime/lib/posture.ts
- .skilled/skills/system-skilled-bots/runtime/lib/routine.ts
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
- .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md
- specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling/implementation-summary.md
- specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/implementation-summary.md
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/deep-research-strategy.md

## Assessment
- New information ratio: 0.81
- Questions addressed: headless workflows and carrier; gate resume context.
- Questions answered: none.

## Reflection
- What worked and why: following the executor kind from definition to argv showed that sandbox choice decides whether a bot can commit at all.
- What did not work and why: searching summaries for live runs gave only statements that none was made.
- What I would do differently: ask the operator early for one live run.

## Recommended Next Focus
Stuck-loop limits and reviewer independence: CI rounds, retries, spend, duplicate pull request guards in the runtime and the reference repositories, and a review step that works when a bot cannot dispatch a fresh reviewer.
