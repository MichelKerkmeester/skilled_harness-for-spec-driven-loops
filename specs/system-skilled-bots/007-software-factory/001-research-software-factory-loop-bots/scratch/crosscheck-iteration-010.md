# Cross-check of iteration 10

Verdicts: {'partly_wrong': 26, 'refuted': 3, 'confirmed': 22}

## Design impact

Overall: keep the core idea (Codex workspace-write edits, a host step commits and publishes, an operator poller starts work, a person merges). Four parts do not hold as written: a clone per bot, checking out a PR branch in the bot's own folder, a publisher that installs dependencies yet never runs repository code, and a phase 6 that carries the profile, recipes and three runtime changes. I read code only and ran nothing.

Corrected order of work. Each step can ship and be tested without a later one.
0. Decide the layout and probe it. Use one factory clone, serial, on the base branch, with one state root and one drain. Go or no-go checks: a queued run edits and passes the repo's tests; validate.sh runs inside the sandbox; git commit and an outbound request are refused; web search behaviour is recorded; a parked run is answered and resumes with its edits intact; a read-only reviewer runs on the second model. If tests cannot run in the sandbox, stop and take the fallback to the operator.
1. Repo profile, small version: base branch, test and setup commands, tracker, protected paths, limits. Keep it as a file the feeder and publisher read outside the bot's folder, so no runtime key is needed yet.
2. Publisher alone, tested on hand-made diffs with no AI: hardened commit, secret, path and test-deletion checks, exact commit push, find or open a PR, post a comment. No installs and no repository code in this process.
3. Feeder alone, tested against a stub: claims with an owner and stale rule, stored counts, one global hold while any question or unpublished work exists, daily run cap, tracker state on every ending including expiry.
4. Ticket bot. The publisher refuses a ticket without a recorded human approval; the feeder posts the plan text; no grant or bypass on this bot. Reviewers are CI and a person at this point.
5. Reviewer bot, with the diff supplied by the feeder.
6. Upkeep, started by the feeder on a timer, not by cron. It needs nothing from the fixer, so it comes earlier.
7. Work folder for a PR branch, separate from the folder that holds the bot definitions. This is the first real runtime change and must come before the fixer, unless the probe shows a restricted checkout is safe.
8. CI fixer, then 9. the review and fix rotation, using the same fixer and one shared attempt counter.
10. Runner commit, then 11. diff guard and pinned push in the runtime, replacing the publisher's commit part. Place the commit before the postcheck.
12. Profile in bots/config.json (reader shipped first), 13. recipes, 14. trial on a second repository, including how the feeder and publisher get installed there.
Later: defer instead of quarantine, per-ticket hold, tree setup, confined postcheck, webhooks, claude-code as second writer.

Size labels to correct: change 1 is large and should be split; change 2 is one small to medium change plus one large one; confinement makes changes 4 and 6 large; change 7 is medium to large; change 8 is medium.

Decisions only the operator can make:
- Whether the CI fixer, review rotation and upkeep may skip the plan stop. The recorded decision makes plan and pull request the default stops for every bot. Recommendation: skip it for the CI fixer and upkeep, and let the rotation ask only when a protected path is touched.
- First tracker, and which statuses the bots may change.
- Publisher identity: a GitHub App or a separate bot account, and where its key lives, since the child can read files.
- One serial clone for v1, or paying for worktree setup now to run in parallel. Recommendation: one clone.
- Whether CI may run agent-written code with repository secrets.
- Whether Codex full access is an acceptable fallback if the probe fails. Recommendation: no for bots that read ticket text.
- The limits: open PRs, fix attempts, runs per day, question expiry.
- Whether a repository without CI may use the factory at all. Recommendation: no.
- The scratch repository and tracker project for the probe, and approval to spend live model runs on it.

## Verdicts

### F1: codex workspace-write child edits and tests, host commits

