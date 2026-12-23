# Routing, commands and settings

Read on 2026-12-22 in worktree 792. Nothing ran a bot. `S` is `.skilled/skills/system-skilled-bots`. "Inferred" marks what I did not run.

## What already fits

- A bot does not need the advisor. Its `BOT.md` names skills under `skills:` and the prompt carries the path (`S/runtime/lib/dispatch.ts:757`). The factory bodies also name the exact files (005 `plan.md:108` and its body text).
- The advisor hooks stand down on purpose when `AI_SESSION_CHILD=1` (`system-skilled-advisor/hooks/skill-advisor-hook.md`, section 2). No switch has to change for a bot.
- The reviewer pins no skill and gets `review-core.md` as an input file (005 `plan.md:91`).
- A second repository keeps its own specs. `create.sh` takes the root from git in the current folder (`system-spec-kit/runtime/cli/spec/create.sh:1423`).
- `/doctor:install` plus `/doctor:symlink` already bring Skilled into a repository. The factory should not rebuild this and the plan does not.
- Runtime dependencies need no new step. `bots setup` runs a bootstrap stage first (`.skilled/bin/bots.cjs:3625`). Inferred: `setup factory` gets it because the plan makes it a form of `setup` (007 `plan.md`, key components).
- The six-action setup path with resumable steps is well designed (007 `plan.md`, steps a person takes).
- `--recipes-dir` for `/bots:create` already stands in the working tree (`.skilled/commands/bots/create.md`, section 1).

## A second repository, step by step

| # | What a person runs | Where it sticks today | After phase 007 |
|---|--------------------|-----------------------|-----------------|
| 1 | Build Skilled, then `/doctor:install --root <repo>` | Fine. Nothing names the factory | Same |
| 2 | The printed steps: symlink, agents-md, mcp, git, setup | Fine | Same |
| 3 | `/doctor:bots --root <repo>` | It points to plain `bots setup` (first bot and drain job) | Same unless problem 3 is fixed |
| 4 | Fit the factory | Stuck. No `setup factory`, no feeder, no factory recipe on disk | `bots setup factory` |
| 5 | Ask an agent for help | The advisor does not find the bots skill | Same unless problem 1 is fixed |

`runtime/factory/` holds only the phase 003 parts and `rules/review.ts` today. Other agents are still writing there.

## Problem 1: no routing text names the factory (most important)

Evidence:
- A search for `factory` in `S/SKILL.md`, `README.md`, `ROUTER.md`, `hub-router.json`, `mode-registry.json`, `description.json`, `graph-metadata.json` and the catalog root finds nothing.
- Local Python scorer (`skill_advisor.py --force-local`, threshold 0). The daemon was down, so the native scores are unknown.

| Prompt | Top result | `system-skilled-bots` |
|--------|------------|-----------------------|
| set up a software factory in this repo | `sk-git` 0.56 | not in top 3 |
| fit the software factory to my repository | `sk-git` 0.45 | not listed |
| make me a factory bot | `create:manual-testing-playbook` 0.42 | 0.35 |
| why did the factory refuse profile-unapproved | `system-spec-kit` 0.31 | 0.21 |
| create a bot (control) | `system-skilled-bots` 0.86 | 0.86 |

- Phase 007 touches `SKILL.md`, `description.json`, `mode-registry.json` and `hub-router.json` only for the version (007 `spec.md:141`, `tasks.md` T027). `graph-metadata.json` is not in its file list. The advisor routes from that file.
- The hub says every signal is anchored on "bot" or "needs-you" (`S/SKILL.md:55`).

Amendment, phase 007. Change the T027 row to "Version 1.1.0.0 and the factory routing words" and add `S/graph-metadata.json` and `S/ROUTER.md`:
1. `hub-router.json` and `mode-registry.json`. Execution mode gets `software factory`, `factory setup`, `setup factory`, `factory feeder`, `factory profile`, `approve the factory`. Creation mode gets `factory bot`, `factory recipe`. Mirror them in `ROUTER.md` `INTENT_SIGNALS`.
2. Carry them up with the existing writer: `generate-router-intent-signals.cjs --write --hub system-skilled-bots` (`sk-doc/sk-create-skill/scripts/`). Do not hand-edit the lists.
3. `SKILL.md`: add "software factory" to the `description`, to the `Keywords` comment and to one "When to use" line. Widen the sentence at line 55 to "the word bot, needs-you or the phrase software factory".
4. The same `SKILL.md` paragraph links the factory section of `USER-GUIDE.md` and `runtime/factory/README.md`. A hub `ROUTER.md` leaf must lie in a packet, so no new leaf is needed.
5. `description.json` and `README.md` use the words "software factory".
6. Done when the four prompts above put the bots hub first. Never add bare `factory`, which also means a code pattern. Never claim "ticket to pull request", which `sk-git` wins at 0.95 today.

