# Cross-check of iteration 6

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Verdicts: {'partly_wrong': 17, 'confirmed': 11, 'refuted': 2}

## Design impact

1. Settle the write posture before building any bot. Today the confined local routes appear unable to commit or start, and the working route is codex with full access and no boundary. Either the runner makes the commit from the child's working tree changes, which would let codex workspace-write stay confined with its network off, or the per-run sandbox becomes the base. The first option looks smallest; prove it with one confined run.
2. Reopen the permissions question that the iteration marks answered, and rebuild the table per posture: codex workspace-write, codex full access, Seatbelt-wrapped, vendor sandbox. One CODE or MISSING mark per bot hides the differences that matter.
3. If the sandbox is used, stop passing the App write token to the child and settle how the child reaches its model.
4. Put the diff gate inside the delivery step, between the commit count and the token mint. Compare the recorded base commit with the tip, push that exact commit id, cover `bots/` and not `.skilled/bots`, and hold for a person with its own exit reason so it does not feed the failure streak. Do not rely on a postcheck for this.
5. Run repository tests inside the same confinement as the child. Do not run them as a host postcheck.
6. Reuse the queued request fence for ticket and CI text: add a host-side fetch that clips per source and enqueues. It needs a separate read-only credential. Label the resume question as untrusted too.
7. Budget new code for comments, reviews and pushes to an existing pull request branch; the runner has none of these.
8. For runs on a pull request, load agent configuration and policy from the base branch, skip forks, and check the pull request author as well as the event actor. For ClickUp use a user id allowlist.
9. Keep the App private key and token files out of the child's reach, and add the repo profile to the approval digest.

## Verdicts

### Finding 1: request text is the only fully fenced non-authored text, with an answer exception and a 32,000 character cap

**partly_wrong**. .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:539-557, :866-901 confirm the tags, label, escaping, whole-prompt cap and refusal. It is not the only fence: memory.ts:200 renders <memory>, conversation.ts:671-677 renders <conversation> with the same untrusted label, and skills.ts:517 labels skill blocks. The answer branch exists at dispatch.ts:872, but its doc comment says the runner never passes a queued request's own source, and `requestSource` has no hit in runner.ts. The real unlabelled path is buildResumedPrompt, needs-you.ts:850-870, which appends the child's own question and options plus the answer with no fence.

Correction: Request, memory, conversation and skill text all carry an untrusted label. The answer exception in the composer is not reachable from the runner. The unfenced case is a resume: the child-written question and options, which injected text can shape, are appended unlabelled after the parked prompt. Only prompts that carry a conversation are trimmed to fit the cap; all others are refused.

### Finding 2: event starts carry only allowlisted fields, so the child must fetch the rest; renderEventFields UNKNOWN

**partly_wrong**. event-adapters.ts:95, :119 and :134 and event-intake.ts:376 confirm the fields. request-record.ts:360-377 answers the UNKNOWN: it keeps only strings and finite numbers, turns control characters into spaces, and sets no length limit. Queue text is a second route: USER-GUIDE.md:2144 shows `bots enqueue ... --prompt "Build 4812 failed on main."`, and the ci-queue-worker recipe says each run carries one CI event in its prompt.

Correction: True for webhook starts only. A producer that runs `bots enqueue --prompt` can already deliver ticket or CI text inside the existing request fence, so the child does not have to fetch it. renderEventFields does no length clipping; only the 32,000 character prompt cap bounds a value.

### Finding 3: precheck output is not in the prompt; memory is fenced and bounded

**confirmed**. runner.ts:964-1015 uses stdout only for the silent marker and calls commonEnv (dispatch.ts:401). memory.ts:25 sets 60 entries, 3600 bytes and 400 characters of text; memory.ts:37 and :200-206 hold the label and the escaping.

### Finding 4: the injection scan is audit only

**partly_wrong**. injection-scan.ts:8-14 says nothing is refused, which holds for request text. The same rules also run after the run over tool results: tool-result-scan.ts:5-14 says a high hit, or an unreadable stream, stops a standing grant from answering. That scan is called at runner.ts:2967.

