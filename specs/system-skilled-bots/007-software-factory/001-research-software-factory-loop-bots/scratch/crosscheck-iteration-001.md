# Cross-check of iteration 1 and gap scouts

Independent read-only check of `research/iterations/iteration-001.md` plus three scout reports on sources it did not open, each refute-checked by a second agent. Where this report corrects iteration 1, this report wins. Repository paths are relative to `specs/system-skilled-bots/context/repositories/`. A verdict is the checker's reading, not a test.

## Iteration 1 check: archon-zeroshot-symphony

### 1: Archon delivery tail, 4 rounds, human gate is the merge

Verdict: partly_wrong

Evidence: All cited lines were opened. Confirmed in Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml: :86-88 has max_iterations 4, on_exhausted complete, fresh_context true. :160 sets draft "true". :179-205 runs review beside simplify. :210-252 runs settle-threads, then ci. deliver/scripts/outcome.ts:24 reports round_cap. ship/archon-ship.yaml:5-11 matches. CONTRADICTED on the human merge: deliver.yaml:17-18 and :22 say the human gate is review and merge, 'merging (always human)'. But sdlc/.pack/pack.yaml:28-35 has merge_lane default auto, 'the merge queue merges a clear pull request by itself', and :245-251 starts the merge stage when a build round ends ready. sdlc/README.md:179-180 says the same. The round script also ends early, not only at the cap: deliver/scripts/round.ts:83, :86-88, :96 and :101-102.

Correction: The delivery shape is right: up to 4 rounds, each with a fresh implementer, a draft PR, review beside simplify, thread settling and a CI hand-off. Running out of rounds is a not-ready ending (round_cap). Two corrections. (a) A human merge holds only when archon-deliver or archon-ship is run on its own. With the pack's queue bindings installed, merge_lane defaults to auto and the merge queue squash-merges a clear PR without a person. A person is needed only with merge_lane: manual, for protected_paths, or when the stage asks. (b) The cap is not the only stop. A blocked implementer, a replan or ask verdict, a CI state of 'other', and a thread needing a decision each end the loop at once as not ready. 'Most complete' is a judgment, not something the source states.

### 2: Archon review lenses, three verifiers, CI judged by the merge queue

Verdict: partly_wrong

Evidence: Confirmed in Archon-main/.archon/workflows/sdlc/review/archon-review.yaml: :17-19 has three verifiers. :326-351 runs verify-1 to verify-3 only when ready == false. The lenses are context: fresh and mutates_checkout: false at :189-235. The cited :129 is the scope node, not a lens. Scope is off: review/scripts/settle-review.ts:12-13 and :129 never demote a finding whose sources include 'contract', and review/commands/review-verify.md:5 tells verifiers to skip them. :9-11 and :46 of settle-review.ts need two explicit votes against, and a missing vote upholds the finding. CI: the cited CONSTITUTION.md:33-35 is the queues section. The CI rule is at CONSTITUTION.md:28-30, and it adds the ci: none exception.

Correction: Lenses run in fresh contexts, chosen by a small route agent. On a not-ready verdict, three verifiers judge each open blocking finding except contract (acceptance) findings, which are never demoted. A demotion needs at least 2 explicit votes against, and a failed or silent verifier counts as upholding. A demoted finding becomes a note: disproved, or a pre-existing defect filed as a discovery. Delivery does not wait for forge CI. It does read the checks once and sends a red caused by the change, or a base conflict, back to the implementer (deliver/commands/ci.md:16-24). Under ci: none the delivery CI agent runs the full validation itself and waits for it (ci.md:26-28). Cite CONSTITUTION.md:28-30 for CI, and archon-review.yaml:189-235 for the fresh lenses.

### 5: zeroshot review loop (maxIterations 4) and software-change --pr

Verdict: partly_wrong

Evidence: Confirmed for the example file: zeroshot-main/docs/assets/review-loop/review-loop.graph.json:299-322 has both verdicts 'accepted' and maxIterations 4, and :372-376 fails as review_attempts_exhausted. That file is a docs sample: docs/guides/review-loop.md:15-16 says the built-in software-change template 'already does this with more recovery paths'. The built-in limit differs: zeroshot/src/native_v2_templates.rs:45 has CHANGE_ITERATIONS = 10, used at :239, and :248 fails as change_attempts_exhausted. Delivery problems loop back through the same counter (:434-451). docs/guides/forge-delivery.md:206-208 confirms --pr leaves the merge to you and --ship requests a merge. :280-284 gives write/admin on GitHub, Developer or higher on GitLab, and separately authorized GitHub App bots.

Correction: The limit of 4 belongs to the tutorial graph only. The built-in software-change template allows 10 iterations, and that budget is shared by review rejections, failed CI, merge conflicts and required PR-feedback repairs. Running out is an explicit failure in both. The person-merges rule is for --pr (the default); --ship merges once the forge's rules allow. The write/admin rule is GitHub's and covers human feedback. GitLab needs active Developer or higher, Azure DevOps needs the Contribute permission (docs/reference/execution.md:104-116), and GitHub App bot feedback is also acted on.

### 6: Symphony, one WORKFLOW.md prompt, max_turns 20, Human Review, Rework

Verdict: partly_wrong

Evidence: Confirmed in symphony-main/elixir/WORKFLOW.md: :30-35 has max_turns 20 and approval_policy never. :230-237 covers the feedback sweep and green checks. :253-259 has Rework as a full reset that closes the PR. Exception omitted: :238 and :193 move a ticket blocked by missing non-GitHub tools or auth to Human Review with a blocker brief. max_turns is not a ticket limit: elixir/README.md:172-173 says it caps turns 'in a single agent invocation'. elixir/lib/symphony_elixir/orchestrator.ex:208-222 schedules a continuation after a normal exit while the issue stays active, and :1240-1243 caps only the retry delay, not the retry count. approval_policy never is this file's choice; elixir/README.md:158-159 shows a reject-style default.

Correction: Accurate as a description of the repo's own sample WORKFLOW.md, with two corrections. (a) Human Review normally needs green PR checks and a finished feedback sweep, but a ticket blocked on missing non-GitHub tools or auth also goes there, without that bar. So the state does not prove the PR is ready. (b) max_turns 20 limits one agent session. If the ticket is still active, the orchestrator starts another session after about 1 second, and failures retry with backoff capped at 5 minutes. I found no limit on total sessions, retries or tokens per ticket (searched SPEC.md, elixir/lib and elixir/README.md for budget, max_tokens and max_attempts, and read the retry code). Do not copy 20 as a stop rule. approval_policy never is a workflow setting, not Symphony's default.

Missed:

- Archon: the whole sdlc pack behind findings 1 and 2 is deprecated and will be removed; the replacement is a separate plugin, dynamous-community/archon-software-factory. That plugin should be checked before copying the old shape. Archon-main/.archon/workflows/sdlc/.pack/pack.yaml:3-7 and sdlc/README.md:4
- Archon: merge gate worth copying. A script merges only when a trusted review verdict says Ready at the exact head, checks pass there, the base branch CI is not red and the merge is clean, and it pins the merge to that head. Archon-main/.archon/workflows/sdlc/merge-queue/archon-merge-queue.yaml:5-15
- Archon: off switches for unattended runs are build_lane, merge_lane and protected_paths, enforced by scripts and not by agent judgment. Archon-main/.archon/workflows/sdlc/README.md:173-194
- Archon: intake trust guard. Only listed maintainers' issues get triaged; anyone else's issue starts no agent until a maintainer adds a label, and with no maintainers file nothing is triaged or merged. Archon-main/.archon/workflows/sdlc/README.md:114-128
- Archon: no-progress rules above the 4-round cap. A PR with no material change since its last review never continues, and several rounds that each find new defects trigger a scope question instead of another round. The 4 rounds are per delivery run, and the build queue can start further runs. Archon-main/.archon/workflows/sdlc/.shared/policy/build.md:24-27 and :45-46
- Archon: review thread text is declared untrusted data, the implementer may not reply to or resolve threads, and a fix may never weaken a test. Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:113-130
- Archon: later review rounds read only the delta since the last reviewed commit, and a selected lens that did not complete forces not ready. Archon-main/.archon/workflows/sdlc/review/archon-review.yaml:12-16 and :252-255
- Archon: a head that carries commits no review covered is never handed off; the PR goes back to draft. Archon-main/.archon/workflows/sdlc/deliver/commands/ci.md:14
- zeroshot: delivery is a step with no model that holds the forge token, and agents get no GitHub credentials on Platform (local runs have stated limits). zeroshot-main/docs/guides/forge-delivery.md:196-200
- zeroshot: repeated-failure stop. A second rejected push with the same branch, revision and reason ends the run, and a recognized branch-protection or permission refusal stops at once without another agent round. zeroshot-main/docs/guides/forge-delivery.md:256-264
- zeroshot: the worker keeps its session across repairs while reviewers start fresh each pass; a cross-vendor plan (Codex worker, Claude reviewers) ships as an example. zeroshot-main/docs/reference/runtime-plan.md:640-644 and docs/guides/review-loop.md:40
- Symphony: after a person moves the ticket to Merging, the agent itself runs the land loop, fixes CI and squash-merges, so the human gate is approval and not the merge. symphony-main/elixir/WORKFLOW.md:249-251 and .codex/skills/land/SKILL.md:37-41
- Symphony: stall detection restarts a session after 5 minutes without events (default stall_timeout_ms 300000), and a session that asked for operator input is blocked instead of retried. symphony-main/SPEC.md:823-829 and elixir/lib/symphony_elixir/orchestrator.ex:608-630
- Symphony: it calls itself an engineering preview for trusted environments, and its spec warns that tracker data and repository contents are not trustworthy. The sample workflow pairs approval_policy never with network access on. symphony-main/README.md:10-11, SPEC.md:1773-1781 and elixir/WORKFLOW.md:35-39

## Iteration 1 check: fabro-machinist-sweaf

### 3. Fabro implement-issue / implement-plan graphs, 3-visit fixup, no PR node, PR creation elsewhere UNKNOWN

Verdict: partly_wrong

Evidence: All paths are under fabro-main. HOLDS: - .fabro/workflows/implement-issue/workflow.fabro:13-19: plan uses gh issue view, writes plan.md, then runs the implement-plan child. - .fabro/workflows/implement-plan/workflow.fabro:9-16: compile and lint preflight, red/green TDD, simplify on claude-opus then gpt-5.6-sol, verify with timeout=20m and goal_gate=true, fixup max_visits=3. - Neither graph has a PR or human node. WRONG OR INCOMPLETE: Fabro does create PRs, as a run setting outside the graph. - docs/public/execution/run-configuration.mdx:614,626-628: [run.pull_request] opens a PR after a successful run. enabled defaults to false, draft defaults to true. It needs a clone-based Docker or Daytona environment. - lib/apps/fabro-cli/src/commands/run/publish.rs:16-21,299-318: the finalize hook pushes the run branch, skips the PR on an empty patch, otherwise opens it. A publish failure fails the run. - lib/components/fabro-workflow/src/pull_request.rs:552-594: checks the remote head, adopts an existing PR, otherwise calls create_pull_request. - lib/apps/fabro-server/src/server/pull_request_supervisor.rs:3: also on request through POST /runs/{id}/pull_request. - .fabro/workflows/patch-cves/workflow.toml:3-7: here the agent opens PRs itself with gh. Whether implement-issue itself ends in a PR is conflicted. .fabro/project.toml:3-5 sets enabled=true and draft=false, and pr-simplify/workflow.toml:21-26 says that is on by default for the repo. But run-configuration.mdx:696-704 says fabro run and fabro create do not transmit [run] from project.toml, and implement-issue/workflow.toml:1-5 has no [run.pull_request].

