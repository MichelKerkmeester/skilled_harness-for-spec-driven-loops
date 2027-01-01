---
title: "deep-loop"
description: "Builds bounded, verified loops in the packet, phase child or goal that owns the work."
trigger_phrases:
  - "deep loop"
  - "dynamic loop mode"
  - "bounded verified loop"
  - "/deep:loop"
version: 1.0.13.0
---

# deep-loop

> Turn a situation into ordered work with explicit verification, state and stop conditions.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
| --- | --- |
| **Use it for** | A bounded loop for work that takes several rounds, such as a debug loop, a clean-up rotation or a self-improvement graph |
| **Invoke with** | `/deep:loop` |
| **Produces** | A checked `goal.md` Loop row, `loop.md` work table and `loop-state.jsonl` log |
| **Stops on** | `done`, `blocked`, `no_progress` or `capped` |
| **Runs detached** | `--detached` leads the loop from a process of its own that goes on after a handover |

### What It Does

Use `/deep:loop` when a job needs more than one pass and a clear finish line. Fix a flaky test by reproducing it, trying a fix and rerunning the failing test until it passes. Or clean up every module in turn until a full round finds nothing serious or the round limit stops the run. When one step hides its own repeating cycle, that cycle becomes a child loop, and the parent step finishes only when the child loop reports done. You describe the situation and the `loop` mode builds a bounded work plan in the packet, phase child or goal that owns it. A step counts as done only when its check passes. The orchestrator dispatches ready items, and `loop.cjs record --run` verifies and records each result.

---

## 2. QUICK START

1. Add one `Loop:` row to the `Decisions` table in the owning `goal.md` with its shape, loop cap and no-progress exit.
2. Create `loop.md` beside `goal.md` using the six columns in [the loop contract](./references/loop-contract.md). Optionally add `protected: <path>, <path>`, `baseline: skip <id> because <reason>`, `failure cap: <n>`, `final verify: <command>`, `trials: <id> <n>`, `verify from: pinned` or `isolate: <id>, <id>`. Keep each `verify` able to fail, and keep a repaired `new_cmd` equal to the declared `verify`.
3. Check the packet:

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <packet-dir>
```

4. Repeat `next`, assistant dispatch, `record --run` and `status` until a stop status is returned. Run `loop.cjs start --packet <packet-dir> --item <id>` before dispatching an item, so an interrupted unit shows as in flight instead of untouched. `next` baselines a mutating item before offering it. A passing baseline blocks a later `verified` row unless that item has a reasoned skip, and the per-item failure cap ends in `no_progress`. With a `final verify:` line, `next` runs it before `done`. `loop.cjs rollback --packet <packet-dir> --line <n> --reason <text>` reopens a verified row and returns the loop to `continue`.

To run the loop detached, add `--detached` to `/deep:loop` or start it by hand with `node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet <packet-dir> --model <id> --allow-unattended "<the operator's words>"`. A process of its own then leads the loop beside the chat and goes on after a handover. Read [the detached runs reference](./references/detached-runs.md) for the lead forms, the run files, the end phases and the handover note line.

---

## 3. HOW IT WORKS

| Stage | Action |
| --- | --- |
| **Setup** | Declare a list, rotation or graph shape, cap and no-progress exit. |
| **Check** | Validate the goal decision and loop table before work begins. |
| **Dispatch** | The orchestrator assigns ready items. The script never spawns assistants. |
| **Verify and record** | `loop.cjs record --run` executes the item's `verify` from the project root, or from the item's throwaway copy when it is isolated, under a 120-second timeout. It appends `verified` on exit zero, or `failed` with the observed exit code and a short output tail. |
| **Status** | Continue on `continue`. Stop on `done`, `blocked`, `no_progress` or `capped`. |

The runner returns at most one ready item that mutates files. Read-only ready items may be dispatched together. Keep one mutating writer active per worktree.

### Verification Integrity

`loop.md` can add `protected: <path>, <path>`, `baseline: skip <id> because <reason>`, `failure cap: <n>`, `trials: <id> <n>`, `verify from: pinned` and `isolate: <id>, <id>` lines. Protected paths are relative to the project root and their SHA-256 values are stored under `contract.protected_sha256`. A changed file prints `protected file "<path>" changed since the loop was approved; run rebind to re-approve`. A `trials:` line runs a noisy mutating item's verify n times at baseline and at record and records `verified` only when the Wilson lower bound of the record runs clears the Wilson upper bound of the baseline runs. A `verify from: pinned` line runs each verify against a copy of the protected files under `<packet>/.loop-pinned/`, rehashed before every run and handed to the verify as `LOOP_PINNED_DIR`. An `isolate:` line makes `start` copy the live tree into a throwaway directory and keeps the item's edits there until `record --run` applies the copy's diff to the live tree after a pass on an unchanged live tree.

Before a mutating item is offered, `next` runs its declared `verify` against the untouched state and appends a row with `kind: "baseline"` and `status: "baseline"`. If that verify exits zero, a later success is refused with `verified is refused because the baseline already passed for <unit>`. The skip line opts an item out and requires a reason.

`check` refuses empty or always-true verify commands. A repaired row uses `record --status repaired --old-cmd <command> --reason <text> --new-cmd <command>`, and its `new_cmd` must match the declared `verify`. A mismatch prints `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.

