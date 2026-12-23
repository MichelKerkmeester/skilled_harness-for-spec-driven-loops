# Cross-check of iteration 9

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Verdicts: {'confirmed': 6, 'partly_wrong': 17, 'unverifiable': 2, 'refuted': 1}

## Design impact

1. Thin bodies: decide how shared instructions are approved. Skill references are pinned, so each fix stops the bots until re-approval; commands read by path and precheck or postcheck scripts are not pinned, so changes take effect unseen. Either extend approval to those files or accept re-approval as the update step. Do not plan on 'fixes reach existing bots' as automatic.
2. Gates: do not let a repo-local postcheck script be the only judge, because the run can edit it in its own worktree. Take the check from a pinned or out-of-tree copy.
3. User recipes: drop 'pass --recipes-dir through /bots:create', since that command runs no script. Ship the four bots as recipes and document recipe-instantiate.cjs --recipes-dir for private ones, or change the recipe path in both create workflows. Add deliver and base to the template or recipes, and a setup step for the github block.
4. Testing: an acceptance run opens a real pull request once GitHub is configured and also approves the bot. A no-effect mode must skip approval, secrets, connectors, channel delivery and pull request delivery, not just the last.
5. Recipe updates: a version report needs real version bumps plus stored parameter values and a recipe digest at creation; otherwise it cannot separate user edits from upstream changes.
6. Cloud stage: keep it out of the first build. When it comes, start from the routine adapter in cloud-spike.cjs, require an operator-made routine whose saved prompt opts in to the fire payload, record the chosen branch as vendorBranch, add a handed-off outcome and expiry for pending records, and require GitHub webhook intake. The 65,536-character limit and missing idempotency key are now confirmed on the vendor's API page. One operator-run live fire still comes before any code.

## Verdicts

### Finding 1: recipes are copy-once

**confirmed**. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/assets/recipes/README.md:18,20: exactly two files, 'none of them needs a new key', and 'a later change to a recipe never reaches a bot already made from it'. Eight recipe folders are on disk, each bot.txt opening with an '# Origin: recipe <name> 1.0.0.0' comment.

### Finding 2: /bots:create writes only BOT.md, no shell, hub gallery only

**confirmed**. .opencode/commands/bots/assets/bots-create-auto.yaml:18-20 (allowed_targets is only BOT.md; 'runs no shell command'), :43 (hard-coded hub recipe path; a recipe name may hold only lowercase letters, digits and hyphens, so a path cannot be passed). create.md:4 grants Read, Write, Edit, Grep, Glob. recipe-instantiate.cjs:15 has --recipes-dir.

Correction: True for the slash command. Missing: recipe-instantiate.cjs is documented as an operator route (recipes/README.md:77-83) and already takes a private recipes folder, runs the checker and prints the commands.

### Finding 3: acceptance stub docs disagree

**confirmed**. bot-definition.md:74 ends 'the create mode may write the stub and never runs it'. bots-create-auto.yaml:18-20 allows only BOT.md, and skilled-bot-creation/SKILL.md:47-53 names only BOT.md.

### Finding 4: no dry run; acceptance is one real run judged on outcome and answerContains; PR opening is inference

**partly_wrong**. bots.cjs:5329-5386 calls the normal runBot with request kind manual and judges only outcome and answer. runner.ts:3373-3418 then calls deliverPullRequest for any completed run with deliver, with no acceptance exemption. pull-request.ts:573-575 returns none/no-commits without commits and fails github-unconfigured without a github block. bots.cjs:140 has 'schedule preview'; bots.cjs:187-193 has 'fixture propose|check'.

Correction: That acceptance can open a real PR is a code fact, not inference, but only when the run completes, uses a worktree, has commits and bots/config.json has a github block. The test surface also includes a no-effect schedule preview and fixture check, which are omitted; each fixture sample is also a real runBot call (bots.cjs:1660-1680). acceptance.json's optional prompt can narrow what the run does. Citing bots.cjs:191 for this is wrong: that line is the fixture check help.

### Finding 5: checker and recipe gate; a command-made bot is unchecked until /doctor:bots

**partly_wrong**. bots-create-auto.yaml:47-48 says not to run the checker and hands off to /doctor:bots. recipe-instantiate.cjs:18-24 and recipes/README.md:83 say the script path runs bot-check on the written bot straight away. The cited recipe-instantiate.cjs:57 is only the GATE_IDENTITY constant.

