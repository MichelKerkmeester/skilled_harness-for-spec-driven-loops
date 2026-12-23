# Iteration 2: The bots runtime side of a ticket to pull request loop

## Focus
What an event, a chain and a queue item pass to a bot today, how worktree, branch and pull request are tied to a run, and the smallest change so one ticket reaches one pull request.

## Actions Taken
- Read event-adapters.ts, the render and enqueue paths in event-intake.ts and request-record.ts, followChain and queueReadySteps in request-drain.ts, chain planning in chain.ts.
- Read the prompt build, worktree and delivery paths in runner.ts, dispatch.ts, isolation.ts and pull-request.ts, bot-definition.md and the recipe heads. Nothing was run.

## Trace
- Event: intake renders allow-listed fields, builds a request, the drain dispatches it, the runner builds the prompt, makes a new tree and branch, and delivers from that branch.
- Chain: a completed queued run of step 1 queues later steps with no prompt; each makes its own tree and branch.
- Queue item: its prompt field reaches the child as an untrusted block; everything else (packet, branch) comes from the definition or a new tree.

## Findings
1. Event intake gives a bot only allow-listed top-level fields: ClickUp 'event' and 'task_id', GitHub 'event' and 'action', Linear 'event', 'action', 'url'. No title, body or comment reaches the prompt, and a GitHub run does not even learn the issue number. ClickUp polling builds the same two fields. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:134] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:360] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:733]
2. A run prompt is composed of the exemption line, one bound spec folder line, goal, working place, memory, skills, decision marker, run end, commit trailer, AGENTS.md, bot body and then the request text, wrapped as untrusted data unless it is an answer. The whole prompt is capped at 32,000 characters and an oversize prompt is refused, so ticket text can travel in the request prompt if it is bounded. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:771] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:826] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:869] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:557] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2451]
3. A manual or CLI enqueue can already carry free text: 'bots enqueue --prompt' is written to the request. A bot run cannot use it, because enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:1425] [SOURCE: .skilled/bin/bots.cjs:515]
4. Chain requests are built from the step's bot, a chain key and the workflow id only, with no prompt, delivery or payload, so step 2 knows nothing about the ticket, the earlier answer or the earlier branch. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:591] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:594]
5. A chain stops at a human gate: only a completed run is followed, a resume request is kind 'resume' from source 'answer', and followChain returns nothing for it unless the source is 'chain'. A test asserts 'starts no chain from a resume request'. So a parked chain step that is later answered never queues the next step. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:623] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:639] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:873] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:684] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:787]
6. Every non-resume run with isolation worktree creates a new numbered branch worktrees/NNN-<bot-id> from the checkout's HEAD commit, not from the delivery base and not from an earlier step's branch. A resume is the only path that reopens a tree and keeps its branch. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:506] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:523] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:535] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2498] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2539]
7. Pull request delivery is tied to one run's own tree: it runs only for a completed run, needs at least one commit since that tree's base commit, finds an existing pull request only by the same head branch and base, takes the title from the tip commit subject and writes a fixed body with run and bot id. The ticket id appears only if the bot puts it in the commit subject. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3390] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:571] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:573] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:606] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:616] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619]
8. The spec folder is static per bot definition (or inherited from the parked item on resume). Without spec_folder the prompt says 'Write no spec documents', so today no per-ticket packet can be bound by an event. The goal slice and spec_validate act only on the bound folder. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2165] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:826] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2611] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2676] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:58]
9. Precheck runs in the source checkout before the tree exists, while postcheck runs in the run's work directory. A scripted verify for a factory bot belongs in postcheck, whose failure marks the run failed after the child ends. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2327] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3173]
10. Only one of the eight recipes is event started (clickup-code-review, local-only, worktree). Eight recipe files show no chain or deliver: pull-request among the lines searched (kind, source, events, isolation, deliver, base, spec_folder, workflow, chain, enqueue), so no ticket to pull request recipe exists. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt:4] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/README.md:30]
11. Inference: the smallest first ticket to pull request bot is ONE bot and ONE run: event trigger, isolation worktree, deliver pull-request with base, spec_folder on a parent, secret or app for the ticket fetch, postcheck for verify. A [NEEDS DECISION] plan gate parks the run and the resume reopens the same tree and branch and re-sends the parked prompt, so ticket id, packet and branch stay together and the pull request opens when the resumed run completes. This needs no runtime change for ClickUp. It does need the whole plan, implement and review work to fit the per-run time bound, whose maximum I did not check (UNKNOWN). [INFERENCE: based on findings 2, 6, 7, 8 and the parked prompt comment] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2498] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2611]

