# Research: software factory loop bots

A design basis for the build phases of four loop bots that use the Skilled skills and fit a user's repository. It rests on ten research iterations, an independent cross-check of each one and a fresh reading of the live bots code on 2026-12-22.

**Nothing here has been run live.** No bot was started and no model was called. Statements about what the code does come from reading it. Statements about whether a whole bot run works are open until the probe in section 10, step 0.

**Path key.** These prefixes keep the citations short. Every other path is relative to the repository root.

| Prefix | Folder |
|---|---|
| `lib/` | `.skilled/skills/system-skilled-bots/runtime/lib/` |
| `dl/` | `.skilled/skills/system-deep-loop/runtime/` |
| `ref/` | `specs/system-skilled-bots/context/repositories/` |
| `scratch/` | `specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/` |

**Marks.** *Inferred* means my reasoning on cited facts. *UNKNOWN* means no source settled it. *Our choice* means a number or rule picked by judgment, not shown by evidence.

---

## 1. Summary

The factory is four bots plus two plain programs that hold no model.

- **The bots think and edit.** They run on Codex with write access limited to the work folder. They leave their changes uncommitted.
- **The feeder decides when work starts.** It reads the tracker and GitHub, checks that the work is allowed, counts attempts and starts one bot at a time.
- **The publisher decides what leaves the machine.** It checks the diff, commits, pushes and opens or updates the pull request.
- **A person approves the plan and merges.** No part of the factory merges.

The main reason for this split is one fact in the code. A Codex bot can edit and test but cannot commit, and the pull request step of the runtime does nothing when there are no commits (`lib/pull-request.ts:573`, `ref/codex-main/codex-rs/protocol/src/permissions.rs:2361`).

What to build first, in order:
1. Prove the shape with a live probe on a scratch repository.
2. Build the profile file, the publisher and the feeder. Each can be tested without a model.
3. Ship the ticket bot, then the reviewer bot, then upkeep. None of these three needs a bots runtime change if the probe passes.
4. Make the first runtime change, a separate work folder for a pull request branch. Then ship the CI fixer and the review and fix rotation.

Three points need the operator before work starts: approval to spend live runs on a scratch repository, the first tracker and the publisher's GitHub identity. Section 11 lists all decisions with a recommendation for each.

One research question stays open. It is not known whether a full Skilled workflow such as `/speckit:implement` completes inside a bot run. The first version therefore uses the skills directly and tests the full workflow as a second arm of the probe (section 3.4).

---

## 2. Scope, method and evidence rules

**In scope.** Loop designs for four bots, one repo profile, one extension path, the runtime gaps and a build order. **Out of scope.** Any code change and any run of a cloned repository.

**How the evidence was made.** Ten iterations ran, and iterations 5 to 9 ran side by side without seeing each other. An independent check then reopened the sources of each iteration. Most findings needed a correction, so this document ranks sources in this order: the live code, the cross-checks, the special studies and scouts, then the iterations.

**What was checked again for this document.** Every bots line in section 9 was opened in the live code. The sk-git message rules and the sample bot frontmatter were tested with the real checkers, which read text and start nothing (sections 6 and 7.4).

**Weak grading.** The findings registry grades all 121 evidence entries `weak`, the lowest tier, so no claim here has a strong tier behind it. Section "Supported Claims" sorts by how directly a claim was checked instead.

---

## 3. The shared design

### 3.1 Roles

| Part | Has a model | Holds secrets | May change |
|---|---|---|---|
| Feeder | no | tracker token, GitHub read access | tracker status, queue, its own state |
| Write bot | yes | none | files in the factory clone |
| Reviewer bot | yes, a second model | none | nothing |
| Publisher | no | GitHub push identity | bot branches, pull requests, comments |
| Person | no | their own | plan approval and merge |

This follows the rule that one agent step must never combine untrusted input, secrets and the power to change state (https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/). zeroshot splits it the same way: delivery runs without a model and the agent has no GitHub token (`ref/zeroshot-main/docs/guides/forge-delivery.md:196-200`).

The split lowers the risk and does not remove it. A Codex child can still read files outside its work folder (`scratch/crosscheck-iteration-010.md`, "Missed"). The publisher's key must therefore not sit where the child's user can read it.

### 3.2 Posture of the write bots

| Setting | Value for v1 | Why |
|---|---|---|
| Runtime | `cli-codex`, `workspace-write` | The only write posture the runtime admits today with no config change and with its own OS sandbox (`lib/posture.ts:77-82`, `lib/posture.ts:173`) |
| Isolation | `shared`, in one factory clone | A worktree run starts from the clone's HEAD with no setup step and leaves the publisher a second folder to track (`lib/isolation.ts:506`) |
| Clone | one per repository, used only by the factory, on the base branch | One drain runs every queued bot in its own folder, so a clone per bot does not separate them (`lib/request-drain.ts:799-810`) |
| Order | strictly one run at a time | Parked edits sit in the shared folder and nothing guards them (`lib/runner.ts:1342-1356`) |
| `deliver` | not set | It is refused with shared isolation (`lib/definition.ts:870`) |
| Grants and bypass | none on the ticket bot | A standing bypass can answer a question that has no options (`lib/runner.ts:3042-3065`) |
| Time | `budget.timeoutSeconds: 3600` set by hand | The maximum is 3,600 s and the default is 900 s (`dl/lib/deep-loop/executor-config.ts:99`) |
| Connectors | no live connector server in the clone's config | A shared run cannot narrow `apps`, so its child reaches every server the config names (`lib/runner.ts:2342-2352`, `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:58`) |

Three cautions apply:
- **Network off is inherited, not pinned.** The launcher passes only the sandbox mode and the approval policy (`dl/scripts/fanout-run.cjs:4595`). Codex turns the network off by default in this mode (`ref/codex-main/codex-rs/protocol/src/protocol.rs:1410-1417`). A change in the host's Codex config could turn it on without a new bot approval. The feeder should check that setting before each run.
- **Web search is a separate setting** (`ref/codex-main/codex-rs/core/src/config/mod.rs:2898-2920`). The probe must record how it behaves.
- **Whether a connector call escapes the network block is UNKNOWN.** No cross-check covered it. Keeping connectors out of the clone avoids the question.

**Postures not chosen for v1:**

| Option | Why not first |
|---|---|
| Claude Code with allow rules | Print mode refuses shell calls that need approval and still exits 0 (`dl/scripts/fanout-run.cjs:2790-2801`). The repository's allow list is empty (`.claude/settings.json:4`) and the per-kind path table is empty (`lib/seatbelt.ts:78`). It is the second candidate |
| Per-run vendor sandbox | The child receives the push token (`lib/sandbox.ts:677`) and uncommitted edits are lost because export needs a new commit (`lib/sandbox.ts:890-892`) |
| Codex full access | It can commit but has no OS boundary. It needs an install-time grant (`lib/posture.ts:167`) |

### 3.3 How each skill is used

There are three ways to give a skill to a bot, and they differ in safety.
- **Pinned reference**, written `{ref: name}`. The runtime records a digest of the `SKILL.md` and refuses the run after a change until a person approves again (`lib/approval.ts:14-21`, `lib/approval.ts:129`). Only the `SKILL.md` is pinned.
- **Read by path.** The bot opens a file under `.skilled/skills/`. These files are not pinned, so a change goes unnoticed.
- **Script.** The bot or the publisher runs a file.

Inlining is not used. The cap is 16,384 bytes per skill, and system-spec-kit, sk-git and `sk-code-review` are all larger (measured with `wc -c`).

| Skill | Ticket bot | CI and bug fixer | Review and fix rotation | Upkeep |
|---|---|---|---|---|
| system-spec-kit | Pinned reference. Runs `create.sh` for the packet folder and `validate.sh --strict` on it | Pinned only for a bug ticket, which gets a packet like any ticket. A CI fix adds to the existing packet | The reviewer reads the packet's `spec.md` by path as the definition of done | One standing packet per chore type, updated by the bot |
| sk-code | Pinned reference. Reads `workflow-implement.md` and `workflow-verify.md` by path | Pinned reference. Reads `workflow-debug.md` and `workflow-verify.md` by path | Fix half as the fixer | Pinned reference. Reads `workflow-implement.md` and `workflow-verify.md` by path |
| sk-code quality gate | Runs `quality-gate.cjs` before it ends | Same | Fix half: same | Same |
| sk-code review mode | Not used by the author bot | Not used by the author bot | Reviewer half: pinned `{ref: sk-code/sk-code-review}` and `review-core.md` by path | Not used by the author bot |
| sk-git | Not loaded by the bot, which does no git write. The publisher uses its message validator and pull request template | Same | Same | Same |
| system-deep-loop | Only its executor launcher, which the bots runtime already calls. No deep command | Same | Same. `/deep:review` is a later candidate | Same |