Correction: The inbound request scan is audit only. The post-run scan of web and fetch tool results has one enforcing effect, blocking standing-grant auto-answers. It reads only the Claude stream format and only WebFetch, WebSearch and fetch-named MCP results, so ticket or CI text read through `gh` in Bash is not scanned.

### Finding 5: child environment allowlist, HOME admitted, declared secret injected

**confirmed**. .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:143-166 lists the common keys including HOME, and :168-180 the per-kind prefixes. No GH_TOKEN or GITHUB_TOKEN entry exists. runner.ts:2362-2371 resolves the secret and :2848 passes it in extraEnv. assets/recipes/commit-reviewer/bot.txt:10 declares github-token.

### Finding 6: executor confinement differs by kind

**partly_wrong**. The argv claims hold: fanout-run.cjs:4595, executor-config.ts:522-531, --auto in buildOpencodeLineageCommand, and the pi and Vibe builders. The finding leaves out what admission does with them: posture.ts:76-81 and :173-181 refuse a workspace-write run of Claude Code, OpenCode or pi as posture-unhonorable unless `seatbelt` is `required`. INSTALL-GUIDE.md:749 says Vibe accepts no write mode at all. For OpenCode, workspace-write also denies external_directory for file tools.

Correction: Add the admission rule. With default config only cli-codex can run a writing bot. Claude Code, OpenCode and pi write only with `seatbelt: required` on macOS, and Vibe is read-only. bypassPermissions is not reachable locally because danger-full-access is honored only for codex.

### Finding 7: Seatbelt confines writes only; reads, network and exec stay open

**confirmed**. seatbelt.ts:154 emits `(version 1)(allow default)(deny file-write*)`; dispatch.ts:1373-1377 names the roots; seatbelt.ts:231 onward denies hooks and config. INSTALL-GUIDE.md:749 states that reads, the Keychain and the network stay open.

### Finding 8: a child can likely read a vault secret and the GitHub credential, then push

**partly_wrong**. True for a Seatbelt-wrapped child (INSTALL-GUIDE.md:749) and for codex with danger-full-access. For codex workspace-write the reference source sets network_access false (codex-main/codex-rs/protocol/src/protocol.rs:1408-1417). It also allows com.apple.SecurityServer only in seatbelt_network_policy.sbpl, not in seatbelt_base_policy.sbpl. The operator's ~/.codex/config.toml has no network_access key; its sandbox_mode is overridden by the --sandbox argument.

Correction: Split by posture. Under codex workspace-write, file reads are open, direct push is blocked by the network default, and keychain lookup is probably blocked too (inferred from the cloned source, not run). Under Seatbelt or danger-full-access, reads, keychain and network are all open. The finding also misses the worst file: USER-GUIDE.md section 9.4 tells the operator to store the GitHub App private key with `--store file`, and a child that reads it can mint its own tokens.

### Finding 9: egress allowlist is off by default and only proxy variables

**confirmed**. repo-config.ts:139-141; dispatch.ts:1388-1402 sets the variables through env; egress.ts:98-106 always allows github.com and api.github.com. INSTALL-GUIDE.md:598 calls the proxy variables advisory and says support is UNKNOWN for all five kinds, so the inference is documented.

### Finding 10: runner delivery is well guarded; the token cannot push workflow files; other children can read the token file

**partly_wrong**. The guards hold: pull-request.ts pushArgs uses one refspec with no plus sign, protectedBranches and checkoutConfigProblem run before the mint, and github-app.ts:123 sets contents and pull_requests write. GitHub's page on choosing App permissions says to request the Workflows permission to edit files in .github/workflows, which supports the rejection. USER-GUIDE.md section 9.5 states that any other process of the same user can read the token file. But 'minted on the host' does not mean the child never holds it: sandbox.ts runWithToken puts the App token in SKILLED_BOT_GIT_TOKEN in the child's environment when `sandbox.provider` is on and a github block exists.

