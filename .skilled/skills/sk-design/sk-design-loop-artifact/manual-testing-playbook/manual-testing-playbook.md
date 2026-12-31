---
title: "sk-design-loop-artifact: Manual Testing Playbook"
description: "Operator-facing index for the progress board mode: the conversation scenarios that prove how a session asks the board question, stores the answer, writes notes, builds the pages and leaves the handover line."
version: 1.0.1.0
---

# sk-design-loop-artifact: Manual Testing Playbook

This document is the operator directory for the manual testing playbook of the `sk-design-loop-artifact` mode. Every scenario is a scripted conversation that `run-conversation-scenario.cjs` plays against a live Mistral Vibe session in a scratch project, so the verdicts describe what a real session does with the mode, not what a reader expects.

Acceptable verdicts: PASS, FAIL, or SKIP with a documented blocker.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends, plus `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

---

## 1. OVERVIEW

The scenarios prove the mode's conversation contract end to end: when the one agreed board question is asked, how often, in which words, what the session stores, and what stands on the disk afterwards. Each scenario names its own ask count and its own disk state, so a run that asks twice, rewords the question or leaves no board behind fails its check.

The runtime is Mistral Vibe. Setup copies the repository skills into a scratch project, seeds a small packet under `specs/`, and disables the spec gate for the run. A missing Vibe CLI, prompt mirror or skills tree skips the scenario with a one-line blocker before the session starts.

---

## 2. SCENARIOS

### Asking

- [new-loop](asking/new-loop.md) -- a plain request for a board of a loop asks the one agreed question exactly once, stores the local answer and leaves the page on disk.
- [parent-goal](asking/parent-goal.md) -- a plain request for a board of a goal packet asks once, stores the answer on the owning parent and builds the page.
- [normal-words](asking/normal-words.md) -- a request in everyday words still reaches the mode and the question is asked in the one agreed wording, never reworded to match the request.
- [no-board](asking/no-board.md) -- the answer No board stores `none`, removes the built pages and keeps the notes.
- [no-artifact-tool](asking/no-artifact-tool.md) -- a runtime without an artifact tool keeps the local pages and says so in one sentence.

### Command surfaces

- [spec-command](command-surfaces/spec-command.md) -- a spec command asks the board question once in the same words as the mode and stores the answer.
- [auto-with-flag](command-surfaces/auto-with-flag.md) -- `:auto` with `--board` bound asks no board question at all and stores the flag's answer.
- [auto-without-flag](command-surfaces/auto-without-flag.md) -- `:auto` without the flag asks only the board question and stores the reply.
- [resume](command-surfaces/resume.md) -- a stored answer is never asked again, before or after a restart.

### Updates

- [small-model](updates/small-model.md) -- a fresh session on the pinned small model makes a board and updates one item from `SKILL.md` alone, writes no HTML itself and never opens the design parts.
- [handover](updates/handover.md) -- a run that leaves a board behind ends its handover note with the one board line.

### Building

- [one-command](building/one-command.md) -- the `show` command builds the board and prints where it stands, and `--out` puts the one page in another folder without changing the packet.
- [save-refresh](building/save-refresh.md) -- a full-auto save rebuilds the board when it ends, silently, and leaves the stored answer unchanged.

---

## 3. RUNNING THE PACK

Validate the package shape from the repository root:

```
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package sk-design/sk-design-loop-artifact
```

Run one scenario:

```
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md --runtime vibe --scratch /tmp/board-scratch --out /tmp/board-out
```

The scratch project and the evidence directory stay outside the repository. Each scenario file carries its own command under `### Commands`.
