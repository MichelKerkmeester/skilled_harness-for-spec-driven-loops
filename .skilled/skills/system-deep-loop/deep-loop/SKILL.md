---
name: deep-loop
description: Builds bounded, verified work loops from a situation and records progress in the packet that owns it.
argument-hint: "[situation]"
version: 1.0.10.0
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob, Task]
---

# Bounded Deep Loop

Turn a situation into a small, bounded sequence of work with explicit verification and recorded progress.

---

## 1. WHEN TO USE

Use the `loop` mode when work needs a concrete plan, ordered dispatch, verification and a clear stop condition.

Use it to:

- Build a loop on the spot from the current situation.
- Place its goal row, work table and state log beside the packet, phase child or goal that owns the work.
- Coordinate assistant dispatch while keeping each item tied to evidence and a verification command.
- Run the loop detached under a process of its own when it must go on after the chat that started it hands over or closes.

Do not use it when an existing mode already owns a specialized lifecycle, such as a deep research or deep review run.

The command for this mode is `/deep:loop`.

---

## 2. SMART ROUTING

Use the `loop` mode to build and run a bounded, verified work loop from the current situation.
The `/deep:loop` command creates the loop in the packet, phase child or goal that owns the work.
Load [`references/loop-contract.md`](./references/loop-contract.md) on every invocation.
That contract defines the `goal.md` Loop decision, the `loop.md` table and the state log.
Load [`references/detached-runs.md`](./references/detached-runs.md) when the run is detached or a request names one.
That reference defines the lead, the command line, the run files, the end phases and the handover.
The runner is [`scripts/loop.cjs`](./scripts/loop.cjs), which checks the contract and reports ready work and status.
The orchestrator dispatches ready work to assistants; the script never spawns them.
Read [`ROUTER.md`](./ROUTER.md) before choosing packet-local resources.
The router discovers local markdown and guards every load with `_guard_in_skill`; it has one leaf and no other packet resource loads.
If the request does not establish a loop intent or owner, use its `UNKNOWN_FALLBACK` checklist instead of guessing.

---

## 3. HOW IT WORKS

### Build the Loop

1. Put the loop in the packet, phase child or goal that owns the work. Keep `goal.md`, `loop.md` and `loop-state.jsonl` together.
2. Add one `Loop:` row to the `Decisions` table in `goal.md`. Declare `list`, `rotation` or `graph`, an explicit cap and a no-progress exit.
3. Write `loop.md` with the contract's six columns: `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify`. The optional `protected:`, `baseline: skip <id> because <reason>` and `failure cap: <n>` lines add the integrity checks described in the contract. `check` refuses blank and always-true `verify` commands. A work item's `verify` is a cheap targeted check: one test file, a typecheck or a search, never a full suite. Put full suites in one final `test-all` item that comes after every build and merge item, start them with `.skilled/bin/heavy-run run --` and add `baseline: skip test-all because it runs only at the close`.
4. Match the table to the declared shape. A rotation requires a repeat line, and a list or graph must not have one. Every shape may use `after` edges.
5. Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <dir>`. Continue only when it reports `ok: true`.

### Run the Loop

After the check passes, run this cycle:

1. Run `next --packet <dir>` and read the returned `round`, `ready` items and `stop` value. Before offering a ready mutating item, the runner executes its `verify` against the untouched state and appends a row with `kind: "baseline"` and `status: "baseline"`. An item on the `trials:` line runs its verify n times, so the baseline row stores the pass count the record is compared against. When every item is verified and `loop.md` carries a `final verify:` line, `next` runs that command and appends a `final` row before it reports `done`, so `done` means the whole loop passed rather than each item alone.
2. Continue only when `stop` is `continue`. On `blocked`, repair the failed item as step 5 describes, then return to step 1. Any other value leaves the cycle for the close.
3. Run `start --packet <dir> --item <id>` before dispatching each item, adding `--area <name>` for repeated work; `--owner` and `--lease-ms` are optional. An item on the `isolate:` line also gets a throwaway copy of the live tree, whose printed path is the executor's working directory, so its edits never touch the live tree. A started unit that is never recorded shows in `status.in_flight`, so an interrupted dispatch does not read as untouched ready work. Then dispatch the ready items to assistants. The script never spawns them. It returns at most one ready mutating item so only one writer changes the worktree at a time.
4. Record each result with `record --run` from the project root. The runner executes the item's declared `verify` under a 120-second timeout, which `LOOP_VERIFY_TIMEOUT_MS` raises to at most 30 minutes. Waiting for the `heavy-run` slot counts toward it, so raise it for `test-all`. The runner then appends a `verified` row on exit zero or a `failed` row with the exit code it observed and a short output tail. A `trials:` item runs the verify n times and is `verified` only when the Wilson lower bound of its passes clears the Wilson upper bound of the baseline's passes. A `verify from: pinned` run reads the approved copies in `LOOP_PINNED_DIR`, whose digests are checked before every run. An `isolate:` item's verify runs in its copy, and that copy's diff reaches the live tree only after a pass on an unchanged live tree. A repaired row's `new_cmd` must match the declared `verify`. Read the diff for changes before moving on.
5. Read the row the runner printed. Report it as `Item failed` when its status is `failed`, including a verify that hit the timeout. Repair a `blocked` item with `record --status repaired --old-cmd <command> --reason <text> --new-cmd <command>`, then record the rerun. If the repair needs a different verify command, edit the `verify` cell in `loop.md` and run `rebind` first; the review of the edited contract runs before that re-approval. A mismatch prints `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.
6. Return to step 1.
7. At the close, run `status` once. It prints `stop`, `reason`, `open_items` and `findings`, and the orchestrator reports them as printed. When a verified row turns out wrong, including after a failed final verify, reopen it with `rollback --packet <dir> --line <n> --reason <text>`. The rollback row supersedes that line, the loop returns to `continue`, and `next` offers the unit again.