Correction: True for local runs. In a per-run sandbox the child itself holds a contents:write and pull_requests:write token, so none of the runner's push guards bind it. The delivery step also pushes the branch by name, not the commit it inspected (tipCommit), so a surviving process can move the ref in between.

### Finding 11: no diff inspection exists; a postcheck can block the pull request

**partly_wrong**. pull-request.ts reads only the commit count and subject, so no path check exists. runner.ts:3173-3186 turns a failed postcheck into a failure, and the delivery branch then records run-not-completed. Limits not stated: the postcheck gets only commonEnv and no base commit (runner.ts:974), has a 60 second bound (runner.ts:197), fails as class author so it counts toward the switch-off streak, and runs on the host outside the child's sandbox.

Correction: A postcheck can stop the pull request but is a weak gate. It is not told the base commit, and the child can write shared refs, so a comparison with a local ref can be fooled. A postcheck that runs repository tests executes child-written code unsandboxed as the operator.

### Finding 12: secret scanning covers prompt text and answers, not commits

**confirmed**. runner.ts:2438-2458 scans body, AGENTS.md, memory, question, answer and request prompt. runner.ts:1085-1205 redacts run output. pull-request.ts has no findSecretLiteral call.

### Finding 13: reference guards

**confirmed**. agentics-main/workflows/repo-assist.md:175-190 has request-review on create and allowed on push. machinist-main/docs/factory.md, credential isolation bullet, unsets both tokens and lists the tripwire paths. zeroshot-main/docs/guides/forge-delivery.md:194-198 says git_delivery runs without a model. claude-code-action-main/docs/security.md:19 and src/github/utils/sanitizer.ts:73-82 match. Archon's rule is prompt text at archon-deliver.yaml:114-115.

Correction: Small scope notes: zeroshot's statement is for Platform only, and the claude-code-action scrub is on only when allowed_non_write_users is set. The Machinist script itself was not opened; its claim rests on the docs.

### Table row: outside text fenced

**partly_wrong**. request-record.ts and dispatch.ts:872-881 fence any queued prompt whatever its producer. The ci-queue-worker recipe already carries a CI event this way.

Correction: CI log and ticket text are fenced in code when a producer enqueues them as the request prompt. They are unfenced only when the child reads them by tool.

### Table row: env allowlist

**confirmed**. executor-audit.ts isAllowedExecutorEnvKey applies to every non-native kind, and native is refused at posture.ts:147. The sandbox path has its own stricter list in buildSandboxEnv.

### Table rows: no GitHub or vault read by child, and no network from child

**partly_wrong**. repo-config.ts:143 and sandbox.ts already provide a per-run sandbox where HOME is a fresh folder and the state root and vault never enter (ARCHITECTURE.md:514-518). The child still holds the App git token there when a github block exists.

Correction: MISSING for local runs. For vendor sandbox runs, vault and operator credential reads are blocked in code, while the network stays open and a repository write token is handed to the child. No live vendor run has been done: ARCHITECTURE.md:518 says only fakes are exercised.

### Table row: writes limited to worktree, 'CODE on codex or Seatbelt, else MISSING'

**refuted**. posture.ts:173-190 refuses any other writing combination before dispatch as posture-unhonorable or seatbelt-unavailable, so no unconfined local write run is admitted. The one unconfined case is codex danger-full-access with the install-time grant (posture.ts:166-167).

Correction: CODE for every admitted write run except codex with the operator's full-access grant. 'Limited to worktree' is also too strong for Seatbelt, which allows TMPDIR and the shared git folder with its refs.

### Table row: no push to base branch

**partly_wrong**. pull-request.ts protectedBranches refuses base, main, master and the known remote default. Delivery only ever pushes the run's own branch.

Correction: Correct for runner delivery. Child self-push is blocked by codex's network default (inferred), possible under Seatbelt or full access, and enabled by token in a sandbox run. Pushing to an existing pull request branch is not supported by delivery today, so it needs new code and not only new guards.

### Table row: never merge or approve

