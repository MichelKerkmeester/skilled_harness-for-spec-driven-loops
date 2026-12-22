# Skill fit: spec docs, documentation and git

Read on 2026-12-22 from this worktree. Plans 003 to 009 and the built files of phase 003 were read. Nothing was run except the sk-git message validator, which only reads. "Inferred" marks what I did not see happen.

Short paths: `S` is this packet. `F` is `.skilled/skills/system-skilled-bots/runtime/factory`. `L` is the `lib` folder beside it.

There is no `.sk-git` folder in this worktree. The rules come from `.skilled/skills/sk-git/assets`.

## What already fits

- The spec folder question never blocks a bot. A run carries `AI_SESSION_CHILD=1`, which turns the spec gate off (`system-spec-kit/runtime/hooks/lib/spec-gate/README.md:125`), and the prompt states the bound folder (`L/dispatch.ts:824-833`).
- The plan stop fits spec-kit well: packet on disk, one question, digest of `spec.md` and `plan.md` (contract section 7).
- Bots make no commit and no branch. `create.sh --path` implies no branch (`S/005*/plan.md`, "Packet path").
- Branch names fit sk-git. `worktrees/801-bot-clickup-86abc`, `-pr-4` and `-chore-deps-2026-12-22` pass the validator. `factory/github-12-1` is refused. Phase 007 asks the validator before it proposes a template (`007 plan.md`, `branchTemplate`).
- Today's commit message and pull request body pass the validator (ran, exit 0).
- The write bots run sk-code's `quality-gate.cjs`, which holds the comment hygiene check (`sk-code-quality/scripts/lib/gate-core.cjs:92`).

## With and without Skilled hooks

- Git hooks: none run for a factory commit in either repository. The commit is built with `commit-tree` (`F/commit-build.ts`) and git is pinned to `core.hooksPath=/dev/null` (`L/pull-request.ts:210-212`).
- So in a hooked repository the commit-msg and pre-push gates do not apply. CI is what is left. This repository checks messages and changed packets in CI. Another repository may check neither.
- Tool hooks: the spec gate is off for child runs. Whether a locked Codex run loads project hooks is already open (`S/003*/spec.md:289`).
- A repository with no Skilled files at all does not work today. See problem 4.

## Problems, most important first

### 1. The fix bot gets two opposite orders (phase 006)

- The prompt says "Bound spec folder: none. Write no spec documents." when a definition has no `spec_folder` (`L/dispatch.ts:831-833`).
- `factory-fix` has no `spec_folder` (`006 plan.md:275-290`). Its step 7 says "Add one short note to the tasks.md of the packet folder" (`006 plan.md:304`).
- Goes wrong: the bot breaks one of the two. Which one it picks differs by run. (Inferred.)
- Amendment: delete step 7. The cause and the fix already reach the pull request through the job text. If the note must stay, give the recipe `spec_folder: {{spec_folder}}` as the ticket bot has.

### 2. The publisher never asks sk-git's validator (phase 003, built)

- `F/outgoing-text.ts` writes its own copy of three sk-git rules: the headings `## Summary` and `## Test Plan`, the attribution pattern (line 37) and the subject `chore(factory): apply` (line 92).
- The rules live as JSON in `sk-git/assets/pr-template.md` section 17 and `commit-message-template.md`. A repository overrides them with `.sk-git/` (`sk-git/scripts/lib/message-contract.mjs:299-301`).
- The plan checked one example once (`003 plan.md:199`). No step checks again.
- Goes wrong: a repository with its own `.sk-git/` rules gets a pull request its own gates refuse, or one nobody checks. A rule change in sk-git drifts past the factory the same way.
- Amendment: in step `checked` of `publisher.ts`, run `sk-git/scripts/validate-message.mjs` from the runtime tree with `--repo <clone>` for `--commit`, `--pr-body` and `--branch`. Exit 1 ends the job as `refused:message-rules`. A repository with no rules exits 0, so nothing changes there.
- Add `.sk-git/` to the built-in protected list (`003 plan.md:188`), since the validator reads it from the clone.

### 3. Nothing on the host checks that the packet validates (phase 003, built)

