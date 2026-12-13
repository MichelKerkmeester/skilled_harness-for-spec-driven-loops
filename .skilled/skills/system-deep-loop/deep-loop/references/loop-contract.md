---
title: "Loop Contract"
description: "Declares a loop shape and the packet files that define and record its work."
trigger_phrases:
  - "dynamic loop contract"
  - "loop.md format"
  - "Loop decision row"
  - "loop state JSONL"
importance_tier: important
contextType: reference
version: 1.0.4.0
---

# Loop Contract

The loop contract has three parts in the packet that owns the loop.

## 1. OVERVIEW

The contract is the `goal.md` Loop row, the `loop.md` table and the `loop-state.jsonl` log that declare and record a loop's work. `loop.cjs` enforces it, so a packet that breaks a rule is refused before any work runs. The runner also binds every row it writes to one packet and one checkout.

---

## 2. THE LOOP DECISION IN GOAL.MD

A row in the Decisions table that contains `Loop:` followed by `list`, `rotation` or `graph` declares the loop shape. The same row gives a cap and a no-progress exit. The cap is a number in digits or words such as `three` or `twenty-one`, immediately before `rounds`, `rotations`, `cycles`, `passes`, `generations`, `re-runs` or `re-reviews` (optionally preceded by `review`), with an optional bound phrase such as `at most` or `up to` before it, or the form `round 3 is the last`, anywhere in the row. Write the cap after a `Cap:` or `Round cap:` key, as in `Round cap: at most 3 rotations`: the first key's count is the cap whatever else the row says, and a first key with no readable count refuses the row, even when a later key has one. Without a key, the first count in `rounds`, `rotations`, `cycles` or `generations` is the cap. A count in `passes`, `re-runs` or `re-reviews` is the cap only when the row names no round-type unit at all outside `Loop: <shape>`, because a pass count often sizes one round. A row that names a round-type unit but no round-type count the grammar reads, such as `1’000 rounds`, `2 full rounds` or `two (2) rounds`, is refused, and so is a row where such a count comes before a readable one. A round-type unit used to size one round, after `per`, `each`, `every`, `a`, `the`, `last`, `first` or a slash, is not a count.

For example, `Loop: rotation. Cap: at most 3 rotations. No-progress exit: stop after one full rotation with no fix and report open findings as follow-ups.` declares a rotation loop with a cap of three.

---

## 3. THE LOOP.MD TABLE

Place one markdown table beside `goal.md`. It has these six columns in this exact order: `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify`.

Open `loop.md` with a frontmatter block before the table, as every packet doc does. Strict spec validation fails a packet whose markdown file has none. The runner reads any line that contains `|` as table text and any line that starts with `repeat` as a repeat line, so keep `|` out of every frontmatter value and start no frontmatter line with `repeat`.

```markdown
---
title: "Loop: <what the loop finishes>"
description: "Items, dependencies and verify commands for this packet's loop."
trigger_phrases:
  - "<two to six words naming the loop>"
importance_tier: "normal"
contextType: "general"
---
```

Each `id` is unique kebab-case and matches `^[a-z0-9][a-z0-9-]*$`. Leave `after` empty or give a comma-separated list of ids in the same table. Those dependencies must not form a cycle. List only an item's direct dependencies, the ones the request names. An edge that another dependency already implies changes nothing in the order, but it makes the table differ from the graph that was asked for. `mutates` is `yes` or `no`. The `executor`, `evidence bar` and `verify` cells must contain text.

The `verify` cell is one shell command that `record --run` executes exactly as written from the project root. It must exit nonzero when the evidence bar is unmet. A test suite that passes whether or not the row's work was done is not a verify for that row, and a verify that passes on the untouched seed proves nothing about the item. Write the evidence bar as the yes or no question the row answers, and the verify as the command that answers it. An item done by hand gets a verify that checks what the operator left behind, such as `rg -n 'approved' decision-record.md`. Write a pipe inside a cell as `\|`.

An optional single line can name the items that repeat for each area and list the areas in order. Every item id on that line must exist, each item id and each area name must appear once, and the area list must contain at least one non-empty area. The runner counts a duplicated id or area as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran.

The table must agree with the Loop decision. A `rotation` shape requires a `repeat:` line, and a `list` or `graph` shape must not have one. Any shape may use `after` edges.

### Optional integrity lines

These standalone lines are read from `loop.md` in addition to the six table columns. The integrity checks use the item's `id`, `mutates` and `verify` cells. A repeated unit is identified by its item `id` and `area`.

