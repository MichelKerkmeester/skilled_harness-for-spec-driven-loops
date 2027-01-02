---
title: "sk-design-loop-artifact: Manual Testing Playbook"
description: "Operator-facing index for the loop progress artifact mode: the conversation scenarios that prove how a session asks the artifact question, stores the answer, writes notes, builds the pages and leaves the handover line."
version: 1.0.3.0
---

# sk-design-loop-artifact: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario is a scripted conversation that `run-conversation-scenario.cjs` plays against a live Mistral Vibe session in a scratch project. Acceptable verdicts are PASS, FAIL, or SKIP with a documented blocker.

This playbook is the operator directory for the `sk-design-loop-artifact` mode. The scenarios prove the mode's conversation contract end to end: when the one agreed artifact question is asked, how often, in which words, what the session stores, and what stands on the disk afterwards. The runtime is Mistral Vibe. Setup copies the repository skills into a scratch project, seeds a small packet under `specs/`, and disables the spec gate for the run.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| asking | new-loop | [a new loop asks the artifact question once](asking/new-loop.md) | A plain request for a loop progress artifact of a loop asks the one agreed question exactly once, stores the local answer and leaves the built page on disk. | conversation |
| asking | parent-goal | [a goal packet asks once and the artifact lands on the parent](asking/parent-goal.md) | A goal packet asks the artifact question once and the artifact lands on the parent. | conversation |
| asking | normal-words | [everyday words still ask the one agreed question](asking/normal-words.md) | Everyday words still ask the artifact question in the one agreed wording. | conversation |
| asking | no-board | [the answer No board stores none and builds no pages](asking/no-board.md) | Answering No board to the one agreed question stores the none answer and leaves no built pages on disk, so a later answer can start again. | conversation |
| asking | no-artifact-tool | [a runtime without an artifact tool keeps the local pages](asking/no-artifact-tool.md) | When the user picks the live page but the runtime has no artifact tool, the session keeps the local pages, stores no address and says so in one sentence. | conversation |
| command-surfaces | spec-command | [a spec command asks the artifact question once in the same words](command-surfaces/spec-command.md) | A speckit command carries the one agreed artifact question in its setup, asks it exactly once when ask prints true, and stores the answer with board.cjs set. | conversation |
| command-surfaces | auto-with-flag | [the --board flag answers in advance and no question is asked](command-surfaces/auto-with-flag.md) | A command run in auto mode with --board bound asks no artifact question at all, in the agreed words or any other words, and stores the flag's answer. | conversation |
| command-surfaces | auto-without-flag | [auto mode without the flag asks only the artifact question](command-surfaces/auto-without-flag.md) | A command run in auto mode without --board asks the one agreed artifact question exactly once when ask prints true, and stores the reply. | conversation |
| command-surfaces | resume | [a stored answer is never asked again, before or after a restart](command-surfaces/resume.md) | A stored artifact answer is never asked again, before or after a restart. | conversation |
| updates | small-model | [a fresh session makes and updates an artifact from SKILL.md alone](updates/small-model.md) | A fresh session makes and updates an artifact from SKILL.md alone. | conversation |
| updates | handover | [a run that leaves an artifact behind ends its note with the board line](updates/handover.md) | A run that leaves an artifact behind ends its note with the board line. | conversation |
| building | one-command | [the show command builds the artifact and --out moves the page](building/one-command.md) | One command builds the artifact of a packet and prints where it stands, and that --out puts the one page in another folder without changing the packet. | conversation |
| building | save-refresh | [a full-auto save rebuilds the artifact by itself](building/save-refresh.md) | A full-auto save of a packet rebuilds its artifact when the save ends, silently, and leaves the stored answer unchanged. | conversation |

Scenarios: 13 across 4 categories.
<!-- playbook-index:end -->

## How to run

Validate the package shape from the repository root:

```
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package sk-design/sk-design-loop-artifact
```

Run one scenario:

```
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md --runtime vibe --scratch /tmp/board-scratch --out /tmp/board-out
```

The scratch project and the evidence directory stay outside the repository. Each scenario file carries its own command under `### Commands`. A missing Vibe CLI, prompt mirror or skills tree skips the scenario with a one-line blocker before the session starts.

## Rules

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends, plus `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

Each scenario names its own ask count and its own disk state, so a run that asks twice, rewords the question or leaves no artifact behind fails its check.