Correction: The graph shape is right, but PR creation is not UNKNOWN: Fabro opens PRs through the opt-in [run.pull_request] setting, after a successful run with a non-empty patch (draft by default, optional auto-merge). It is also available through the server API, and the patch-cves workflow has its agent open PRs. For implement-issue specifically, this repo's project.toml enables it, but current docs say CLI-created runs do not send that file, so a CLI run would need the setting in workflow.toml or active server configuration. The absence of a PR node is therefore not evidence that the workflow cannot end in a PR. Only the missing human node stands as a gap in the graphs. The fixup cap means exactly 3 executions, and a further visit fails the run.

### 4. Machinist recipes on a default pipeline, 72h spec gate, verify, cross-model review, observe mode

Verdict: confirmed

Evidence: All paths are under machinist-main. - examples/pipelines/spec-and-build.yaml:10-23: extends default, spec step, gate with timeout 72h. - docs/pipelines.md:83-89: frees the runner slot, and waiting time does not consume the pipeline timeout. - examples/pipelines/verify-before-publish.yaml:5-9: runs go test before publish. - examples/pipelines/cross-model-review.yaml:12-25: codex review, then revise, after implement, with merge --require-gate. - examples/pipelines/pr-only-observe.yaml:11-13 and docs/pipelines.md:129-136: always leaves the PR open. - internal/ship/merge.go:102-104: auto-merge off puts a hold on the PR. PR CREATION SETTLED: yes, in the default pipeline. - examples/factory/factory.yaml:25-29: the publish step. - examples/factory/scripts/publish.sh:7-14: exits with no push when there are zero commits, otherwise machinist push and then the publish agent. - examples/factory/agents/publish.md:11-16: the agent runs gh pr create, ready for review and not draft, or updates an existing open PR. - A search for "pr", "create" as Go call arguments in cmd and internal (rg on *.go) returned nothing, so creation is by the agent prompt. Go code does the merge, at internal/ghclient/client.go:501.

### 7. SWE-AF limits, stuck detector, ready PRs

Verdict: partly_wrong

Evidence: All paths are under SWE-AF-main. HOLDS as BuildConfig defaults: - swe_af/execution/schemas.py:1057,1059,1067,1086-1087: values 2, 2, 5, 2 and 1500 s. - swe_af/execution/coding_loop.py:388-410: the stuck rule as described. - swe_af/prompts/github_pr.py:19 and swe_af/execution/ci_gate.py:7: PRs are ready, not draft. SCOPE OFF: - Review iterations: swe_af/app.py:1687-1712 shows max_review_iterations bounds the Tech Lead's review of the architecture, with range(max+1), so up to 3 reviews and 2 revisions. It is not code review. - Retries: swe_af/execution/dag_executor.py:1221-1285 retries only when the execute function raises an exception. A returned failed result is not retried there, and a retry advisor can stop early. - Coding iterations: coding_loop.py:731-734 gives each issue-advisor round its own full window, and schemas.py:1100-1101 allows 2 advisor invocations by default, so 5 is per window and not a total per issue. - CI: app.py:410-422 loops max_ci_fix_cycles+1 times, so up to 3 watches, each with its own cap of 25 minutes. - Stuck detector: coding_loop.py:1061-1062 runs it only on the default path. The flagged QA path takes the stuck flag from the LLM synthesizer (line 898). - Other modes differ: swe_af/issue/schemas.py:113,118 uses 3 coding iterations and enable_github_pr=False. ExecutionConfig on its own defaults to 1 retry (schemas.py:1372). CONTRADICTING DOCS: docs/ARCHITECTURE.md:57 and docs/SKILL.md:56 still say draft PR. The PR prompt and README.md:724-725 say ready, so the finding's reading is the current behaviour.

Correction: For the full feature build, defaults are: 5 coder/reviewer iterations per window (a new window for each issue-advisor round, up to 2 advisor invocations), 2 architecture revisions after Tech Lead review (not code review), 2 retries per issue only after an exception, and 2 CI fixes with up to 3 watches of at most 25 minutes each. The 3-in-a-row stuck detector applies to the default coder-reviewer path only; the QA path relies on an LLM-set stuck flag. 'Identical findings' means the same set of blocking titles, lower-cased, or the summary when no titles exist. The issue-level build uses 3 coding iterations and opens no PR by default. PRs are ready, not draft.

Missed:

- Machinist auto-merge is ON by default. The default pipeline merges low-risk PRs once checks pass, so a never-merge bot must copy the observe override or set github.auto_merge false: machinist-main/docs/configuration.md:93 and examples/factory/factory.yaml:37-43 in the same repository.
- Machinist has a CI-fix loop, PR Steward. On a failed check or merge conflict it requeues a run on the same branch, 2 retries by default (0 disables, max 5). It never runs if a person pushed after the last run or the PR is merged or closed. This is a direct model for the CI fixer bot: machinist-main/docs/factory.md:614-633.
- When the Machinist approval gate times out, the job is cancelled, not approved. A scheduled job that reaches a gate with no timeout fails at once: machinist-main/docs/factory.md:380-385.
- On resume after approval, Machinist restores the checkpoint against the pinned base commit, so upstream pushes cannot swap the approved code: machinist-main/docs/factory.md:373-379.
- The Machinist merge-gate judge runs without GitHub tokens. Plain code then forces human review for workflow files, merge-policy edits, SQL migrations and newly skipped tests, and the policy is read only from the default branch so a PR cannot weaken it: machinist-main/docs/factory.md:650-651 and examples/factory/scripts/merge-gate.sh:12-16.
- The Machinist revise step is one round, not a loop: it runs only on revision_needed, keeps the first review, then a fresh review gives the verdict that counts: machinist-main/examples/factory/scripts/revise.sh:2-10.
- Machinist has fuller upkeep evidence than finding 13 says. The nightly automation has a weekday cron, picks one improvement, treats zero commits as valid and never weakens tests: machinist-main/examples/automations/rsi-nightly.md:2-15. RSI.md:35 adds circuit breakers: at most 2 fix attempts per PR, stop after 10 PRs or 2 consecutive failed or abandoned PRs.
- Fabro patch-cves is an upkeep example: zero or more small dependency PRs, watch CI and fix the branch on failure, do not merge: fabro-main/.fabro/workflows/patch-cves/prompts/patch-cves.md:5,50,87,99-108.
- Fabro pr-simplify updates an existing PR in place and turns off the built-in PR so no second one opens, relevant to the review and fix rotation: fabro-main/.fabro/workflows/pr-simplify/workflow.toml:21-26.
- Fabro verify is not a read-only check: it fetches and merges origin/main, formats and refreshes docs before testing: fabro-main/.fabro/workflows/implement-plan/workflow.fabro:15. The lint fixer has its own 3-visit cap at line 11, and exceeding a visit limit fails the run: docs/public/execution/failures.mdx:226 and docs/public/changelog/2026-08-05.mdx:9.
- Fabro implement-issue may not run as checked in (inferred, not run). It references fabro/workflows/implement-plan/workflow.fabro, the docs say child paths resolve relative to the parent, and no fabro directory exists at the repository root or beside the workflow: fabro-main/.fabro/workflows/implement-issue/workflow.fabro:15 and docs/public/tutorials/sub-workflow.mdx:82.
- SWE-AF stuck does not always mean stop and fail. A non-blocking stuck loop with changed files is accepted as COMPLETED_WITH_DEBT and only the other cases fail. A bot that copies the detector must choose this outcome deliberately: SWE-AF-main/swe_af/execution/coding_loop.py:1064-1108.
- On the SWE-AF default path a reviewer outage is accepted with debt, not blocked, unless the previous review was blocking. This is a guard not to copy blindly: SWE-AF-main/swe_af/execution/coding_loop.py:482-519.
- SWE-AF CI gate guards worth copying: it watches a specific commit, waits for the fixer's new head, stops when the fixer pushes nothing, and forbids silencing tests. If CI still fails, the PR stays open with failing checks visible: SWE-AF-main/swe_af/app.py:398-442 and README.md:726-731.
- SWE-AF has a plan approval gate that expires after 72 hours but engages only when HAX_API_KEY is set, plus a cap of 2 plan revisions: SWE-AF-main/swe_af/execution/schemas.py:1058,1113-1116.

## Iteration 1 check: ccsdd-ci-shapes

### 8 cc-sdd per-task loop

Verdict: partly_wrong

Evidence: Every path in this output is relative to . K = cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md. The numbers hold: K:135-136 (rejected rounds 1-2 re-dispatch, round 3 goes to debug), K:161-162 (max 2 debug rounds, then blocked), K:200 and 224 (final remediation capped at 3), K:134 (kiro-verify-completion with fresh evidence, then selective commit). The scope is too wide. K:62 and 78 make the subagent loop autonomous mode only, and K:169-191 is a main-context manual mode. K:63-66 and 121-130 allow review 'inline' or 'off'. K:106-107 sends BLOCKED or unresolved NEEDS_CONTEXT straight to debug without any rejection. K:156-158 lets the debugger return STOP_FOR_HUMAN (stops the whole feature) or BLOCK_TASK (blocks at once). Approval at K:45 is only a flag in spec.json, which kiro-spec-tasks/SKILL.md:117-120 sets automatically with -y.

Correction: In autonomous mode with the default '--review required', cc-sdd checks that tasks are marked approved in spec.json (-y can auto-approve them). Per task it then runs a fresh implementer, a fresh reviewer that reads git diff itself, fresh-evidence verification and a commit. After 2 rejected remediation rounds, or on BLOCKED or unresolved NEEDS_CONTEXT, a fresh debugger chooses RETRY_TASK, BLOCK_TASK or STOP_FOR_HUMAN. At most 2 debug rounds run before the task is blocked. Final validation remediation is capped at 3 rounds, and MANUAL_VERIFY_REQUIRED stops the run.

### 9 agentics and Claude Code Action CI fixers

Verdict: partly_wrong

Evidence: Supported: agentics-main/workflows/ci-doctor.md:15-26 (read permissions, create-issue and add-comment only, 10 minutes). agentics-main/workflows/pr-fix.md:9-12 and 24-31 (slash command, push to PR branch, 20 minutes). A = claude-code-action-main/examples/ci-failure-auto-fix.yml: A:34-37 (failed run, same-repo PR, prefix skip), A:58-60 (new branch), A:114-115 (full job logs in the prompt). Off: (a) ci-doctor.md:7-13 watches only the CI workflow on main, not PR branches. (b) pr-fix is not repair only: pr-fix.md:39 and 45 have it read the logs and find the root cause itself, and nothing hands it ci-doctor's diagnosis. (c) The header warning at A:3-17 is about PR branch code executing with write permissions and secrets. It never mentions logs, so the note's Ruled Out line 35 gives the wrong reason. (d) A:52-61 only creates the branch locally. No workflow step pushes it or opens a PR. The prompt calls /fix-ci (A:106), and a search for 'fix-ci' in the clone found only this example file. (e) The example has no attempt cap, timeout or test step.