**confirmed**. pull-request.ts has no merge or review call; callApi is used only to list and create pulls. The child cases rest on finding 8's inference.

### Table row: workflow files unchanged

**confirmed**. github-app.ts:123 requests no workflows permission and scopeProblem refuses a wider grant. GitHub's App permission docs require Workflows for .github/workflows. No diff check was found.

Correction: The platform rule covers .github/workflows only. Other .github files, such as actions or CODEOWNERS, are not covered.

### Table row: tests not weakened

**confirmed**. No diff or test check in delivery (pull-request.ts read from input checks to create call).

### Table row: bot definitions and profile unchanged in PR

**partly_wrong**. No diff check exists, but approval.ts:5-16 pins BOT.md, AGENTS.md, bots/config.json and referenced skills by digest. runner.ts:1954 refuses an unattended run on drift.

Correction: The pull request can contain such a change, but after a merge the changed bot does not run unattended until a person approves it. That is a code guard the table should show. A new repo profile file is not in the digest, so it has no such protection yet.

### Table row: secret not in commits or PR

**confirmed**. No scan call in pull-request.ts; the pull request title comes from the commit subject and is not scanned either.

### Proposal 1: delivery diff gate before push, policy from the base commit

**partly_wrong**. deliverPullRequest already has baseCommit and tipCommit before the token mint, so the seam exists. The named path `.skilled/bots` is wrong: the runtime reads `bots/<id>/BOT.md` and `bots/config.json` (definition.ts:913, repo-config.ts:167), and no `.skilled/bots` reference was found in the skill, bin or hooks.

Correction: It would work if the gate covers `bots/`, runs after leftovers are ended, compares recorded baseCommit with tipCommit, and pushes that exact commit id. It must use pinned git with external diff and textconv off. A hard refusal on all of .github or agent files would block legitimate upkeep work, so use a hold for a person, and give it its own exit reason so it does not count toward the failure streak.

### Proposal 1b: a postcheck as first version of the gate

**partly_wrong**. runner.ts:974 gives no base commit; runner.ts:3388-3389 ends leftovers only after the postcheck; the command runs as the operator with no sandbox.

Correction: Usable only as a stopgap for accidents, not against an injected child. Build the gate in the delivery step.

### Proposal 2: read and network boundary, or a separate OS user

**partly_wrong**. A sandbox path already exists (dispatch.ts:1133-1171, sandbox.ts) and was not mentioned. A model-API-only network rule cannot be written as a host name in Seatbelt; that is outside knowledge, not tested. A blanket deny of keychain and credential files would also hit the executors: executor-audit.ts:150-155 says Claude's OAuth login is looked up in the keychain, and pi reads ~/.pi/agent/auth.json.

Correction: Evaluate the existing sandbox first and stop it from handing the App token to the child. A Seatbelt read-deny profile needs per-kind login handling, for example through the credential gateway, plus a loopback proxy as the only allowed network target. The separate OS user or host is sound, but it needs its own executor login and state root, and the App key and token files must sit outside that user's reach.

### Proposal 3: runner-side fetch, fenced, capped and stripped

**partly_wrong**. The fence already applies to any enqueued prompt. escapeRequestTags at dispatch.ts:552-554 covers only request tags. An over-budget prompt is refused, not cut (dispatch.ts:886-901).

Correction: It works, and is smaller than described: a fetch step in the intake or a producer that fills the request prompt. Clip per source before composing, because a long CI log otherwise refuses the run. The fetch needs a host-side tracker credential and GitHub read permissions (issues, actions, checks) that the App token does not have, so scopeProblem and TOKEN_PERMISSIONS need a separate read token.

### Proposal 4: all forge writes in the runner, refuse secrets on outside-text bots

**partly_wrong**. Delivery has push and open-pull-request only; no comment, review or existing-branch push code exists in pull-request.ts. extraEnv secrets reach only local children, since buildSandboxEnv copies only the commit trailer.