| Line | Rule |
| --- | --- |
| `protected: <path>, <path>` | Lists files relative to the project root. Each path must be unique and resolve to a readable file. The runner adds a SHA-256 digest for each path to `contract.protected_sha256`. |
| `baseline: skip <id> because <reason>` | Opts the named item out of the untouched-state baseline. The item id must exist and appear once, and the reason must be non-empty. The runner checks the form, id and presence of a reason, but does not judge the reason's justification. |
| `failure cap: <n>` | Sets the maximum number of `failed` rows for one item, or one item and area when it repeats. It must be a positive integer. The default is `3`. `repaired` and `baseline` rows do not count. |

`check` refuses a blank `verify` cell and commands the runner can determine always succeed. The detector covers `true`, `:`, `exit 0`, `echo done`, `true; true` and `false || true`, among other simple commands and command sequences. A repaired row is recorded with `record --status repaired --old-cmd <command> --reason <text> --new-cmd <command>`. Its `new_cmd` must match the declared `verify` after trimming. To change the verify, edit the cell in `loop.md` and run `rebind` so the change is approved with the contract.

### Integrity refusal messages

`check` prints validation refusals in its JSON `errors` array. `record`, `next` and `status` print runtime refusals in the same JSON shape. The following strings are emitted by `loop.cjs`; placeholders in angle brackets are replaced with the relevant path, command or unit values.

| Condition | Refusal |
| --- | --- |
| More than one protected line | `loop.md may contain only one protected line` |
| A protected line contains a pipe | `loop.md protected line must not contain a pipe` |
| A protected path is empty | `loop.md protected line must not contain an empty path` |
| A protected path is absolute | `protected path "<path>" must be relative to the project root` |
| A protected path is repeated | `loop.md protected line lists path "<path>" more than once` |
| A protected file is missing or unreadable | `protected file "<path>" is missing or unreadable` |
| A protected path is a directory | `protected path "<path>" is not a file` |
| A protected file cannot be read | `protected file "<path>" is unreadable` |
| A protected file changes after approval | `protected file "<path>" changed since the loop was approved; run rebind to re-approve` |
| The verify cell is blank | `loop.md item "<id>" has an empty verify value ""` |
| The verify cell always succeeds | `loop.md item "<id>" has an always-true verify command "<command>"` |
| A repaired row omits a required repair flag | `repaired status requires --old-cmd, --reason and --new-cmd` |
| A repaired verify is empty | `repaired verify command must not be empty` |
| A repaired verify always succeeds | `repaired verify command "<command>" is always true and could not fail` |
| A repaired verify differs from the declared one | `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind` |
| A baseline skip has the wrong form or no reason | `loop.md baseline skip must use "baseline: skip <id> because <reason>" with a non-empty reason` |
| A baseline skip names an unknown item | `loop.md baseline skip names unknown item id "<id>"` |
| A baseline skip has an empty reason | `loop.md baseline skip for "<id>" must include a non-empty reason` |
| A baseline skip repeats an item id | `loop.md baseline skip names item id "<id>" more than once` |
| More than one failure cap line is present | `loop.md may contain only one failure cap line` |
| The failure cap is not a positive integer | `loop.md failure cap must be a positive integer` |
| A successful verify already passed at baseline | `verified is refused because the baseline already passed for <unit>` |
| A record is attempted after a unit reaches its failure cap | `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)` |

The failure-cap reason also appears in the `reason` field printed by `status`, without the `record is refused while the loop stop is no_progress (...)` wrapper. A changed protected file is refused by `next`, `record` and `status` until `rebind` records the newly approved digest.

### List example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect-input | | local agent | no | input summary is present | test -s summary.md |
| review-output | | local agent | no | output has a source for each claim | node check-output.cjs |
```

### Rotation example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | each file has a recorded finding | node inspect.cjs |
| repair | inspect | local agent | yes | no P0 or P1 finding remains in the area | node inspect.cjs --fail-on p0,p1 |

repeat: inspect, repair over source files, test files
```