Correction: agentics ships two unconnected workflows: ci-doctor diagnoses failures on main and reports by issue or comment, while pr-fix diagnoses and repairs on command and pushes to the PR branch. The Claude Code Action example handles failed CI on same-repo PRs, creates a prefixed local branch and leaves the push or PR to an undefined /fix-ci command. Its prefix check stops recursion but there is no retry cap. Its trust warning concerns running PR code with secrets. The log risk is documented separately at claude-code-action-main/docs/security.md:129.

### 10 Ticket to PR bot shape

Verdict: partly_wrong

Evidence: Supported pieces: triage that may stop, Archon-main/.archon/workflows/sdlc/ship/archon-ship.yaml:4-7 and 51-54. Slot-free gate with 72h timeout, machinist-main/examples/pipelines/spec-and-build.yaml:18-23 and docs/pipelines.md:83-89. Fixup max_visits=3, fabro-main/.fabro/workflows/implement-plan/workflow.fabro:15-16. 2 CI cycles, SWE-AF-main/swe_af/execution/schemas.py:1086. 4 rounds, Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86. Not supported or conflicting: (1) 'Plan gate default on': Machinist's gate is an opt-in recipe (docs/pipelines.md:20) and its default pipeline has none (examples/factory/factory.yaml:17-43). Archon has no in-run gate (archon-deliver.yaml:17-18). (2) Second-model review: only Machinist's opt-in cross-model recipe does this (docs/pipelines.md:19). Fabro's two model families are simplify passes, not review (workflow.fabro:13-14). (3) Draft PR plus CI watch joins two designs that do not fit: Archon marks the PR ready because 'Many repositories skip CI on draft pull requests, and marking it ready is what starts CI there' (Archon-main/.archon/workflows/sdlc/deliver/commands/ci.md:34), and SWE-AF, the source of the CI watch, opens PRs ready (schemas.py:1080-1084). (4) Archon's 4 rounds include the PR, review, simplify and thread steps, and it never waits for CI (archon-deliver.yaml:79-88, 237-239). The shape puts review before the PR and nests 3 fixups, 2 CI cycles and 4 rounds without one shared budget.

Correction: Keep triage, slot-free gate, scripted verify, fresh review and human merge. Call the default-on plan gate and second-model reviewer our own choices. Add an explicit step that takes the PR out of draft before the CI watch, or open it ready. Define one total budget across fixups, CI cycles and rounds. State what a gate timeout does (Machinist cancels the job, docs/factory.md:380-382) and what each cap does (Fabro fails the run, docs/public/execution/failures.mdx:226-247; Archon ends not ready with a reason). Also missing: immediate stop on replan, ask or a blocked implementer (deliver/scripts/round.ts:81-90), review thread settling, base conflict handling (archon-deliver.yaml:117-119), CI judged at the exact head SHA (SWE-AF-main/swe_af/app.py:408-424), continuing an existing PR (archon-deliver.yaml:25-30), and ticket or thread text treated as untrusted data (archon-deliver.yaml:126-127).

### 11 CI and bug fixer shape

Verdict: partly_wrong

Evidence: Supported: diagnose and report, agentics-main/workflows/ci-doctor.md:77-116. Same-repo PRs and prefix guard, claude-code-action-main/examples/ci-failure-auto-fix.yml:34-37. 2 cycles, SWE-AF-main/swe_af/execution/schemas.py:1086 and swe_af/app.py:410-422; Machinist PR Steward independently defaults to 2, machinist-main/docs/factory.md:621-624. Bounded tail of 3000 characters, SWE-AF-main/swe_af/execution/ci_gate.py:33-35 and 97-100. Logs as untrusted data, ci-doctor.md:121-122. Off: a branch prefix guard only covers the fix-branch variant. Pushing to the PR branch keeps the PR's own name, so the prefix check cannot stop a loop there and only a stored attempt count can. Same-repo is also not a sufficient safety rule: the example's header says anyone who can push a branch controls what code runs (ci-failure-auto-fix.yml:15-17), and the action's untrusted-author command block does not cover workflow_run or schedule events (claude-code-action-main/docs/security.md:106). The bug-fixer half of this bot has no cited source at all.

Correction: Keep diagnose first, 2 cycles, same-repo and bounded untrusted logs. Replace the prefix guard with a persisted per-PR attempt count when pushing to the PR branch. Add: a ban on skipping, deleting or loosening tests or disabling CI jobs (SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56). A flaky or infrastructure exit without a push (ci_fixer.py:54-56; agentics-main/workflows/repo-assist.md:527). Rerun the failing test locally before pushing (ci_fixer.py:28, 82-83). Stop if the head moved or a person pushed (swe_af/app.py:424; machinist-main/docs/factory.md:628-629). Stop when the fixer pushes nothing (app.py:431-432). Deduplicate reports (ci-doctor.md:91-93, 118-119). Run PR code away from secrets. Use a token whose push actually starts CI (agentics-main/docs/pr-fix.md:54-56). For the bug half, repo-assist Task 3 is a usable source (repo-assist.md:489-502).

### 12 Review and fix rotation shape

Verdict: partly_wrong

Evidence: Supported: separate fresh reviewers and 4 rounds, zeroshot-main/docs/assets/review-loop/review-loop.graph.json:299-322 and Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86-88. Three-verifier check, Archon-main/.archon/workflows/sdlc/review/archon-review.yaml:17-19. Authorised feedback, zeroshot-main/docs/guides/forge-delivery.md:280-284. Off: (1) 'authorized or verified' blurs two rules. zeroshot's write or admin check applies to human PR feedback, while Archon's verifiers judge the bot's own blocking findings. Archon also treats threads 'from anyone' as work, but judges each on merit as untrusted text (archon-deliver.yaml:8-13, 120-127), so the sources disagree on who counts. (2) The stop rule is incomplete: SWE-AF also stops after 3 consecutive non-blocking fix rounds, and any mix of blocking and non-blocking resets it (SWE-AF-main/swe_af/execution/coding_loop.py:399-410). In the non-blocking case with file changes it accepts the work with recorded debt instead of failing (coding_loop.py:1064-1090). (3) 'Exit when reviewers accept' is too early for a PR: Archon also needs no open simplify findings, a ready CI state and zero open threads (deliver/scripts/round.ts:84-105).

Correction: Internal findings must be verified before they block. External findings must come from an authorised account and still be judged on merit as untrusted text. Unauthorised blocking threads go to a maintainer, not to repair (zeroshot forge-delivery.md:290-292). Reply and resolve only after reviewers accept, and only if the thread is unchanged (forge-delivery.md:286-290). Exit needs acceptance, zero open threads and a stated CI rule at the reviewed head. Stop on 3 identical blocking rounds, on 3 non-blocking polish rounds (record debt), at 4 rounds, or at once on replan or ask. Missing too: allow 'declined with evidence' as an outcome, review only the delta in later rounds (archon-review.yaml:12-16), and re-dispatch once when a verdict cannot be parsed (cc-sdd kiro-impl SKILL.md:133).

### 13 Upkeep shape

Verdict: partly_wrong

Evidence: Supported by Machinist: one improvement per tick and zero commits is valid (machinist-main/examples/automations/rsi-nightly.md:12; docs/pipelines.md:148), a person merges (docs/pipelines.md:150). Off: (1) 'Draft PR' is contradicted by the cited source: rsi-observe extends the default pipeline, whose publish step says 'ready for review, not a draft' (machinist-main/examples/factory/agents/publish.md:15). Draft does occur in agentics (update-docs.md:23-24, test-improver.md:53-54, repo-assist.md:171-172), but others there set draft: false (doc-updater.md:49, link-checker.md:107). (2) 'Issue' output is not in Machinist's recipe; it comes from agentics' protected-files: fallback-to-issue. (3) 'One small change per tick' is Machinist's rule only: repo-assist selects three tasks per run (agentics-main/workflows/repo-assist.md:427) and test-improver allows up to 4 PRs (test-improver.md:57). (4) The evidence is not thin in the clones, only unread: agentics-main/workflows holds many scheduled upkeep workflows.

Correction: Keep scheduled, one small change, no-op allowed and human merge. Cite rsi-nightly.md, RSI.md and the self-improvement skill, not only pipelines.md, and mark draft as a choice backed by agentics. Add: a cap on the bot's open PRs checked in code before the run (8 in agentics-main/workflows/ci-coach.md:14-17 and test-improver.md:27-30) or skip while one is open (code-simplifier.md:6). Baseline checks before editing (rsi-nightly.md:10). Selection criteria with evidence (machinist-main/.agents/skills/self-improvement/SKILL.md:10-20). Rotation and duplicate checks against recent PRs (rsi-nightly.md:11). Fresh review before publishing (examples/pipelines/rsi-observe.yaml:14-28). Protected files fall back to an issue. Pause after 2 consecutive failed runs, which Machinist says it does not automate (machinist-main/RSI.md:62).

Missed:

- No step in the example publishes the fix: claude-code-action-main/examples/ci-failure-auto-fix.yml:52-61 creates the branch and lines 101-117 only run Claude. Copying it needs an explicit push and PR step.
- Flaky-test handling exists in the same examples folder and was not reported: claude-code-action-main/examples/test-failure-analysis.yml:52-56 retries only when is_flaky is true and confidence is at least 0.7. It has no visible retry cap, so a consistently flaky run could retry again.
- Safe checkout rule for workflow_run: claude-code-action-main/docs/security.md:31-33 says not to check out an untrusted ref into the workspace root before the action. The auto-fix example does check out the PR branch there (examples/ci-failure-auto-fix.yml:40-45), which is why it needs fully trusted writers.
- Pushed fixes may not trigger CI: agentics-main/docs/pr-fix.md:54-56 needs an extra GH_AW_CI_TRIGGER_TOKEN secret. Any bot that pushes and then watches CI needs an equivalent.
- Test-weakening ban, the main guard for a CI fixer: SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56 lists the forbidden workarounds and line 104 asks for rejected_workarounds as an audit trail.
- A check in code, not only in the prompt: machinist-main/docs/merge-policies.md:52 forces human review when a diff touches .github/workflows/, the merge policy or SQL migrations, or adds skipped tests. Relevant to all four bots.
- Machinist PR Steward is the closest match to the CI fixer and was not mentioned: machinist-main/docs/factory.md:614-633. Same branch, default 2 retries (max 5) stored across restarts, handles conflicts, never runs after a person pushes, then notifies a person.
- CI watch details: SWE-AF-main/swe_af/app.py:408-439 binds the watch to a commit, checks the head before fixing and requires the fixer to advance the commit. app.py:400-402 keeps no_checks as its own outcome, so 'no CI found' is not a pass.
- cc-sdd guards left out: parse status and verdict only from exact fields (cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:219), no destructive resets (220), explicit-path staging only (221), and discover the repository's own test, build and smoke commands first (47-52).
- Persistent upkeep memory with a validated schema: agentics-main/workflows/repo-assist.md:70-130, used to avoid repeating attempts (495). Its scheduled PR cap is also enforced in code after the agent runs (217-243).
- Repo Assist is itself a combined upkeep and CI-fix bot: agentics-main/workflows/repo-assist.md:523-528 repairs only its own PRs and leaves them for a person after repeated failures. A useful limit for bots 2 and 4.
- Review independence after a fix: machinist-main/docs/factory.md:635-640 reruns review on the fixed branch and only that second verdict counts, so the reviser never judges its own work.
- Automated runs and approval gates: machinist-main/docs/factory.md:383-385 fails an automated job at once if it reaches a gate with no timeout. A headless ticket bot needs the same rule.
- The note's 'Contradictory evidence: none' (iteration-001.md:42) is too mild. Draft state and CI waiting interact: Archon-main/.archon/workflows/sdlc/deliver/commands/ci.md:34 says leaving draft is what starts CI in many repositories, so shape 10 could watch for checks that never start.

