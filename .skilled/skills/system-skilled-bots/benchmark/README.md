---
title: "system-skilled-bots: Skill Benchmark Runs"
description: "Index of the benchmark runs for the system-skilled-bots hub. The first-release routing replay lives in its spec folder."
version: 1.0.1.0
---

# system-skilled-bots: Skill Benchmark Runs

> Recorded runs of the `system-skilled-bots` hub playbook and the five mode playbooks, one folder per run under `reports/`.

## 1. OVERVIEW

This folder holds the benchmark runs for the `system-skilled-bots` hub. Each run sits in its own folder under `reports/` and is never overwritten. A run that needs different requests or gold gets a new folder.

---

## 2. STRUCTURE

- `reports/<date>--<label>/`: one folder for each playbook or routing-replay run, holding `results.csv`, `README.md` and `source.md`.
- `reports/README.md`: the run index, one row per run folder.

---

## 3. RUNS

One run is recorded here: `reports/2026-11-28--manual-testing-playbook--openbot-parity/`. It replayed the hub playbook on Mistral Vibe deepseek-flash workers on macOS with node 26 and no tty, and tallied 56 PASS and 2 FAIL for a verdict of FAIL. `reports/README.md` indexes it as one row.

The first-release two-stage replay, one prompt per mode plus the inbox and answer verbs and an out-of-domain phrase per alias, is recorded in the hub's build documentation rather than in a run folder here.

---

## 4. RECORDING A RUN

A run is recorded by the shared recorder, which writes the run folder and its row in `reports/README.md` in one step, so the index never disagrees with the folders on disk. It refuses rather than guesses: a scenario this playbook does not define, a verdict outside `PASS`, `FAIL` and `SKIP`, or a label already used stops the recording and writes nothing.

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/doc-truth-markers.vitest.ts -->
```bash
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs \
  --playbook .skilled/skills/system-skilled-bots/manual-testing-playbook \
  --results /tmp/bots-run.csv \
  --label system-skilled-bots--<variant> \
  --executor "<runtime or host that ran the scenarios>" \
  --grader "<who judged the verdicts>" \
  --evidence-class <fake-executor|live-provider>
```

A scenario of a mode is recorded with the playbook of that mode, for example `--playbook .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook`. A replay over several playbooks is recorded as one run per playbook.

Two of those flags decide what the record is worth, and a run that leaves them out records `not recorded` for both:

| Flag | What it names |
|---|---|
| `--grader` | Who judged the verdicts: `operator` for a person reading the output, or the agent or model that graded them. |
| `--evidence-class` | What the verdicts rest on, `fake-executor` or `live-provider`. |

The evidence class has two values:

- `fake-executor`: every scenario ran on `backend/tests/fixtures/stub-executor`, so the runner, the records, the queue, the worktree, the installer and the status code ran end to end and no model was called.
- `live-provider`: at least one scenario called a real model.

A replay that plays both kinds of scenario is recorded as two run folders, one per evidence class, and never as one blended row. A reader has to be able to tell a stub `PASS` from a live one, and a blended row destroys exactly that.