### Graph example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| define-contract | | local agent | no | contract fields are listed | node check-contract.cjs |
| implement-check | define-contract | local agent | yes | checker emits a result | node --test |
| review-result | define-contract, implement-check | local agent | no | result matches the contract | node review-result.cjs |
```

---

## 4. THE LOOP-STATE.JSONL LOG

Place `loop-state.jsonl` beside `goal.md`. The file is append-only and only `loop.cjs record`, `loop.cjs rebind` and `loop.cjs review` write it. Each line is one JSON object with these fields:

| Field | Value |
| --- | --- |
| `ts` | Timestamp |
| `packet_path` | Repository-relative packet path |
| `worktree` | Absolute repository top level |
| `kind` | `"rebind"` on a rebind row, `"baseline"` on a baseline row or `"verify_review"` on a review row, absent on a work row |
| `round` | Round number |
| `item` | Loop item id |
| `area` | Area name or `null` |
| `status` | `verified`, `failed` or `repaired` on a work row, or `baseline` on a baseline row |
| `verify` | An object with `cmd` and `exit`. A `record --run` or baseline row also carries `timed_out` and `output_tail`, the last 2000 characters of the command's output |
| `findings` | An object with `p0`, `p1` and `fixed` when a count flag was passed, or `null` when none was. A verified rotation repeat-item record always carries the object |
| `repair` | An object with `old_cmd`, `reason` and `new_cmd`, or `null` |
| `note` | Note text or `null` |
| `contract` | An object with `goal_sha256` and `loop_sha256`, plus `protected_sha256` keyed by path when `protected:` is present. A review row never carries it |
| `reviewer` | A `verify_review` row only: an object with `executor` and `model`. `model` is `null` when `--model` was not given |
| `reviewed` | A `verify_review` row only: the `goal_sha256`, `loop_sha256` and `protected_sha256` digests the reviewer checked |
| `items` | A `verify_review` row only: one object per mutating item with `id`, `independent`, `covers`, `fails_on_wrong` and `flaw`. An unanswered question is `null`, and `flaw` is `null` when the reviewer gave none |
| `verdict` | A `verify_review` row only: `pass`, `fail` or `unavailable` |
| `output_sha256` | A `verify_review` row only: the SHA-256 of the reviewer's answer file, or `null` when the verdict is `unavailable` |
| `output_tail` | A `verify_review` row only: the last 2000 characters of the reviewer's answer, as a verify's `output_tail` is, or `null` when the verdict is `unavailable` |
| `reason` | A `verify_review` row with `verdict: "unavailable"` only: the text given to `--reason` |
| `loop_shape_sha256` | A `rebind` row only: the SHA-256 of the `check` result with every item's `verify` removed |
| `review_opt_out` | A `rebind` row only: `true` when `--no-review` recorded an explicit opt-out, absent otherwise |

### Row kinds

A row's `kind` decides whether it is work. Only a row with no `kind` counts as a work row, so a bookkeeping row never moves progress, readiness, findings or the failure count.

| Row | What it records | Work row | Carries `contract` |
| --- | --- | --- | --- |
| Work row, no `kind` | One item's recorded result | Yes | Yes |
| `"baseline"` | The verify result on the untouched state | No | Yes |
| `"rebind"` | An approved contract and binding | No | Yes |
| `"verify_review"` | One review of the mutating verifies: `ts`, `packet_path`, `worktree`, `reviewer`, `reviewed`, `items`, `verdict`, `output_sha256` and `output_tail` | No | Never |

A review row stores its digests under `reviewed`, never `contract`, because the runner reads the last row that carries `contract` as the approved contract. A review row with `contract` would approve an edit nobody pinned.

### What the counts mean

`p0` and `p1` are the open findings an item reports at the level it names. `fixed` counts distinct findings a run demonstrably resolved, and each finding counts once. A score, a rubric point, a work unit, a file touched and a test added are not findings, so none of them can be counted as fixed. When a later record resolves a finding an earlier record did not, count it in the record that resolved it. A row with no counts reads as zero everywhere the counts are summed.

---

## 5. RUNNING THE LOOP

All runner commands validate `goal.md` and `loop.md` first. An invalid contract prints its errors and exits `1`. A usage error exits `2`.

### Get the next work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet <dir>`. It prints one JSON line with `round`, `ready` and `stop`. Each ready item has `id`, `area`, `mutates`, `executor`, `evidence_bar` and `verify`. `area` is `null` for a non-repeat item, and `mutates` is a boolean. Before it offers a ready mutating unit, `next` runs that unit's declared `verify` against the untouched state and appends a baseline row with `kind: "baseline"` and `status: "baseline"`.

An item is complete when its latest row is `verified`. Repeat items complete separately for each area in the current round. The runner picks the first declared area that still has repeat work, then applies the `after` dependencies within that area. Non-repeat items wait for their dependencies. If any ready item mutates, `ready` contains only the first such item in table order. Otherwise it contains every ready item. When `stop` is not `continue`, `ready` is empty.