## Scout: upkeep

### U1 (all, copy): confirmed

Cheap code decides whether the model runs at all. Issue Monster (every 30m) uses skip-if-match on open Copilot draft PRs (max 5) and skip-if-no-match on open issues, then a script-built candidate list; `if: has_issues == 'true'` gates the agent. code-simplifier (daily) skips while its own [code-simplifier] PR is open; large-file-simplifier (weekdays) skips while its own issue is open. test-improver, doc-updater, glossary, unbloat, ci-coach and perf-improver run a shell step that skips scheduled runs at 8 or more open PRs; manual and command runs bypass it. The exact threshold semantics of skip-if-match `max` belong to the gh-aw compiler, which is not in the clone.

Why: An open-PR backpressure check that runs before any model call costs nothing when there is nothing to do, and stops unreviewed work from piling up. It should be the first stage of every bot.

Sources: agentics-main/workflows/issue-monster.md:7-11; agentics-main/workflows/issue-monster.md:400; agentics-main/workflows/code-simplifier.md:5-6; agentics-main/workflows/large-file-simplifier.md:7; agentics-main/workflows/test-improver.md:27-33; agentics-main/workflows/doc-updater.md:14-18

### U2 (all, avoid): partly_wrong

Several of these guards fail open or are coarse. glossary-maintainer and perf-improver use `2>/dev/null || echo 0`, so a failed gh query reads as zero open PRs. The OpenHands agents-md maintainer returns [] when listing open PRs raises. doc-updater, unbloat and glossary all count the same '[docs]' title prefix, so they share one cap of 8. link-checker and update-docs (on every push to main) show no open-PR check in their sources.

Why: Our guards should fail closed (query error means no run), count by a per-bot branch or label rather than a shared title prefix, and exist on every writing loop.

Sources: agentics-main/workflows/glossary-maintainer.md:16; agentics-main/workflows/perf-improver.md:29; extensions-main/skills/github-agents-md-maintainer/scripts/main.py:426-428; agentics-main/workflows/doc-updater.md:16; agentics-main/workflows/unbloat-docs.md:24; agentics-main/workflows/link-checker.md:100-110