Where these live:
- `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh:262` takes `--number`. The feeder assigns the packet number, because two pull requests from one base can pick the same one.
- `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh:21-23` needs built spec-kit files and the `tsx` package. The factory clone must have them installed.
- `.skilled/skills/sk-code/shared/references/workflow-implement.md:119` sends finished code to the quality mode, which runs `.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs` first.
- `.skilled/skills/sk-code/SKILL.md:72` names the router command that picks the sk-code mode.
- `{ref: sk-code/sk-code-review}` is already used by a shipped recipe (`.skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:9`).

The bot body stays thin. It names the skill to follow and the stop points, and it does not restate the skill. This keeps to the repository rule that a workflow is taken "whole, never an improvised one" as far as v1 can (`AGENTS.md`, Gate 2). It is still a deviation from the full command, and the operator should know that.

### 3.4 Should a full workflow carry the loop

**The conflict.** The operator asked for bots that use speckit and sk-code. Iteration 10 said no bot uses a `/speckit:*` or `/deep:*` workflow as its carrier.

**The finding.** That conclusion is not supported as a limit. It is supported only as a cautious first choice. The evidence shows "never proven", not "cannot":
- Two shipped recipes already run a deep workflow on `cli-codex`. One reads the `/deep:review` command file and follows its automatic route (`.skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:12`). The other is `deep-loop-sweep`.
- The recipe guide says whether a full loop fits in one run "has not been measured yet" (`.skilled/skills/system-skilled-bots/assets/recipes/README.md:43`).
- The implement workflow has rules for a child session. It takes the current branch and records checkpoints with defaults (`.skilled/commands/speckit/assets/speckit-implement.yaml:67-76`).

**Why v1 still uses the skills directly:**
- One local run lasts one hour at most (`dl/lib/deep-loop/executor-config.ts:99`).
- `/speckit:implement` calls a separate review agent when it finishes (`.skilled/commands/speckit/assets/speckit-implement.yaml:575-597`). Whether a Codex bot can do that is UNKNOWN.
- `/deep:review` has no default for its iteration count (`.skilled/commands/deep/review.md:91`) and writes every new run into a child phase (`.skilled/commands/deep/review.md:57-59`). That is heavy for one pull request.
- `/deep:loop` needs a round cap, and an automatic loop that changes files needs a second executor's review or an opt-out (`.skilled/commands/deep/loop.md:15-24`). It cannot start bots as loop items, because a bot's child is refused the bots verbs that start work (`.skilled/bin/bots.cjs:515`).

**The mapping is kept close on purpose.** The plan stop cuts the ticket bot into two runs that match `/speckit:plan` and `/speckit:implement`. If the workflows prove themselves, the body changes from "follow these skills" to "follow this command file" and the feeder, publisher and profile stay the same.

**What live evidence would allow a full workflow as carrier.** On a scratch repository, more than once:
1. It ends inside 3,600 s with time to spare.
2. It writes every document its packet level needs, and strict validation prints `RESULT: PASSED`.
3. It asks nothing after its setup answers are given in the prompt.
4. Its review step really runs in a fresh context.
5. It makes no git write.
6. It picks up correctly from the files after the plan stop.

This is the second arm of the probe in step 0.

### 3.5 Gate stops per bot

The operator decided that each bot carries its own gate setting, with plan and pull request as the defaults (`specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/deep-research-strategy.md`, section 12).

- **Pull request stop.** It always holds and needs no switch. The runtime can open a pull request and has no merge call (`lib/pull-request.ts:606-620`).
- **Plan stop.** The profile holds a `stops` list per bot, and the publisher enforces it. For a bot with `plan` in the list, the publisher refuses to publish unless the run's question has a recorded answer from a person.
- **How to tell a person from a grant.** A stored answer carries `grantId` only when a standing grant gave it (`lib/needs-you.ts:95-96`). `bots inbox --json --all` prints the answer.
- **Later.** A `gates` key in the bot definition could replace the profile entry. The definition's key list is closed today (`lib/definition.ts:275-311`).

The plan stop is a prompt rule until the publisher enforces it. The child writes its own question marker, and a child that never asks goes straight to code (`lib/dispatch.ts:973-1022`).

---

## 4. Bot designs

### 4.1 Ticket to pull request

| Part | Design |
|---|---|
| **Trigger** | A ticket in the trigger state, with a recorded sign that a trusted person put it there. The feeder starts it with `bots enqueue <bot> --source factory --key <tracker>:<ticket>:<attempt> --prompt <text>` (`.skilled/bin/bots.cjs:104-106`) |
| **Feeder checks before the start** | Ticket still open. Author and starter on the allow list. No open pull request for the ticket. Prerequisite tickets merged. No open question or unpublished work in the clone. Under the pull request cap and the daily run cap. The repository has CI |
| **Carrier** | One bot definition with a queue trigger, bound by `spec_folder` to a phase parent that holds one child packet per ticket |
| **Posture** | Section 3.2 |
| **Run 1, plan** | Read the ticket. Refuse unsuitable work. Create the packet with the number the feeder gave. Write spec, plan and tasks. Run `validate.sh --strict`. Ask one question with the options approve, change and reject |
| **Stop** | The feeder posts the plan text to the ticket. A person answers |
| **Run 2, build** | Read the packet from disk. Implement with sk-code. Run the profile's test command. At most 2 local fix rounds. Run the quality gate. Validate the packet. End with a clear result word |
| **Publish** | The publisher checks and commits the diff, pushes, opens the pull request, links the ticket and moves its state |
| **Skills** | system-spec-kit and sk-code as pinned references. Section 3.3 |
| **Limits in code** | 1 active ticket per clone, 3 open bot pull requests, a daily run cap and 3,600 s per run |
| **Limits in the prompt only** | 1 plan revision, 2 local fix rounds. Our choice |
| **Checked by** | Tests in the sandbox, `validate.sh`, the publisher's guard, CI, then a person. The reviewer bot joins in step 5 |

**End states.** Each one writes a tracker state:

| End | Tracker state | Next |
|---|---|---|
| Pull request opened | review | Person reviews |
| Waiting on plan | waiting | Person answers |
| Change requested | working | One revised plan |
| Rejected | failed, with the reason | A person may start a new attempt |
| Blocked, with a reason | waiting | Missing access, unclear ticket or a dependency change |
| No change needed | review, with a note | Person closes |
| Plan expired after 7 days | failed | The feeder reports it and resets the clone |
| Failed or timed out | failed | The feeder may start one new attempt |

**Four details that decide whether this works:**
1. **The plan must be complete on disk before the stop.** A Codex resume starts cold, because only `cli-pi` and `cli-claude-code` can reopen a session (`lib/dispatch.ts:288-291`). The resumed prompt holds the first prompt, the question and the answer (`lib/needs-you.ts:850-871`).
2. **"Change" needs words.** A chat reply is read as a number, a yes or a no (`lib/channel-approval.ts:1595-1604`). Free text works through `bots answer` or the terminal screen.
3. **A rejection still starts a run.** Any answer queues the resume, so the body must handle it by ending at once.
4. **A key works once.** The same key is a duplicate for ever (`lib/request-queue.ts:230`), so a new attempt needs a new attempt number.