`loop.cjs` never dispatches assistants. It runs the verification itself and refuses a record for work that is not ready, for a second mutating item while another writer is open, and at a `done`, `capped` or `no_progress` stop. It appends state to `loop-state.jsonl` and refuses rows bound to another packet or worktree. When the packet has a loop progress artifact, the runner rebuilds it after a row that changes an item, which is a `start`, a `record`, a `rollback` or the final verify of `next`, once the result line is printed; a baseline row changes no item and refreshes nothing. An artifact never changes the exit status, the printed line or the state log and never stops the loop, and one that fails costs a single stderr line.

### Run the Loop Detached

A detached run leaves the lead to a process of its own, so the loop goes on when this chat hands over or closes. Read [the detached runs reference](./references/detached-runs.md) before you start one. The short form:

1. Check and pin the loop as above. `start` refuses when the state log has no `rebind` row or the stop is not `continue`.
2. Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet <dir> --model <id> --allow-unattended "<the operator's words>"` with `--lead one|fresh` and `--effort <level>` optional. The yes to run without permission prompts is required and recorded. `start` prints the pid, the start token and the note line. It returns at once.
3. Read the state with `detached.cjs status --packet <dir>` and stop the run with `detached.cjs stop --packet <dir>`. The chat does not dispatch items itself while a detached run is alive: one lead per packet.
4. Hand the note line to the next session under `Running workers:`. The receiver compares the start time and treats a mismatch as dead.

A worker that the lead started in a session of its own is not in the driver's process group. It must watch `DEEP_LOOP_STOP_FILE` and end when that file exists.

### Verification Integrity

The `protected: <path>, <path>` line hashes each listed file under `contract.protected_sha256`. If an approved file changes, `next`, `record` and `status` print `protected file "<path>" changed since the loop was approved; run rebind to re-approve`.

Before a mutating item runs, `next` captures its verify result as a baseline. If that verify exits zero on the untouched state, a later success is refused with `verified is refused because the baseline already passed for <unit>`. Use `baseline: skip <id> because <reason>` only when that item cannot be meaningfully checked before the change. The reason is required.

The `failure cap: <n>` line defaults to `3` and counts `failed` rows per item, or per item and area for repeated work. `repaired` rows do not count. Once the cap is reached, `status` reports `stop: "no_progress"` before the `blocked` check. Further `record` calls print `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)`.

A mutating verify can exit zero without proving the change, so `step_verify_review` asks a second executor whether each one can fail. `review-prompt` prints the rubric and the exact answer lines, `review` parses the reviewer's own output into a `verify_review` row, and the `:auto` pin runs `rebind --require-review`, which accepts only a passing review of the current contract, except that an operator yes after a second failed review pins with a plain rebind. There are at most two reviews before a pin: a first fail in `:auto` is repaired once and reviewed once more, and a second fail stops and asks the operator once. The verdict is shown in `:confirm`, and `--no-review` opts out and records `review_opt_out: true` on the pin row.

For every exact integrity refusal from `check`, `record`, `next` or `status`, see [the loop contract](./references/loop-contract.md#integrity-refusal-messages).

The `trials: <id> <n>` line grades a noisy mutating item over repeated runs, with n from 4 to 20. The baseline row and every `record --run` row run the verify n times, a timed-out run counts as a failure, and the record is `verified` only when the Wilson lower bound of its passes is strictly above the Wilson upper bound of the baseline's passes at z 1.96, so one lucky run cannot decide the row and the single-run baseline refusal does not apply to that item.

The `verify from: pinned` line makes every verify read the files the operator approved from the packet's `<packet>/.loop-pinned/` store, handed to the command as `LOOP_PINNED_DIR`, which every mutating verify must name. The runner rehashes the store against the approved digests before every run and refuses with the path named when a copy differs, so an edit to a helper outside the `protected:` line fails closed.

The `isolate: <id>, <id>` line keeps a mutating item's edits off the live tree. `start` makes a throwaway copy of the tracked and untracked files and prints its path, the executor writes there, and `record --run` applies the copy's diff to the live tree only after a pass on an unchanged live tree. A failed verify leaves the live tree untouched.

### Self-Improvement Loops

A loop that improves a scorer, prompt or policy overfits when it grades on the same inputs that prompted the change. Split the scored inputs into a diagnosis set and a held-out set. Let the `diagnose` item read only the diagnosis set, score the `improve` item's result on the held-out set, and list the held-out files and the scorer under `protected:` so an edit to either is refused until `rebind`.

The runner cannot see which files an executor reads, so this rule is guidance plus `protected:`. No check inside `loop.cjs` can prove the split. The example below is a valid list `loop.md`: `diagnose` reads the diagnosis set and `improve` is graded on the held-out set.

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| diagnose | | local agent | no | each weak case has a named cause | node grade/score.cjs --set diagnosis |
| improve | diagnose | local agent | yes | the held-out score reaches the bar | node grade/score.cjs --set held-out --min 0.8 |

protected: grade/held-out.jsonl, grade/score.cjs
```

