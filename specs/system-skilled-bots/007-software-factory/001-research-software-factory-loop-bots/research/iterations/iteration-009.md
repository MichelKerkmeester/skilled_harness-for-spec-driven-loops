# Iteration 9: Making a fifth bot, and cloud agents as a second stage

## Focus
How a user extends the factory, what is copied or shared, how a bot is tested, and which stage may move to the cloud. Loop shapes, profile, gates, limits, reviewer independence, untrusted input and ClickUp belong to other iterations.

## Actions Taken
- Read /bots:create and its auto workflow, the recipe README and gate script, the creation skill and definition reference, the delegate module and its runner and dispatch call sites.
- Searched four reference READMEs for extension mechanisms, read scratch/scout-cloud-agents.md, reopened the routines page. Nothing was run; no bot, test or cloud task started.

## Findings
1. Recipes are copy-once: two files (bot.txt, recipe.json) become one BOT.md whose tokens are filled and keeps only an origin comment; a later recipe change never reaches a bot already made. All eight recipes use existing keys and runtime. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/README.md:18] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/README.md:20]
2. /bots:create writes only bots/<id>/BOT.md, runs no shell command and no checker, and takes recipes only from the hub gallery. The instantiate script has --recipes-dir, but the command does not expose it, so a user's own recipe is not reachable through /bots:create (inference from the hard-coded path). [SOURCE: .opencode/commands/bots/assets/bots-create-auto.yaml:20] [SOURCE: .opencode/commands/bots/assets/bots-create-auto.yaml:26] [SOURCE: .opencode/commands/bots/create.md:4] [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:15]
3. The two docs disagree on the acceptance stub: bot-definition.md says the create mode may write bots/<id>/acceptance.json, the create workflow allows only BOT.md. Neither the create steps I read write AGENTS.md or a stub. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:74] [SOURCE: .opencode/commands/bots/assets/bots-create-auto.yaml:19]
4. No static dry run of a bot exists in the lines searched (rg 'dry.?run' in bots.cjs hits host redeploy only). Testing before live is bot-check (static, read only), then bots run <id> --acceptance --yes, which is one real and possibly billed executor run judged only on outcome and answerContains. Inference: a deliver: pull-request bot would open a real pull request during that test. [SOURCE: .skilled/bin/bots.cjs:150] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:74] [SOURCE: .skilled/bin/bots.cjs:191]
5. The checker is the definition gate and the recipe gate fills every shipped recipe with samples in a temp checkout and checks it; a create run through the command is not checked until the operator runs /doctor:bots. [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:57] [SOURCE: .opencode/commands/bots/assets/bots-create-auto.yaml:47] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:88]
6. Shared and live across bots: the runtime, skills named by reference in skills:, commands the body calls, and repo scripts a precheck or postcheck command calls. Copied: the whole BOT.md body. rg for include/extends/uses/partials keys in definition.ts found none, so there is no shared step block inside a definition; a workflow file only chains whole bots and passes no prompt. Whether approval covers a script called by postcheck is UNKNOWN. [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:54] [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:61] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:56] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:296]
7. Reference repos extend by editing copies or importing fragments: agentics imports shared/<name>.md fragments and updates added workflows with gh aw update; cc-sdd lets users edit templates and rules in its settings folder; Archon keeps bundled workflows as ancestors of user copies and records that ancestry. Override precedence in Archon and fabro is UNKNOWN (not read). [SOURCE: specs/system-skilled-bots/context/repositories/agentics-main/README.md:114] [SOURCE: specs/system-skilled-bots/context/repositories/agentics-main/README.md:152] [SOURCE: specs/system-skilled-bots/context/repositories/cc-sdd-main/README.md:176] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/README.md:192]
8. Delegate today: claude-cloud runs claude --cloud=<task> and waits for a LOCAL reply file <session_id>.txt, which a cloud VM cannot write (inference); a recorded live run showed claude --cloud needs an interactive terminal, so a delegated Claude run would end started-unknown every time. Codex cloud is not verified live. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts:229] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts:725] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:65] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:80]
9. The vendor branch is learned only from vendor output. delegateBranch appears in dispatch.ts at lines [245] only as a declaration (rg of that file), so the bot cannot name the branch the cloud must push; without a printed branch the pending pull request cannot be matched by the later pull_request event. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:245] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2840] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2930]
10. Routine fire is the smallest headless Claude start: research preview, text field capped at 65,536 characters, no idempotency key, returns a session id and URL without following the run, pushes to claude/ branches unless told otherwise, and commits carry the user's GitHub identity (quotes checked on the page: preview, branch, rate, identity; not found by exact search: size, idem, noread, nostream). [SOURCE: https://code.claude.com/docs/en/routines]
11. Recommendation (inference): cloud pays only for a self-contained, long or parallel stage that needs no local state and where an opened pull request is an acceptable result. First candidate: the implement stage of ticket to pull request for large, well specified tickets. Keep intake, plan, gates, verify, the review-fix verdict loop and CI log reading local. [SOURCE: specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2701]