**An explicit way out.** The body must offer "blocked" and "no change needed" as good results. In one benchmark an abort option cut the cheating of GPT-5 from 54% to 9%, with a much smaller effect on Claude Opus 4.1 (https://arxiv.org/html/2510.20270v1).

**Still blocks it.** Nothing in the runtime if step 0 passes. It needs the profile, publisher and feeder first. Three things are UNKNOWN until the probe: whether the tests and `validate.sh` run inside the Codex sandbox, whether a parked Codex run resumes with its edits and whether one hour is enough.

### 4.2 CI and bug fixer

| Part | Design |
|---|---|
| **Trigger, CI** | The feeder sees a failed required check on an open pull request that a bot opened from the same repository. Key `<pr>:<head sha>:<attempt>` |
| **Trigger, bug** | A ticket with the bug label. It goes through the ticket bot's path, including the plan stop, with a body rule to write a failing test first |
| **Input** | The failing check's name and a clipped log tail, inside the untrusted block |
| **Carrier** | One bot, one run. No workflow, no chain |
| **Posture** | Section 3.2, but in a **separate work folder** that holds the pull request head. The bot's own definition must keep coming from the base branch |
| **Steps** | State the likely cause and how sure it is. Reproduce it. Fix it. Rerun the failing test, then the profile's test command |
| **Skills** | sk-code pinned, with `workflow-debug.md` and `workflow-verify.md` by path. The packet of the pull request gets a short note |
| **Stops** | No plan stop for a CI fix, if the operator agrees (section 11). It asks when the fix would touch a protected path |
| **Limits** | 2 attempts per pull request, counted by the feeder across every head sha and shared with the rotation in 4.3 |
| **Checked by** | The publisher refuses deleted or renamed tests and known skip markers. CI runs on the new head. The reviewer bot reads it again |
| **End states** | Pushed. Flaky or infrastructure, reported with no push. Blocked. No change. Gave up and handed to a person |

**The rules come from working factories:**
- Machinist retries twice by default, stores the count and never runs after a person pushed (`ref/machinist-main/docs/factory.md:621-633`).
- SWE-AF guards the head before each fix and stops when the fixer has nothing to push (`ref/SWE-AF-main/swe_af/app.py:424-432`).
- SWE-AF forbids skipping, loosening or deleting tests. It says to stop and report when a check looks flaky (`ref/SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56`).
- Machinist checks for new skip markers in code rather than by prompt (`ref/machinist-main/internal/ship/tripwire.go:18-53`). The publisher should use the same approach.
- Stripe allows "at most two rounds of CI" (https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents). No source compares caps, so 2 is a policy.

**Two warnings.** A failure in a workflow file ends as blocked, because the publisher refuses CI files. A branch name prefix does not stop a loop, since the fixer pushes to the same pull request. Only the stored count stops it (`scratch/crosscheck-iteration-001.md`).

**Still blocks it.** Gap G1 in section 9. The runtime cannot start a run on an existing pull request branch while reading the bot's definition from another folder. Switching the factory clone to the pull request branch is not a safe shortcut: the runtime reads `BOT.md` and `AGENTS.md` from the checkout root (`lib/runner.ts:1817`, `lib/runner.ts:2435`), so the branch would replace the bot's own rules or stop every bot in the clone.

### 4.3 Review and fix rotation

Two bots take turns. The feeder moves the work between them.

**Reviewer half**

| Part | Design |
|---|---|
| **Trigger** | An open bot pull request whose head sha has no review yet. Key `<pr>:<head sha>` |
| **Carrier and posture** | One bot with `sandbox: read-only`, on another CLI and model than the author |
| **Input** | The feeder supplies the ticket, the packet's `spec.md`, the diff and the changed file list. Neither Claude nor OpenCode can run `git diff` in read-only mode (`dl/lib/deep-loop/executor-config.ts:522-531`, `dl/scripts/fanout-run.cjs:4689-4703`) |
| **Size rule** | The whole prompt is capped at 32,000 characters and a longer one is refused (`lib/dispatch.ts:557`). A larger diff goes in a file. A diff over the profile's `maxDiff` ends as "too large" |
| **Work folder** | v1: the factory clone on the base branch, so findings cite lines of the supplied diff. After step 7: a folder that holds the reviewed head, so the reviewer can open the changed files |
| **Skills** | `{ref: sk-code/sk-code-review}` pinned, `review-core.md` by path |
| **Output** | Findings with path, line and severity P0, P1 or P2, then one verdict line |
| **Publish** | The publisher scans the text for secrets, works out the verdict in code and posts one comment per head sha. It never approves |

**Fix half.** The same bot as 4.2, started with the blocking findings instead of a CI log.

| Part | Design |
|---|---|
| **Steps** | Review. Fix the P0 and P1 findings. Review the new head. Repeat |
| **Stops** | It asks when a finding needs a protected path. A person merges |
| **Limits** | 2 fix rounds, from the same counter as the CI fixer. Our choice. Archon allows 4 (`ref/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86-87`) |
| **Early stop** | The same finding survives a round, or nothing was pushed |
| **End states** | Clear for human review. Handed to a person. No change. Diff too large |
| **Checked by** | A fresh review of the new head, CI, then a person |

**Points to settle in the build:**
- "The same finding" needs an identity. Use path, rule and a normalised title. *Inferred*, since no source defines one.
- The sk-code review mode has two checker scripts, `check-review-findings.js` and `check-review-final-line.js`, under `.skilled/skills/sk-code/sk-code-review/scripts/`. They may serve the publisher. I did not read them, so their fit is UNKNOWN.
- A verdict worked out by code has a reference (`ref/extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50`).
- Act only on comments from people with write access. zeroshot does this (`ref/zeroshot-main/docs/guides/forge-delivery.md:280-292`).

**Still blocks it.** The reviewer half needs no runtime change in the reduced form above. Reading the reviewed head in full waits for G1, and so does the fix half.

### 4.4 Upkeep

| Part | Design |
|---|---|
| **Trigger** | The feeder's timer, with a dated key `<chore>:<date>`. Not a cron bot, because a cron start would skip the clone reset, the shared hold and the publisher |
| **Carrier** | One bot per chore type, one run. Examples: dead code, missing tests, docs that no longer match, small lint debt |
| **Posture** | Section 3.2 |
| **Steps** | Run the tests first and refuse a red base. Pick one small change with evidence. Edit. Test again |
| **Skills** | sk-code pinned. system-spec-kit pinned for the standing packet of that chore |
| **Stops** | No plan stop, if the operator agrees. A person merges |
| **Limits** | 1 open pull request per chore, 1 change per run, pause after 2 failures in a row |
| **Checked by** | Tests before and after, the publisher's guard, CI, the reviewer bot, then a person |
| **End states** | Pull request. No change, written as `[NO-UPDATE]`. Blocked. Red base |
| **Refuses** | Speed work without a benchmark, major version upgrades and any dependency change |

**Sources.** Machinist's nightly recipe checks a baseline and allows a run with no change (`ref/machinist-main/examples/automations/rsi-nightly.md:10-12`). Its rules stop after two failures in a row and say that zero pull requests beat a cosmetic one (`ref/machinist-main/RSI.md:62-63`).

**One rule that is easy to miss.** A failed query for open pull requests must skip the run. It must never count as zero.

**Still blocks it.** Nothing in the runtime. It needs the same three parts as the ticket bot.

---

## 5. Repo profile

One small file per repository that says how the factory works there. It is the only place a user edits to fit the bots to a repository.

### 5.1 Fields

| Field | Example | Used by |
|---|---|---|
| `version` | `1` | all readers |
| `repository` | host, owner and name | feeder, publisher |
| `base` | `main` | feeder, publisher |
| `commands.setup` | `npm ci --ignore-scripts` | feeder, on the trusted base only |
| `commands.test`, `lint`, `build` | `npm test` | bots, through the job file (section 8.1) |
| `tracker` | kind, list or project id, team id, trigger state, map of logical states, allowed author ids | feeder |
| `specTrack` | `specs/factory` | feeder, ticket bot |
| `protectedPaths` | `.github/`, `bots/` | publisher |
| `limits` | open pull requests, fix attempts, runs per day, question expiry days, seconds per run, largest diff | feeder, publisher |
| `bots.<id>.stops` | `["plan"]` | publisher |
| `identity` | the name of the publisher's GitHub identity | publisher |

**Never in the profile:** secrets, the sandbox, the executor, an auto-merge switch or prompt text.

**The commands are code.** Whoever can edit the profile can run commands on the host. Approving the profile means approving those commands. Propose them from the repository's manifests and let a person confirm.

### 5.2 Where it lives and who reads it

| | v1 | Later, step 12 |
|---|---|---|
| **Place** | A file outside the clone, in the factory's state folder | A `factory` block in `bots/config.json` |
| **Readers** | Feeder and publisher | The runtime too |
| **Bots see** | Only the values the feeder writes into the job file | Values from the approved checkout, never from the work folder (`lib/runner.ts:2853`) |
| **Why** | A bot can edit files in the shared clone, so the rules must sit outside it | One committed place, covered by the approval digest (`lib/approval.ts:137`) |

**Three rules for the later move:**
- Ship the reader first. An older runtime refuses the whole file when it meets an unknown key (`lib/repo-config.ts:385`).
- Expect every bot to stop after an edit. The approval covers the whole config file, and approving again withdraws any open question (`lib/needs-you.ts:652-689`).
- Extend the setup screen that already writes this file (`lib/first-run-setup.ts:420`).

`bots/config.json` has 17 allowed keys today and no factory key (`lib/repo-config.ts:191-209`).

---

## 6. Extension path

One path for every new bot: **a recipe becomes a definition, then the checker, then a read, then one test run, then on.**

1. Copy the closest of the four factory recipes, or write a new recipe in a private folder.
2. Create the bot with `recipe-instantiate.cjs --recipes-dir <folder>`. It checks the result at once and prints the follow-up commands (`.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:14-24`).
3. Run `/doctor:bots`.
4. Read the whole definition. The next step approves it.
5. Run one test run on the scratch repository.
6. Add the feeder rule: what starts this bot, its key and its limits.
7. Add the bot's entry in the profile with its `stops`.
8. Turn it on.

**What a new bot costs.** One recipe, one feeder rule and one profile entry. A bot that only changes the chore text of upkeep needs no new feeder code.

**What a user must know:**
- **A manual run approves the bot**, even when its files changed since the last approval (`lib/runner.ts:1971-1995`). Read first.
- **A skill update stops the bots that pin it** until a person approves again. `bots host redeploy` lists and renews them (`.skilled/skills/system-skilled-bots/USER-GUIDE.md:1238`).
- **A recipe is copied once.** A later fix to the recipe never reaches the copy (`.skilled/skills/system-skilled-bots/assets/recipes/README.md:18-20`).
- **Recipe values refuse shell characters** such as `&&`, quotes and colons. That is one more reason the test command lives in the profile.
- **Recipes install no feeder and no publisher.** Step 14 must solve that for a second repository.
- **`/bots:create` cannot take a private recipe folder** today (`.skilled/commands/bots/assets/bots-create-auto.yaml:26`). Use the script.

**Starting shape for a write bot.** The bot definition checker accepted this frontmatter in an empty scratch repository. It was never run as a bot. The reviewer passes the same check with `cli-claude-code`, `sandbox: read-only` and `skills: [{ref: sk-code/sk-code-review}]`.

```yaml
id: ticket-to-pr
trigger: {kind: queue, name: factory}
runtime: {kind: cli-codex}
sandbox: workspace-write
isolation: shared
delivery: local-only
budget: {timeoutSeconds: 3600}
spec_folder: specs/factory/001-tickets
skills: [{ref: system-spec-kit}, {ref: sk-code}]
version: 1.0.0.0
```

---

## 7. Feeder and publisher

Both are new. They are long-running operator services with state, not two small scripts. They run outside any bot.

### 7.1 Home and state

- **Code.** Under `.skilled/skills/system-skilled-bots/`, next to the runtime. *Inferred.* The parts of the runtime that the publisher reuses live there.
- **State.** In a user-level state folder, never in the clone. It holds the claims, attempt counts, open pull requests by ticket, run ids and the last written intent.
- **Lock.** One lock per repository, with an owner and a rule for when it is stale.
- **Restart.** Both must be safe to kill at any point and start again.
- **Alert.** A stopped feeder looks like a quiet day, so it needs a heartbeat that someone sees.

### 7.2 Feeder

**One cycle:**
1. Read the tracker and GitHub.
2. Stop if any question is open, any answer has not been resumed or any work is unpublished. This hold covers the whole clone.
3. Pick one item and claim it.
4. Read the item again. Start only if it is still in the trigger state.
5. Fetch the base and reset the clone to it. Never do this while step 2 would stop.
6. Enqueue one request.
7. Run `bots drain`, wait for the result and hand it to the publisher.
8. Write the tracker state for the ending, whatever it was.

**Let the feeder be the only one that drains** (*inferred*). An installed drain job could start the next request before the publisher has collected the last one. If the feeder calls `bots drain` itself, the order is certain. It also avoids the open question whether two clones can each hold a drain job, since the installer refuses the second (`lib/installer.ts:1645-1647`).

**Safety rules:**
- Cap the runs per day. Spend on a subscription is invisible to the runtime's cost window (`scratch/crosscheck-iteration-004.md`).
- Count attempts per ticket and per pull request in its own state. A new head sha must not reset the count.
- Ignore its own comments by user id.
- Refuse a repository with no CI. Nothing outside the model proves that the tests ran, so CI is the real gate.
- Clip each input source to its own limit before it goes into the prompt.
- Run outside a bot. A bot's child is refused `enqueue`, but that refusal reads a marker and is not a security boundary (`.skilled/bin/bots.cjs:515`, `.skilled/bin/bots.cjs:668-676`).

**Why check freshness.** In 600 sampled rejected pull requests from agents, 23% were duplicates (https://arxiv.org/html/2601.15195v1). In one repository a freshness check would have prevented 6 of 10 closures (https://arxiv.org/pdf/2612.01448).

**Dependencies.** The feeder installs them only from the trusted base commit and with install scripts turned off, or in a confined step with no credential. It never installs from a pull request branch. A task that must change dependencies ends as blocked.

### 7.3 Publisher

The publisher never runs repository code and never installs a package.

**Before the commit:**
1. Tie the changes to one run id. Publish before any other run starts in the clone.
2. Check that the clone's git pointer and HEAD are where the feeder left them.
3. Compare the git config with a saved baseline.
4. Refuse any path that has a git filter, Git LFS included.
5. For a bot with a plan stop, require a stored answer from a person that approves.

**Building the commit:**
1. Use a temporary index. Never use `git add -A`.
2. Build with `write-tree`, `commit-tree` and `update-ref`. These run no hooks.
3. Set the author by hand.
4. Write the message itself. Never use text from the child.

**Checks on the exact tree it will push:**

| Check | Result |
|---|---|
| Known secrets, `.env*` files and key file names | refuse |
| Very large files, submodule links and absolute symlinks | refuse |
| Protected paths: `.github/`, `bots/`, `AGENTS.md`, `.gitattributes`, `.gitmodules`, agent settings and hooks | refuse, or ask when the bot has that stop |
| Deleted or renamed tests, new skip markers | refuse |
| Diff over the size limit | refuse |

**Pushing and opening:**
1. Write down what it is about to do before each outside step.
2. Push the exact commit id, never with force.
3. Look for an open pull request for the ticket. Update it or open one.
4. Link the ticket and post the comment.
5. On restart, read the last intent and finish it. This covers a crash between the push and the pull request.

**All text that leaves is scanned for secrets.** That means the diff, the pull request text, the review comment and the tracker reply, because the child can read files outside its folder.

**What the checks miss.** A loosened assertion passes. An unknown secret format passes. The reviewer and the person carry that risk.

The list comes from the independent study of the commit step (`scratch/study-commit-posture.md`). The git options can be taken from the runtime (`lib/pull-request.ts:210-230`). The runtime's own delivery has none of the diff checks. It pushes the branch by name (`lib/pull-request.ts:237-243`).

### 7.4 Commit, branch and pull request text

I ran `.skilled/skills/sk-git/scripts/validate-message.mjs` on sample texts. This settles a point the study left UNKNOWN.

| Text | Result with this repository's rules |
|---|---|
| Commit with a prose body and the bot trailer, no `Commit-Id` | accepted |
| Commit with only a subject and a trailer | refused, `body.required` |
| The runtime's fixed pull request text (`lib/pull-request.ts:619`) | refused, it needs `## Summary` and `## Test Plan` |
| Branch `worktrees/790-bot-ticket-bot` | accepted |
| Branch `factory/ticket-12` | refused, `branch.name` |

So the publisher needs a real body, the two headings and a branch name the target repository allows. CI applies these rules on every push and pull request here (`.github/workflows/message-contract.yml:7-11`). A repository without such rules is not checked.

**Pushing needs a standing yes.** This repository asks for a fresh approval before every push outside a short list (`.skilled/skills/sk-git/references/remote-branch-policy.md:61`). The runtime turns hooks off for its own push (`lib/pull-request.ts:212`), so the hook would not stop the publisher. The policy still applies, so the operator must give a standing permission for bot branches (section 11).

---

## 8. Ticket text, trackers and the ClickUp trigger

### 8.1 Untrusted ticket text

**Treat every ticket, comment, log and diff as data.** One published attack started from an issue that any GitHub user could open. A tampered package reached about 4,000 developer machines (https://labs.cloudsecurityalliance.org/research/csa-research-note-clinejection-prompt-injection-cicd-cache-p/).

What the runtime gives:
- Request text goes into a labelled untrusted block with its tags escaped (`lib/dispatch.ts:539`, `lib/dispatch.ts:552`).
- The scan for injected instructions only writes a warning. It stops nothing (`lib/injection-scan.ts:8-14`).
- After a stop, the question and options go into the next prompt without that label (`lib/needs-you.ts:850-871`).

What the factory adds:
1. **Who may start work.** ClickUp: a list of user ids. GitHub: a check for write access.
2. **No secrets and no network in the write bot.**
3. **Limits on size.** Clip the ticket, each comment and each log.
4. **A job file for the factory's own values** (*inferred*). Everything sent with `--prompt` lands in the same untrusted block. If the packet number or test command travelled there, ticket text could copy them. So the feeder writes those values to one fixed file in its state folder. The bot's body, which is approved, names that file. The child can read it and cannot change it, because writes stay in the work folder. Only the ticket text goes through `--prompt`.
   The publisher takes the ticket id, packet number and base from the feeder's state and never from the child's output.
5. **A guard on what leaves.** Section 7.3.

The untrusted label is a hint to the model, not a wall. Reads stay open.

### 8.2 Tracker interface

One small set of calls keeps the bots free of tracker details:

`verifyAndParse`, `getTicket`, `listComments`, `upsertComment`, `setState`, `canAnswer`, `selfId`, `pollChanges`, `linkPullRequest`.

- `setState` takes a logical state: queued, working, waiting, review, failed or done. The profile maps it to a status or label.
- Set `done` only after the merge was seen. GitHub's closing words work only for the default branch (https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue).
- ClickUp comments come newest first, 25 per page (https://developer.clickup.com/reference/gettaskcomments).
- Which fields a ClickUp comment update needs is UNKNOWN and needs a small test.
- The ClickUp MCP server needs an interactive login, so do not use it unattended (`scratch/crosscheck-iteration-008.md`).

### 8.3 ClickUp trigger

**Use a poller first and webhooks later.**

| Fact | Source |
|---|---|
| A 401 reply suspends the webhook at once | https://developer.clickup.com/docs/webhookhealth |
| The bots intake answers a bad signature with 401 | `lib/event-intake.ts:331` |
| Five tries per event, a failure after 7 seconds and suspension at 100 failures | https://developer.clickup.com/docs/webhookhealth |
| Failed events are not sent again after the retries | https://developer.clickup.com/docs/webhookhealth |
| The event gives the bot only `event` and `task_id` | `lib/event-adapters.ts:95` |
| The built-in poll stops at 5 pages and then fails every time, because the cursor does not move | `lib/event-poll-clickup.ts:33`, `lib/event-poll-clickup.ts:303` |

A wrong secret can therefore switch the webhook off with its first event. The poller in the feeder should read one list, move its cursor page by page and treat every change as a hint to read the ticket again.

**Webhooks later.** Use one webhook on one list per checkout, because the intake holds one secret per provider (`lib/event-intake.ts:435`). Keep the poller as the safety net.

---

## 9. Runtime gaps

I opened every line below in the live code on 2026-12-22. "Blocks" names the bot that cannot work with the runtime alone.

### 9.1 Needs a runtime change before the bot can ship

| Gap | Where | Blocks | Change |
|---|---|---|---|
| **G1. No run on an existing pull request branch with the definition read from elsewhere.** A new tree starts from HEAD, the branch name must be a new numbered one, only a resume reopens a tree and the definition and `AGENTS.md` come from the checkout root | `lib/isolation.ts:506`, `lib/isolation.ts:535`, `lib/runner.ts:2498`, `lib/runner.ts:1817`, `lib/runner.ts:2435`, `lib/runner.ts:2582` | CI fixer, fix half of the rotation | A target branch or commit on the request, used for the work folder only. The request's key list is closed (`lib/request-record.ts:111`) |

### 9.2 Blocks a bot with the runtime alone, covered by the feeder or publisher in v1

| Gap | Where | Blocks | v1 answer | Later change |
|---|---|---|---|---|
| **G2. Nobody commits.** Codex cannot write `.git` and delivery stops at zero commits | `lib/pull-request.ts:573`, `ref/codex-main/codex-rs/protocol/src/permissions.rs:2361-2390` | all write bots | Publisher commits | Runner commit, between `lib/runner.ts:3168` and `lib/runner.ts:3172` |
| **G3. Delivery needs a worktree** | `lib/definition.ts:870` | all write bots in one shared clone | Publisher delivers | Worktree mode with a setup step |
| **G4. GitHub cannot start a bot** | `lib/definition.ts:43`, `lib/definition.ts:352`, `lib/event-intake.ts:349`, `lib/event-intake.ts:703` | fixer, rotation, GitHub tickets | Feeder polls and enqueues | GitHub event source with sender checks |
| **G5. The event carries no ticket text or number** | `lib/event-adapters.ts:95`, `lib/event-adapters.ts:119`, `lib/event-intake.ts:376`, `lib/request-record.ts:360` | all event-started bots | Feeder sends the text with `--prompt` | Named nested fields |
| **G6. One equality filter.** No allow list and no "not me" | `lib/request-record.ts:432-436` | ticket bot, rotation | Feeder checks people | Several conditions |
| **G7. An open question quarantines other requests for that bot** | `lib/request-drain.ts:293`, `lib/runner.ts:2100-2114` | ticket bot | Feeder holds everything | Wait instead of quarantine, for longer than 6 hours (`lib/request-queue.ts:65`) |
| **G8. One drain runs all requests in its own folder.** Only the repository identity is compared | `lib/request-drain.ts:799`, `lib/request-drain.ts:810`, `lib/installer.ts:1645-1647` | a clone per bot | One serial clone | A path check, or worktrees |
| **G9. Parked edits in a shared folder are not guarded.** The resume of a shared run checks nothing | `lib/runner.ts:1342-1356`, `lib/runner.ts:2582` | ticket bot | Whole-clone hold, plus a digest of the parked files that the feeder checks before the resume (*inferred*) | Worktree mode |
| **G10. A chain carries no text and does not go on after an answer** | `lib/request-drain.ts:591-597`, `lib/request-drain.ts:639`, `lib/request-drain.ts:873` | any multi-bot chain | Feeder moves the work | A work item on the chain |
| **G11. No attempt count per ticket or pull request, no daily run cap** | `lib/request-queue.ts:49`, `lib/request-record.ts:111` | fixer, rotation, upkeep | Feeder counts | Stored counts in the runtime |
| **G12. The plan stop is not enforced** and the postcheck is skipped for a parked run | `lib/dispatch.ts:973-1022`, `lib/runner.ts:3166-3183` | ticket bot | Publisher needs a person's answer | A `gates` key |
| **G13. The question is one line with no plan text** | `lib/dispatch.ts:979` | ticket bot | Feeder posts the plan | Plan text on the item. Its key list is closed (`lib/needs-you.ts:178-208`) |
| **G14. Expiry is only worked out on reading.** Nothing reports it or cleans up | `lib/needs-you.ts:443-445`, `lib/repo-config.ts:186` | ticket bot | Feeder reports and resets | An expiry event |
| **G15. The postcheck cannot be the test gate.** 60 seconds, no output kept and unconfined on the host | `lib/runner.ts:197`, `lib/runner.ts:974`, `lib/runner.ts:983` | all write bots | Tests in the bot, then CI | Longer time, kept output and confinement |
| **G16. Delivery checks no diff** for secrets, protected paths or tests. It pushes a branch name, not a commit id | `lib/pull-request.ts:237-243`, `lib/runner.ts:3390` | all write bots | Publisher checks | Diff guard and a push by commit id |
| **G17. Fixed pull request text with no ticket.** The title is the commit subject | `lib/pull-request.ts:619`, `lib/pull-request.ts:580` | ticket bot | Publisher writes it | Text from a template |
| **G18. No setup step in a new tree and no fetch** | `lib/isolation.ts:506-508`, `lib/runner.ts:2327` | worktree mode | Feeder prepares the clone | A setup step from the profile |
| **G19. Connectors cannot be limited in a shared run** | `lib/runner.ts:2342-2352` | all write bots | No live connector in the clone | Enforcement for shared runs |
| **G20. Codex network state is not pinned** | `dl/scripts/fanout-run.cjs:4595` | all write bots | Feeder checks the host config | A fixed argument for bots |
| **G21. The ClickUp poll gets stuck** after 5 full pages | `lib/event-poll-clickup.ts:33`, `lib/event-poll-clickup.ts:303`, `lib/event-poll-clickup.ts:405` | ClickUp tickets | Feeder's own poller | Move the cursor per page |
| **G22. No place for the profile.** Unknown keys refuse the file | `lib/repo-config.ts:191-209`, `lib/repo-config.ts:385` | all bots | Outside file | A `factory` block |
| **G23. The GitHub App token cannot write issues**, and any other set of rights is refused | `lib/github-app.ts:123`, `lib/github-app.ts:239-249` | GitHub tickets | Separate tracker token | A second token request |
| **G24. The spec folder is fixed per bot**, and only that folder can be validated by the runtime | `lib/runner.ts:2165`, `lib/dispatch.ts:825` | ticket bot | Bind the parent. The bot validates the child | A spec folder on the request |
| **G25. Other CLIs cannot do write loops with tests** | `lib/seatbelt.ts:78`, `lib/posture.ts:173-190`, `dl/scripts/fanout-run.cjs:2790-2801` | a second author CLI | Codex only | Temp folder and allow rules for Claude |

### 9.3 Matters only for later stages

| Gap | Where |
|---|---|
| **G26.** A queue write that fails after its marker loses the event | `lib/request-queue.ts:234-239` |
| **G27.** The Claude cloud delegate cannot start without a terminal, and the runtime waits for a local file no cloud run can write | `lib/delegate.ts:229`, `lib/delegate.ts:725` |
| **G28.** A handed-off cloud run has no success state of its own | `lib/dispatch.ts:1177-1191` |

G27's first half was measured on 2026-12-21: "--cloud requires an interactive terminal" (`specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:57-85`).

---

## 10. Phased build order

Each step ships and is tested alone. The order is cross-check 010's correction of iteration 10 (`scratch/crosscheck-iteration-010.md`, "Design impact"). My additions are marked.

| Step | Delivers | Depends on | Observable check |
|---|---|---|---|
| **0. Layout and probe** | A scratch repository with its own CI, Skilled tree, spec-kit dependencies and tracker list. One clone, one state root. A go or no-go | Operator approval for live runs | The probe list below |
| **1. Small profile** | The file from section 5 and its reader | 0 | A wrong field is refused by name. A correct file prints its values |
| **2. Publisher alone** | Commit, checks, push, pull request and comment, on diffs made by hand | 1, publisher identity | A clean diff gives one pull request. A planted secret, CI file, ignored file, `bots/` edit, deleted test and symlink are each refused. A kill between push and pull request recovers with no duplicate |
| **3. Feeder alone** | Claims, counts, hold, daily cap and tracker states, against a stub bot | 1 | The same ticket twice gives one run. An unapproved author gives none. An open question holds all. Every ending, expiry included, writes a state |
| **4. Ticket bot** | The bot from 4.1 | 0, 2, 3 | One ticket goes from plan to approval to pull request. A rejected plan and a skipped plan stop give no pull request |
| **5. Reviewer bot** | The reviewer half of 4.3 | 2, 3 | It finds a planted defect. It passes a clean pull request. One comment per head sha |
| **6. Upkeep** | One chore bot | 2, 3 | One chore gives one tested pull request. A red base gives none. A failed query skips |
| **7. Work folder for a pull request branch** | Gap G1, the first runtime change. Also gives the reviewer the full head | 0 | A run edits the pull request's head while its definition comes from base. A branch that changes `bots/` changes nothing about the run |
| **8. CI fixer** | The bot from 4.2 | 5, 7 | A broken test is fixed on the same pull request. A third attempt is refused. A skipped test is refused. No run after a person pushed |
| **9. Review and fix rotation** | The fixer started by findings, with one shared count | 5, 8 | A planted defect is found, fixed and cleared. Two rounds, then a person |
| **10. Runner commit** | A commit step in the runtime, before the postcheck | 4 | An edit-only run gives one commit with the bot trailer. A refused check moves no branch |
| **11. Diff guard and push by commit id** | The publisher's checks inside the runtime | 10 | The planted diffs of step 2 are refused by the runtime |
| **12. Profile in `bots/config.json`** | Reader first, then the block, then the setup screen | 1, stable fields | An old config still loads. An edit asks for approval |
| **13. Recipes** | Four factory recipes and the private folder path | 4 to 9 | A new bot is made and checked from a recipe with no hand edit |
| **14. Second repository** | Install of feeder and publisher elsewhere | 12, 13 | A repository in another language gets a pull request by changing only the profile |

**The probe in step 0:**
1. A queued run reads the job file, edits a file and passes the repository's real tests inside the sandbox.
2. `validate.sh --strict` prints `RESULT: PASSED` inside the sandbox.
3. `git commit` and an outside network request are refused.
4. The behaviour of web search is written down.
5. A run asks, is answered and resumes with its uncommitted edits in place.
6. A read-only reviewer runs on the second model with a supplied diff.
7. A planted `.gitattributes` and a planted symlink are seen in the changes.
8. *Added:* a run in the clone lists no reachable connector server.
9. *Added:* a second arm runs `/speckit:plan` and then `/speckit:implement` by reading their command files, with all setup answers in the prompt. It is judged by the six points in section 3.4. A failure here does not stop the build.

**If the tests cannot run in the sandbox, stop.** Take the choice to the operator. The next candidate is Claude Code with narrow allow rules, not full access.

**Why the ticket bot ships before the reviewer.** It proves the whole line from ticket to pull request. Vercel started with sorting issues instead and grew step by step (https://vercel.com/blog/building-a-software-factory-for-ai-sdk). If the operator wants a safer start, step 5 can move before step 4, because it needs only the feeder and publisher.

**Later, outside this order:** waiting instead of quarantine, a hold per ticket, a setup step per tree, a confined postcheck, webhooks and GitHub events, Claude Code as second author and cloud agents.

---

## 11. Recommendations and operator decisions

### 11.1 Recommendations

1. Build the feeder and publisher as separate programs without a model (section 7, `scratch/crosscheck-iteration-010.md`).
2. Use Codex with `workspace-write` in one shared clone, one run at a time (section 3.2, `lib/posture.ts:77-82`).
3. Use the skills directly in v1 and test the full workflows beside it (section 3.4, `.skilled/skills/system-skilled-bots/assets/recipes/README.md`).
4. Do not use chains, routines or the cron trigger to carry work between steps (`lib/request-drain.ts:591-597`).
5. Keep the profile outside the clone until the fields are stable (section 5.2, `lib/repo-config.ts:385`).
6. Make a separate work folder for a pull request branch before the CI fixer (G1, `lib/runner.ts:1817`).
7. Poll first. Add webhooks later (https://developer.clickup.com/docs/webhookhealth).
8. Never copy the merge default of Archon or Machinist (`scratch/crosscheck-iteration-001.md`).

### 11.2 Decisions only the operator can make

| # | Decision | Recommendation | Reason |
|---|---|---|---|
| D1 | May the CI fixer, rotation and upkeep skip the plan stop? The recorded default is plan and pull request for every bot | Yes for the fixer and upkeep. The rotation asks only for a protected path | The change is small, capped and still ends in a pull request a person merges |
| D2 | Which tracker first, and which statuses may bots change? | The one where the tickets already are. If that is open, ClickUp (*inferred*). Bots may set working, waiting, review and failed. Done follows a seen merge | No source favours one. ClickUp is the only provider a bot can declare today (`lib/definition.ts:43`) |
| D3 | Who is the publisher on GitHub? | A GitHub App or a separate bot account, with the key outside what the bot's user can read | The author of a pull request cannot approve it, so a bot that uses the operator's account would lock the operator out of the review. GitHub also stops its own agent from approving or merging (https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations) |
| D4 | One serial clone, or parallel work now? | One clone | Parallel work needs a tree setup step and the runtime commit first |
| D5 | May CI run agent code with repository secrets? | No | Agent code is untrusted until a person has read it |
| D6 | Is Codex full access an allowed fallback? | No for any bot that reads ticket text | It has no OS boundary (`lib/posture.ts:167`) |
| D7 | The limits | 3 open pull requests, 2 fix attempts, 7 days for a question and a low daily run cap to raise later | 7 days is the runtime default (`lib/repo-config.ts:186`). The rest is our choice |
| D8 | May a repository without CI use the factory? | No | CI is the only test proof outside the model (G15) |
| D9 | The scratch repository, tracker list and spend for live runs | Approve a small budget for step 0 | Every later step rests on it |
| D10 | Test the full speckit workflows in the probe? | Yes | It answers the one open question at a low extra cost |
| D11 | A standing permission to push bot branches? | Yes, for one branch pattern and the publisher only | The current policy asks before every push (`.skilled/skills/sk-git/references/remote-branch-policy.md:61`) |

---

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| A chain of bots as carrier | The next step gets no text and an answered stop does not continue the chain | `lib/request-drain.ts:591-597`, `lib/request-drain.ts:639` | 2, 3 |
| A bot that enqueues its own next step | A child is refused `enqueue` | `.skilled/bin/bots.cjs:515` | 2 |
| Routine continuation as carrier | It restarts the same bot and carries no second stage | `lib/runner.ts:3470-3485` | 3 |
| A `/deep:loop` graph as v1 carrier | Needs a round cap and a second executor or an opt-out, and cannot start bots | `.skilled/commands/deep/loop.md:15-24` | 3 |
| A second model inside the same run as an enforced review | The author writes the reviewer's prompt and reads the answer | `scratch/crosscheck-iteration-004.md` | 4 |
| The postcheck as review or test gate | 60 seconds, no output and unconfined | `lib/runner.ts:197`, `lib/runner.ts:974` | 4, 10 |
| The profile in the quality config or in each `BOT.md` | The wrong owner, or a copy per bot | `scratch/crosscheck-iteration-005.md` | 5 |
| A separate pinned `bots/profile` file as the end state | It needs its own approval digest beside the existing one | `scratch/crosscheck-iteration-005.md` | 5 |
| A GitHub event as the entry | Only ClickUp can be declared | `lib/definition.ts:43` | 8 |
| The Claude cloud delegate today | It cannot start without a terminal | `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:57-85` | 9 |
| Recipes as a channel for later fixes | A recipe is copied once | `.skilled/skills/system-skilled-bots/assets/recipes/README.md:18-20` | 9 |
| Claude allow rules, a vendor sandbox or Codex full access as first posture | Section 3.2 | `lib/seatbelt.ts:78`, `lib/sandbox.ts:677`, `lib/posture.ts:167` | 10 |
| One clone per bot | All clones of a repository share one queue and one drain | `lib/request-drain.ts:799-810`, `.skilled/skills/system-skilled-bots/ARCHITECTURE.md:336` | 10, refuted by its cross-check |
| Checking out a pull request branch in the factory clone | It swaps the bot's own definition | `lib/runner.ts:1817`, `lib/runner.ts:2435` | 10, refuted by its cross-check |
| A publisher that installs packages | Install scripts would run beside the push credential | `scratch/crosscheck-iteration-010.md` | 10, refuted by its cross-check |
| Fabro's implement graph alone | It has no pull request or human step | `ref/fabro-main/.fabro/workflows/implement-issue/workflow.fabro:13-15` | 1 |
| The Claude Code Action auto-fix example as it is | Raw logs in the prompt with write access | `ref/claude-code-action-main/examples/ci-failure-auto-fix.yml:95-117` | 1 |

---

## Divergence Map

The registry's `divergence` record is empty. No pivot was started, completed, failed or overridden. No direction was marked saturated and no remaining frontier was recorded.

So there is no map of turns to show, and this section makes **no claim of convergence**. The run stopped because it reached its cap of ten iterations.

The share of new information per iteration was 1.00, 0.85, 0.81, 0.78, 0.82, 0.85, 0.80, 0.80, 0.80 and 0.45. The convergence threshold was 0.05. The last value is lower because iteration 10 was asked to settle the design, not to look for new facts.

---

## Supported Claims

All registry entries have the tier `weak`, so there is no strong tier to list first. The order below is by how directly the claim was checked for this document.

**Tier weak, read again in the live code**

1. Delivery does nothing for a run with no commits. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:573] Iterations 2, 10.
2. Codex in `workspace-write` keeps `.git` and a linked git folder read-only. [SOURCE: specs/system-skilled-bots/context/repositories/codex-main/codex-rs/protocol/src/permissions.rs:2361] Iterations 3, 10.
3. Only ClickUp can be declared as an event source. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:43] Iterations 8, 10.
4. An event gives the bot two short fields and no ticket text. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119] Iterations 2, 8.
5. A chain step gets no prompt, and a resumed run starts no chain. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:591] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:639] Iterations 2, 3.
6. An open question sends the bot's other queued requests to quarantine. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:293] Iterations 7, 10.
7. One drain runs every request in its own checkout and does not compare the path. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:799] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:810] Cross-check of iteration 10.
8. The bot's definition and personality file come from the checkout root. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1817] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2435] Cross-check of iteration 10.
9. The postcheck has 60 seconds. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:197] Iterations 4, 10.
10. One local run lasts at most 3,600 seconds, and 900 by default. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:99] Iterations 3, 10.
11. Grants and bypass can answer only questions with no options. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3042] Iterations 7, 10.
12. A manual run approves the definition. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1971] Iteration 9.
13. An unknown key makes the runtime refuse the whole bots config. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:385] Iteration 5.
14. The runtime uses the approved checkout's config for a run, not the copy in the tree. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2853] Cross-check of iteration 5, which had said the opposite.
15. Shipped recipes already point a Codex bot at a full deep workflow. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:12] Iteration 3.