Correction: The statement holds for the command only. The script fill checks at once and prints operator commands only on a pass. Cite recipe-instantiate.cjs:6-24. The gate covers shipped recipes by default and a user's own folder with '--check --recipes-dir <path>'.

### Finding 6: shared versus copied parts, no include key, workflows pass no prompt

**partly_wrong**. definition.ts key list has no include or extends key; workflow.ts:34,37 allows only what/start/steps and id/bot/precheck/needs. But approval.ts:14-21 pins each {ref:} skill's SKILL.md bytes, and bot-definition.md:60,62 says a changed skill body refuses skill-changed and a changed reference refuses definition-drifted.

Correction: Skills are shared but not live for unattended runs: a changed SKILL.md stops every bot naming it until re-approval. Only the runtime, called commands and called scripts are live without re-approval. The UNKNOWN is answered: approval hashes BOT.md, bots/config.json, AGENTS.md and referenced SKILL.md files only. Scripts called by precheck or postcheck and command files named in the body are not pinned.

### Finding 7: reference repos extend by copies or fragments

**partly_wrong**. agentics-main/README.md:114 (imports) and :152 (gh aw update), and cc-sdd-main/README.md:176, hold. Archon-main/README.md:192 is the telemetry section: 'Bundled ancestry' is a sent field that classes a copy as identical or modified. Archon precedence is documented at Archon-main/packages/docs-web/src/content/docs/reference/workflow-language.md:2363 (bundled < ~/.archon/workflows/ < repo .archon/workflows/) and guides/index.md:46 (same-named workflows override bundled ones).

Correction: Archon does not keep bundled workflows as ancestors for updating copies; it only reports similarity in telemetry. Its extension model is a three-level override by name, plus includes. Archon precedence is known. fabro supports user-level workflows in ~/.fabro/workflows/ (docs/public/changelog/2026-03-13.mdx:23-25); I did not find its project-versus-user order.

### Finding 8: claude-cloud delegate cannot work headless; Codex not verified live

**confirmed**. delegate.ts:229 builds '--cloud=<task> --output-format json'; :725-733 polls a local reply file. decision-record.md:60-81 records 'Error: --cloud requires an interactive terminal' and 'would end started-unknown every time'; :84 records the Codex leg as not run.

Correction: Add from decision-record.md:81: even with a terminal the CLI printed no JSON and no 'Session ID:' line, so the parser would find a URL but no id. A pseudo-terminal wrapper alone would not fix it.

### Finding 9: vendor branch learned only from vendor output; delegateBranch only declared