The failure cap defaults to `3` and counts `failed` rows per item, or per item and area for repeated work. `repaired` rows do not count. Once the cap is reached, `status` reports `stop: "no_progress"` before `blocked`. Further `record` calls print `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)`. The [loop contract](./references/loop-contract.md#integrity-refusal-messages) lists every integrity refusal.

A loop that improves a scorer, prompt or policy overfits when it grades on the same inputs that prompted the change. Split the scored inputs into a diagnosis set and a held-out set, let the `diagnose` item read only the diagnosis set, score the result on the held-out set and list the held-out files and the scorer under `protected:`. The runner cannot see which files an executor reads, so this split is guidance plus `protected:`, not a check of its own.

### Verify Review

A mutating `verify` can exit zero without proving the change, so `:auto` asks a second executor before the first mutating item runs. `review-prompt` prints each mutating item's id, evidence bar and verify, the protected paths, the three questions and the exact answer lines. `review` parses the reviewer's own output into one `verify_review` row and never trusts a caller-supplied verdict. The reviewer answers three questions per mutating item: `independent` (the verify does not lean on the work under test), `covers` (it checks what the evidence bar claims) and `fails_on_wrong` (it would fail if the change were wrong).

The verdict is `pass` only when every mutating item appears once with three yes answers. A missing, unknown, duplicate or empty answer records `fail` with the flaw named. In `:auto` a first `fail` is repaired once and reviewed once more, a second `fail` stops the run before round one and asks the operator once, with a plain rebind on a yes, and an `unavailable` verdict stops the run. There are at most two reviews before a pin, and the pin runs `rebind --require-review`, which refuses unless the latest `pass` row's `reviewed` digests equal the current contract. A verify swap reviews the edited contract, so a pass authorizes a verify-cell change while every other contract change stays operator-only. In `:confirm` the verdict is shown at the approval gate and the operator decides.

`--no-review` opts out: in `:auto` it skips the review, writes no row and pins with `rebind --no-review`, which records `review_opt_out: true` on the pin row. A verify swap under it still stops with `verify change needs approval`. The row's `output_sha256`, executor and model make the answer auditable, but a review cannot prove the reviewer read the work, only that its answer is on record.

### Key Files

| File | Role |
| --- | --- |
| [`SKILL.md`](./SKILL.md) | Mode workflow and operating rules |
| [`ROUTER.md`](./ROUTER.md) | Packet-local resource router |
| [`references/loop-contract.md`](./references/loop-contract.md) | Goal row, table, state and command contract |
| [`references/detached-runs.md`](./references/detached-runs.md) | Detached lead, command line, run files, end phases and handover |
| [`scripts/loop.cjs`](./scripts/loop.cjs) | `check`, `next`, `start`, `record`, `status`, `rollback`, `rebind` and the `review-prompt` and `review` pair |
| [`scripts/detached.cjs`](./scripts/detached.cjs) | `start`, `status`, `stop` and `note-line` for a detached run |
| [`behavior-benchmark/`](./behavior-benchmark/) | Scenario contracts and baselines that measure what an executor does at the `/deep:loop` surface |

---

## 4. INTEGRATION & NAVIGATION

### When To Use This Skill

Use it when the current work needs a small, explicit loop with bounded retries and evidence for closure. Use a specialized mode when it already owns the work's lifecycle.

---

## 5. TROUBLESHOOTING

| What you see | Likely cause | Next step |
| --- | --- | --- |
| `check` returns errors | The goal row or table does not match the contract | Fix the named rows and rerun `check` |
| `next` returns no ready work | Dependencies remain open or a stop status was reached | Run `status` and inspect the reason |
| `record` rejects the state log | The log belongs to another packet or worktree | Resume from the original packet and checkout |
| `:auto` stops with a verify review flaw | A second review failed, or the first fail could not be repaired | Fix the real gaps the reviewer named; on the operator's yes the pin is a plain rebind |
| `rebind --require-review` refuses | No passing review of the current contract | Run `review-prompt`, then `review`, then rebind |

---

## 6. FAQ

### Does the runner dispatch assistants?

No. The orchestrator dispatches the ready items. The runner checks the plan, selects work, runs the verify it records and reports status.

### What counts as verified?

The runner executed the declared verification command and observed exit code `0`. A repaired row's `new_cmd` must match that command. A caller cannot state the outcome, a timeout is recorded as `failed`, and a successful baseline on the untouched state blocks a later `verified` row unless that item has a reasoned `baseline: skip` line.

### Does every run need a reviewer?

Only `:auto` with a mutating item, and only before the pin or a verify swap. `:confirm` shows the verdict and the operator decides, and `--no-review` opts out for the run while recording `review_opt_out: true` on the pin row.

---

## 7. VERIFICATION

The packet check prints JSON with `ok: true` for a valid contract. Each verified item must also carry the exit code the runner observed and the output tail it kept.

---

## 8. RELATED DOCUMENTS

- [`SKILL.md`](./SKILL.md) describes the mode workflow.
- [`ROUTER.md`](./ROUTER.md) loads the loop contract for this mode.
- [`references/loop-contract.md`](./references/loop-contract.md) defines packet files and runner behavior.
- [`references/detached-runs.md`](./references/detached-runs.md) defines the detached run, its lead and its handover.
- [`scripts/loop.cjs`](./scripts/loop.cjs) implements the runner commands.
- [`scripts/detached.cjs`](./scripts/detached.cjs) implements the detached run commands.
- [`manual-testing-playbook/`](./manual-testing-playbook/) carries deterministic scenarios for the runner, state and command surfaces.
- [`references/feature-catalog/feature-catalog.md`](references/feature-catalog/feature-catalog.md) is the feature inventory by category, with implementation and validation anchors.
- [`behavior-benchmark/`](./behavior-benchmark/) carries the behavior scenarios and baselines that measure executor behavior at the `/deep:loop` surface.