**partly_wrong**. Direction holds. .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:77-85 admits cli-codex workspace-write without a wrapper. codex-main/codex-rs/protocol/src/permissions.rs:2360-2385 makes .git and a linked gitdir read-only. research/deep-research-strategy.md:413 records a tested refusal of git add and git commit in a linked worktree. runtime/lib/pull-request.ts:573 returns no-commits at zero. But fanout-run.cjs:4595 passes only approval_policy and --sandbox, so 'network off' is Codex's default, not something the bot pins. The operator's ~/.codex/config.toml has no network_access key today (grep), so the default applies now. No bot run has completed this way.

Correction: Keep the posture. Say network off is inherited from host Codex config and can change without a bot approval. Have the feeder check that setting, or pin it with a -c argument. codex-main core/src/config/mod.rs:2896-2920 also shows web search has its own mode, not turned off by the network setting: include it in the probe.

### F1: v1 uses isolation: shared in a dedicated clone per bot

**refuted**. runtime/lib/request-drain.ts drainQueue calls run({checkoutRoot: input.checkoutRoot}) and checks only request.target.identity, never target.path. ARCHITECTURE.md:336: 'a second clone of one repository shares it' (the state). installer.ts:1311-1320 and 1644-1648 refuse the same job label from a second clone (label-held-by-clone), and the drain is one job per identity. runner.ts leaseKey comment: it never holds a checkout path. So one drain in one clone runs every queued bot of that identity in that clone, whichever clone enqueued it.

Correction: Several clones of one repository do not give each bot its own folder by default. Choose one: (a) one factory clone for all write bots, serial, reset between runs; (b) a separate state root per clone, through the SKILLED_BOTS_STATE_ROOT pin or bots/config.json stateRoot, with its own drain, approvals, inbox and history. Whether two drain jobs with one label can coexist is not shown: the label guard looks at the job file, so assume no until checked. (c) Use worktree isolation and add the setup step. For v1, (a) is smallest.

### F1: the kept tree and its path are on the run record (isolation.ts:687, runner.ts:2569)

**partly_wrong**. Both lines describe worktree runs only. runner.ts:2582 sets workDir to context.checkoutRoot when there is no tree, and worktreePath is written only in the tree branches (2519 and 2569). F1 then recommends shared isolation for v1.

Correction: With shared isolation there is no kept tree and no tree path on the record. The publisher must know the clone path itself, tie the working-tree state to one run id, and publish before anything else runs there. The probe tests 'the tree is kept', which is the other design. Probe the same isolation v1 will use.

### F1/F2: publisher resets and installs before enqueue, yet 'never runs repo code'

**refuted**. iteration-010.md:20 has the publisher install the clone; line 23 says it never runs repo code. A package install normally runs lifecycle scripts from the repository. For F4 the feeder checks out an agent-written PR branch first (line 38), so those scripts can be agent-written and would run on the host beside the push credential. Lifecycle-script behaviour is general knowledge, not run here.

Correction: Split the roles. Install only from the trusted base commit with scripts disabled, or run the install inside the same confinement as the child with no push credential present. Never install a PR branch in the publisher process. Network-off Codex cannot install dependencies itself, so a PR that changes dependencies needs a defined blocked outcome.

### F1: runtime code later goes in runner.ts before delivery (3390)

**partly_wrong**. runner.ts:3172 runs postcheck and 3187 onward runs spec validation in workDir before 3390. Comment above 3355: 'Whatever the step meets, the run keeps its own exit.' A refusal at 3390 therefore cannot make the run fail.

Correction: Follow the independent study: commit in the clean branch after runner.ts:3168 and before the postcheck at 3172, then recheck the commit id before push. Pinned git options at pull-request.ts:210-230 are real and reusable.

### F1: claude-code with allow rules loses for now