**Tier weak, checked by running the text validator**

16. A bot commit without `Commit-Id` passes this repository's message rules when it has a prose body. The runtime's fixed pull request text fails them. [SOURCE: .github/workflows/message-contract.yml:7] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619] Checked for this document.

**Tier weak, read in a reference project**

17. Machinist retries a failed pull request twice, stores the count and stops after a person pushed. [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:621] Iterations 1, 4.
18. SWE-AF guards the head and gives up when the fixer pushes nothing. [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py:424] Iterations 1, 4.
19. zeroshot delivers without a model. [SOURCE: specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md:196] Iterations 1, 6.

**Tier weak, from a web page checked by a second agent**

20. ClickUp suspends a webhook on a 401. [SOURCE: https://developer.clickup.com/docs/webhookhealth] Iteration 8.
21. Stripe allows at most two CI rounds. [SOURCE: https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents] Scout, verified.
22. Duplicates were 23% of 600 sampled rejected agent pull requests. [SOURCE: https://arxiv.org/html/2601.15195v1] Scout, verified.
23. One agent step should not hold untrusted input, secrets and power to act together. [SOURCE: https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/] Iteration 6, scout, verified.

---

## Non-Claims

The evidence does **not** show any of the following:

- **That the research converged.** Stopping at the ten-iteration cap proves nothing about convergence. The last measured share of new information was 0.45, far above the threshold.
- **That any of the four bots works.** None was built or run.
- **That a full Skilled workflow runs headless in a bot, or that it cannot.** Both are unproven.
- **That tests or `validate.sh` run inside the Codex sandbox.**
- **That a parked Codex run resumes well from files alone.**
- **That one hour is enough** for a normal ticket.
- **That 2 fix attempts is the best number.** It is a policy with examples behind it.
- **That a second model finds more real defects** than the author's model. No source here measured it.
- **That the untrusted block stops prompt injection.** It is a label.
- **That the publisher's checks catch every secret or every weakened test.** They do not.
- **That the published rates apply to this repository.** They come from open source samples, one team or a vendor's own report.
- **That Spotify separated its runtimes because agents gamed tests.** The check refuted that claim (`scratch/verify-published-numbers.md`).

---

## 12. Open Questions

**Open key question from the research**

- Can a bot run a Skilled workflow such as `/speckit:plan`, `/speckit:implement` or `/deep:review` headless, inside its time and sandbox limits? **UNKNOWN.** Probe item 9 answers it.

**Answered by step 0**

- Do the repository's tests and `validate.sh` run inside the Codex sandbox?
- Does a parked Codex run resume with its edits?
- Does web search work in this mode when the network is off?
- Can a connector call leave the sandbox?
- Can a Codex bot start a separate review agent?

**Answered during the build**

- Which fields does a ClickUp comment update need? Step 3.
- Do the two sk-code review checker scripts fit the publisher? Step 5.
- How is one finding matched across two reviews? Step 9.
- Can two clones each hold a drain job under separate state roots? Only if the operator wants parallel work.

---

## 13. Cloud agents as a second stage

**Not in v1.** Add them later for large and well described tickets, and only for the build half after the plan was approved.

| Option | For | Against |
|---|---|---|
| **Claude scheduled task with an API trigger** | A plain call with up to 65,536 characters of text (https://platform.claude.com/docs/en/api/claude-code/routines-fire) | No idempotency key and no status to read back. 30 starts per hour per task and 100 per account. Commits carry the user's own GitHub name. It starts from the default branch (https://code.claude.com/docs/en/routines) |
| **GitHub Copilot agent tasks** | Real task states and a separate author | Needs a Business or Enterprise plan (`scratch/scout-cloud-agents.md`) |
| **The built-in Claude cloud delegate** | Already in the runtime | Cannot start without a terminal (G27) |
| **The built-in Codex cloud delegate** | Already in the runtime | Not proven live (`scratch/scout-cloud-agents.md`) |

**Recommendation:** the Claude scheduled task first. An adapter with tests against fakes exists (`.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:427-490`).

**Rules when it is added:**
- The saved prompt must say that it accepts the text sent with the start. Otherwise the text has no effect (`scratch/crosscheck-iteration-009.md`).
- The feeder keeps its own key, because a repeated call starts a second session.
- The runtime needs a "handed off" end state, a chosen branch name on the record and an expiry for work that never comes back (G28).
- The author is then the user, so that user should not be the only one who approves.
- The publisher's checks do not run on a cloud push. Branch rules and CI must hold the line.

A small always-on server is a different question. It moves the same local design to another host, and a plan for it exists (`specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:52`).

---

## 14. Reference projects and what to copy

| Project | Copy | Do not copy |
|---|---|---|
| Archon | Fresh context per round, a round cap that ends as not ready (`ref/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:84-88`) | Merge by default. The pack is also marked deprecated |
| Machinist | Stored retry count, the stop after a person pushed and the check for skipped tests in code (`ref/machinist-main/docs/factory.md:621-633`) | Automatic merge by default |
| SWE-AF | Head guard, "gave up" as a result and the list of forbidden test tricks (`ref/SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56`) | Its 2 review rounds as a review limit. They concern architecture |
| zeroshot | Delivery without a model, feedback only from people with write access (`ref/zeroshot-main/docs/guides/forge-delivery.md:196-200`) | Its built-in limit of 10 rounds |
| cc-sdd | A fresh reviewer that reads the diff itself, then "blocked" after bounded tries (`ref/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:119-138`) | |
| Cyrus | At most 3 automatic starts per pull request, with a lock (`ref/cyrus-main/packages/edge-worker/src/GitHubCiRouter.ts:152-173`) | |
| Claude Code Action | Agent settings restored from the base branch (`ref/claude-code-action-main/docs/security.md:58-60`) | The auto-fix example as it is |
| Fabro | A scripted check step with a cap on fix-ups (`ref/fabro-main/.fabro/workflows/implement-plan/workflow.fabro:11-16`) | Its implement graph alone |

**Published experience that shaped the design:**
- Review and repair together cost 0.94 to 1.6 times the writing in one repository (https://arxiv.org/pdf/2612.01448). Plan the budget with that in mind.
- 38% of the sampled rejected pull requests had no real human review (https://arxiv.org/html/2601.15195v1). That supports a low cap on open pull requests.
- Vercel's runs end as success, flawed, blocked or manual. Only success ships (https://vercel.com/blog/building-a-software-factory-for-ai-sdk).

**Draft pull requests.** Some repositories skip CI on drafts, and Archon marks the pull request ready for that reason (`ref/Archon-main/.archon/workflows/sdlc/deliver/commands/ci.md:34`). Open bot pull requests as ready.

---

## 15. Risks

| Risk | Effect | Answer |
|---|---|---|
| Tests do not run in the Codex sandbox | The whole posture fails | Step 0 decides before anything is built |
| Ticket text steers the bot | Bad code or leaked files | Trusted authors, no secrets, no network, publisher checks, a person |
| The child reads a key and puts it in the diff or in text | A leaked credential | Keys out of reach and a scan of all outgoing text. An unknown format still passes |
| A reset destroys parked work | Lost edits | Whole-clone hold and a digest of the parked files |
| A stray edit to `bots/` or `AGENTS.md` | Approval drift stops every bot in the clone | The feeder resets after each published run |
| The feeder stops without notice | No work and no alarm | A heartbeat a person sees |
| A skill update stops all bots | The factory stands still | Update skills, then renew with `bots host redeploy` as one planned step |
| Too many pull requests | People stop reviewing | Low cap, raised only when reviews keep up |
| The Codex default changes | The network opens without notice | Feeder check, later a fixed argument |
| Weakened tests pass the guard | False green | Reviewer on another model, then a person |

---

## 16. Corrections and disagreements

**Claims from the iterations that must not be used again**

| Earlier claim | Correction |
|---|---|
| A clone per bot, the feeder checks out the pull request branch, the publisher installs (iteration 10) | All three refuted. Sections 3.2, 4.2 and 7.3 |
| Upkeep on cron with a precheck (iteration 10) | It skips the feeder's steps. Section 4.4 |
| The runner's config is read again from the tree, a gap to fix first (iteration 5) | False. `lib/runner.ts:2853` |
| Archon and Machinist "can" merge | They merge by default |
| A branch prefix stops a fix loop (iteration 1) | It does not. A stored count does |
| zeroshot stops at 4 rounds | The built-in template uses 10. Only the tutorial graph uses 4 (`scratch/crosscheck-iteration-001.md`) |
| Symphony's 20 turns are per ticket | They are per session |
| Draft pull request, then CI (iteration 1) | CI may never start on a draft |
| Two local fix rounds are backed by Stripe (iteration 10) | Stripe's number is for CI rounds. The local number is our choice |

**Where this document differs from the cross-checks**

1. **"No workflow as carrier."** Cross-check 010 left this conclusion standing. I read it as a cautious choice, not a finding (section 3.4).
2. **Connector servers.** No cross-check listed that a shared run cannot limit them. It is G19.
3. **Message rules.** The study and cross-check 010 left it UNKNOWN whether a commit without `Commit-Id` passes. It passes with a prose body. The pull request text and branch name are the real hurdles (section 7.4).
4. **The factory's own values.** No cross-check noted that values sent with `--prompt` share one untrusted block with the ticket text. The job file in section 8.1 answers that.
5. **The drain.** Cross-check 010 asks for "one drain". I recommend that the feeder itself drains, so that nothing runs between a result and its publishing (section 7.2, *inferred*).

**Not settled**

- Cross-check 010 says the reviewer needs no runtime change if the feeder supplies the diff. It also says the clone must hold the reviewed head. Both cannot hold in one clone on the base branch. v1 therefore reviews the diff against the base files. If that proves weak, the reviewer waits for step 7.

---

## 17. References

**Research record**
- Resource map with 119 references: `research/resource-map.md`
- Iterations: `research/iterations/iteration-001.md` to `iteration-010.md`
- Strategy and operator decisions: `research/deep-research-strategy.md`
- Findings registry: `research/findings-registry.json`

**Checks and studies in `scratch/`**
- `crosscheck-iteration-001.md` to `crosscheck-iteration-010.md`
- `study-commit-posture.md`
- `verify-published-numbers.md`
- `scout-trackers.md`, `scout-cloud-agents.md` and `scout-published-factories.md`

**Runtime and skills**
- Bots runtime: `.skilled/skills/system-skilled-bots/runtime/lib/` and `.skilled/bin/bots.cjs`
- Bot definition guide: `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md`
- Recipes: `.skilled/skills/system-skilled-bots/assets/recipes/README.md`
- Executor launcher: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`
- Workflows: `.skilled/commands/speckit/` and `.skilled/commands/deep/`
- Seatbelt test record: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md`

**Web pages**
- https://developer.clickup.com/docs/webhookhealth
- https://developer.clickup.com/reference/gettaskcomments
- https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue
- https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations
- https://code.claude.com/docs/en/routines
- https://platform.claude.com/docs/en/api/claude-code/routines-fire
- https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/
- https://labs.cloudsecurityalliance.org/research/csa-research-note-clinejection-prompt-injection-cicd-cache-p/
- https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents
- https://vercel.com/blog/building-a-software-factory-for-ai-sdk
- https://arxiv.org/html/2601.15195v1
- https://arxiv.org/pdf/2612.01448
- https://arxiv.org/html/2510.20270v1

---

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 9 / 10
- Remaining questions: 1. Can a bot run a Skilled workflow headless inside its time and sandbox limits?
- Last 3 iteration summaries: run 8: ClickUp trigger end to end and one tracker interface (0.80), run 9: extension path for a fifth bot and cloud agents as a second stage (0.80), run 10: settle the design (0.45)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