The catalog leaf, playbook and guide are already planned (T022 to T025). The plan does those well.

## Problem 2: the ordinary bot commands act on the wrong state root

Evidence:
- Factory state has its own bots root (contract section 3). `bots enable` would write the approval into the wrong one (contract section 9, line 305 and after). `bots inbox` shows factory questions only with a variable set.
- The factory bots are committed under `bots/`, so `/bots:status`, `/bots:schedule` and `/bots:run answer` see the names. Inferred: they show no run and find no item.
- `cycle` and `run` refuse `inside-ai-session` (contract section 6). Setup refuses without a terminal (007 `plan.md`, edge cases).
- The execution and status modes may run only `bots.cjs` (`mode-registry.json`, `bashAllowlist`).

Without a written rule an agent that is asked to "approve the ticket bot" reaches for `bots enable`.

Amendment, phase 007: add to the `SKILL.md` paragraph of problem 1: "A bot listed in the factory profile is approved, answered and read with `factory.cjs`, never with `bots enable`, `bots answer` or `/bots:schedule`. Print these commands and `bots setup factory` for the person. Do not run them." No new mode, no allowlist change.

## Problem 3: the doctor commands send a factory repository to plain setup

Evidence:
- `/doctor:bots` says to run `node .skilled/bin/bots.cjs setup` when a step is left (`doctor-bots-presentation.txt:80`).
- `/doctor:install` ends on `/doctor:bots` with the same advice (`doctor-install.yaml`, Checklist step).
- Neither file is in phase 007's file list.

Amendment, phase 007: one sentence in `doctor-bots-presentation.txt` and in both `doctor-bots-*.yaml`: "When `bots/factory.json` exists, also run `bots setup factory --check` and name `bots setup factory` for a step that is left." This reuses the `--check` that T014 builds. `/doctor:install` needs no change.

## Problem 4: `/bots:create` makes a factory bot that never runs

Evidence:
- A fifth bot needs a profile entry, which `bots setup factory <id>` adds (007 `plan.md:83-90`).
- `/bots:create --recipe` writes one `BOT.md` and prints the recipe commands (`create.md`, section 1). It writes no profile entry. A factory recipe also asks for `job_file`, which a person does not know.
- The factory gallery recipes will sit beside the eight others, so `/bots:create` will offer them. Inferred.

Amendment, phase 007 (T019 already edits this file): in `skilled-bot-creation/SKILL.md` add "A `factory-*` recipe or a copy of one is made with `bots setup factory <id>`. `/bots:create` alone does not add it to the factory."

## Problem 5: the quality gate has a "nothing checked" exit (smallest, inferred)

Evidence:
- The write bodies run `quality-gate.cjs --worktree` and then say "If something fails" (005 `plan.md`, ticket BUILD step 6 and upkeep step 6).
- The gate exits 2 when no check applies to any file and 4 when a required check gave no proof (`sk-code-quality/scripts/lib/gate-core.cjs:49`).
- In a second repository of another stack the surface can be UNKNOWN (`sk-code/shared/references/stack-detection.md`). Not run: which exit a Python change gets.

Amendment, phase 005: add to that step in each write body "Exit 2 means no check applied and is not a failure. Name exit 4 in your answer." Phase 007's live Python run confirms or drops it.

## Settings and switches

- No runtime mirror or new environment switch is needed for routing. The factory adds no slash command.
- The names that matter are already fixed in the contract: `SKILLED_BOTS_STATE_ROOT`, `SKILLED_BOTS_READ_DIR`, `SKILLED_BOT_RUN_ID` and `AI_SESSION_CHILD`.