**confirmed**. .claude/settings.json has permissions.allow []. dispatch.ts:1373-1376 lists roots as checkout, lineage folder, TMPDIR and git folders. seatbelt.ts:78 region holds an empty frozen table. fanout-run.cjs:2790-2801 says print mode refuses calls needing approval and exits 0. An allow rule, a table entry or an --allowedTools argument would have contradicted this; none is there.

Correction: Whether the temp folder is already covered depends on TMPDIR, so that part is conditional.

### F1: per-run sandbox loses because the child gets the push token

**confirmed**. runtime/lib/sandbox.ts:674-677 sets env[SANDBOX_GIT_TOKEN_ENV] when a git token exists. sandbox.ts:882-891 exports a bundle only when the tip moved.

Correction: Add the stronger reason: uncommitted edits are dropped, because export needs a new commit.

### F1: codex full access is the only no-change route that commits

**confirmed**. posture.ts:166-167 honours danger-full-access only with the install grant, and kindHonorsSandbox limits it to kinds with a preventive sandbox. Cross-check 003 reached the same result from the tests.

Correction: None. It has never been shown live in a bot.

### F1: the Phase 0 probe (seven observations)

**partly_wrong**. One bot run cannot test the queue, a second clone, a parked question or the reviewer. F3 depends on a Codex run parking and resuming, and needs-you.ts:850-875 rebuilds only a text prompt. The strategy file says sessions reopen on cli-pi and cli-claude-code only.

Correction: Add: the enqueue and drain route in the chosen clone layout; one park, answer and resume with uncommitted edits; validate.sh and the real test command inside the sandbox; one read-only reviewer run on the second model; a planted .gitattributes or symlink for the publisher. Give a fallback for each failure.

### F2: operator feeder with bots enqueue --key --prompt; no GitHub event; child cannot enqueue

**confirmed**. .skilled/bin/bots.cjs enqueueVerb passes options.key and options.prompt. bots.cjs:515 lists enqueue in CHILD_REFUSED_VERBS. definition.ts:43 is ['clickup']. request-queue.ts:230 returns duplicate on an existing marker.

Correction: The child refusal is a marker, not a security boundary (cross-checks 002 and 007). A duplicate stays a duplicate after a quarantine, so a failed key needs an operator requeue or a new attempt number in the key. Requests also need a running drain, which the design never mentions.

### F2: no postcheck as test gate

**confirmed**. runner.ts:197 PRECHECK_TIMEOUT_MS = 60_000, used at 3173. runPrecheck spawns /bin/sh on the host with commonEnv and calls child.stderr.resume(). POSTCHECK_FAILED is in NO_RETRY_FAILURES (request-drain.ts:220).

Correction: The result is that nothing outside the model proves the tests ran before the pull request opens. Repository CI is then the real gate, so a repository without CI must be refused by the feeder.

### F2: the skills are loaded by the body

**partly_wrong**. Cross-check 009: a {ref:} skill is digest-pinned and a change refuses the run until re-approval, inlined skills cap at 16,384 bytes each, and files read by path are not pinned. dispatch.ts:901-907 refuses a prompt over budget.

Correction: State which skills are pinned references and which are read by path. The target repository also needs a skilled tree and spec-kit dependencies readable inside the sandbox.

### F3: ticket bot carrier, bound to a phase parent with a packet per ticket

**partly_wrong**. dispatch.ts:825 region tells a bound bot to treat that folder as the answer, and tells an unbound bot to write no spec documents, so binding a parent works. runner.ts:3187 onward validates only the bound folder and only when opted in, so the child packet is checked by the model alone.

Correction: Workable. State that the bot itself runs validate.sh on the new child packet and that this is not independently enforced. Two pull requests branched from one base can pick the same packet number, so the feeder should assign it.

### F3: plan stop with options approve, change, reject

**partly_wrong**. runner.ts:3042-3065 makes grants and bypass answer only option-free questions, as claimed. But dispatch.ts parseDecisionMarker takes the options from the child's own output, and postcheck and spec validation run only in the clean branch (runner.ts:3166), not on a parked run. The question is the rest of one line.