### Walkthrough: a fifth bot
- 1. Pick a start: Example fifth bot: docs-drift, which updates docs after merges and opens a pull request. None of the eight recipes does this; commit-reviewer is the closest (it writes review files only). Manual: choose and read recipes. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/README.md:31]
- 2. Create: /bots:create docs-drift --recipe commit-reviewer. Writes one BOT.md. Stops if the bot exists, or a value holds characters outside letters, digits, space and . _ / * , @ + -, so a test command with quotes or && cannot be a parameter. [SOURCE: .opencode/commands/bots/assets/bots-create-auto.yaml:43]
- 3. Edit: Manual: rewrite the body, set trigger, isolation: worktree, deliver: pull-request, base, skills, postcheck. No AGENTS.md or acceptance.json is written for you. [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:54]
- 4. Check: Manual: run /doctor:bots (bot-check.cjs). [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:88]
- 5. Test: Manual: hand-write acceptance.json, then bots run docs-drift --acceptance --yes. This is a live run; there is no dry run. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:74]
- 6. Arm: Manual: run the printed operator commands (secret set, schedule install, enable). Any later edit needs re-approval or unattended runs refuse definition-drifted. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:62]
- 7. Later fixes: A fix to the recipe does not reach docs-drift; only fixes in the runtime, referenced skills, called commands and called scripts do. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/README.md:20]

### Which stage may move to the cloud (inference)
| Bot | May move | Stays local |
|---|---|---|
| Ticket to pull request | implement, large specified tickets | intake, plan, gate, verify |
| CI and bug fixer | later, fixes needing a clean machine | triage, log reading, reproduce |
| Review and fix rotation | optional extra hosted reviewer | rotation, verdict, fix loop |
| Upkeep | jobs that must run with the laptop off | short or local-state checks |

Handover needs: pushed base branch; self-contained task under 65,536 characters (goal, acceptance checks, forbidden paths, test command, open a draft pull request, write questions in the pull request); bot-chosen branch; prepared cloud environment; branch protection the user cannot bypass; a deadline; a local review before merge. (inference) [SOURCE: specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md:1]

### What must be added (inference)
- Keep bot bodies thin: a short body that calls a shared command or skill plus the repo profile (overlaps the profile iteration), so fixes reach existing bots. Needs no new key (inference).
- Let /bots:create accept a repo recipe folder (pass --recipes-dir), and optionally write acceptance.json and AGENTS.md.
- A recipe version report: compare the origin comment's version with the gallery and show the diff; never rewrite automatically. Recipes are all 1.0.0.0 by format today.
- A no-effect test mode: render the composed prompt and resolved gates without an executor, and an acceptance run that skips delivery.
- Cloud: a routine-fire transport with a bot-chosen claude/ branch, a 65,536 character check, no retry on unclear responses, end the run at once as pull request pending (do not hold the lease), and expire a stale pending into a needs-you item. The token becomes a new stored secret.

## Questions Answered
- How should users make more factory bots (recipes, templates, a create command, shared step blocks, a validation gate), and when and how should cloud agents such as Claude cloud scheduled tasks, the GitHub Action or Copilot take over a stage as a second step? (design answer; the cloud path is unproven live)

## Questions Remaining
- UNKNOWN: whether a routine obeys a named branch, opens a draft pull request and triggers CI; whether this repo's hooks and skill mirrors work in a cloud clone. One operator-run live fire would settle it.
- UNKNOWN: what definition approval covers beyond BOT.md and AGENTS.md (skill digests exist in installer.ts but I did not read the comparison).
- UNKNOWN: Codex cloud output shape and status read.

## Ruled Out
- The claude-cloud delegate as a working headless second stage today (recorded terminal requirement, local reply file).
- Recipes as a channel for later fixes (copy-once).

## Dead Ends
- None definitive beyond Ruled Out.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: acceptance stub writing (bot-definition.md against the create workflow), unresolved.
- Missing dependencies: none; the scout file was present.
- Partial success: tool budget reached; persisted page checked by exact string search, not reread whole.

## Sources Consulted
- .opencode/commands/bots/assets/bots-create-auto.yaml
- .opencode/commands/bots/create.md
- .skilled/bin/bots.cjs
- .skilled/skills/system-skilled-bots/assets/bot-template.txt
- .skilled/skills/system-skilled-bots/assets/recipes/README.md
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts
- .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
- .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
- .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md
- https://code.claude.com/docs/en/routines
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md
- specs/system-skilled-bots/context/repositories/Archon-main/README.md
- specs/system-skilled-bots/context/repositories/agentics-main/README.md
- specs/system-skilled-bots/context/repositories/cc-sdd-main/README.md
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md

## Assessment
- New information ratio: 0.8
- Questions addressed: the extension and cloud question
- Questions answered: the same one

## Reflection
- What worked and why: reading the create workflow next to the gate script exposed what the command leaves out.
- What did not work and why: keyword search of reference READMEs found little on override precedence.
- What I would do differently: open each reference repo's customization doc directly.

## Recommended Next Focus
Synthesis: join the thin-body bot shape with the repo profile and gate findings, and plan one operator-run live test of a routine fire before any cloud code.