### Record work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet <dir> --item <id> --run [--area <name>] [--p0 <n> --p1 <n> --fixed <n>] [--note <text>]` from the project root. The runner executes the item's declared `verify` in the project root under a 120-second timeout, and appends one JSON line holding the exit code it observed plus `timed_out` and `output_tail`. Exit zero appends a `verified` row. Any other exit appends a `failed` row. A timeout appends a `failed` row with `exit` set to `null` and `timed_out` set to `true`, and a command killed by a signal appends a `failed` row with `exit` set to `null`. The command exits `0` whenever it appended a row, so read the printed row's `status` for the outcome. A refusal exits `1` and a usage error exits `2`. If `record --run` has to capture a missing baseline, it appends that baseline row before running the recorded verify, even when it later refuses a successful result.

The project root is the Git top level of the packet. Outside a Git repository it is the directory `record` is invoked from. `LOOP_VERIFY_TIMEOUT_MS` lowers the 120-second ceiling for a test run and cannot raise it. A timeout stops the command the runner started, so a verify that launches a background process has to stop it itself.

Every record is refused at a `done`, `capped` or `no_progress` stop, which keeps a cap and a no-progress exit in force at the write. Every record is also refused for a unit that is not ready, so an item waits for its `after` items to be verified. A `blocked` stop still accepts records, because that is how the loop is recovered. The unit whose latest row is `failed` or `repaired` remains recordable, which is the way back out of `blocked`. A mutating unit is refused while another ready mutating unit is still open, so a second writer cannot be closed before the first. The log has no dispatch row, so a dispatched writer shows up as a ready unit with no row. That readiness is what the writer guard reads.

Every record and rebind row carries `contract`, the sha256 of `goal.md` and `loop.md` plus one `protected_sha256` entry per protected file. A changed protected file prints `protected file "<path>" changed since the loop was approved; run rebind to re-approve`, just as an edited goal or loop file requires `rebind`.

`verified` is recorded only by `--run`. A `record --status verified --verify-cmd <command> --exit 0` call is refused with a message that names `--run`, because a caller-supplied exit code cannot establish that the work is done. A supplied `--exit` is never read, and `--status verified` alongside `--run` changes nothing, so a run record rests only on the run. `--status failed` and `--status repaired` keep their flags. `repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. Its `new_cmd` must match the declared `verify`. A different command is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. After the verify cell is approved with `rebind`, `record --run` runs that declared command. A verified repeat-item rotation record requires `--p0`, `--p1` and `--fixed`. A repeat item requires an area from the declared list, and a non-repeat item does not accept one.

For a mutating unit, `record --run` captures a baseline first if no baseline row exists. A baseline with `verify.exit` equal to `0` and `verify.timed_out` not set to `true` refuses a later `verified` row with `verified is refused because the baseline already passed for <unit>`. Use `baseline: skip <id> because <reason>` only when that item's verify cannot meaningfully run on the untouched state. A skipped item has no baseline row.

The runner binds every row to its checkout. `packet_path` is relative to the Git top level and `worktree` is that absolute top level. If Git cannot provide a top level, both values use the real packet directory, with symlinks resolved. A symlinked `loop-state.jsonl` is refused.

### Check loop status

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <dir>`. It prints `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop` and `reason`. `open_items` lists each unfinished unit as `id` and `area`. `findings` holds the last completed round's counts for a rotation. For a list or graph it sums the counts on the latest row of every item, so the latest record for each item shows up in status. Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. A `verify_review`, `baseline` or `rebind` row never counts, so it changes no finding, progress, readiness or failure count. For a rotation, `round` is completed rounds plus one. Progress counts each non-repeat item once and each repeated item once per area.

`stop` is chosen in this order:

1. `no_progress` when one item, or one repeated item and area, has reached its `failure cap` in `failed` rows. The reason names the unit and count, such as `inspect failed 3 times, reaching the failure cap of 3`.
2. `blocked` when the latest row for a non-repeat item is `failed`, or the latest row for any area of a repeat item is `failed`, and its failure cap has not been reached.
3. `done` when every list or graph item is verified, or the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
4. For a rotation, `no_progress` when the last completed round fixed nothing and P0 or P1 findings remain.
5. For a rotation, `capped` when completed rotations reach the cap.
6. `continue` in every other case.

At `no_progress` from the failure cap, `record` prints `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)`. `repaired` rows do not count toward the cap, and the cap check runs before the `blocked` check for list, graph and rotation shapes.

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop: its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify is `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <child> | grep -q '"stop":"done"'`, which exits 1 for every stop other than `done`.

### Review the mutating verifies