Correction: The stop is a prompt rule, not an enforced one: a child that omits options can be answered by a bypass, and one that never asks goes straight to code. v1 must (1) keep no grant or bypass on this bot, checked by the feeder; (2) have the publisher refuse a pull request for a ticket with no recorded human approval; (3) have the feeder post the plan file with the question. 'Change' needs free text, which works through bots answer but not chat. 'Reject' still queues a resumed run.

### F3: 3,600 s per window; fix, plan and PR limits

**partly_wrong**. executor-config.ts:99 is z.number().int().positive().max(3600).default(900). scout-published-factories.md:59 and :165 describe Stripe's cap as CI rounds, not local fix rounds.

Correction: 3,600 s must be set, or the default is 900 s. The Stripe match belongs to F4's two CI attempts, not F3's two local rounds. The local round and plan revision limits are prompt text only; only the feeder's limits are code.

### F3: reviewer is part of the ticket bot

**partly_wrong**. F3 lists the reviewer bot under Checks and Reviewer, but build phase 2 delivers it.

Correction: Phase 1 ships with a person and repository CI as reviewers. Say so, or it depends on a later phase.

### F3: one ticket at a time, feeder holds the rest back

**confirmed**. request-drain.ts:293 maps awaiting-decision-hold to quarantine HELD_REASON; runner.ts:2100-2114 refuses while an item is open.

Correction: The feeder must also hold while an item is answered but not yet resumed (runner.ts:2148-2163 region; deferred up to 6 hours, request-queue.ts WAIT_AGE_BOUND_MS). With shared isolation the hold must cover every write bot in that clone, since parked edits sit in the shared folder and a reset would destroy them.

### F4: feeder checks out the PR branch before the run

**refuted**. definitionPath and readAgentsFile read BOT.md and AGENTS.md from context.checkoutRoot (runner.ts:1817, 2435), and configDigest reads bots/config.json there (approval.ts:137). With shared isolation, checkout root and work folder are the same (runner.ts:2582). The request also runs later, at drain time.

Correction: Checking out a PR branch swaps the bot's own definition, personality and config. An older branch gives definition-missing or a drift refusal, stopping every bot in that clone. Keep the definition checkout on the base branch and apply the PR head only in a separate work folder, which needs new runtime code, or refuse any PR whose bots/, agent config or referenced skills differ from base, and check that before checkout. This makes the fixer more than a script job.

### F4: 2 attempts per PR and head guards

**confirmed**. machinist-main/docs/factory.md:621-629 shows a default of 2 and the person-pushed guard. SWE-AF-main/swe_af/app.py:411-431 shows the bounded cycles, head guard and gave-up exit.

Correction: The count must live in the feeder and survive a new head sha, because the pr:sha key resets on each push. One counter must cover both this bot and the F5 fixer.

### F4: publisher rejects deleted or skipped tests

**partly_wrong**. No such check exists in runtime/lib/pull-request.ts, so it is all new. The independent study notes weakened tests are missed.

Correction: Deleted and renamed tests are easy to detect. Skip markers need per-language patterns. Loosened assertions pass, so the reviewer and person carry that risk.

### F5: read-only reviewer on a different model, publisher posts its text

**partly_wrong**. Read-only is admitted for gate-only kinds (posture.ts:77-82). But claude read-only maps to plan mode (executor-config.ts:522-531) and opencode read-only denies all but read, grep, glob and list (fanout-run.cjs:4697-4703), so neither can run git diff.

Correction: The feeder must supply the diff, inside the 32,000 character prompt limit or as a file, and define the refusal for a larger one. Name the reviewer's CLI and model. The clone must hold the reviewed head, or line references are wrong. Read-only bots get their own drain lane (request-drain.ts laneOf), so with drainLanes above 1 a reviewer can read a folder another bot is editing.

### F5: 2 fix rounds, not Archon's 4