## Runtime gaps and smallest fixes (fixes are inference)
- G1 GitHub event has no issue number. Fix: let the adapter render named dotted paths (issue.number, pull_request.number, repository.full_name) with the existing readEventPath; ClickUp needs nothing for the id.
- G2 No ticket text. Fix: no runtime change for v1: the bot fetches the task with a vault secret or app, treats it as untrusted and copies what it needs into the packet. Later: the intake fetches and appends bounded text to the request prompt.
- G3 No per-ticket spec packet. Fix: v1: bind spec_folder to a phase parent or track and have the body create or reuse the child named by the ticket id. Later: an optional specFolder on the request that overrides definition.specFolder.
- G4 Chain carries nothing. Fix: v1: do not use a chain; one bot, one run, one tree, with plan, implement, review as steps inside it. Later: chain progress stores a work item {ticketId, request prompt, specFolder, branch} that queueReadySteps copies to each request.
- G5 Each step gets a new branch. Fix: v1 as G4. Later: the chain work item names the tree handle and the next step reopens it with reopenBotWorktree instead of creating one; put deliver only on the last step.
- G6 Answered gate does not advance a chain. Fix: let followChain recover the parked run's chain link on resume (store it on the needs-you item and resume request).
- G7 Two events for one ticket make two runs, branches and pull requests. Fix: a ticket-scoped key: dedupe or reopen by (bot, ticket id) before creating a tree; v1: the body checks for an open pull request naming the ticket id and stops with [NO-UPDATE].
- G8 Tree starts from checkout HEAD, pull request targets base. Fix: when deliver is set, create the tree from origin/<base> (inference: a checkout on another branch would otherwise put unrelated commits in the pull request).

## Ruled Out
- A workflow chain as the carrier for the first ticket to pull request bot: no payload, new branch per step, stalls after an answered gate.
- A bot enqueueing its own next step with --prompt: enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:515]

## Dead Ends
- None definitive.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: one rg looked for a CLI under runtime/scripts, which does not exist; the CLI is .skilled/bin/bots.cjs.

## Sources Consulted
- .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts
- .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts
- .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
- .skilled/skills/system-skilled-bots/runtime/lib/chain.ts
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts
- .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts
- .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md
- .skilled/bin/bots.cjs
- .skilled/skills/system-skilled-bots/assets/recipes/README.md

## Assessment
- New information ratio: 0.85 (7 new, 3 partly known from the strategy pre-checks, 10 findings).
- Questions addressed: runtime pass-through, headless workflows (partly), gate resume (partly).
- Questions answered: runtime pass-through.

## Reflection
- What worked and why: following the prompt field from intake to buildBotPrompt exposed every place where ticket context is dropped.
- What did not work and why: a guessed runtime/scripts path cost one call.
- What I would do differently: list the runtime folder before searching for a CLI.

## Questions Answered
- What does the bots runtime do today when an event, a chain or a queue item starts a bot, and what must change so a ticket's text and id, one spec packet and one branch travel through every step to one pull request?

## Questions Remaining
Nine of the ten. Partly informed: Can a bot run a Skilled workflow such as /speckit:plan, /speckit:implement, /deep:review or a /deep:loop graph headless inside its time and sandbox limits, and which building block should carry a multi-step factory loop? and How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today?

## Recommended Next Focus
Headless fit of /speckit:plan, /speckit:implement and /deep:review in one bot run: command setup questions under AI_SESSION_CHILD, maximum timeoutSeconds and maxDurationMinutes in definition.ts, commit and push inside each executor sandbox, and what the parked prompt and answer carry on resume (needs-you.ts, answer.ts).