A mutating verify can exit zero without proving the change, so a second executor checks each one before an `:auto` pin and before a verify-cell swap. `:auto` requires the review, while `:confirm` shows its verdict to the operator. A contract with no mutating item has nothing to review, so the workflow dispatches nothing and writes no row.

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review-prompt --packet <dir>` to print the prompt. It prints the goal.md Loop row, each mutating item's `id`, `evidence bar` and `verify`, the protected paths, the three questions and the exact answer lines. It reads no state file, so it works on an edited contract that is not pinned yet, and it launches nothing.

The reviewer answers with one line per mutating item in this form:

```text
ITEM <id> independent=yes|no covers=yes|no fails_on_wrong=yes|no
FLAW <id>: <text>
```

The three questions ask whether the reviewer is independent of the work, whether the verify covers the evidence bar, and whether the verify fails when the work is wrong. A `FLAW` line names what is wrong with that item; a `no` answer without one still fails, and the row records the question that was answered `no`.

Save the reviewer's own answer to a file, then run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review --packet <dir> --executor <kind> [--model <name>] --output <file>`. `--executor` is a `cli-*` kind that can dispatch a second executor. `native` and an unknown kind are refused with exit `1`, and no row is written. `--model` records the model the executor used; without it the row stores `reviewer.model: null`.

`review` reads the answer file, parses it fail-closed and appends one `kind: "verify_review"` row. The verdict is `pass` only when every mutating item appears once with three `yes` answers. A missing item, an unknown id, a duplicate line, a line that is not exactly the form above and an empty answer each make the verdict `fail`, and the row keeps the flaws. The parser reads the reviewer's file, never a verdict a caller passes in, so a caller cannot declare a pass.

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review --packet <dir> --executor <kind> --unavailable --reason <text>` when the named reviewer could not be dispatched. It appends a row with `verdict: "unavailable"` and the reason, so the gap is recorded instead of passing as a review. `--unavailable` without `--reason`, and a review with neither `--output` nor `--unavailable`, each exit `2`.

The runner cannot prove the orchestrator did not write the answer file itself. The row stores `output_sha256`, the executor and the model so the claim can be audited. A forged pass still cannot change a protected file or `goal.md`, because those changes stay operator-only.

### Rebind

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet <dir>`. It appends one row with `kind` set to `"rebind"`, the current binding and the digests of `goal.md`, `loop.md` and any protected files, then prints that row.

Run it once straight after the operator approves the loop, or straight after `:auto` checks it, before the first `record`. Until a row carries a contract digest, the first record stamps whatever `goal.md` and `loop.md` hold at that moment, so an edit made between the check and the first record would become the approved contract. The pin closes that window.

Use it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves. Without that row, `next`, `record` and `status` refuse a changed contract or a different binding, and the refusal names `rebind` as the repair.

Every rebind row also carries `loop_shape_sha256`, the SHA-256 of the `check` result with every item's `verify` removed. The value changes when any other contract field changes, so a review of the current verifies can be told apart from a review of a different contract.

`:auto` pins with `rebind --require-review` unless `--no-review` opted out. The flag refuses unless the latest `verify_review` row has `verdict: "pass"` and its `reviewed` digests equal the digests the rebind writes. It also refuses a review of an older `loop.md`, and, once a contract is approved, a changed `goal.md` or protected file. With an approved contract it additionally refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` when the approved row's `loop_shape_sha256` is missing or differs from the current one. A passing review therefore authorizes only a verify cell change: a baseline skip, failure cap, evidence bar, item or `after` cell edited beside the swap needs the operator. The first pin has no approved contract, so that shape check does not apply, and a contract with no mutating item needs no review row.

Run `rebind --no-review` to pin or re-approve a loop without a review. It appends the same pin row as plain `rebind` plus `review_opt_out: true`, so an explicit opt-out is in the state log. `--no-review` together with `--require-review` is a usage error and exits `2`. A verify-cell swap under an opt-out still stops with `verify change needs approval`. `rebind` without either flag is unchanged apart from `loop_shape_sha256`.

---

## 6. CHECKING A PACKET

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <dir>` to validate `goal.md` and `loop.md`. A valid packet prints one JSON line in this form:

```json
{"ok":true,"shape":"graph","cap":3,"items":[{"id":"define-contract","after":[],"executor":"local agent","mutates":false,"evidenceBar":"contract fields are listed","verify":"node check-contract.cjs"}],"repeat":null}
```

The `mutates` value is a boolean in the output. A valid repeat line appears as `{"items":["inspect","repair"],"areas":["source files","test files"]}`. An invalid contract prints one JSON line with `ok` set to `false` and an `errors` array.

The command exits with code `0` for a valid contract, `1` when a contract rule fails and `2` for a usage error such as an unknown subcommand, a missing `--packet` argument or a packet without `goal.md` or `loop.md`.