**confirmed**. archon-deliver.yaml:86-87 is max_iterations: 4 with on_exhausted: complete.

Correction: 'Same finding survives' needs a stable finding id, which nothing defines.

### F6: upkeep on cron with a precheck

**partly_wrong**. runner.ts:2326-2332 runs the precheck in the source checkout and treats [SILENT] as a skip. RSI.md:62 gives the 2-failure operator pause. But F1 says the publisher resets and installs the clone before enqueue, and a cron run is never enqueued by the feeder.

Correction: A cron start skips the reset, install and shared-clone hold, and nothing tells the publisher to collect the result. Start upkeep through the feeder on a timer with a dated key. A failed open-PR query must skip the run, not count as zero.

### F3 to F6: stop points per bot

**partly_wrong**. deep-research-strategy.md section 12 records the operator decision: each bot carries its own gate setting, with the plan and the pull request as default stop points. F4, F5 and F6 drop the plan stop, and no gate setting is defined anywhere.

Correction: Dropping the plan stop on three bots departs from an operator decision and must be asked. Cross-check 007 called this an operator choice too.

### Ruling: GitHub event starts are false; poll

**confirmed**. definition.ts:43 EVENT_SOURCES = ['clickup'].

Correction: None.

### Ruling: wrapped claude, opencode or pi carry no writes as built

**confirmed**. Empty path table at seatbelt.ts:78, plus the spike result quoted in cross-check 003 and in the spike spec: 'OpenCode and Pi need their home paths set before required'.

Correction: Applies to write runs that need shell. Claude file edits without shell do work.

### Ruling: iteration 5's config re-read gap is false

**confirmed**. The dispatch call in runner.ts passes repoConfig: context.config, with a comment that it never uses the copy in the tree.

Correction: This holds for worktrees. With shared isolation the run edits the very bots/config.json the next run reads; approval drift then refuses it.

### Ruling: drop pull-request as a gate stop

**confirmed**. pull-request.ts body text says merging is a person's call, and only pulls GET and POST calls exist.

Correction: None.

### Ruling: enqueue --key gives a ticket key

**confirmed**. deriveIdempotencyKey in request-record.ts returns the caller key first.

Correction: The key applies once per bot, so a retry needs a new key.

### Ruling: Archon and Machinist can auto-merge

**partly_wrong**. crosscheck-iteration-001.md:82: Machinist auto-merge is on by default. The strategy file says Archon's pack merges by itself by default.

Correction: Say 'merge by default', not 'can'. The advice not to copy stands.

### Ruling: zeroshot 10, Symphony 20 per session

**confirmed**. zeroshot/src/native_v2_templates.rs:45 CHANGE_ITERATIONS: u64 = 10, used at :239. Cross-check 001 cites Symphony README 172-173. I did not reopen Symphony.

Correction: The tutorial graph does use 4.

### Ruling: branch prefix guard does not stop fixer loops

**confirmed**. crosscheck-iteration-001.md:130 and the Machinist steward's stored retry count at factory.md:621.

Correction: None.

### Ruling: plan question grant-answerable only if option-free

**confirmed**. runner.ts:3048 region: eligible and bypassReach both require null or empty options.

Correction: True of the runner, but the child decides whether options exist. See the F3 plan stop.

### Ruling: pinned parts need re-approval, unpinned change unseen

**confirmed**. approvalKeyOf in approval.ts covers definition, config, agents and skill reference digests only.

Correction: A manual run renews approval over drift (runner.ts:1970-1995).

### Ruling: poller first, webhooks later

**confirmed**. Follows from definition.ts:43 and the enqueue route. Cross-check 008 point 1 says the same.

Correction: None.

### 'None required for v1 if the probe passes'

**partly_wrong**. Shared-queue behaviour (request-drain.ts, installer.ts:1311) and definition loading from the checkout (runner.ts:1817) are not covered by the probe.