---

## 4. RULES

### ✅ ALWAYS

- Keep one mutating writer active per worktree. Do not dispatch another mutating item until the current item is verified and recorded.
- Record every result through `record --run`, which runs the declared verify and stamps the exit it observed. Include no verification command or exit code of your own.
- Keep the loop files under the packet, phase child or goal that owns the work.
- Use `loop.cjs record` as the only writer for `loop-state.jsonl`.
- Keep the packet path and worktree binding unchanged when resuming a loop.

### ❌ NEVER

- Never mark an item verified from a claim, an unrun command or a self-reported exit code.
- Never edit or append to `loop-state.jsonl` by hand.
- Never run concurrent mutating dispatches against one worktree.
- Never let the runner decide or perform assistant dispatch.

### ⚠️ ESCALATE IF

- `check` reports an invalid goal row or loop table.
- The runner reports that state belongs to another packet or worktree.
- An item cannot be verified, a failure blocks the work or the loop reaches `no_progress` or `capped` with work open.

---

## 5. REFERENCES

- [`references/loop-contract.md`](./references/loop-contract.md) defines loop files, shapes, commands, state fields and stop conditions.
- [`references/detached-runs.md`](./references/detached-runs.md) defines the detached lead, the `detached.cjs` command line, the run files under `<packet>/.detached/`, the end phases and the handover note line.
- [`scripts/loop.cjs`](./scripts/loop.cjs) implements `check`, `next`, `start`, `record`, `status`, `rollback`, `rebind`, `review-prompt` and `review`. `rebind` re-approves an edited contract or a moved packet after operator approval, `rebind --require-review` demands a passing review of the current contract, `rebind --no-review` records an explicit opt-out and the `step_verify_review` workflow step runs the `review-prompt` and `review` pair.
- `/deep:loop` is the command surface for the `loop` mode.

---

## 6. SUCCESS CRITERIA

- The loop is stored beside the goal that owns it and passes `check`.
- No item is recorded as verified unless the runner observed a zero exit from its verify.
- State entries remain bound to the same packet and worktree.
- The final status and any unfinished work are reported accurately.

---

## 7. INTEGRATION POINTS

- Mode key: `loop`.
- Command: `/deep:loop`.
- Runner: `scripts/loop.cjs`.
- Detached CLI: `scripts/detached.cjs` with the driver `scripts/detached-driver.cjs`.
- Required loop reference: `references/loop-contract.md`.
- Detached reference: `references/detached-runs.md`.