- The guard `packet-unfinished` reads only the `Complete` status row and `YOUR_VALUE_HERE` (`F/diff-guard.ts:86-87,235,300`). This is a second, smaller copy of spec-kit's completion rule.
- The plan says `validate.sh` passing does not stand in for it (`003 plan.md:194`). The reverse also holds: these two checks do not stand in for `validate.sh`.
- Only the bot's own word says `RESULT: PASSED`. Contract section 3 already lists the spec validator among the host's programs, but no module calls it.
- Goes wrong: a packet with unmet acceptance rows or broken anchors is published. Here CI catches it after the push (`changed-packet-validation.yml`). A repository without that workflow never does.
- Amendment: when `packetPath` is set, the publisher runs the runtime's validator (`specValidatorPath` in `L`, used at `L/runner.ts:3192`) with `--strict` on that folder and `SPECKIT_DRAFT_AUTO_REPAIR=0`. No `RESULT: PASSED` means `refused:packet-unfinished`.
- The bot key `spec_validate` is not the answer: it checks the bound folder, which is the whole track here (`L/runner.ts:2678`).

### 4. A repository without `.skilled` passes setup and then fails in the run (phase 007)

- The bot bodies call `.skilled/...` paths relative to the clone (`005 plan.md:126,140`).
- Setup links `.skilled` only "when it is an untracked link" (`007 plan.md:102`). Installing Skilled is out of scope (`007 spec.md:103`). I found no setup stop for a checkout with no `.skilled` at all.
- Goes wrong: setup succeeds and every paid ticket run ends `blocked`. (Inferred.)
- Amendment: the `profile` step stops with `skilled-missing` when the checkout has no `.skilled` folder or link, and names `/doctor:install`. Add the word beside `ci-missing` (`007 plan.md:98`).

### 5. The ticket plan leaves out acceptance criteria (phase 005)

- The body writes `spec.md`, `plan.md` and `tasks.md` and searches only those for `YOUR_VALUE_HERE` (`005 plan.md:126-128`).
- From level 2 `acceptance-criteria.md` is required and is the closure gate (`validation-rules.md`, `AC_CLOSURE`).
- Goes wrong: the person approves a plan with no criteria. The build run then reads "If a document is missing or unfinished, end with blocked" (`005 plan.md:135`) and may stop. (Inferred.)
- Amendment to step 3: "At level 2 or 3 also write acceptance-criteria.md." To step 7: "mark each of its rows with evidence."
- Same step: give the path `runtime/cli/spec/recommend-level.sh` and its two required arguments `--loc` and `--files`.

### 6. Factory commits carry no `Commit-Id` and no `Spec:` trailer (operator decides)

- sk-git says every commit carries `Commit-Id` (`commit-id-naming.sh:5`) and the trailer block names the packet (`commit-message-template.md:23`). The publisher adds only `Skilled-Bot` (`F/outgoing-text.ts`, `buildCommitMessage`).
- Nothing blocks it later: the pre-push check skips commits already on a remote (`git-hooks/pre-push:410-413`).
- Do not mint the id in the clone. Its counter cannot see unpushed commits in the operator's checkout, so numbers would repeat. (Inferred from `commit-id-naming.sh`, which counts per clone.)
- Amendment: add one sentence to contract section 5 that factory commits carry no `Commit-Id`. Add `Spec: <packetPath>` to the message when the item has one.

### 7. The `stale-docs` chore edits documents without sk-doc (phase 005)

- `factory-upkeep` pins `system-spec-kit` and `sk-code` only (`005 plan.md` upkeep body). Its `stale-docs` line (`005 plan.md:217`) names no documentation rule.
- AGENTS.md routes every `.md` write through sk-doc first. A repository without that file gets no such rule.
- Amendment: end the line with "Follow sk-doc for the file type."

## Rules stated a second time

| Factory copy | Owner | What to do |
|---|---|---|
| Pull request headings, attribution, commit subject in `outgoing-text.ts` | sk-git templates | Problem 2 |
| `packet-unfinished` in `diff-guard.ts` | `validate.sh` | Problem 3 |
| "search the packet for YOUR_VALUE_HERE" in three bot bodies | spec-kit `PLACEHOLDER_FILLED` | Keep. A Draft packet only warns |
| Completion steps in the ticket and upkeep bodies | spec-kit | Problem 5 |
| "This repository needs `worktrees/{number}-bot-{item}`" (contract section 4) | sk-git branch rules | Covered by `--branch` in problem 2 |
| Protected list of CLI instruction files | `L/isolation.ts` | Already tested against the source in phase 006 |

## Smaller note, no change proposed

The branch number comes from the clone's own counter and refs (`worktree-naming.sh:224-250`). It cannot see the operator's unpushed branches, so two branches can share a number. The slugs differ, so git does not clash.