Correction: True for the ticket bot and upkeep in one serial clone, and for the reviewer if the feeder supplies the diff. Not shown for the CI fixer or fix rotation.

### Runtime change 1: host commit plus diff guard, medium

**partly_wrong**. The independent study lists a new module, a definition key, runner placement, isolation and pull-request exports, no-retry reasons, prompt line change, docs and seven test areas. pushArgs pushes a branch name today.

Correction: Large, and also touches definition.ts, isolation.ts, dispatch.ts and request-drain.ts. Split it: commit step first, diff guard and pinned commit push second.

### Runtime change 2: per-ticket hold or defer, medium

**partly_wrong**. RECORD_KEYS in request-record.ts and the item keys (cross-check 007) are closed lists. Holds sit in runner.ts:2100 and 2150, needs-you.ts and request-drain.ts:293. leaseKey has no ticket.

Correction: Two changes. Defer instead of quarantine: small to medium, and needs a longer wait than 6 hours. Hold per ticket: large, and useless with one shared folder.

### Runtime change 3: deliver to an existing PR branch, large

**confirmed**. isolation.ts create accepts only ^worktrees/NNN-slug$ and takes HEAD as base; the PR lookup is by the run's own head; reopen is used only for a parked run.

Correction: Separate the delivery-base start, which also needs a fetch, from continuing a PR branch. The second is what the fixer needs.

### Runtime change 4: per-tree setup step, medium

**partly_wrong**. No hook runs in a new tree before the child; precheck runs in the source checkout (runner.ts:2327). repo-config refuses unknown keys, so an older runtime rejects the whole file (cross-check 005).

Correction: Medium only if unconfined. Confining it, which a PR branch needs, makes it large. isolation.ts and dispatch.ts are also touched.

### Runtime change 5: plan text with the question, medium

**confirmed**. The parser keeps one question line, and cross-check 007 confirms the notice has no plan text.

Correction: The item schema in needs-you.ts also changes. In v1 the feeder must do this, but no phase lists it.

### Runtime change 6: postcheck timeout, output, confinement, medium

**partly_wrong**. runPrecheck is shared by precheck, postcheck, spec validation and until_check, and spawns /bin/sh directly.

Correction: Timeout and kept output are small. Confinement is a separate large item, since nothing wraps a plain shell command today.

### Runtime change 7: GitHub event source, medium

**partly_wrong**. Cross-check 008: needs two ANDed filters, nested field rendering, sender checks, and pinned tests changed.

Correction: Medium to large, and request-record.ts is missing from the file list.

### Runtime change 8: claude temp root and allow flags, small

**partly_wrong**. SEATBELT_KIND_WRITABLE_PATHS is a static table, while the folder name contains the user id. resolveRoots refuses a missing folder. The fanout-run.cjs builder is shared by every deep-loop run.

Correction: Medium, because the path must be computed and created, and allow flags must be bot-only. Add bot-only arguments in dispatch.ts instead of changing the shared builder.

### Build phase 0

**partly_wrong**. 'All seven observations recorded' passes even if all seven fail.

Correction: Make it a go or no-go gate with a named fallback, in the clone layout v1 will use.

### Build phase 1

**partly_wrong**. It bundles a bot, a poller, a publisher with a diff guard, tracker access and a bot identity. Its check covers only a bots/ path.

Correction: Split it: publisher alone on a hand-made diff, then feeder alone with a stub, then the bot. Add checks for a planted secret, a CI file, an ignored file, a rejected plan, a skipped plan stop, a crash between push and PR creation, and an unapproved ticket.

### Build phase 2

**confirmed**. Needs only the publisher and feeder from phase 1, and can run on hand-made pull requests. No runtime key blocks read-only runs (posture.ts:77-82).

Correction: Needs a comment writer and diff supply first. Its check misses quality: add a planted defect that must be found and a clean PR that must pass.

### Build phase 3

**partly_wrong**. See F4. It cannot rely on a branch checkout in the definition folder. Runtime change 3 is the clean way and sits in phase 6.