**partly_wrong**. grep over the runtime finds delegateBranch at dispatch.ts:245 (declaration) and runner.ts:2840 (passed the run's local branch). dispatchDelegate (dispatch.ts:1177-1204) never reads it. event-intake.ts:277-278 skips an empty vendorBranch.

Correction: The runner does set the value; dispatch drops it. The field is documented as the record's branch fallback, not as a branch the vendor must push. The no-match conclusion stands. A bot can already ask for a branch in its task text; what is missing is recording that name as vendorBranch.

### Finding 10: routine fire facts

**confirmed**. I fetched https://platform.claude.com/docs/en/api/claude-code/routines-fire.md: line 90 'Maximum 65,536 characters', line 144 'There is no idempotency key', line 68 'does not stream session output or wait', lines 24 and 138 no read access. https://code.claude.com/docs/en/routines.md confirms preview, 30 per hour per task, claude/ branches unless the prompt directs otherwise, and commits carrying the user's GitHub user.

Correction: The four 'not found' facts are now confirmed, on the routines-fire API page rather than the cited one. There is also a separate limit of 100 API fires per hour per account.

### Finding 11: recommend cloud only for the implement stage of large tickets

**unverifiable**. A judgment. runner.ts:2701-2707 shows delegated runs lose the stall, output and stuck judges, and :2790 skips egress enforcement, which supports keeping gates local. No live fire has tested the benefit.

Correction: Keep as a judgment, later than the four local bots. The cloud PR is authored as the user, so a required separate approval may block them.

### Walkthrough 1: no recipe fits, commit-reviewer closest

**partly_wrong**. recipes/README.md:26-35 shows no recipe opens a PR. commit-reviewer/bot.txt has isolation shared, delivery local-only, secrets github-token, a cron trigger and a body forbidding other file changes.

Correction: That no recipe fits is right. 'Closest' is weak: a PR-opening docs bot must reverse its isolation, delivery and body, so the template or a new recipe is a better start. No shipped recipe uses deliver: pull-request.

### Walkthrough 2: /bots:create stops on existing bot or bad characters

**partly_wrong**. bots-create-auto.yaml:43 stops on an existing BOT.md only when a recipe is given; :46 edits an existing file otherwise. :45 confirms the character limit.

Correction: Both stops apply only to the --recipe path. Without a recipe the command edits an existing bot. Only recipe parameters are limited; a postcheck written through the edits input or by hand may hold quotes or &&.

### Walkthrough 3: the user rewrites body and fields by hand

**partly_wrong**. bots-create-auto.yaml:36 'edits: The fields and standing instructions the request names', :46-47 writes them; skilled-bot-creation/SKILL.md:16-20 covers changing an existing bot's isolation or delivery. bot-template.txt has no deliver or base key; bot-definition.md:52 lists them as accepted extra keys.

Correction: The command can write the body and fields from the request. What is missing: the template omits deliver and base, and SKILL.md:73 says to escalate on a field the template does not carry. AGENTS.md and acceptance.json stay manual. The template:54 citation is about skill references and does not support the step.

### Walkthrough 4: run /doctor:bots

**confirmed**. bot-definition.md:82-88 describes the hand-off and the read-only checker.

### Walkthrough 5: hand-write acceptance.json, then a live acceptance run

**partly_wrong**. bot-definition.md:74 and bots.cjs:5357-5371 confirm a live run. runner.ts:1973-1995 shows a manual-kind run also writes the definition approval.

Correction: The test run also approves the exact BOT.md, AGENTS.md, bots/config.json and referenced skills for unattended use. Testing an unreviewed bot approves it.

### Walkthrough 6: arming and re-approval

**partly_wrong**. approval.ts:236-243 and :285-304: approval comes from schedule install, bots enable or a manual run, and covers bots/config.json too.

Correction: Re-approval is also needed after an edit to bots/config.json, which would stop all bots in the repository at once, and after a change to a referenced SKILL.md.

### Walkthrough 7: later fixes reach the bot only through shared parts

**partly_wrong**. recipes/README.md:20 confirms the copy. approval.ts:255-266 makes a referenced skill change a drift refusal.

Correction: A fix in a referenced skill first stops the bot's unattended runs until an operator approves it again. Runtime, command and script fixes arrive without re-approval.

### Table: which stage may move to the cloud

**unverifiable**. Marked inference; it matches the scout's judgment table in scratch/scout-cloud-agents.md section 3, so it is not independent evidence.

Correction: For Upkeep, local cron exists and routines run at most hourly, so cloud gains only the laptop-off case. This repository's D014 (decision-record.md:52) plans an always-on VM, which also covers that case.

### Handover needs list

**partly_wrong**. https://code.claude.com/docs/en/routines.md, also in source-snapshots/iter-009/routines.md: fire text arrives in a <routine-fire-payload> block labelled untrusted, and 'a routine's saved prompt must opt in to acting on fire text' or it is 'inert context'. Line 383: runs start from the default branch unless the prompt says otherwise.

Correction: Add a pre-made routine per repository whose saved prompt opts in to the payload and names how to read the base branch, target branch and draft PR request. Those instructions in fire text alone would be ignored. The routine, API trigger and token are made by hand in the web UI.

### Proposed change 1: thin bot bodies calling a shared command or skill

**partly_wrong**. Feasible: scheduled-deep-review/bot.txt:12 already tells the child to read .skilled/commands/deep/review.md and follow it. But approval.ts:14-21 pins only SKILL.md references, and bot-definition.md:60 caps inlined skills at 16,384 bytes each and 20,480 in total.

Correction: No new key is needed. With skill references, fixes reach bots only after re-approval. With a command read by path, fixes arrive at once but unpinned, so a run with write access or a merged PR could change a bot's instructions without an approval. The plan must choose or extend the pin.

### Proposed change 2: /bots:create passes --recipes-dir and writes acceptance.json and AGENTS.md

**partly_wrong**. bots-create-auto.yaml:20,43 and create.md:4: the command never calls recipe-instantiate.cjs and has no Bash, so there is nothing to pass the flag to.

Correction: Will not work as written. Either change the hard-coded recipe path and input rules in both workflow YAMLs, or document recipe-instantiate.cjs --recipes-dir, which works today. Writing two more files also needs the allowed_targets, invariant, SKILL.md and create.md text changed.

### Proposed change 3: recipe version report from the origin comment

**partly_wrong**. recipes/README.md:49 fixes version at 1.0.0.0; recipe-instantiate.cjs:47,190-192 accepts any four-part version and checks the comment matches.

Correction: Works only once recipe versions are actually bumped and README:49 is changed. A useful diff needs the old recipe text and the filled parameter values, and the bot stores neither; comparing with today's recipe mixes user edits with upstream changes. Bots made from the bare template have no origin.

### Proposed change 4: no-effect test mode

**partly_wrong**. No such verb was found in bots.cjs. bots.cjs:5362-5371 uses the full runBot path, which also writes approval (runner.ts:1984). Fabro has this shape: fabro-main/docs/public/reference/cli.mdx:89 'preflight' and :355 '--dry-run'.

Correction: Useful, but skipping PR delivery alone does not make a run effect-free: the child can still use its vault secret, connectors and network, the precheck runs in the live checkout (runner.ts:2327), and the run approves the definition. The mode must also withhold secrets and apps, skip channel delivery and skip approval.

### Proposed change 5: routine-fire transport

**partly_wrong**. scripts/cloud-spike.cjs:427-490 already has a routine adapter against fakes, with a loopback guard, no redirects, 4xx treated as not created and 5xx or a timeout as started-unknown. The runner writes a pending pull request for every delegated run whatever its end state (runner.ts:3360-3372). event-intake.ts:349 closes it only on a GitHub pull_request 'opened' event.

Correction: Start from the spike adapter. Also needed: a saved prompt that opts in to the payload, a new outcome for 'handed off' (today any state but finished is a timeout or error, dispatch.ts:1187-1191), the chosen branch recorded as vendorBranch, and a working GitHub webhook intake. 'No retry on unclear responses' is right, though the vendor page suggests backoff on 500; a 429 with Retry-After is safe to retry.

### Remaining question: what approval covers beyond BOT.md and AGENTS.md

**refuted**. approval.ts:7-21 and :236-243 state it, and bot-definition.md:62,70 documents it.

Correction: Not unknown: BOT.md, bots/config.json, AGENTS.md and the SKILL.md of each {ref:} skill. Inlined skills are pinned separately by install or last-run digests (skills.ts:480-505). Nothing else is covered.

## Missed

- Fire text is treated as untrusted data: the routine's saved prompt must explicitly opt in to the <routine-fire-payload> block or the task text is ignored. https://code.claude.com/docs/en/routines (section 'Trigger a scheduled task'), also in the iteration's own snapshot source-snapshots/iter-009/routines.md. This changes the whole handover design.
- A manual or acceptance run writes the unattended-use approval for the current definition: /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1973-1995 and approval.ts:14-17.
- Approval also covers bots/config.json, so one edit to repository settings makes every installed bot refuse as definition-drifted: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:236-243.
- Postcheck runs in the run's own work folder (runner.ts:3172-3173) and its script is not pinned by approval. A bot with write access can change the script that judges it, for example a test script in the worktree. The factory's gates cannot rely on a repo-local postcheck script alone.
- deliver: pull-request needs a github block in bots/config.json and fails github-unconfigured without it: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:575. The fifth-bot walkthrough omits this setup step.
- I found no draft option in pull-request.ts (search for 'draft' returned nothing), so local factory bots cannot open draft pull requests today, while the cloud handover asks for one.
- The operator script route already supports a user recipe folder with an immediate check: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:14-24 and assets/recipes/README.md:77-83.
- The bot template omits deliver, base, delegate, gateway, egress and executor (skilled-bot-creation/references/bot-definition.md:52), and the create mode is told to escalate on fields the template lacks (skilled-bot-creation/SKILL.md:73). A factory bot needs deliver and base.
- A routine adapter against fakes already exists: .skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:427-490. The iteration proposes the transport as new code.
- Every delegated run is recorded as pull request pending, including timeout and started-unknown, even without a deliver key: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3360-3372. Stale pending records come from failed starts as well as slow ones.
- Archon's documented override order (bundled < home < repo) is a ready model for repo recipes: specs/system-skilled-bots/context/repositories/Archon-main/packages/docs-web/src/content/docs/reference/workflow-language.md:2363. Fabro's preflight and --dry-run are prior art for the no-effect test: specs/system-skilled-bots/context/repositories/fabro-main/docs/public/reference/cli.mdx:89,355.