Correction: Right direction but it needs a new code surface for comments, reviews and pushes to an existing pull request branch, and issue comments need a permission the token lacks. Refusing `secrets` alone does not help while the child can read the vault files. A blanket refusal must not break the shipped commit-reviewer recipe.

### Proposal 5: only authors with write access may trigger

**partly_wrong**. No actor check was found in event-adapters.ts or event-intake.ts; EventFilter has one field equality only. claude-code-action docs/security.md:5-6 warns that a trusted trigger does not make someone else's text trusted.

Correction: Needed but not sufficient, and undefined for ClickUp, which has no repository write role; use an allowlist of tracker user ids there. For CI failures check the pull request author and head repository, not only the event actor, and skip forks. Text from other people inside a trusted ticket stays untrusted.

### Question marked answered: which sandbox and permissions each factory bot must have

**refuted**. The iteration never tests whether an admitted sandbox can commit. codex-main permissions.rs:2360-2378 makes .git and a linked worktree's gitdir read-only under workspace-write. scratch/crosscheck-iteration-003.md:18-21 concludes the only write-and-commit route today is codex with danger-full-access, and that Claude Code's Bash is refused in print mode while OpenCode and pi exit 1 under the wrapper.

Correction: Keep the question open. As the code stands, the posture that can deliver a pull request appears to be the one with no OS boundary, which contradicts this iteration's 'CODE on codex' cell.

## Missed

- Confined runs probably cannot commit, so confined delivery does not work today. Codex workspace-write protects .git and the linked gitdir (specs/system-skilled-bots/context/repositories/codex-main/codex-rs/protocol/src/permissions.rs:2360-2378), and delivery ends `no-commits` without a commit (runtime/lib/pull-request.ts, deliverPullRequest). The runner makes no commit itself. The codex part is read from source, not run.
- An existing per-run sandbox (fake, e2b, daytona) with a fresh HOME and no vault or state root: .skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts, USER-GUIDE.md section 9.8 at line 2861, ARCHITECTURE.md:514-518. Live vendor adapters are not yet exercised, and it is a repository-wide switch, not per bot.
- In that sandbox the child receives the GitHub App write token in its environment (sandbox.ts, runWithToken and SANDBOX_GIT_TOKEN_ENV), which bypasses every runner push guard.
- The credential gateway hands a loopback base URL (gateway.ts:56 and :359-376), which a remote vendor sandbox probably cannot reach, and buildSandboxEnv copies no model key. How a vendor-sandboxed child reaches its model is unresolved.
- The credential gateway already keeps model API keys out of a local child for Claude Code and codex (gateway.ts:5-15), which is relevant to any read-deny profile.
- Postchecks run on the host as the operator with no sandbox (runner.ts:3173, :974). A postcheck that runs the repository's tests executes code the child just wrote, which escapes any child confinement.
- The GitHub App private key is told to be stored as a 0600 file (USER-GUIDE.md section 9.4). A child with open reads can take it and mint tokens itself, outside the one-repository and permission limits the runner applies.
- On macOS a process that left the run's group survives until and during the push, and can read the token file or move the branch ref (USER-GUIDE.md section 9.5; runner.ts:933-938).
- Delivery pushes the branch name and not the inspected commit (pull-request.ts pushArgs), so any diff gate must pin the commit id.
- Definition, AGENTS.md, config and referenced-skill changes are digest-pinned for unattended runs (approval.ts:5-16, runner.ts:1954). A repo profile file is outside that digest.
- The resume prompt appends child-written question and options without an untrusted label (needs-you.ts:850-870).
- Bot definitions live in `bots/` at the repository root (repo-config.ts:167, definition.ts:913), not `.skilled/bots`.
- claude-code-action restores agent configuration such as .claude, .mcp.json, CLAUDE.md, AGENTS.md and .husky from the base branch before a pull request run (claude-code-action-main/docs/security.md:60). The CI fixer and review bots need the same, because a pull request's own agent files would otherwise instruct the child.
- claude-code-action also skips fork pull requests by default and denies commands that run repository code for authors without write access (docs/security.md:76-106). The iteration has no fork or pull-request-code rule.
