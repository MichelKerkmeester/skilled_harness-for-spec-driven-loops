---
title: "deep-loop: Runner commands, runner items"
description: "Feature catalog for the runner commands category of the deep-loop skill."
version: 1.0.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Next command"
  - "loop.cjs next"
  - "ready loop items"
  - "next work selection"
  - "Start command"
  - "loop.cjs start"
  - "started row"
  - "in flight loop item"
  - "Record command"
  - "loop.cjs record"
  - "record loop result"
  - "verified record"
  - "Status command"
  - "loop.cjs status"
  - "loop progress"
  - "open loop items"
  - "Stop values"
  - "loop stop condition"
  - "no_progress stop"
  - "capped loop"
---

# deep-loop: Runner commands, runner items

[All features](feature-catalog.md) · [Next command](#next-command) · [Start command](#start-command) · [Record command](#record-command) · [Status command](#status-command) · [Stop values](#stop-values)

---

## Next command

Use this to ask the runner what work is ready now. `next` is the dispatch query. It reads the contract and the state log, works out which items are ready and prints one JSON line with the round, the ready list and the stop.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet specs/my-track/001-my-loop`

### How it works

#### Output

- The orchestrator dispatches the ready items and records each one with `record --run`, which runs the item's verify.
- The command prints `round`, `ready`, `stop` and `in_flight`.
- Each ready item carries `id`, `area`, `mutates`, `executor`, `evidence_bar` and `verify`.
- The `area` value is `null` for a non-repeat item, and `mutates` is a boolean.
- `in_flight` repeats the status list, one entry per started unit whose latest started row has no later work row, with `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`.

#### Completion and dependencies

- An item is complete when its latest state row is `verified`.
- A repeat item completes separately for each declared area in the current round.
- The runner picks the first declared area that still has repeat work and applies the `after` dependencies within that area.
- A non-repeat item waits for its dependencies.
- A non-repeat item that remains after a clean completed rotation may run before the next rotation starts.

#### Final verify

- `next` runs no unit verify. Its only execution is the declared final verify once every unit is otherwise finished.
- When `loop.md` carries `final verify: <command>`, a `done` result is not printed until that command passes.
- Once every list or graph item is verified, or a rotation round is clean, `next` runs the command under the same 120-second ceiling as a unit verify and appends one `kind: "final"` row.
- Its `status` is `passed` or `failed`, and its `verify` object holds `cmd`, `exit`, `timed_out`, `output_tail` and `duration_ms`.
- The command then recomputes the stop, so a pass prints `done` and a failure prints `blocked` with `final verify failed`.
- Repeated failures reach the same failure cap and print `no_progress`.
- A final row written before the latest work row no longer holds the gate, and a rollback of a passed final row makes the next call run the command again.
- A loop without the line writes no final row and reaches `done` as before.

#### Single-writer filter

- When any ready item mutates, the ready array contains only the first such item in table order. Otherwise it contains every ready item.
- This filter is what lets read-only work run together while one mutating writer stays active.

#### Stop behavior

- When the stop is not `continue`, the ready array is empty.
- When every unit is finished and the final verify has not passed, the ready array is empty too and the call is spent on the final command.
- The command validates the contract and the state binding before it selects work.

### Limits

- A contract error or a state refusal prints an `ok: false` errors array and exits 1, and the workflow treats it as a blocked run rather than a stop value.
- A state refusal includes a hand-edited superseded line, which is named by its rollback line and target line.
- A usage error exits 2.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements completion tracking, dependency resolution, area order and the single-writer filter. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines how the ready items are dispatched and recorded. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the next output and selection rules. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers area order, dependencies, the first-writer rule, empty ready lists after a stop, the final verify run with its failure cap and the in-flight list. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/single-writer-next.md` | Playbook | Checks that two ready writers produce one ready item. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/final-verify-gate.md` | Playbook | Scenario that names this feature |

### Related

- [Check command](features--runner-contract-and-recovery.md#check-command)
- [Record command](#record-command)

---

## Start command

Use this right before an assistant begins work on an item that `next` returned. `start` is the dispatch marker. The orchestrator calls it once for each item, so a crash or an interrupted dispatch leaves a `kind: "started"` row instead of an untouched unit.

**Example:**

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs start --packet specs/my-track/001-my-loop --item apply-note --owner local-agent
```

### How it works

#### When to run it

- Run `start` immediately before dispatching an item that `next` returned.
- Add `--area <name>` for a rotation repeat item.
- `--owner` names the executor and `--lease-ms` sets an advisory lease, defaulting to 600000.

#### What it writes

- The row carries no work status and moves neither progress nor the stop.
- The command appends one row with `started_at`, `packet_path`, `worktree`, `kind` set to `started`, `item`, `area`, `owner`, `lease_ms`, `takes_over` and `contract`.
- `owner` is null when `--owner` is absent.
- `takes_over` names the line of an earlier start of the same unit that has no work row after it, or null when the start is fresh, so a second start replaces the open one instead of leaving two.
- An item on the `isolate:` line also carries `workspace` with `path` and `live_fingerprint`.
- For it the command removes any earlier copy still on disk for the unit.
- It copies the live tree's tracked and untracked files into a throwaway directory under the system temp directory, leaving out the packet's `loop-state.jsonl` and `.loop-pinned/`.
- It records the copied tree as `live_fingerprint`.
- The copy is made only after every refusal passes, so a refused start writes no row and leaves no directory behind.
- `path` in the printed row is where the executor works instead of the live tree.
- The command prints the row it wrote, and the state log stays append-only.

#### In flight reporting

- `status` and `next` report every started unit that has no later work row as `in_flight`.
- Each entry carries `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`.
- The lease is advisory. An expired lease is reported so a resume can take over, and it never blocks the record that closes the unit.
- A `record` after the start clears the entry because its work row is later than the start.
- The resume step reports each entry as started, not recorded.

#### Exit codes

- A successful start exits 0 and appends exactly one row.
- A refusal exits 1 with an `ok: false` errors array and leaves the state file unchanged.
- A usage error exits 2: a missing `--packet` or `--item` value, an unknown flag, or a `--lease-ms` that is not a positive integer.

### Limits

- The command accepts only a unit `record` would accept. The item must exist, a repeat item needs one of its declared areas, a non-repeat item refuses `--area`, and the unit must be ready now or have a latest row that is `failed` or `repaired`.
- A mutating item is refused while another ready mutating item is the open writer.
- Every start is refused at a `done`, `capped` or `no_progress` stop.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements the start guards, the started row and the in-flight reader. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the started row, its fields and the in-flight list. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Calls `start` in the dispatch step and reads `in_flight` on resume. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers the started row, its refusals, a takeover start and the in-flight list before and after a record. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md` | Playbook | Checks that a started unit is reported as started, not recorded, on resume. |

### Related

- [Next command](#next-command)
- [Record command](#record-command)
- [Status command](#status-command)

---

## Record command

Use this to close a dispatched item. `record` is the only command that appends work rows to `loop-state.jsonl`. With `--run` it executes the item's declared verify and stores the result in the row.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/my-track/001-my-loop --item inspect --run`

### How it works

#### Flags

- The command takes `--packet`, `--item` and one of `--run`, `--status failed` or `--status repaired`.
- It accepts `--area` for a repeat item, `--p0`, `--p1` and `--fixed` for finding counts, `--old-cmd`, `--reason` and `--new-cmd` for a repair and `--note` for an operator note.
- `--verify-cmd` and `--exit` belong to a `--status failed` or `--status repaired` record.
- With `--run`, the runner executes the item's verify itself.

#### Baseline

- Before `next` offers the first ready mutating item, it runs that item's verify and appends a baseline row.
- If `record --run` finds no baseline row, it captures one before running the completion verify.
- The baseline row has `kind: "baseline"`, `status: "baseline"` and a `verify` object with `cmd`, `exit`, `timed_out` and `output_tail`.
- A baseline row for an item on the `trials:` line also holds `verify.trials` with the n runs it took, and those pass counts are what a later record is compared against.
- A failed or timed-out baseline permits a later verify run to record `verified`.
- A trials item is decided by its pass counts instead, so the refusal for a passed baseline never applies to it.
- A packet can opt an item out with `baseline: skip <id> because <reason>` in `loop.md`. The item id must exist and the reason must be non-empty. A skipped item has no baseline row.

#### Verify runs

- With `--run` it decides `verified` or `failed` from the exit it observed, or from the pass counts it observed when the item is on the `trials:` line, and stores the result in the row.
- `record --run` runs the declared verify, or the latest repaired row's `repair.new_cmd`, in the project root, or in the item's throwaway copy when the item is on the `isolate:` line, under a 120-second timeout per run.
- That repaired command must match the item's declared `verify`.
- Exit zero writes `verified` for an item that runs once.
- A nonzero exit, timeout or signal kill writes `failed` with the observed exit, `timed_out` and an `output_tail` of at most 2000 characters.
- An item on the `trials:` line runs the verify n times instead and is `verified` only when the Wilson lower bound of its passes is strictly above the Wilson upper bound of the baseline's passes at z 1.96, so one lucky run cannot record a pass and one unlucky run cannot lose one. A timed-out run counts as a failure.
- `LOOP_VERIFY_TIMEOUT_MS` can lower the 120-second timeout for a test run, or raise it up to 30 minutes for a verify that runs a whole suite.
- The time a verify waits for the `heavy-run` slot counts toward the timeout.
- The command exits 0 when it appends a row, so a failed verify is recorded output rather than a command failure. Read the row's `status` for the outcome.
- It supplies the timestamp and round, and it stamps the run's duration, producer, verify source and tree fingerprint. Then it prints the row it wrote.

#### Failure signatures

- A failed run row also stores `verify.failure_signature`, a 16-character SHA-256 prefix of the whole normalized output tail.
- Lowercasing, replacing hex and integer runs and collapsing whitespace makes a repeat failure with only changed addresses or counts hash the same, while a timeout is hashed apart from a plain failure.
- `status` reports two consecutive failures with the same signature in `stalls`. The signature refuses nothing and changes no stop.
- A failed row recorded without a tail gets no signature.

#### Stopping a verify

- The verify runs in its own process group.
- A timeout stops that whole group: it sends TERM, waits up to 15 seconds and then sends KILL.
- When the loop itself is stopped or killed, a watcher in the group notices within about a second and stops the group the same way.
- A process that the verify moved to its own group or session has to be stopped by the verify itself.
- On Windows there is no watcher, so only a timeout stops the verify there.

#### Run provenance

- `record --run` times the verify and stores `verify.duration_ms`, which a trials row totals across its runs.
- Every work row carries `producer` with the item's `executor` cell and `model` null, because the runner knows the declared executor but not the model a caller used.
- `verify.source` records where the command came from: `from` is `loop.md` for a declared verify and `repair` for a repaired one, and `approved_line` is the line of the latest rebind row, or null before the first pin.
- A run row also carries `tree` with the git `head` and `scope_sha256`.
- When `loop.md` has a `scope: <id> <path>, <path>` line for the item, the digest covers the sorted tracked and untracked files under those paths, including a file the verify created.
- An item without a scope line stores the current `head` and `scope_sha256: null`.
- `status` reports `stale` when the current scope content no longer matches the digest. Staleness is advisory and changes no stop.
- The fingerprint is taken after the verify, so it describes the content the observed result covered.
- A `--status failed` or `--status repaired` row carries no `tree` and no `duration_ms`, because no command ran.

#### Isolated workspaces

- An item on the `isolate:` line carries `workspace` on the run row.
- A pass applies the copy's binary diff to the live tree once `git apply --check` accepts it, stores `applied: true` and removes the copy.
- A failed verify leaves the live tree untouched, stores `applied: false` and removes the copy after the row is written.

#### Row shape

- Work rows carry `ts`, `packet_path`, `worktree`, `round`, `item`, `area`, `status`, `verify`, `producer`, `findings`, `repair`, `note` and `contract`.
- A run's `verify` object holds `cmd`, `exit`, `timed_out`, `output_tail`, `duration_ms` and `source`, plus `failure_signature` on a failed run.
- A trials row also holds `trials` with `runs`, `passes` and `exits`, and keeps `exit` as the last run's exit so a reader that knows only `exit` still parses the row.
- A pinned row holds `scorer` set to `pinned`, which is absent in live mode and distinct from `source.from`. `producer` holds `executor` and `model`.
- A run row also carries `tree`, which holds `head` and `scope_sha256`, and an isolated run row carries `workspace` with `path`, `live_fingerprint`, `diff_sha256`, `files` and `applied`.
- The `contract` object carries `goal_sha256`, `loop_sha256` and, when `protected` files are listed, a `protected_sha256` map keyed by path.
- Baseline rows also carry `kind: "baseline"` and `status: "baseline"`. A normal work row has no `kind` field.
- The state file must end with a newline before the append, so the command adds one when a hand-edited file lacks it.

#### Failure caps and stops

- `failure cap: <n>` in `loop.md` sets the number of failed rows one unit may accumulate. It defaults to 3 and must be a positive integer.
- The runner counts `failed` rows per item, or per item and area for a repeat unit. `repaired` rows do not count.
- At the cap, `status` returns `stop: "no_progress"` before the `blocked` check.

### Limits

#### Verify and flag refusals

- Integer flags must be integers and finding counts cannot be negative.
- With `--run`, a different `--verify-cmd` is refused.
- If the baseline has `verify.exit` 0 and `verify.timed_out` is false, a later verified record is refused with `verified is refused because the baseline already passed for <item>`.
- An isolated item with no open `started` row, or whose copy no longer exists, is refused with `isolated item <id> has no open workspace; run start first`, so its verify never runs in the live tree in the copy's place.
- A live tree that changed since `start`, or a diff the live tree will not take, refuses the pass and keeps the copy, printing its path for inspection.
- `--status verified` is refused with `verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item <id> --run`. A caller-supplied `--exit` cannot create a verified row. A verified row for a rotation repeat item also requires `--p0`, `--p1` and `--fixed`.
- `--status repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. The new command must be non-empty, cannot be recognized as always true and must match the item's declared `verify`. The refusal for an always-true repair is `repaired verify command "<command>" is always true and could not fail`. A mismatch is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`.
- The check and repair paths also reject an empty verify. `check` returns `loop.md item "<id>" has an empty verify value ""`, and a repaired record returns `repaired verify command must not be empty`. An always-true declared verify is refused with `loop.md item "<id>" has an always-true verify command "<command>"`. The detector recognizes forms such as `true`, `:`, `exit 0`, `echo done` and `false || true`.
- If a repair row stored after the latest `rebind` has a `repair.new_cmd` that differs from `loop.md`, stateful runner commands refuse with the mismatch message above until the verify cell is edited and `rebind` pins the change.

#### Stop refusals

- Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row. At the cap the refusal is a message such as `record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)`.
- A `blocked` stop still accepts a record for the failed or repaired unit while it remains below the failure cap.
- A new record is otherwise accepted only for a unit the runner offers now, and a mutating unit is refused while another ready mutating unit is still open.

#### State and workflow refusals

- A refusal exits 1 and prints an `ok: false` errors array, and it leaves the state file unchanged. A usage error exits 2.
- The command also refuses a symlinked or non-regular state file, invalid JSON, a row bound to another packet or worktree and a changed contract.
- The workflow reports a refusal as Contract refused, and reports Item failed only when a row exists with status `failed`. It stops as `BLOCKED` on a refusal and does not call `next` again, because the refused row left the item unfinished.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements the run, the record guards, the state row shape and append behavior. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the run behavior, the record flags, the status rules and the state fields. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines the record --run command and the recovery path after a failed row. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers baseline capture and refusal, verify swaps, empty and always-true commands, failure-cap stops, observed exits, run provenance and scope staleness, failure signatures, stopping a verify after a timeout or a killed loop, writer guards and unchanged state after refusals. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Playbook | Checks the verified guard and the unchanged state after a refusal. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/stopped-verify-leaves-nothing.md` | Playbook | Checks that a timeout and a killed loop both stop what the verify started. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/stale-scoped-item.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/repeat-failure-stall.md` | Playbook | Scenario that names this feature |

### Related

- [Next command](#next-command)
- [Verified record guard](features--safety-guards.md#verified-record-guard)

---

## Status command

Use this to read where a loop stands. `status` is the read side of the runner. It computes the loop state from the contract and the recorded rows, then prints one JSON line with the stop, its reason and the progress behind it.

**Example:** `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/my-track/001-my-loop`

### How it works

#### Reported fields

- The output carries `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop`, `reason`, `stalls`, `in_flight` and `stale`.
- `open_items` lists each unfinished unit as an `id` and an `area`.
- For a rotation, `findings` holds the last completed round's P0, P1 and fixed counts and reads `null` before any round completes.
- For a list or graph, `findings` sums the counts on the latest row of every item, so a review verdict shows up in status.
- Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. A row that carries no counts reads as zero.
- For a rotation, `round` is the completed round count plus one. For a list or graph, `round` is 1.
- Progress counts a non-repeat item once and a repeated item once per area.
- `stalls` lists each unit whose last two failed rows share a `verify.failure_signature`, as `item`, `area` and `failure_signature`. The list is advisory and changes no stop.
- `in_flight` lists each unit whose latest started row has no later work row, with `owner`, `started_at`, `lease_ms` and `lease_expired`.
- `stale` lists each verified item whose scoped files no longer match the `tree.scope_sha256` its row recorded, as the `item` and the `line` of that verified row.
- An older log reports `stalls`, `in_flight` and `stale` as empty lists, so its stop and progress read exactly as before.

#### Stop selection

- The runner reads `failure cap: <n>` from `loop.md`, defaulting to 3.
- It counts `failed` rows for each list or graph item and for each rotation item and area. `baseline` and `rebind` rows do not count, and `repaired` rows do not add a failure.
- When the count reaches the cap, `stop` is `no_progress` and `reason` names the unit and count, such as `inspect failed 3 times, reaching the failure cap of 3`.
- The cap check runs first, before the `blocked` and completion checks.
- If no unit reached the cap, `blocked` wins when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`.
- `done` follows when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
- Rotation `no_progress` follows when the last completed rotation fixed nothing and P0 or P1 findings remain.
- `capped` follows when unresolved findings remain and completed rotations reach the goal's rotation cap.
- `continue` covers every other case.

#### Final-verify gate

- A `done` branch is not final when `loop.md` carries `final verify: <command>`.
- With no non-superseded final row after the latest work row, the stop becomes `continue` with `the final verify has not passed`.
- When that final row failed, it becomes `blocked` with `final verify failed`.
- When the non-superseded failed final rows reach the cap, it becomes `no_progress` with `the final verify failed <n> times, reaching the failure cap of <cap>`.
- A passed final row leaves `done` unchanged.
- The gate applies only where a `done` branch fires today: a list or graph loop with every item verified, and a rotation loop whose last completed round is clean.

#### Close behavior

- The workflow calls it once at the close and reports the printed values.
- At the close, the workflow reports `stop`, `reason`, `open_items` and `findings` exactly as printed. It never derives or rounds them.
- A `no_progress` or `capped` stop with open P0 or P1 findings takes the no-progress exit from the goal row and reports the findings as follow-ups instead of reporting the loop as finished.
- A `blocked` stop whose reason is `final verify failed` is reported with the whole-loop reason and the repair path, because the whole-loop command is the only open gate.

### Limits

- Every record is refused after a `no_progress` stop, including when the failure cap caused that stop. That refusal reads `record is refused while the loop stop is no_progress (<reason>)`.
- A contract failure, an invalid state row or a state binding mismatch prints an `ok: false` errors array and exits 1.
- A hand-edited superseded line is refused in the same way, naming the rollback line and the line it supersedes, because the recorded `supersedes_sha256` no longer matches.
- The workflow reports a blocked loop with the runner refusal and does not invent a stop value.
- A usage error exits 2.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements progress counting, findings rollup and the stop order. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the status fields and the stop order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines the close status call and the reporting rule. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers every stop value, the default and configured failure caps, per-area counting, record refusal at the cap, round math, open items and finding rollups. Also covers the final-verify gate and the stalls, in-flight and stale lists. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Playbook | Checks the done and no_progress stops for completed rotations. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/stale-scoped-item.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/repeat-failure-stall.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/final-verify-gate.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/rollback-superseded-line.md` | Playbook | Scenario that names this feature |

### Related

- [Stop values](#stop-values)
- [Record command](#record-command)

---

## Stop values

The runner returns one stop value from `next` and `status`. Only `continue` allows another dispatch. The other four values close the loop, and the close reports the printed stop, reason, open items and findings.

### How it works

#### Stop order

- The runner checks a per-unit failure cap first. `loop.md` may set `failure cap: <n>`, which must be a positive integer and defaults to 3.
- The cap counts `failed` rows only. A `baseline` row, a `rebind` row or a `repaired` row does not increase the count.
- Rotation repeat units are counted separately for each item and area. Reaching the cap sets `no_progress` and names the unit and count in `reason`.
- The `no_progress` value therefore covers both a failure-cap stop and the existing rotation no-progress stop. Its `reason` distinguishes them.
- The failure-cap check precedes `blocked`, so a unit at the cap cannot be recorded again even when its latest row is `failed`.

If no unit has reached its failure cap, the runner evaluates the other stop conditions in this order.

1. `capped` for a list or graph when an item that is not verified has as many work rows as the round cap.
2. `blocked` when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`.
3. `done` when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
4. `no_progress` for a completed rotation that fixed nothing while P0 or P1 findings remain.
5. `capped` when unresolved findings remain and completed rotations reach the goal's rotation cap.
6. `continue` in every other case.

- A clean completed rotation outranks the rotation cap because `done` is checked first.
- A rotation with a goal cap of zero reports `capped` before any round runs.
- A list or graph counts the cap as attempts per item, so an item that verifies on its last allowed attempt still lets the loop end `done`, and only an item left unverified at the cap stops it.
- A list or graph with a cap of zero also reports `capped` before any record.
- When the failure cap and the round cap are both reached, the failure cap is checked first and the stop stays `no_progress`.

#### Final-verify gate

- A declared `final verify: <command>` gates every `done` branch.
- The runner applies that gate only where `done` fires today: a list or graph loop with every item verified, and a rotation loop whose last completed round is clean.
- With no non-superseded final row after the latest work row, the stop becomes `continue` with `the final verify has not passed`.
- When the latest such final row failed, it becomes `blocked` with `final verify failed`.
- When the non-superseded failed final rows reach the failure cap, it becomes `no_progress` with `the final verify failed <n> times, reaching the failure cap of <cap>`.
- A passed final row leaves `done` in place, and a rollback of a passed final row returns the loop to `continue` so the next `next` reruns the command.

#### Stalls

- A unit that fails twice with the same `verify.failure_signature` appears in `stalls`, but that list changes no stop.
- Only a cap may end a unit, so a repeat failure stays `blocked` until it reaches the failure cap or, in a list or graph, the round cap.

#### Reasons and ready work

- Each stop carries a reason. A failure-cap reason has the form `<item> failed <count> times, reaching the failure cap of <cap>`.
- The blocked reason names the failed item.
- The rotation-done reason states that the last completed round has no open findings.
- The list and graph done reason states that every item is verified.
- A rotation no-progress reason states that the last completed round left findings and fixed none.
- The rotation-capped reason states that the completed round count reached the cap.
- A list or graph capped reason has the form `<item> used <count> attempts without verifying, reaching the round cap of <cap>`.
- The continue reason states that work remains.
- The final-verify reasons state that the command has not passed, that it failed, or that its failed rows reached the cap.
- When the stop is not `continue`, `next` returns an empty ready array. The orchestrator does not dispatch after any close value.

#### Records at a stop

- The stop also decides whether a write lands. Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row.
- A failure-cap refusal reads `record is refused while the loop stop is no_progress (<item> failed <count> times, reaching the failure cap of <cap>)`.
- A `blocked` stop still accepts records below the failure cap, because the unit whose latest row is `failed` or `repaired` has to stay recordable for the loop to recover.
- The cap and rotation no-progress exit therefore hold at the write, not only at dispatch.
- A final row is written by `next`, not by `record`, and a failed final row is not a unit failure.
- A `blocked` stop whose reason is `final verify failed` is not a stop-based record refusal, and a unit record still answers to the readiness and cap checks.
- A `rollback` is accepted at every stop, including `done`, because it changes how the log reads and never the worktree.

#### Writes at a stop

- `status` prints a `writes` object only when the stop is not `continue`. It holds `completed` and `uncertain`, and every entry names `item` and `area`, with `area` `null` for a non-repeat item. A read-only item never appears in either list.
- `completed` lists a mutating unit whose latest row is `verified` or `failed`, and one whose latest row is a `rollback` row, because a rollback withdraws a verdict and leaves the files where they are.
- `uncertain` lists a mutating unit the stop may have left half done: one under `in_flight`, whose latest started row has no later work row, and one with a `baseline` row and no work row of its own, which keeps a log written before started rows conservative.
- An uncertain entry whose open started row carries `workspace.path` also carries `workspace_path`, that throwaway copy, because an isolated unit's writes sit there rather than in the live tree.
- A unit whose latest row is `repaired` names neither list, because that row records a fixed command rather than a write.

Each stop reports as follows.

- `continue`: no `writes` key at all, because the loop is still running.
- `done`: every unit a verified row closed is `completed`, and a rotation leaves a unit with an open started row under `uncertain` until a work row closes it.
- `blocked`: the unit whose `failed` row caused the block is `completed`, since its writes stay in the tree, and a unit still open is `uncertain`. That pair is what a resume reads to decide what to inspect.
- `no_progress`: a unit at the failure cap is `completed` through its latest `failed` row, and any unit still open is `uncertain`.
- `capped`: every unit a row closed is `completed`, and any unit still open is `uncertain`.

#### Close reporting

- At the close, the workflow reports the values `status` printed and never derives or rounds them.
- When the stop is `no_progress` or `capped` and the findings show open P0 or P1, the workflow carries out the no-progress exit the goal row declares and reports the open findings as follow-ups instead of reporting the loop as finished.
- A `blocked` stop prints the refusal and the repair path.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Code | Implements the failure-cap count, stop order, reasons and the empty ready rule. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Document | Documents the five stop values and their order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Defines the close report and the no-progress exit rule. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Test | Covers default and configured failure caps, list, graph and rotation stops, the final-verify gate and its cap, the empty ready list after a stop and record refusals at terminal stops. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Playbook | Checks the done and no_progress stops for completed rotations. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/failure-cap-no-progress.md` | Playbook | Scenario that names this feature |

### Related

- [Status command](#status-command)
- [Goal Loop decision](features--commands-contract-and-routing.md#goal-loop-decision)