Correction: A likely dependency on a later phase. Move the PR-branch work folder ahead of the fixer, or prove the restricted checkout in the probe.

### Build phase 4

**confirmed**. It combines phases 2 and 3 with a stored count and depends on nothing later.

Correction: Inherits phase 3's gap. The fixer should be the same bot as phase 3, not a third definition.

### Build phase 5

**partly_wrong**. It needs only phase 1 parts, so it can ship before phase 3. Its check tests only the skip.

Correction: Move it before the CI fixer. Check that one real chore gives one tested PR, a red base gives none, and a failed query skips.

### Build phase 6

**partly_wrong**. It holds recipes, the repo profile, a second-repository trial and three runtime changes in one phase. /bots:create writes only BOT.md and rejects command characters such as && and quotes (assets/recipes/README.md section 4). It installs no feeder or publisher.

Correction: Split into at least four. The check cannot pass as written: BOT.md alone does not carry the feeder, publisher or test command.

## Missed

- The repo profile is missing from the design. Iteration 5 and cross-check 005 define it, and spec.md REQ-002 needs one, but iteration 10 names it only in one phase 6 phrase and omits it from the runtime changes. Feeder, publisher and all four bots need the test command, base branch, tracker and protected paths from phase 1.
- Several clones of one repository share one queue, state root, inbox and lease, and a drain runs every request in its own checkout (request-drain.ts drainQueue, ARCHITECTURE.md:336, installer.ts:1311-1320). This breaks 'a dedicated clone per bot'.
- With shared isolation the run can edit bots/<id>/BOT.md, AGENTS.md and bots/config.json in the folder the next run loads. Approval drift refuses that next run, so one stray edit stops all bots in the clone until reset.
- Uncommitted parked work lives in the shared folder. Any other bot, reset or install before the answer destroys it, and the runner has no guard, because the hold is per bot (runner.ts:2100).
- Codex resumes start cold. Cross-check 007 item 7 said to pick cli-pi or cli-claude-code for gated bots that must keep context. Iteration 10 picks Codex for the gated bot without mentioning it. The plan must be complete on disk before the stop.
- Expiry: an unanswered plan lapses after 7 days and nothing cancels, reports or cleans up (cross-check 007 items 6 and 10). F3 lists no expired end state.
- Editing bots/config.json or a pinned skill withdraws open questions and stops every bot until re-approved (cross-checks 005, 007 and 009). There is no rollout rule for bot updates.
- The publisher's hardening is unspecified. The independent study lists the pointer check, config baseline, filter refusal, temporary index, no git add -A, commit without hooks and explicit author. The v1 script needs the same list, or it is weaker than the runtime step it stands in for.
- The feeder and publisher are a new long-running service with state: counts, claims, open questions and PR ownership. The design names no storage, lock, restart rule, scheduler, log or home in the repository, and calls them scripts.
- Claims need an owner and a stale rule, and every run end must write a tracker state (cross-check 008 item 4). F2 says only that the feeder maps failures.
- For PR runs, agent instructions should come from the base branch (cross-check 006 item 8). F4 loads the PR branch's own agent files.
- Reads stay open under Codex workspace-write (cross-check 006), so a run can read the GitHub App key file and put its contents in the diff or final text. The publisher must scan the reviewer's comment text, pull request text and tracker replies too, not only the diff.
- Acceptance runs are live and also approve the bot (cross-check 009). Phase checks that use them on an unreviewed bot approve it.
- The scratch repository needs its own CI, a skilled tree, spec-kit dependencies, a tracker project and a bots drain. No phase builds it.
- No cost or run cap: subscription spend is invisible to the runtime and there is no daily run cap (cross-check 004). The feeder should cap runs per day.
- UNKNOWN and worth one check: whether this repository's message CI accepts a publisher commit without the Commit-Id stamp, since hooks are bypassed.