Correction: The fail-open pattern is in five gated workflows, not two: glossary-maintainer, perf-improver, test-improver, adhoc-qa and efficiency-improver. doc-updater, unbloat-docs and ci-coach omit the fallback, so a gh error should fail the step and skip the run (inferred from GitHub's default `bash -e`, not run). test-improver, which U1 cites as a model, is one of the fail-open ones.

### U3 (all, copy): partly_wrong

repo-assist (every 12h, plus slash command) enforces the PR cap twice. A pre-step switches to maintenance-only mode at 8 or more open [repo-assist] PRs (fix its own PRs, label, investigate; no new PRs). The safe-output job then re-counts and throws if open plus requested would exceed 8. Per run: at most 4 new PRs, 4 pushes, 4 issues, 10 comments, 30 labels. The second check applies only to scheduled runs.

Why: The cap is enforced in code at publish time, where prompt text cannot bypass it, and reaching the cap redirects the bot to finishing existing work (fix red CI, conflicts) instead of going idle.

Sources: agentics-main/workflows/repo-assist.md:217-239; agentics-main/workflows/repo-assist.md:294; agentics-main/workflows/repo-assist.md:340; agentics-main/workflows/repo-assist.md:392; agentics-main/workflows/repo-assist.md:171-200

Correction: Both checks, not only the second, apply only to scheduled runs. Manual and slash-command runs have no open-PR cap, only the per-run max of 4. The publish check throws in a pre-step of the safe_outputs job, so an over-cap batch most likely also loses that run's comments, labels and pushes (inferred from job semantics).

### U4 (all, adapt): partly_wrong

The agent gets read permissions and writes only through declared typed outputs, each with max counts, a title prefix, labels, draft mode, `required-title-prefix` for pushes and updates (so it only touches its own PRs and issues), `protected-files: fallback-to-issue`, and `expires` of 1d or 2d on many of them. The weak spot is repo-assist, whose push path sets protected-files to 'allowed'.

Why: Build the same publisher step: the model emits a request and a deterministic script validates prefix, ownership, count and protected paths before writing. Unmerged artefacts should expire so they do not block the cap forever. The behaviour of expires and protected-files is implemented by gh-aw, not in this clone.

Sources: agentics-main/workflows/test-improver.md:37-70; agentics-main/workflows/code-simplifier.md:24-30; agentics-main/workflows/duplicate-code-detector.md:14-21; agentics-main/workflows/repo-assist.md:185-189

Correction: The controls are available per output but applied unevenly; not every output has all of them. repo-assist's push path is not the only weak spot: lean-squad (create and push) and agentic-wiki-writer also allow protected files. repo-assist's create-PR path uses `request-review`, not fallback-to-issue (repo-assist.md:175-176). The own-items restriction covers pushes and issue updates, not comments or labels, which use target "*".

### U5 (all, copy): confirmed

Memory is a cache that the bot must re-verify, and repo-assist constrains it hard: one notes.json, 64 KB, exact keys, bounded arrays (issues 100, fixes 50, completed_actions 100, priorities 20), enum states and 300-char notes, checked by a validator script. It holds cursors, attempted fixes per issue, maintainer-checked-off actions and the latest result per check area. test-improver says memory may be wrong and must be checked against current repository state.

Why: Bounded, schema-checked state prevents the memory from growing into stale narrative. Duplicate prevention should rest on the live PR and issue query, with memory only for cursors and rejected or attempted items.

Sources: agentics-main/workflows/repo-assist.md:68-164; agentics-main/workflows/repo-assist.md:417; agentics-main/workflows/repo-assist.md:495; agentics-main/workflows/test-improver.md:104-120

### U6 (upkeep, copy): partly_wrong

Negative memory stops repeated attempts: link-checker caches unfixable links with reason and first_seen, and is told not to cache firewall blocks or transient fetch failures. unbloat-docs logs cleaned files and skips them; glossary-maintainer skips commit SHAs already processed; repository-quality-improver rotates focus areas using a history file.

Why: An upkeep bot with no 'already tried' list will pick the same hard item every day. Only permanent failures should be recorded.

Sources: agentics-main/workflows/link-checker.md:135-185; agentics-main/workflows/link-checker.md:166; agentics-main/workflows/unbloat-docs.md:109-161; agentics-main/workflows/glossary-maintainer.md:101-110; agentics-main/workflows/repository-quality-improver.md:48-114

Correction: The link-checker and glossary skips are explicit instructions; unbloat-docs only prefers uncached files and does not hard-skip them. All four are prompt instructions over a cache with no validator in these files, unlike repo-assist's notes.json. No expiry or recheck rule was seen for unfixable links, so a wrong entry would persist.

### U7 (all, copy): partly_wrong

The OpenHands AGENTS.md maintainer (cron, weekly by default) makes one unit of work equal to one repository in one ISO week. That key is claimed in persisted state before the slow work, released after 15 minutes if the run died, abandoned after 2 hours, with at most 3 finalize attempts and at most 3 new conversations per run. It skips while its own PR is open, records why a week was skipped, and ends as closed, no-changes, failed or expired.

Why: A period or item idempotency key with a claim and lease handles double-fired cron, retries and crashes, which an open-PR check alone misses (two runs can both see zero PRs).

Sources: extensions-main/skills/github-agents-md-maintainer/references/state-schema.md:33-110; extensions-main/skills/github-agents-md-maintainer/scripts/main.py:57; extensions-main/skills/github-agents-md-maintainer/scripts/main.py:183-193; extensions-main/skills/github-agents-md-maintainer/scripts/main.py:418-432; extensions-main/automations/catalog/github-agents-md-maintainer/manifest.json:20

Correction: The period key and early claim exist, but there is no lock or compare-and-swap. Two runs that load state before either persists can both start work, so this narrows the double-fire race rather than closing it. The 15-minute release and 2-hour abandonment happen only when a later run polls; on the default weekly cron that is about a week later. The three finalize attempts also need later polls. Copy the key and states, but claim atomically (unique insert or lock) and poll more often than the period. Terminal states also include `no-pull-request` on cloud.

### U8 (all, copy): confirmed

Schedulers prevent overlap separately from the agent. Machinist collapses missed runs into one and starts nothing while the automation's last job is active, including while waiting at a gate; a gate without a timeout fails an automated job. Archon trigger bindings name a `resource` with default capacity 1 and `overlap: skip|queue`, and promise no replay of intervals missed while the machine was off.

Why: A per-resource lock shared by all four bots (for example per repo or per PR branch) stops the CI fixer and review fixer from pushing to the same branch at once. No catch-up bursts after downtime.

Sources: machinist-main/docs/factory.md:780; machinist-main/internal/sources/schedule.go:165-182; Archon-main/packages/docs-web/src/content/docs/guides/workflow-triggers.md:932-945; Archon-main/packages/docs-web/src/content/docs/guides/workflow-triggers.md:238

### U9 (upkeep, adapt): confirmed

Machinist's nightly self-improvement tick (03:00 weekdays) does exactly one improvement, which must pass five criteria (concrete defect, smallest fix, measurable gain, local verification of success and failure, independently revertable). Zero commits with a written audit is a valid ending. The agent step may not push or open a PR; later pipeline steps review, publish and gate, with auto-merge forced off. 'Stop after 2 consecutive failed runs' is an operator instruction; the doc says it is not automated.

Why: Copy the selection gate, legal empty result and separation of authoring from publishing. Implement the consecutive-failure or closed-unmerged pause in code, since Machinist leaves it to a person.

Sources: machinist-main/examples/automations/rsi-nightly.md:2-15; machinist-main/.agents/skills/self-improvement/SKILL.md:12-22; machinist-main/examples/pipelines/rsi-observe.yaml:40; machinist-main/RSI.md:60-63

### U10 (upkeep, adapt): partly_wrong

No-op is an explicit, cheap, quiet ending. Issue Monster requires a safe-output call every run and uses noop with a reason; test-improver does not update its activity issue when nothing was done. repo-assist goes the other way: a 'Progress Imperative' makes it sweep six further categories before it may noop, and picks 3 of its tasks per run by weighted random choice.

Why: Require a recorded no-op reason and stay silent otherwise. Do not copy the hunt-until-you-find-work rule or the multi-task run: one unit of work per run is easier to review and stop.

Sources: agentics-main/workflows/issue-monster.md:666; agentics-main/workflows/test-improver.md:102; agentics-main/workflows/test-improver.md:334; agentics-main/workflows/repo-assist.md:444-466; agentics-main/workflows/repo-assist.md:324-340

Correction: repo-assist sweeps up to six generic categories, minus those already selected or assessed, stops at the first verified item, and explicitly forbids manufacturing low-value changes. It also stays quiet on a no-op. The contrast with the other workflows is real but milder than 'hunt until you find work'.

### U11 (all, avoid): confirmed

Verification before a PR is mostly prompt-only and has holes. code-simplifier creates a PR only if tests, lint and build pass, but 'or no tests exist' counts as a pass. repo-assist and others forbid a PR when their change breaks tests yet still allow one when failures are put down to infrastructure. test-improver forbids weakening tests and asks for before and after coverage. No runner-side test gate appears in these workflow files.

Why: Our bots should run the test command in deterministic code and block publication on a non-zero exit, treating 'no tests' and 'infrastructure failure' as human escalation, not a pass.

Sources: agentics-main/workflows/code-simplifier.md:210-218; agentics-main/workflows/repo-assist.md:498; agentics-main/workflows/repo-assist.md:623; agentics-main/workflows/test-improver.md:171-200

### U12 (ticket-to-pr, adapt): partly_wrong

Issue selection is deterministic and opt-in: only issues labelled 'cookie', excluding wontfix, blocked, needs-info, no-bot and others, with assignees, sub-issues or any closed or merged linked PR filtered out, scored by label and age, up to 3 topically separate assignments, one sibling sub-issue PR at a time. The whole run is skipped if a Copilot PR from the last hour shows rate-limit comments.

Why: Copy the opt-in label, exclusion list, linked-PR filter and quota backoff. Use one ticket per run, and treat a closed unmerged PR as 'needs human' rather than 'complete'.

Sources: agentics-main/workflows/issue-monster.md:38-98; agentics-main/workflows/issue-monster.md:101-133; agentics-main/workflows/issue-monster.md:273-285; agentics-main/workflows/issue-monster.md:504

Correction: Only the candidate list is deterministic. The model makes the final pick of up to 3, and topic separation and one-sibling-at-a-time are prompt rules. The linked-PR and sub-issue filter fails open: if the GraphQL lookup errors, the issue is treated as having no linked PRs and stays eligible. Open PRs are excluded only when authored by Copilot, so an open human PR does not block assignment (:283-289).

### U13 (review-rotation, copy): partly_wrong

Some upkeep needs no model. The stale-CI PR closer (hourly) warns after 7 days of failing required checks and closes 7 days later only if the author neither pushed nor commented, with a head-SHA marker so it warns once per head and skips drafts. The delivery watchdog (every 5 minutes) merges only when the head SHA is unchanged, not draft, matching the branch pattern, independent test and review statuses plus all CI green and base fresh, and merges pinned to that SHA.

Why: Stale handling and any merge decision should be plain scripts with SHA pinning and per-head markers, keeping the model out of destructive actions.

Sources: extensions-main/skills/github-stale-ci-pr-closer/scripts/worker.py:14-17; extensions-main/skills/github-stale-ci-pr-closer/scripts/worker.py:384-468; extensions-main/skills/github-delivery-watchdog/scripts/worker.py:43-79; extensions-main/automations/catalog/github-delivery-watchdog/manifest.json:19

Correction: The closer can warn more than once on the same head: an author comment opens a fresh 7-day window and a later warning. The window is aged from the newest required-check failure (:375-382 and manifest.json:19). The watchdog also writes when the base is stale: it adds the review label and calls update-branch with expected_head_sha (:64-74) instead of just declining to merge. The schedules are configurable defaults.

### U14 (ci-fixer, adapt): confirmed

Triage and failure reporting dedupe against existing items. ci-doctor (on CI failure on main, 10-minute timeout) comments on an open issue with the same root cause instead of opening another, and opens nothing for cancelled or uninformative runs, though its outputs have no max set. daily-issue-triage never retriages an issue with its report marker, but allows 500 labels, 100 comments and 50 closes per run with min-integrity none.

Why: Copy the same-root-cause consolidation (better keyed on a computed failure signature) and the marker. Avoid large write caps, particularly bot-driven closing over untrusted issue text.

Sources: agentics-main/workflows/ci-doctor.md:8-26; agentics-main/workflows/ci-doctor.md:91-118; agentics-main/workflows/daily-issue-triage.md:19-37; agentics-main/workflows/daily-issue-triage.md:56-66

Missed:

- Bounded PR-repair rules for the CI and review fixers: agentics-main/workflows/repo-assist.md:525-527 and test-improver.md:216-221 say fix only failures caused by the bot's own changes, do not push for infrastructure-only failures, and after 'multiple' failed retries comment and leave it for a human. The retry count is vague and prompt-only.
- Numeric stop limits: machinist-main/RSI.md:35 sets at most 2 fix attempts per PR, stop after 10 PRs, and stop after 2 consecutive failed or abandoned PRs. This is prompt text for the multi-PR session mode, not code.
- The rate-limit and linked-PR checks in Issue Monster fail open per item (agentics-main/workflows/issue-monster.md:83-85 and :222-225), while the outer catch fails closed with has_issues=false (:376-383). Copy the outer behaviour only.
- The publisher re-check reads live PR titles with full pagination because the capacity decision 'cannot miss older PRs' (agentics-main/workflows/repo-assist.md:228-234 and :278-280). The other gates use `gh pr list --search` without --limit, for example test-improver.md:29.
- Do not trust the agent's claim that it opened a PR: extensions-main/skills/github-agents-md-maintainer/scripts/main.py:1128-1131 asks GitHub, and falls back to a script-side push and PR on local runs (:1150-1167).
- Prompt-injection and secret scoping: extensions-main/skills/github-agents-md-maintainer/scripts/main.py:58-62 forwards only an allow-listed secret and :965-970 marks repository content as untrusted. However, that agent holds the GitHub token and pushes itself, unlike the safe-outputs split in U4.
- The delivery watchdog's ci_passed fails closed on incomplete data: SHA mismatch, total_count mismatch or more than 10 pages returns False (extensions-main/skills/github-delivery-watchdog/scripts/worker.py:12-41), and an API exception on one PR cannot authorise a merge or block the others (:83-91).
- repo-assist serialises scheduled runs through a concurrency job-discriminator (agentics-main/workflows/repo-assist.md:30-31), but command and manual runs get a unique run_id, so they can overlap a scheduled run.
- agentics-main/workflows/pr-fix.md:9-31 is an on-demand CI fixer that pushes to the PR branch. It declares no max, no title-prefix limit and no protected-files setting, and sets min-integrity none, so it is a relevant avoid example for the CI fixer.

Unknowns:

- Dependency-update loop: agentics-main has docs/dependabot-pr-bundler.md and docs/dependabot-issue-bundler.md but no matching file under workflows/ (searched `rg --files --hidden | rg -i 'autoloop|dependabot'`). Its caps and dedupe are UNKNOWN. The only dependency handling read is repo-assist Task 4.
- Autoloop: docs/autoloop.md says it moved to github.com/githubnext/autoloop, which is not cloned.
- gh-aw runtime semantics for skip-if-match max, expires, protected-files, fallback-to-issue, noop, repo-memory and cache-memory persistence, and default max when unset are not in the clones.
- fabro-main: has cron schedule triggers for automations (searched `rg -n -i 'cron:|schedule:'`), but I found and read no upkeep loop or overlap policy for it.
- No scheduled upkeep hits in zeroshot-main, SWE-AF-main, symphony-main, cc-sdd-main, attractor-main or cyrus-main for `rg -i 'cron:|"cron"|schedule:'` (excluding tests and lockfiles). claude-code-action-main has only a weekly maintenance example (docs/solutions.md:333-380) with no dedupe or cap.
- Not every upkeep workflow in agentics-main was read (for example weekly-research, daily-qa, repo-status, lean-squad, efficiency-improver beyond its gate).
- No evidence in these sources on measured effectiveness (merge rate, noise) of any of these loops.

## Scout: tracker-agents

### F1 (all, copy): confirmed

Symphony binds a ticket to a run with an internal claim state, not only a tracker label. A single authority serializes mutations and dispatch requires neither `running` nor `claimed`. Every tick reconciles before dispatching: a terminal state kills the agent and removes the workspace, while a non-active or unroutable state kills it and keeps the workspace. The issue is re-fetched by id before a retry. Nothing durable is stored, so restart recovery comes from polling the tracker and reusing workspace directories.

Why: Gives the duplicate guard and the stop rule in one place: a person changing the ticket state cancels the bot, and no database is needed for the ticket-driven bot.

Sources: symphony-main/SPEC.md:728; symphony-main/SPEC.md:835; symphony-main/SPEC.md:730; symphony-main/SPEC.md:1699; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:1006; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:1113

Correction: Small addition: the code also requires the issue not to be in `blocked` (orchestrator.ex:823-825). The guard is process-local, so it does not protect against two orchestrator instances.

### F2 (all, adapt): confirmed

Symphony separates continuation from failure. A clean exit while the ticket is still active re-runs after 1 s. A failure backs off as 10 s * 2^(n-1), capped at 5 minutes by default. A stall (no agent event) kills and retries. max_turns bounds one worker session only. I found no cap on total retries or continuations (rg for max_attempts|max_retries in orchestrator.ex and config found none).

Why: Copy the backoff and stall kill, but add a hard per-ticket attempt or spend cap. Without one, a ticket left active re-runs indefinitely.

Sources: symphony-main/SPEC.md:799; symphony-main/SPEC.md:828; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:209; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:1232; symphony-main/elixir/lib/symphony_elixir/agent_runner.ex:114

Correction: Detail: a stall after an input request is blocked, not retried (orchestrator.ex:615-622).

### F3 (ci-fixer, copy): partly_wrong

Cyrus automatic CI fixing is opt-in (`ciFailureTrigger`, default false) and journals each dispatch to disk under a lock. The key is one PR head SHA: a repeat returns duplicate_revision and there are at most 3 automatic attempts per PR. State is written as dispatching before the runner starts. A crash or a failure then needs operator reconciliation rather than replay. PR state, head SHA and the failure are re-checked just before dispatch. Merge-conflict follow-through applies the same pattern keyed on head+base, ATTEMPT_LIMIT=3.

Why: This is the strongest stop rule and duplicate guard found: idempotency keyed on the revision, a bounded attempt count and no blind replay after a crash.

Sources: cyrus-main/packages/core/src/config-schemas.ts:658; cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:150; cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:167; cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:171; cyrus-main/packages/edge-worker/src/GitHubFollowThroughRouter.ts:69; cyrus-main/packages/edge-worker/src/GitHubFollowThroughRouter.ts:450

Correction: The mechanism is right, but two parts are overstated. A repeat returns duplicate_revision only if the earlier entry is completed or still live in this process; a failed or orphaned dispatching entry throws 'needs operator reconciliation' (GitHubCiRouter.ts:162-169). The limit of 3 counts distinct head SHAs, one prompt per head, not three tries at a failure. In the follow-through router the limit applies to conflicts only; branch-freshness prompts are excluded from the count (GitHubFollowThroughRouter.ts:476-482). 'completed' does not mean CI was fixed (cyrus-main/docs/GITHUB_CI_ROUTING.md:150-153).

### F4 (ci-fixer, copy): partly_wrong

Cyrus builds the CI-failure prompt from GitHub-generated identifiers and links only, never provider logs or target_url text. The fields are XML-escaped and marked trust="untrusted". The instructions say to stop if the revision changed and not to merge, deploy or rerun indefinitely.

Why: CI output and check metadata are an injection and secret-leak path.

Sources: cyrus-main/packages/edge-worker/src/prompts/githubCiPrompt.ts:21; cyrus-main/packages/edge-worker/src/prompts/githubCiPrompt.ts:35; cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:176

Correction: Logs, output and target_url are excluded and every field is escaped, but the content is not only GitHub-generated identifiers and links. The check name or status context is free text up to 255 characters set by the CI provider or workflow author. It is an injection surface, contained only by escaping and the untrusted marker. Copy the escaping and do not assume the fields are safe.

### F5 (ticket-to-pr, avoid): confirmed

Cyrus interpolates ticket title, description and mention comment text raw into prompt templates and XML-like blocks, with no escaping or untrusted marker in the paths read. It also passes the title into the repo setup script's environment as LINEAR_ISSUE_TITLE.

Why: Ticket text is attacker-controllable. Delimit and escape it as data, and pass only validated ids to scripts.

Sources: cyrus-main/packages/edge-worker/src/PromptBuilder.ts:704; cyrus-main/packages/edge-worker/src/PromptBuilder.ts:474; cyrus-main/packages/edge-worker/src/PromptBuilder.ts:857; cyrus-main/packages/edge-worker/src/GitService.ts:1241

### F6 (all, copy): confirmed

Symphony's repository contract is one versioned WORKFLOW.md: YAML front matter (tracker, active and terminal states, labels, workspace hooks, limits, sandbox) plus a strict template body that gets `issue` and `attempt`. Unknown variables fail rendering. It hot-reloads, keeps the last good config on a bad edit and lets $VAR resolve only where explicitly written.

Why: One reviewable per-repo file can carry states, hooks, limits and prompt for all four bots.

Sources: symphony-main/elixir/WORKFLOW.md:1; symphony-main/elixir/WORKFLOW.md:44; symphony-main/SPEC.md:500; symphony-main/SPEC.md:577; symphony-main/SPEC.md:320

Correction: The $VAR claim is supported by SPEC.md:542-549, not the cited SPEC.md:320 (file discovery). It has an exception: an adapter may fall back to a documented host variable when the field is omitted, as Linear does with LINEAR_API_KEY (config/schema.ex:412).

### F7 (all, adapt): confirmed

Cyrus keeps per-repository config in a host-side ~/.cyrus/config.json (repositoryPath, baseBranch, teamKeys, routingLabels, projectKeys, tool allow/deny, labelPrompts). It routes a ticket by priority: existing session, [repo=name#branch] tag in the description, labels, project, team, catch-all, otherwise it asks the user. The repo itself contributes cyrus-setup.* and cyrus-teardown.* scripts that are executed (setup timeout 5 min).

Why: Keep permissions and limits host-side, where a ticket or PR cannot edit them. For one repo the routing ladder is unnecessary. Treat repo-supplied scripts as code execution by anyone who can change the branch.

Sources: cyrus-main/apps/cli/src/services/ConfigService.ts:18; cyrus-main/packages/core/src/config-schemas.ts:357; cyrus-main/packages/edge-worker/src/RepositoryRouter.ts:141; cyrus-main/packages/edge-worker/src/RepositoryRouter.ts:323; cyrus-main/packages/edge-worker/src/GitService.ts:1227

Correction: Omitted details: a team-prefix fallback from the issue identifier sits between team and catch-all (RepositoryRouter.ts:283-302). Teardown has its own 2 min timeout (GitService.ts:59). Hook script failure is documented as non-blocking (GitService.ts:1341-1344), so a failed setup does not stop the agent.

### F8 (ticket-to-pr, adapt): confirmed

Workspace binding in both tools is one directory per ticket identifier, reused if present. Cyrus uses workspaceBaseDir/<identifier> with the tracker's branchName (fallback identifier-title slug). It reuses an existing worktree or a branch already checked out elsewhere and prunes stale entries. Symphony requires cwd == workspace, a path inside the root and a sanitized key with a hash suffix when sanitization changed it.

Why: Copy Symphony's containment invariants. Cyrus's silent reuse of a branch checked out elsewhere could put a bot into a person's worktree, so require bot-owned paths.

Sources: cyrus-main/packages/edge-worker/src/GitService.ts:726; cyrus-main/packages/edge-worker/src/GitService.ts:755; cyrus-main/packages/edge-worker/src/GitService.ts:811; symphony-main/SPEC.md:932; symphony-main/SPEC.md:943

### F9 (ticket-to-pr, copy): confirmed

Symphony's agent writes back to the tracker itself. The orchestrator only reads, and tracker tools run host-side so the child never sees the token. The prompt requires one persistent `## Codex Workpad` comment (found by marker, edited by id) holding plan, acceptance criteria, validation and notes. Status moves Todo -> In Progress -> Human Review -> Merging or Rework -> Done, with an explicit completion bar (checks green, feedback swept) before Human Review.

Why: A single edited comment avoids spam and doubles as resume memory. Ticket states act as the approval gate without any session kept waiting. The completion bar should also be enforced by the runner, since here it is prompt text only.

Sources: symphony-main/SPEC.md:1320; symphony-main/SPEC.md:1102; symphony-main/elixir/WORKFLOW.md:143; symphony-main/elixir/WORKFLOW.md:281; symphony-main/elixir/WORKFLOW.md:289; symphony-main/elixir/WORKFLOW.md:107

Correction: The secret removal covers only names the adapter declares. The shipped command uses shell_environment_policy.inherit=all (WORKFLOW.md:32), so other host environment secrets still reach the agent. WORKFLOW.md:237 also lets a blocked ticket go to Human Review without meeting the bar.

### F10 (all, adapt): partly_wrong

Symphony never waits inside a run for a person. An input or approval request must not stall; the reference implementation moves the issue to an in-memory `blocked` set, released only when the tracker state or routing changes. Approval and rework are tracker states: Human Review means do nothing and poll, and Rework is a full reset (close PR, delete workpad, fresh branch).

Why: Headless bots should park the ticket with a written blocker and exit. Persist the parked state, because Symphony's is lost on restart.

Sources: symphony-main/SPEC.md:1137; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:234; symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:456; symphony-main/elixir/WORKFLOW.md:255; symphony-main/elixir/WORKFLOW.md:290

Correction: The blocked path is real, but the shipped workflow does not block on approvals. With approval_policy never, the client auto-approves approval requests and answers approval-style questions itself; only other input requests become blocked. The spec's own example fails the run instead (SPEC.md:1140). A blocked issue still in an active state stays blocked, and a restart clears the set, so it would be dispatched again. 'Human Review means poll' is prompt text only: that state is not in active_states (WORKFLOW.md:7-11), so the orchestrator stops the agent on its next tick (orchestrator.ex:437-440).

### F11 (ticket-to-pr, avoid): confirmed

Cyrus asks questions by posting a tracker elicitation and holding a promise in an in-memory map keyed by session id. The next prompted webhook resolves it, and a second question replaces the first. I saw no timeout (rg for timeout in AskUserQuestionHandler.ts returned nothing). The pending question is not in the serialized state. createApprovalElicitation has no caller in edge-worker/src.

Why: A live process waiting on a person loses the question on restart and can hang. Write the question to the ticket, exit and resume by session id.

Sources: cyrus-main/packages/edge-worker/src/AskUserQuestionHandler.ts:75; cyrus-main/packages/edge-worker/src/AskUserQuestionHandler.ts:193; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:6383; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:8419; cyrus-main/packages/edge-worker/src/AgentSessionManager.ts:1696

Correction: It is not fully unbounded: the AbortSignal resolves the promise as unanswered when the session is cancelled.

### F12 (review-rotation, copy): partly_wrong

Cyrus resumes context by persisting tracker session -> agent session id, workspace and repo to disk. A later comment is streamed into a running agent, or starts a runner with the stored resume id. Prompts are dispatched in a fixed order: stop signal, parked, repo choice, pending question, PR, normal. CI continuation refuses errored or stopped sessions and missing workspaces.

Why: Review fixes are best made in the session that wrote the PR, and a stop from a person must win and block automatic resume.

Sources: cyrus-main/packages/edge-worker/src/AgentSessionManager.ts:270; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:8688; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:6383; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:1001

Correction: Resume holds for Linear follow-up comments and for CI or conflict continuation. It does not hold for GitHub PR reviews and mentions, which start a fresh agent session in the PR worktree. Cyrus is therefore not a precedent for making review fixes in the session that wrote the PR. A stop also does not always block automatic resume: a single stop on a warm session leaves no stop marker, so a later CI event may resume it (inferred from the code, not run). For the bots, persist an explicit stopped flag.

### F13 (review-rotation, adapt): partly_wrong

Cyrus event guards are uneven. It skips its own comments, checks allow/block lists on prompts, denies bot-app reviews unless allowlisted, queues events FIFO per PR and accepts only changes_requested (or allowlisted bot suggestions on the current head). Its dedup sets for issue updates and review suggestions are bounded but in memory only.

Why: Copy the self-comment, actor-allowlist and current-head filters for loop prevention. Persist dedup keys so a redelivery after restart is still ignored.

Sources: cyrus-main/packages/edge-worker/src/EdgeWorker.ts:1706; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:1746; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:2191; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:341; cyrus-main/packages/edge-worker/src/EdgeWorker.ts:4168

Correction: The allow/block list is not applied to GitHub. handleGitHubWebhook (read :1695-2180) has no check on a human commenter or reviewer, so anyone who can mention the bot or request changes on the PR can start a run. The self-comment and mention filters both switch off when GITHUB_BOT_USERNAME is unset, which leaves a loop risk. The changes_requested filter covers review events only; mention comments are also accepted. The per-PR queue is also in memory. Do not copy this as an actor allowlist for GitHub: add a permission check and fail closed when the bot identity is missing.

### F14 (all, adapt): partly_wrong

Attractor (spec only) makes checks engine-enforced: goal_gate nodes must succeed before exit, else it jumps to retry_target. max_retries is per node and checkpointed, default 0. Failure routing is explicit, and auth, bad-request and config errors are not retried. Resume from checkpoint degrades context once because live sessions are not serialized. A wait.human timeout without a default choice yields RETRY. I saw no tracker integration (rg for tracker|ticket|issue in attractor-spec.md).

Why: Make tests, lint and review runner-checked gates with bounded retries and a checkpoint, not prompt promises. A plain staged runner is enough; a DOT graph language is not needed for four bots.

Sources: attractor-main/attractor-spec.md:461; attractor-main/attractor-spec.md:480; attractor-main/attractor-spec.md:564; attractor-main/attractor-spec.md:1096; attractor-main/attractor-spec.md:752

Correction: Mostly right, but a gate does not need full success: PARTIAL_SUCCESS satisfies it (:466, :475), and allow_partial turns exhausted retries into PARTIAL_SUCCESS (:514-516), so a gate can pass on incomplete work. With no retry target the pipeline ends in FAIL (:468). The spec contradicts itself on retrying FAIL: the pseudocode returns FAIL at once (:519-520), while the checklist says nodes retry on RETRY or FAIL (:1833). No limit on goal-gate jumps back to retry_target appears in the sections read. Our gates should require strict success and cap the jumps.

Missed:

- Stale lock risk in Cyrus CI dispatch: the lock is a bare mkdir removed only in `finally`, with no owner or expiry, so a crash while holding it blocks that PR's CI dispatch until an operator removes it. cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:153-154 and :238-240; operator cleanup documented at cyrus-main/docs/GITHUB_CI_ROUTING.md:173-178. Add a pid or lease to the lock if copying it.
- CI fixing requires exactly one known session for the branch; zero or several means no action. cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:130-143. Each GitHub review or mention adds a session with the same branch name (cyrus-main/packages/edge-worker/src/EdgeWorker.ts:2016-2033) and getAllKnownSessions does not filter by status (EdgeWorker.ts:7207-7214), so a reviewed PR can lose automatic CI fixing as ambiguous_session. Inferred from the code, not run.
- Strong CI pre-checks worth copying: ignores webhook branch data, looks up the PR by SHA, rejects fork PRs, mismatched repository ids and stale merge revisions, and confirms the failing check is still the latest. cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:92-129 and :244-300.
- CI continuation passes a 50-turn limit, while GitHub PR sessions get 200. cyrus-main/packages/edge-worker/src/EdgeWorker.ts:1058, :1076 and :2096. This is the per-run bound the findings do not mention.
- A failed or busy CI delivery returns 503, but GitHub does not redeliver automatically and Cyrus has no retry worker, so events can be lost. cyrus-main/docs/GITHUB_CI_ROUTING.md:158-171. A polling bot avoids this.
- Webhook authentication, listed as unknown, can be partly answered: GitHub uses either HMAC signature plus optional IP allowlist, or a bearer token in proxy mode. cyrus-main/packages/github-event-transport/src/GitHubEventTransport.ts:87-112, :155-196 and :213-228. In proxy mode the secret falls back to an empty string when CYRUS_API_KEY is unset (cyrus-main/packages/edge-worker/src/EdgeWorker.ts:1106-1108).
- Cyrus parks tickets that are blocked by other tickets, but parkedSessions is in memory only and is missing from the serialized state, so parked work is lost on restart. cyrus-main/packages/edge-worker/src/EdgeWorker.ts:350, :5654 and :8419-8440.
- Symphony puts raw ticket title and description into its prompt with no untrusted marker, the same weakness F5 reports for Cyrus, and ships with approvals off and network access on. symphony-main/elixir/WORKFLOW.md:34-38 and :52-66.
- Symphony counts tokens per issue, but I saw no budget stop; rg 'total_tokens|budget' over SPEC.md and orchestrator.ex showed only accounting in the first hits, for example symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:1512-1531. That counter is a ready input for the spend cap F2 recommends.
- Symphony waiting for a free slot raises the retry attempt number, so queueing lengthens backoff. symphony-main/elixir/lib/symphony_elixir/orchestrator.ex:1207-1219. A hard attempt cap added on top of this counter would wrongly count slot waits as failures; keep separate counters.

Unknowns:

- Whether Cyrus deduplicates redelivered AgentSession `created` webhooks for ordinary issue sessions: I saw an explicit guard only for PR sessions (EdgeWorker.ts near line 5046) and read only excerpts of handleAgentSessionCreatedWebhook.
- Whether Cyrus verifies webhook signatures on every transport was not checked.
- Cyrus tracker status writes beyond moving the issue to the first `started` state (moveIssueToStartedState, EdgeWorker.ts:6867) and posting activities: whether the agent sets In Review or Done through MCP tools depends on prompts not read.
- No running code was exercised. All findings are static reads of bounded excerpts.
- Symphony's Elixir workspace hooks and the non-Linear adapters (GitHub, GitLab, Jira, Asana) were not read.

## Scout: ci-review-loops

### F1 (all, copy): confirmed

Gate who can trigger a run on real permission, not on the event. claude-code-action requires write access for issue, PR, comment and review events. For workflow_run it checks both the workflow actor and the upstream run's actor, plus the fork owner. Bots are rejected unless listed, listed bots skip the permission check, and fork PRs are skipped by default. agentics ai-moderator is the deliberate open case (roles: all, forks '*') and narrows with skip-roles, skip-bots and output caps. The compiled maintainer workflow requires admin, maintainer or write.

Why: All four headless bots need one shared trigger guard: human write access by default, an explicit bot allowlist with no wildcard, and no forks.

Sources: claude-code-action-main/docs/security.md:6-11; claude-code-action-main/docs/security.md:29; claude-code-action-main/src/github/validation/actor.ts:38-95; agentics-main/workflows/ai-moderator.md:5-16; agentics-main/.github/workflows/maintainer.lock.yml:1758

### F2 (all, copy): confirmed

Frame untrusted text in the prompt and restrict what it can reach. OpenHands pr-review wraps title, description, discussion, diff and file names in BEGIN/END markers carrying a per-render random nonce, and says the content cannot decide the verdict; its own docstring says this frames and does not enforce. claude-code-action strips HTML comments, invisible characters, alt text and hidden attributes, redacts tokens, and drops comments and reviews created or edited at or after the trigger time.

Why: The nonce fence plus the trigger-time snapshot closes forged-delimiter and edit-after-approval injection cheaply. Neither is a security boundary, so tool and token limits must still hold.

Sources: extensions-main/plugins/pr-review/scripts/prompt.py:115; extensions-main/plugins/pr-review/scripts/prompt.py:229-240; extensions-main/plugins/pr-review/scripts/prompt.py:298; claude-code-action-main/src/github/utils/sanitizer.ts:73-83; claude-code-action-main/src/github/data/fetcher.ts:259-283

### F3 (all, copy): partly_wrong

Never run untrusted code in a job that holds credentials. Agent config files (.claude, .mcp.json, CLAUDE.md, AGENTS.md, .husky) are restored from the base branch. For authors without write access, package managers, test runners, interpreters and shells are denied; the docs say this is a command list, not a sandbox. OpenHands reviews an untrusted head by reading only, using current-head Actions results as test evidence, and starts in an empty directory with the PR in a subdirectory. Job logs and job or step names are text the PR controls.

Why: A CI fixer and a review bot both read PR-controlled logs and config. Config must come from the base branch, and execution must depend on the author's permission.

Sources: claude-code-action-main/docs/security.md:58-60; claude-code-action-main/docs/security.md:102-129; claude-code-action-main/src/github/validation/untrusted-pr.ts:40-75; extensions-main/skills/github-pr-reviewer/SKILL.md:147-165; extensions-main/skills/github-pr-reviewer/scripts/main.py:503-515

Correction: The deny list applies only to PR-context events. It does NOT protect a CI fixer triggered by workflow_run, nor dispatch or scheduled runs, which are the triggers headless bots use. Config is restored from the PR base for trusted authors but from the default branch for untrusted ones, and build files are never restored. Our bots must enforce the author check and the execution ban themselves on every trigger type.

### F4 (all, copy): partly_wrong

Split the read-only agent from the writer. agentics workflows give the model read permissions only; writes go through typed safe-outputs with per-type max counts, title-prefix and label constraints, draft PRs, and protected-files policies. The compiled lock file has a separate threat-detection job that inspects agent output before the safe_outputs job. A pre-step inside safe_outputs can reject the batch outright.

Why: This is the strongest single shape to adopt: the model emits intents, and a deterministic publisher with its own token enforces caps and scope. Note that repo-assist sets protected-files to 'allowed' on pushes to its own PR branches (lines 181-187), which we should not copy.

Sources: agentics-main/workflows/ci-doctor.md:15-24; agentics-main/workflows/repo-assist.md:165-205; agentics-main/.github/workflows/maintainer.lock.yml:66; agentics-main/.github/workflows/maintainer.lock.yml:1472-1700; agentics-main/workflows/repo-assist.md:215-240

Correction: The split and the typed, capped outputs are real. Do not read the threat-detection job as a proven blocking gate: the job condition checks that the job succeeded, the concluding step tolerates errors, and how the verdict passed in GH_AW_DETECTION_CONCLUSION is handled sits in gh-aw code outside these repositories. Some workflows disable detection. The batch-rejecting pre-step covers scheduled runs only. If we copy this, make the verdict an explicit fail-closed condition.

### F5 (ci-fixer, avoid): confirmed

The shipped CI auto-fix example is weak. It interpolates full failed-job logs unfenced into the prompt, grants contents, PR, issues and id-token write, and allows Bash(git:*), npm, npx and gh:*. Its own header warns that PR branch code runs with secrets. Its only guards are same-repo PRs and a skip when the head branch starts with claude-auto-fix-ci-. It has no attempt cap and no flaky check.

Why: Keep only the branch-prefix recursion guard and the isolated fix branch. Logs need fencing and truncation, tools need narrowing, and attempts need a counter.

Sources: claude-code-action-main/examples/ci-failure-auto-fix.yml:3-16; claude-code-action-main/examples/ci-failure-auto-fix.yml:25-37; claude-code-action-main/examples/ci-failure-auto-fix.yml:105-117; claude-code-action-main/docs/security.md:113

### F6 (ci-fixer, adapt): confirmed

Recursion guards are structural. Events created with GITHUB_TOKEN do not trigger further workflows (using a PAT or app token removes that protection), bot actors are refused by default, and the fix example skips its own branch prefix. ci-doctor runs only on failed CI on main, has no write permission, and comments on an existing open issue with the same root cause instead of creating another.

Why: If our bots use an app token so that CI reruns on their pushes, GitHub's loop protection is gone and we need our own marker, actor and attempt-count guard.

Sources: claude-code-action-main/docs/faq.md:9; claude-code-action-main/src/github/validation/actor.ts:78-89; claude-code-action-main/examples/ci-failure-auto-fix.yml:34-37; agentics-main/workflows/ci-doctor.md:7-24; agentics-main/workflows/ci-doctor.md:91

### F7 (ci-fixer, adapt): partly_wrong

Flaky versus caused-by-change is decided by evidence class. Branch-caused: compile, lint or type errors in touched files, deterministic failures in changed areas. Flaky or unrelated: network, DNS or registry timeouts, runner or Actions infrastructure faults, rate limits, non-determinism in untouched code. Ambiguous cases get one log diagnosis first; flaky ones get rerun of failed jobs, at most 3 per SHA, then stop. repo-assist never pushes for infrastructure-only failures and comments instead. No studied loop reruns the failing check on the base branch to prove it is pre-existing (searched flak|unrelated|pre-existing|base branch across the three repos).

Why: Copy the classes, the confidence label and the per-SHA rerun budget, and add a deterministic base-branch comparison, which is our gap to fill. These rules are prompt prose, so the budget must be enforced in code.

Sources: extensions-main/skills/iterate/SKILL.md:184-213; extensions-main/skills/iterate/references/heuristics.md:5-33; agentics-main/workflows/repo-assist.md:526-527; agentics-main/workflows/ci-doctor.md:51-64

Correction: The source contradicts itself about an exhausted rerun budget: one line says treat the failure as real, two say stop. A coded confidence gate for flaky reruns does exist in claude-code-action's examples. The base-branch gap holds narrowly: I found no loop that reruns a failing CI check on base to prove it pre-existing, but qa-changes already describes a base-versus-PR comparison for bug fixes that we can adapt.

### F8 (review-rotation, avoid): partly_wrong

Round caps on the review-fix cycle are missing. iterate stops only on green, merged or closed, the flaky budget, or a human-needed blocker, with no limit on fix pushes. issue-to-pr resubmits any of its PRs whose head has a failing software-factory/review status, and I saw no round counter (searched MAX_REWORK|rounds in its worker.py and SKILL.md). repo-assist says 'retried multiple times' with no number. pr-fix has only a 20 minute timeout. qa-changes defaults to 500 iterations.

Why: We must set our own hard cap on fix rounds per PR, persisted outside the model, with a handoff comment when it is reached.

Sources: extensions-main/skills/iterate/SKILL.md:330-347; extensions-main/skills/github-issue-to-pr/scripts/worker.py:134-153; agentics-main/workflows/repo-assist.md:526; agentics-main/workflows/pr-fix.md:31; extensions-main/plugins/qa-changes/action.yml:35-36

Correction: There is no cumulative cap across heads, so the conclusion stands. But issue-to-pr does not resubmit the same failing head on every scan: it delivers one revision per head SHA, plus at most 2 retries when the conversation errored. Each new push opens another round without limit. qa-changes is a verifier rather than a fixer, and its 500 iterations are also bounded by 10 dollars and 30 minutes. This settles the listed unknown about _try_submit deduplication.

### F9 (upkeep, copy): partly_wrong

Backlog and intake caps are deterministic. repo-assist fails any scheduled output that would exceed 8 open bot PRs and switches to maintenance-only mode. ci-coach skips scheduled runs at 8 open PRs before the model starts. github-pr-reviewer starts at most 2 new reviews per scan, oldest first. The stale-CI closer uses no agent: warn after 7 days, close after 7 more, cancel on any author activity.

Why: A pre-model capacity gate is cheap and stops the upkeep and ticket bots from flooding reviewers.

Sources: agentics-main/workflows/repo-assist.md:215-240; agentics-main/workflows/repo-assist.md:392; agentics-main/workflows/ci-coach.md:7-20; extensions-main/skills/github-pr-reviewer/SKILL.md:167-190; extensions-main/skills/github-stale-ci-pr-closer/SKILL.md:13-28

Correction: The caps are real but cover scheduled runs only. The reviewer cap is a default of 2 across all configured repositories, with explicit requests first and then oldest first, and an explicit review-request event bypasses it. The stale closer cancels on an author push or comment, and also on passing or pending CI or a draft conversion. Our caps should cover manual and event triggers too.

### F10 (review-rotation, adapt): confirmed

Review threads: iterate takes feedback only from OWNER, MEMBER, COLLABORATOR and approved bots, replies with the commit SHA, then resolves. It also resolves threads it disagrees with, after a short reply. I found no resolveReviewThread in claude-code-action/src or the agentics workflows (searched resolveReviewThread|resolve-pull-request-review-thread|reply-to-pull-request-review-comment).

Why: Copy the trusted-author filter and reply-with-SHA. Resolve only threads that a pushed commit addresses; leave disagreements open for the reviewer, so the fixer cannot close its own review.

Sources: extensions-main/skills/iterate/SKILL.md:215-236; extensions-main/skills/iterate/SKILL.md:238-296; extensions-main/skills/github/SKILL.md:160

### F11 (review-rotation, copy): partly_wrong

The verdict is owned by the publisher, not the agent. The agent may not supply verdicts or publication markers. Code derives APPROVE only from clean plus ready, and downgrades it to COMMENT when the reviewer is the PR author. It rechecks the head SHA before posting and records intent before the single POST, failing closed for operator reconciliation.

Why: It gives author and reviewer separation in code, prevents a stale approval of a new head and prevents duplicate reviews.

Sources: extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50; extensions-main/skills/github-pr-reviewer/scripts/publication.py:159-190

Correction: This is an opt-in mode, not how the shipped reviewer behaves by default. By default the agent holds the token, chooses APPROVE and posts the review itself. Copy the structured mode deliberately, with its separate read-only token and isolated profile, and do not cite the default reviewer as an example of the split.

### F12 (ticket-to-pr, copy): partly_wrong

Merge needs independent, per-SHA acceptance. The delivery watchdog creates no agent; it requires software-factory/tests and software-factory/review success on the exact head, all other checks passing, a current base, a non-draft mergeable PR on the bot's branch pattern, and passes the expected SHA to merge. agent-approval-check runs from the base branch and requires N write-access human approvals on agent-authored PRs, with /approve bound to the head SHA. claude-code-action itself cannot approve PRs.

Why: The author bot should never be able to satisfy its own merge gate. A status must be bound to a SHA and written by a different identity.

Sources: extensions-main/skills/github-delivery-watchdog/SKILL.md:12-39; extensions-main/skills/github-delivery-watchdog/scripts/worker.py:43-79; claude-code-action-main/agent-approval-check/README.md:11-28; claude-code-action-main/examples/agent-approval-check.yml:1-10; claude-code-action-main/docs/capabilities-and-limitations.md:20-21

Correction: The watchdog binds to the exact SHA but does not check who wrote the two statuses, so any identity with status write, including the author bot, could satisfy the gate. agent-approval-check is not fully per-SHA: native approvals survive a push unless branch protection dismisses stale reviews. 'Cannot approve PRs' means no tool is provided, not a hard block. We must add a status-creator check and stale-review dismissal ourselves.

### F13 (ci-fixer, adapt): confirmed

The fixer pattern to adapt is on-demand pr-fix: a slash command, read-all token, sanitized instruction text, writes limited to push-to-PR-branch plus comment and issue, and a 20 minute timeout. It sets min-integrity: none on the grounds that a maintainer invoked it, and its prompt tells the model to read PR comments with no untrusted-data warning, unlike ci-doctor.

Why: A maintainer trigger does not make other people's comments trusted. Add ci-doctor's data-only rule, require a green local rerun before pushing, and filter comments by author association.

Sources: agentics-main/workflows/pr-fix.md:9-31; agentics-main/workflows/pr-fix.md:41-59; agentics-main/workflows/ci-doctor.md:121-122

Missed:

- claude-code-action-main/docs/security.md:106 - the untrusted-author command denial is not applied on workflow_run, workflow_dispatch, repository_dispatch or schedule events, so the CI fixer and upkeep bots get none of it.
- claude-code-action-main/examples/test-failure-analysis.yml:28-71 - a shipped flaky detector: a read-only-contents job, JSON-schema output (is_flaky, confidence, summary), and a plain workflow step that reruns only at confidence >= 0.7. Good shape to copy, but it has no rerun cap or per-SHA counter and reruns the whole workflow with gh workflow run.
- extensions-main/skills/github-pr-reviewer/README.md:150 and scripts/worker.py:182-187 - legacy agent publication is the default; the deterministic publisher is opt-in.
- extensions-main/skills/github-pr-reviewer/scripts/main.py:1023-1024 - the reviewer is told not to create commit statuses, while github-delivery-watchdog/scripts/worker.py:56 requires software-factory/review and software-factory/tests. My rg for software-factory/(tests|review) across extensions-main found only consumers, docs, bundles and tests, so the merge gate needs a status writer that is not shipped there.
- extensions-main/skills/github/scripts/github_client.py:214-218 - statuses are trusted by context name alone with no creator check, which weakens author and reviewer separation.
- extensions-main/skills/github-issue-to-pr/scripts/worker.py:155-176 - the catalogue entrypoint (automations/catalog/github-issue-to-pr/manifest.json:107) submits every ready issue with no per-scan cap. MAX_NEW_PER_RUN = 3 exists only in scripts/main.py:54 and 1180. This matters for the ticket-to-PR bot.
- extensions-main/skills/github-issue-to-pr/scripts/main.py:185-195 - ready-made stop rules for a ticket bot: 2 hour maximum active age, 15 minute stalled-claim limit and 3 finalization attempts before reporting on the issue.
- extensions-main/skills/github-issue-to-pr/scripts/agent_conversation.py:42 and 235-302 - delivery key per head SHA plus a bound of 2 error retries, persisted outside the model. This is the closest existing base for our own round counter.
- extensions-main/skills/iterate/SKILL.md:112, 125 and 142 - approved bots are matched with the unanchored, case-insensitive pattern openhands|all-hands-bot, so any login containing that text counts as trusted. Use exact logins.
- extensions-main/plugins/qa-changes/action.yml:27-36 and scripts/agent_script.py:183-204 - a dollar budget enforced in code by a callback, alongside the time and iteration limits. The findings name no cost cap for any bot.
- extensions-main/skills/qa-changes/SKILL.md:149 - an explicit give-up rule: three materially different attempts per approach, then switch, and stop after two failed approaches.
- agentics-main/workflows/issue-monster.md:8-11 and 25-75 - pre-model intake gates for a ticket bot: skip when 5 draft agent PRs are open, skip when no issue is open, and check recent PRs for rate limiting.
- agentics-main/workflows/repo-assist.md:69-160 - persistent bot memory limited to one JSON file with size caps and a validation script that rejects unknown fields. Useful for the upkeep bot's cursors and attempt records.
- claude-code-action-main/agent-approval-check/agent_approval_check.py:945-960 - native approvals are not bound to the head SHA, so stale-review dismissal must be enabled in branch protection.

Unknowns:

- Who writes the software-factory/tests and software-factory/review statuses is UNKNOWN: rg for those names across extensions-main (excluding bundled index files) found only consumers and tests.
- The behavior of gh-aw internals (sanitized outputs, min-integrity, safe-output enforcement, threat-detection verdict handling, default trigger roles) is not verifiable from the agentics source .md files; only the lock-file job names and role variable were seen. The catalogue workflows under workflows/ ship without lock files.
- Whether issue-to-pr's _try_submit deduplicates resubmission per head SHA, which would bound rework indirectly, was not read.
- No studied source proves a CI failure is pre-existing by running the base branch; searched flak|unrelated|pre-existing|base branch.
- No shared numeric cap on fix-review rounds was found in the parts of the three repositories searched; qa-changes and pr-review budget internals were only partly read.
