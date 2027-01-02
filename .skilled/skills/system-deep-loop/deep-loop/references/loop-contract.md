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
version: 1.0.19.0
---

# Loop Contract

The loop contract has three parts in the packet that owns the loop.

## 1. OVERVIEW

### Purpose

The contract is the `goal.md` Loop row, the `loop.md` table and the `loop-state.jsonl` log that declare and record a loop's work. `loop.cjs` enforces it, so a packet that breaks a rule is refused before any work runs. The runner also binds every row it writes to one packet and one checkout.

### When to Use

Read it before you write or change a packet's Loop row, `loop.md` or `loop-state.jsonl`.

---

## 2. THE LOOP DECISION IN GOAL.MD

A row in the Decisions table that contains `Loop:` followed by `list`, `rotation` or `graph` declares the loop shape. The same row gives a cap and a no-progress exit. The cap is a number in digits or words such as `three` or `twenty-one`, immediately before `rounds`, `rotations`, `cycles`, `passes`, `generations`, `re-runs` or `re-reviews` (optionally preceded by `review`), with an optional bound phrase such as `at most` or `up to` before it, or the form `round 3 is the last`, anywhere in the row. Write the cap after a `Cap:` or `Round cap:` key, as in `Round cap: at most 3 rotations`: the first key's count is the cap whatever else the row says, and a first key with no readable count refuses the row, even when a later key has one. Without a key, the first count in `rounds`, `rotations`, `cycles` or `generations` is the cap. A count in `passes`, `re-runs` or `re-reviews` is the cap only when the row names no round-type unit at all outside `Loop: <shape>`, because a pass count often sizes one round. A row that names a round-type unit but no round-type count the grammar reads, such as `1’000 rounds`, `2 full rounds` or `two (2) rounds`, is refused, and so is a row where such a count comes before a readable one. A round-type unit used to size one round, after `per`, `each`, `every`, `a`, `the`, `last`, `first` or a slash, is not a count. For a rotation the cap counts completed rotations. For a list or graph it counts attempts per item: each work row an item records is one attempt, and an item that is still not verified after that many attempts stops the loop `capped` with the reason `<item> used <count> attempts without verifying, reaching the round cap of <cap>`.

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

The `verify` cell is one shell command that `record --run` executes exactly as written from the project root, or from the item's throwaway copy when the item is on the `isolate:` line. It must exit nonzero when the evidence bar is unmet. A test suite that passes whether or not the row's work was done is not a verify for that row, and a verify that passes on the untouched seed proves nothing about the item. Write the evidence bar as the yes or no question the row answers, and the verify as the command that answers it. An item done by hand gets a verify that checks what the operator left behind, such as `rg -n 'approved' decision-record.md`. Write a pipe inside a cell as `\|`.

An optional single line can name the items that repeat for each area and list the areas in order. Every item id on that line must exist, each item id and each area name must appear once, and the area list must contain at least one non-empty area. The runner counts a duplicated id or area as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran.

The table must agree with the Loop decision. A `rotation` shape requires a `repeat:` line, and a `list` or `graph` shape must not have one. Any shape may use `after` edges.

### Optional integrity lines

These standalone lines are read from `loop.md` in addition to the six table columns. The integrity checks use the item's `id`, `mutates` and `verify` cells. A repeated unit is identified by its item `id` and `area`.

| Line | Rule |
| --- | --- |
| `protected: <path>, <path>` | Lists files relative to the project root. Each path must be unique and resolve to a readable file. The runner adds a SHA-256 digest for each path to `contract.protected_sha256`. |
| `baseline: skip <id> because <reason>` | Opts the named item out of the untouched-state baseline. The item id must exist and appear once, and the reason must be non-empty. The runner checks the form, id and presence of a reason, but does not judge the reason's justification. |
| `failure cap: <n>` | Sets the maximum number of `failed` rows for one item, or one item and area when it repeats. It must be a positive integer. The default is `3`. `repaired` and `baseline` rows do not count. |
| `trials: <id> <n>` | Grades one mutating item over repeated runs. The item id must exist, mutate, appear on one trials line and carry no `baseline: skip` line, and n must be an integer from 4 to 20. The baseline row and every `record --run` row for that item run the verify n times, and the row stores `verify.trials` with `runs`, `passes` and `exits`. A timed-out run counts as a failure. The record is `verified` only when the Wilson lower bound of its passes is strictly above the Wilson upper bound of the baseline's passes at z 1.96, and the single-run baseline refusal does not apply to that item. |
| `verify from: pinned` | Runs every verify from a stored copy of the files the operator approved. It needs a `protected:` line, and every mutating verify must reference `$LOOP_PINNED_DIR` or `${LOOP_PINNED_DIR}`. Once the approved-contract check passes, `next`, `record`, `start` and `rebind` copy each protected file to the same relative path under `<packet>/.loop-pinned/`, and every pinned run rehashes those copies against `contract.protected_sha256` first. The verify runs with `LOOP_PINNED_DIR` set to the store, and the row carries `verify.scorer` set to `pinned`. |
| `final verify: <command>` | Names one command that covers the whole loop. It may appear once, must hold a non-empty command that can fail, and may contain a pipe. `next` runs it once the loop would otherwise report `done`. |
| `scope: <id> <path>, <path>` | Names the files an item owns, relative to the project root. The item id must exist and appear on one scope line, and the line needs at least one non-empty relative path. A run row for that item then stores a fingerprint of their content. |
| `isolate: <id>, <id>` | Names the mutating items that run in a throwaway copy. `start` copies the live tree's tracked and untracked files into a directory named `loop-workspace-` under the system temp directory, leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, stores `workspace.path` and `workspace.live_fingerprint` on the `started` row and prints the path. `record --run` runs the verify in that copy and applies the copy's binary diff to the live tree only after a pass on an unchanged live fingerprint, then stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true` and removes the copy. A failed verify leaves the live tree untouched and stores `applied: false`. No branch and no git worktree is created. |

The `final verify:` line names a command that runs after the loop's own done condition holds, so a list or graph loop does not report `done` until the command passes, and a rotation loop runs it after a clean round. `check` reads the line apart from the table, so the command may contain a pipe and is never split as a table cell. When the line is present, `next` runs the command where the loop would otherwise be done and appends one `kind: "final"` row with `status` set to `passed` or `failed`. A failed final row counts toward the same `failure cap` as a unit failure.

The `scope:` line names the files an item owns, one line per item. A `record --run` row for that item stores `tree.scope_sha256` over the content of those files, and `status` lists a verified item under `stale` when the content no longer matches. An item with no `scope:` line stores no fingerprint and never goes stale, so an edit outside every scope changes nothing. The fingerprint covers file content rather than a commit, so committing the same content leaves it unchanged.

The `trials:` line is the costliest rule: it runs up to 20 verifies per baseline and per record, each under the 120-second ceiling, so a 20-run item can take 40 minutes per record and as long again at baseline. Every other item keeps one run per record. The bound is what makes a clean flip from no passes to every pass clear the Wilson interval, and 20 is the largest n the rule takes.

The `verify from: pinned` store sits at `<packet>/.loop-pinned/` inside the packet, so it shows in `git status`. The contract leaves it untracked, and the repository ignore file is the operator's to edit. A pinned verify has to read the bytes it grades from `LOOP_PINNED_DIR`, and the `protected:` line has to name the scorer's import closure file by file, because a helper outside that list is not in the store, so a verify that loads it fails closed rather than grading live bytes.

The `isolate:` line copies tracked and untracked files only, never an ignored dependency tree such as `node_modules`, so name only items whose verify runs from files the copy holds. The copy lives outside the project root, its diff is the item's whole write set, and a pass applies that diff to the live tree only while the live fingerprint still matches.

`check` refuses a blank `verify` cell and commands the runner can determine always succeed. The detector covers `true`, `:`, `exit 0`, `echo done`, `true; true` and `false || true`, among other simple commands and command sequences. A repaired row is recorded with `record --status repaired --old-cmd <command> --reason <text> --new-cmd <command>`. Its `new_cmd` must match the declared `verify` after trimming. To change the verify, edit the cell in `loop.md` and run `rebind` so the change is approved with the contract.

### Integrity refusal messages

`check` prints validation refusals in its JSON `errors` array. `record`, `next`, `status`, `start` and `rollback` print runtime refusals in the same JSON shape. The following strings are emitted by `loop.cjs`; placeholders in angle brackets are replaced with the relevant path, command or unit values.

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
| A stored pinned copy differs from the approved digest | `pinned copy "<path>" differs from the approved digest; run rebind to re-approve` |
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
| More than one final verify line is present | `loop.md may contain only one final verify line` |
| The final verify command is empty | `loop.md final verify must include a non-empty command` |
| The final verify command always succeeds | `loop.md final verify command "<command>" is always true` |
| A scope line contains a pipe | `loop.md scope line must not contain a pipe` |
| A scope line has no item id or no path | `loop.md scope line must use "scope: <id> <path>, <path>" with at least one path` |
| A scope line names an unknown item | `loop.md scope line names unknown item id "<id>"` |
| A scope line names an item twice | `loop.md scope line names item id "<id>" more than once` |
| A scope line has an empty path | `loop.md scope line must not contain an empty path` |
| A scope path is absolute | `scope path "<path>" must be relative to the project root` |
| A trials line has the wrong form | `loop.md trials line must use "trials: <id> <n>" with a run count` |
| A trials line names an unknown item | `loop.md trials line names unknown item id "<id>"` |
| A trials line names an item twice | `loop.md trials line names item id "<id>" more than once` |
| A trials line has no run count | `loop.md trials line for "<id>" must include a run count` |
| The trials run count is outside 4 to 20 | `loop.md trials line for "<id>" must use a run count from 4 to 20` |
| A trials line names a read-only item | `loop.md trials line names read-only item "<id>"` |
| A trials item is also baseline-skipped | `loop.md trials line names item "<id>" that its baseline skip excludes` |
| More than one verify from line is present | `loop.md may contain only one verify from line` |
| The verify from value is not pinned | `loop.md verify from must be "verify from: pinned"` |
| Pinned mode has no protected line | `loop.md verify from: pinned requires a protected line` |
| A mutating verify does not name the pinned store | `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode` |
| More than one isolate line is present | `loop.md may contain only one isolate line` |
| An isolate line has no item ids | `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id` |
| An isolate line names an unknown item | `loop.md isolate line names unknown item id "<id>"` |
| An isolate line names an item twice | `loop.md isolate line names item id "<id>" more than once` |
| An isolate line names a read-only item | `loop.md isolate line names read-only item "<id>"` |
| A successful verify already passed at baseline | `verified is refused because the baseline already passed for <unit>` |
| A record is attempted after a unit reaches its failure cap | `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)` |
| A record is attempted after a list or graph item used every attempt the round cap allows | `record is refused while the loop stop is capped (<item> used <count> attempts without verifying, reaching the round cap of <cap>)` |
| An isolated record has no open workspace | `isolated item <id> has no open workspace; run start first` |
| The live tree changed after an isolated start | `isolated item <id> is refused: the live tree changed since start` |
| The copy's diff does not apply to the live tree | `isolated item <id> is refused: its diff does not apply to the live tree` |

The failure-cap reason also appears in the `reason` field printed by `status`, without the `record is refused while the loop stop is no_progress (...)` wrapper. A changed protected file is refused by `next`, `record` and `status` until `rebind` records the newly approved digest. A refused pinned copy names the path and, like a changed live tree or a diff the live tree will not take, leaves `loop-state.jsonl` unchanged. A refused isolated apply keeps its copy and prints the path so the work can be inspected.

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

Place `loop-state.jsonl` beside `goal.md`. The file is append-only and only `loop.cjs next`, `loop.cjs record`, `loop.cjs start`, `loop.cjs rollback`, `loop.cjs rebind` and `loop.cjs review` write it. `next` writes the baseline and final rows; the others write the row kinds named below. Each line is one JSON object with these fields:

| Field | Value |
| --- | --- |
| `ts` | Timestamp |
| `packet_path` | Repository-relative packet path |
| `worktree` | Absolute repository top level |
| `kind` | `"rebind"` on a rebind row, `"baseline"` on a baseline row, `"verify_review"` on a review row, `"started"` on a start row, `"final"` on a final-verify row or `"rollback"` on a rollback row, absent on a work row |
| `round` | Round number |
| `item` | Loop item id, or `null` on a rollback of a final row |
| `area` | Area name or `null` |
| `status` | `verified`, `failed` or `repaired` on a work row, `baseline` on a baseline row, or `passed` or `failed` on a final row |
| `verify` | An object with `cmd` and `exit`. A `record --run`, baseline or final row also carries `timed_out`, `output_tail` and `duration_ms`; `output_tail` holds the last 2000 characters of the command's output and `duration_ms` holds how long the run took. A trials row also carries `trials`, an object with `runs`, the number of runs; `passes`, how many exited zero; and `exits`, each run's exit code, where a timed-out run records `null`. `scorer` is `pinned` on a row whose verify ran in pinned mode and absent otherwise, so it is distinct from `source.from`. A record row also carries `source`, an object with `from` set to `loop.md` or `repair` and `approved_line` set to the line of the latest rebind row or `null` when none exists. A failed `record --run` row also carries `failure_signature`, a 16-character hex digest of the normalised output tail |
| `findings` | An object with `p0`, `p1` and `fixed` when a count flag was passed, or `null` when none was. A verified rotation repeat-item record always carries the object |
| `repair` | An object with `old_cmd`, `reason` and `new_cmd`, or `null` |
| `note` | Note text or `null` |
| `producer` | A record row only: an object with `executor`, the item's `executor` cell, and `model`, which is `null` because the runner names no model |
| `tree` | A `record --run` row only: an object with `head`, the commit at the project root or `null` outside a Git repository, and `scope_sha256`, a fingerprint of the content under the item's `scope:` line or `null` when it has none |
| `workspace` | An isolated item's `started` row and its `record --run` row: an object with `path`, the throwaway copy; `live_fingerprint`, the tree fingerprint taken at `start`; `diff_sha256`, the SHA-256 of the applied binary diff; `files`, the files the diff writes; and `applied`, `true` when the diff landed and `false` when the verify failed. A `started` row carries `path` and `live_fingerprint` only |
| `contract` | An object with `goal_sha256` and `loop_sha256`, plus `protected_sha256` keyed by path when `protected:` is present. A review row never carries it |
| `reviewer` | A `verify_review` row only: an object with `executor` and `model`. `model` is `null` when `--model` was not given |
| `reviewed` | A `verify_review` row only: the `goal_sha256`, `loop_sha256` and `protected_sha256` digests the reviewer checked |
| `items` | A `verify_review` row only: one object per mutating item with `id`, `independent`, `covers`, `fails_on_wrong` and `flaw`. An unanswered question is `null`, and `flaw` is `null` when the reviewer gave none |
| `verdict` | A `verify_review` row only: `pass`, `fail` or `unavailable` |
| `output_sha256` | A `verify_review` row only: the SHA-256 of the reviewer's answer file, or `null` when the verdict is `unavailable` |
| `output_tail` | A `verify_review` row only: the last 2000 characters of the reviewer's answer, as a verify's `output_tail` is, or `null` when the verdict is `unavailable` |
| `reason` | A `verify_review` row with `verdict: "unavailable"` only: the text given to `--reason`. A `rollback` row: the text given to `--reason` saying why the line is taken back |
| `loop_shape_sha256` | A `rebind` row only: the SHA-256 of the `check` result with every item's `verify` removed |
| `review_opt_out` | A `rebind` row only: `true` when `--no-review` recorded an explicit opt-out, absent otherwise |
| `started_at` | A `started` row only: the timestamp the start was written |
| `owner` | A `started` row only: the text given to `--owner`, or `null` |
| `lease_ms` | A `started` row only: the advisory lease in milliseconds, `600000` unless `--lease-ms` set it |
| `takes_over` | A `started` row only: the line of the open started row it replaces, or `null` |
| `supersedes_line` | A `rollback` row only: the 1-based line of `loop-state.jsonl` it takes back |
| `supersedes_sha256` | A `rollback` row only: the SHA-256 of the text of that line |

### Row kinds

A row's `kind` decides whether it is work. Only a row with no `kind` counts as a work row, so a bookkeeping row never moves progress, readiness, findings or the failure count.

| Row | What it records | Work row | Carries `contract` |
| --- | --- | --- | --- |
| Work row, no `kind` | One item's recorded result | Yes | Yes |
| `"baseline"` | The verify result on the untouched state | No | Yes |
| `"started"` | One dispatch about to run: `started_at`, `owner`, `lease_ms` and `takes_over`, plus `workspace` for an isolated item | No | Yes |
| `"final"` | One run of the declared final verify: `status` set to `passed` or `failed` | No | Yes |
| `"rollback"` | One line taken back: `supersedes_line`, `supersedes_sha256`, `item`, `area` and `reason` | No | Yes |
| `"rebind"` | An approved contract and binding | No | Yes |
| `"verify_review"` | One review of the mutating verifies: `ts`, `packet_path`, `worktree`, `reviewer`, `reviewed`, `items`, `verdict`, `output_sha256` and `output_tail` | No | Never |

A review row stores its digests under `reviewed`, never `contract`, because the runner reads the last row that carries `contract` as the approved contract. A review row with `contract` would approve an edit nobody pinned.

A started row leaves its unit open until a work row for that unit follows it. While no later work row exists, `status` and `next` report the unit under `in_flight`, and the resume step reads it as started, not recorded. A second start of the same open unit takes over the first and names its line in `takes_over`.

A final row names no item and describes no unit. It records one run of the whole-loop command and holds `done` only while it is the latest non-superseded final row after the latest work row. A later work row makes an earlier final row describe a tree that has changed since, so that row no longer holds `done`.

A rollback row names one line and takes it back. The named line stops counting as work, so it no longer contributes to progress, readiness, findings or the failure count, and the rollback row stands as the latest row of the unit it names. Only a verified work row or a passed final row may be taken back, so the unit's earlier failed rows stay in the log and still count toward the failure cap. A rollback changes the log only and never the worktree, and it is accepted at any stop, including `done`.

Rolling back an item that another verified item depended on leaves that dependent verified. A dependent whose files are named on a `scope:` line shows up under `stale` when the taken-back work changed them, and the final verify is the whole-loop gate that decides `done`.

Every runner command that reads the log (`next`, `record`, `status`, `start`, `rollback`, `rebind`, `review` and `review-prompt`) checks that each superseded line still hashes to its `supersedes_sha256`. A hand-edited line is refused with `loop-state.jsonl line <n> rolls back line <m>, whose text no longer matches its recorded sha256`, and a missing line is refused with `loop-state.jsonl line <n> rolls back line <m>, which is missing`. `check` applies the same hash check without reading the rest of the log. `review-prompt` reads the log only to count failed reviews for the limit below, because it describes a contract that may not be pinned yet and still skips the approved digests.

### What the counts mean

`p0` and `p1` are the open findings an item reports at the level it names. `fixed` counts distinct findings a run demonstrably resolved, and each finding counts once. A score, a rubric point, a work unit, a file touched and a test added are not findings, so none of them can be counted as fixed. When a later record resolves a finding an earlier record did not, count it in the record that resolved it. A row with no counts reads as zero everywhere the counts are summed.

---

## 5. RUNNING THE LOOP

All runner commands validate `goal.md` and `loop.md` first. An invalid contract prints its errors and exits `1`. A usage error exits `2`.

### Get the next work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet <dir>`. It prints one JSON line with `round`, `ready`, `stop` and `in_flight`. Each ready item has `id`, `area`, `mutates`, `executor`, `evidence_bar` and `verify`. `area` is `null` for a non-repeat item, and `mutates` is a boolean. Before it offers a ready mutating unit, `next` runs that unit's declared `verify` against the untouched state and appends a baseline row with `kind: "baseline"` and `status: "baseline"`. A trials item's baseline row holds n runs. When the final verify is the only open gate, `next` runs that command, appends a `kind: "final"` row and prints the status it decides. When that run moves the loop into `done`, `capped` or `no_progress`, `next` also appends the loop's finished row to the run index, under the run id `<packet basename>-<ts of the loop's first state row>`, with `pid` null and its `trigger` set from `SKILLED_BOT_RUN_ID` when a bot fired the run, or `{"kind":"operator"}` otherwise.

An item is complete when its latest row is `verified`. Repeat items complete separately for each area in the current round. The runner picks the first declared area that still has repeat work, then applies the `after` dependencies within that area. Non-repeat items wait for their dependencies. If any ready item mutates, `ready` contains only the first such item in table order. Otherwise it contains every ready item. When `stop` is not `continue`, `ready` is empty.

### Start work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs start --packet <dir> --item <id> [--area <name>] [--owner <text>] [--lease-ms <n>]` before an executor is dispatched. It accepts only a unit `record` would accept and appends one JSON line with `kind` set to `"started"`, `started_at`, `owner`, `lease_ms` and `takes_over`. `owner` is the text given to `--owner`, or `null`. `--lease-ms` defaults to `600000` and must be a positive integer. `takes_over` is the line of the open started row it replaces, or `null` when the unit had no open start. A start never writes a work row, so it changes no progress, readiness, findings or failure count.

A unit whose latest started row has no later work row is open, and `status` and `next` report it under `in_flight` with `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`. The lease is advisory: an expired lease flags the entry so a resume can take over, and it never blocks the record that closes the entry. A second start of the same open unit takes over the first and names the earlier line in `takes_over`.

For an item on the `isolate:` line, `start` first removes any earlier copy still on disk for that unit, then copies the live tree's tracked and untracked files into a throwaway directory under the system temp directory and stores `workspace.path` and `workspace.live_fingerprint` on the row. It prints the path, and the executor works there instead of the live tree. The copy leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, and it holds no ignored dependency tree such as `node_modules`.

A start is refused with `start requires a ready item; <unit> is not ready, ready now: <units>` or `start requires a ready item; <unit> is not ready, nothing is ready now` when the unit is not offered. It is refused with `start is refused while the loop stop is <stop> (<reason>)` at a `done`, `capped` or `no_progress` stop, and with `start is refused for mutating item <unit> while <unit> is the open writer` while another mutating unit is open. A refused start leaves the state file unchanged.

### Record work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet <dir> --item <id> --run [--area <name>] [--p0 <n> --p1 <n> --fixed <n>] [--note <text>]` from the project root. The runner executes the item's declared `verify` in the project root, or in the item's throwaway copy when it is on the `isolate:` line, under a 120-second timeout per run, and appends one JSON line holding the exit code it observed plus `timed_out`, `output_tail` and `duration_ms`. The row also carries `producer` with the item's `executor` cell and `model` null, `verify.source` with `from` set to `loop.md` or `repair` and `approved_line`, and, on a run, `tree` with the Git `head` and the `scope_sha256` of the item's files. A failed run row stores `verify.failure_signature`, a 16-character digest of the normalised output tail, with a timeout hashed apart from a plain failure. Exit zero appends a `verified` row. Any other exit appends a `failed` row. A timeout appends a `failed` row with `exit` set to `null` and `timed_out` set to `true`, and a command killed by a signal appends a `failed` row with `exit` set to `null`. When that row moves the loop into `done`, `capped` or `no_progress`, `record` also appends the loop's finished row to the run index, under the run id `<packet basename>-<ts of the loop's first state row>`, with `pid` null and its `trigger` set from `SKILLED_BOT_RUN_ID` when a bot fired the run, or `{"kind":"operator"}` otherwise. The command exits `0` whenever it appended a row, even when that finished run-index row could not be written and only warned on `stderr`, so read the printed row's `status` for the outcome. A refusal exits `1` and a usage error exits `2`. If `record --run` has to capture a missing baseline, it appends that baseline row before running the recorded verify, even when it later refuses a successful result.

For an item on the `trials:` line, the runner runs the verify n times for the baseline row and n times for each record row, stores `verify.trials` with `runs`, `passes` and `exits`, and keeps `verify.exit` as the last run's exit so a reader that knows only `exit` still parses the row. A timed-out run counts as a failure. The record is `verified` only when the Wilson lower bound of the record's passes is strictly above the Wilson upper bound of the baseline's passes at z 1.96, so the single-run baseline refusal does not apply to that item.

In pinned mode the runner copies each protected file to the same relative path under `<packet>/.loop-pinned/` once the approved-contract check passes, rehashes every stored copy against `contract.protected_sha256` before each verify run, and refuses with `pinned copy "<path>" differs from the approved digest; run rebind to re-approve` when one differs, without writing a row. The verify runs with `LOOP_PINNED_DIR` set to the store, and the row carries `verify.scorer` set to `pinned`.

For an item on the `isolate:` line, `record --run` reads the open workspace from the latest `started` row of the unit and runs the verify in the copy. A unit with no open started row, or whose copy no longer exists, is refused with `isolated item <id> has no open workspace; run start first`. On a pass the runner compares the live fingerprint with the one taken at `start`, applies the copy's binary diff to the live tree after `git apply --check` accepts it, stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true`, and removes the copy. On a failure the live tree is left untouched, the row stores `applied: false` and the copy is removed after the row is written. A changed live tree or a diff the live tree will not take refuses the pass and keeps the copy, printing its path for inspection.

The project root is the Git top level of the packet. Outside a Git repository it is the directory `record` is invoked from. A pinned verify gets `LOOP_PINNED_DIR` set to `<packet>/.loop-pinned/`; in live mode the runner removes `LOOP_PINNED_DIR` from the environment, so a path the caller set never reaches the verify. An isolated verify runs with its working directory set to the copy, so a verify that prints `pwd` sees that path, while `tree.head` and `scope_sha256` are still read from the live project root after the diff lands. `LOOP_VERIFY_TIMEOUT_MS` lowers the 120-second default for a test run, or raises it up to a fixed 30-minute ceiling for a verify that runs a whole suite. The time a verify waits for the `heavy-run` slot counts toward the timeout. A timeout stops the whole process group of the verify: it sends TERM, waits up to 15 seconds and then sends KILL. On macOS and Linux the same happens within about a second when the loop itself is stopped or killed while a verify runs, and no row is written for that run. A process that the verify moved to its own group or session has to be stopped by the verify itself.

Every record is refused at a `done`, `capped` or `no_progress` stop, which keeps a cap and a no-progress exit in force at the write. Every record is also refused for a unit that is not ready, so an item waits for its `after` items to be verified. A `blocked` stop still accepts records, because that is how the loop is recovered. The unit whose latest row is `failed` or `repaired` remains recordable, which is the way back out of `blocked`. A mutating unit is refused while another ready mutating unit is still open, so a second writer cannot be closed before the first. A dispatched writer with no started row still shows up as a ready unit with no row, and that readiness is what the writer guard reads. A started row does not narrow the guard, because its lease is advisory.

Every row except a `verify_review` row carries `contract`, the sha256 of `goal.md` and `loop.md` plus one `protected_sha256` entry per protected file. A changed protected file prints `protected file "<path>" changed since the loop was approved; run rebind to re-approve`, just as an edited goal or loop file requires `rebind`.

`verified` is recorded only by `--run`. A `record --status verified --verify-cmd <command> --exit 0` call is refused with a message that names `--run`, because a caller-supplied exit code cannot establish that the work is done. A supplied `--exit` is never read, and `--status verified` alongside `--run` changes nothing, so a run record rests only on the run. `--status failed` and `--status repaired` keep their flags. `repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. Its `new_cmd` must match the declared `verify`. A different command is refused with `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. After the verify cell is approved with `rebind`, `record --run` runs that declared command. A verified repeat-item rotation record requires `--p0`, `--p1` and `--fixed`. A repeat item requires an area from the declared list, and a non-repeat item does not accept one.

For a mutating unit, `record --run` captures a baseline first if no baseline row exists. A baseline with `verify.exit` equal to `0` and `verify.timed_out` not set to `true` refuses a later `verified` row with `verified is refused because the baseline already passed for <unit>`. An item on the `trials:` line is decided by the trial comparison instead, so that refusal never applies to it. Use `baseline: skip <id> because <reason>` only when that item's verify cannot meaningfully run on the untouched state. A skipped item has no baseline row.

The runner binds every row to its checkout. `packet_path` is relative to the Git top level and `worktree` is that absolute top level. If Git cannot provide a top level, both values use the real packet directory, with symlinks resolved. A symlinked `loop-state.jsonl` is refused.

### Roll back a row

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rollback --packet <dir> --line <n> --reason <text>` to take back one verified work row or one passed final row. It appends one row with `kind` set to `"rollback"`, `supersedes_line`, `supersedes_sha256`, `item`, `area` and `reason`, then prints that row. A rollback of a final row carries `item` and `area` as `null`, because a final row names no unit. The line is the 1-based line of `loop-state.jsonl`, and the hash is taken over that line's exact text. A rollback changes the log only: it reverts no file, so the worktree is left as it is.

A rollback is accepted at any stop, including `done`, `capped` and `no_progress`, because that is how a finished loop is reopened. `--line` must be a positive integer and `--reason` must not be empty. A missing or invalid value exits `2` with `missing --line value`, `--line must be a positive integer`, `missing --reason value` or `--reason must not be empty`. A refusal exits `1` and leaves the state file unchanged.

The runner refuses a line past the end of the log with `rollback refuses line <n>: it is past the end of loop-state.jsonl`, a line a rollback row already names with `rollback refuses line <n>: a rollback row already supersedes it`, and any bookkeeping row with `rollback refuses line <n>: a <kind> row cannot be rolled back`. A failed final row is refused with `rollback refuses line <n>: a failed final row cannot be rolled back`. Any other work row that is not verified is refused with `rollback refuses line <n>: only a verified run row or a passed final row can be rolled back; this row is <status>`.

### Check loop status

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <dir>`. It prints `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop`, `reason`, `stalls`, `in_flight` and `stale`. When `<packet>/.detached/driver.json` exists, the output also carries a block `detached` with the output of the detached status read, the same fields `detached.cjs status` prints. The output is unchanged when that file does not exist. [The detached runs reference](./detached-runs.md) defines the run and its files. `open_items` lists each unfinished unit as `id` and `area`. `findings` holds the last completed round's counts for a rotation. For a list or graph it sums the counts on the latest row of every item, so the latest record for each item shows up in status. Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. A `verify_review`, `baseline`, `started`, `final` or `rebind` row never counts, so it changes no finding, progress, readiness or failure count. `stalls` lists each unit whose last two failed rows share a `verify.failure_signature`, as `item`, `area` and `failure_signature`. The stall list is advisory: it changes no stop and refuses no record, because only the failure cap, or for a list or graph the round cap, may end a loop. `in_flight` lists each unit whose latest started row has no later work row, as `item`, `area`, `owner`, `started_at`, `lease_ms` and `lease_expired`. `stale` lists each verified item whose scoped content changed since its row, as `item` and `line`, and is empty when no item has a `scope:` line. For a rotation, `round` is completed rounds plus one. For a list or graph, `round` is the most work rows any one item has, and `1` before any item has one. Progress counts each non-repeat item once and each repeated item once per area.

`writes` is printed only when `stop` is not `continue`, because a running loop still has writes ahead of it and nothing to recover yet. It holds `completed` and `uncertain`, and every entry names `item` and `area`, with `area` `null` for a non-repeat item. A read-only item never appears in either list. `completed` lists a mutating unit whose latest row is `verified` or `failed`, and one whose latest row is a `rollback` row, because a rollback withdraws a verdict and leaves the files where they are. `uncertain` lists a mutating unit the stop may have left half done: one under `in_flight`, whose latest started row has no later work row, and one with a `baseline` row and no work row of its own, which keeps a log written before started rows conservative. An uncertain entry whose open started row carries `workspace.path` also carries `workspace_path`, that throwaway copy, because an isolated unit's writes sit there rather than in the live tree.

`stop` is chosen in this order:

1. `no_progress` when one item, or one repeated item and area, has reached its `failure cap` in `failed` rows. The reason names the unit and count, such as `inspect failed 3 times, reaching the failure cap of 3`.
2. For a list or graph, `capped` when an item that is not verified has as many work rows as the cap. The reason reads `<item> used <count> attempts without verifying, reaching the round cap of <cap>`, and a cap of `0` reports `capped` before any record.
3. `blocked` when the latest row for a non-repeat item is `failed`, or the latest row for any area of a repeat item is `failed`, and its failure cap has not been reached.
4. `done` when every list or graph item is verified, or the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
5. For a rotation, `no_progress` when the last completed round fixed nothing and P0 or P1 findings remain.
6. For a rotation, `capped` when completed rotations reach the cap.
7. `continue` in every other case.

Where a `done` branch would fire and `loop.md` declares `final verify:`, the final-verify gate replaces that `done`. The gate reports `continue` with `the final verify has not passed` when no non-superseded final row follows the latest work row, `blocked` with `final verify failed` when that row failed and the cap is not reached, and `no_progress` with `the final verify failed <count> times, reaching the failure cap of <cap>` when non-superseded failed final rows reach the cap. A passed final row leaves `done` in place. `next` runs the command while the gate reports `continue` or `blocked`, so a failing final runs again until it passes, reaches the cap, or a rollback reopens an item.

At `no_progress` from the failure cap, `record` prints `record is refused while the loop stop is no_progress (<unit> failed <count> times, reaching the failure cap of <cap>)`. `repaired` rows do not count toward the cap, and the cap check runs before the `blocked` check for list, graph and rotation shapes. A failed final row counts under the same cap.

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop: its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify is `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <child> | grep -q '"stop":"done"'`, which exits 1 for every stop other than `done`.

### Review the mutating verifies

A mutating verify can exit zero without proving the change, so a second executor checks each one before an `:auto` pin and before a verify-cell swap. `:auto` requires the review, while `:confirm` shows its verdict to the operator. A contract with no mutating item has nothing to review, so the workflow dispatches nothing and writes no row.

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review-prompt --packet <dir>` to print the prompt. It prints the goal.md Loop row, each mutating item's `id`, `evidence bar` and `verify`, the protected paths, the three questions and the exact answer lines. It reads the state log only to count failed reviews, so it still works on an edited contract that is not pinned yet, and it launches nothing.

There are at most two reviews before a pin: `review-prompt` exits 1 with one error when the log holds two `verify_review` rows with `verdict: "fail"` after the latest `rebind` row. An `unavailable` row does not count, a `rebind` row resets the count and no state file means zero. The error says that two reviews failed, that no third is run and that the operator decides: approve the contract with a plain rebind after the real gaps are fixed, or stop.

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

`:auto` pins with `rebind --require-review` unless `--no-review` opted out, and an operator yes after a second failed review pins with a plain rebind instead. The flag refuses unless the latest `verify_review` row has `verdict: "pass"` and its `reviewed` digests equal the digests the rebind writes. It also refuses a review of an older `loop.md`, and, once a contract is approved, a changed `goal.md` or protected file. With an approved contract it additionally refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` when the approved row's `loop_shape_sha256` is missing or differs from the current one. A passing review therefore authorizes only a verify cell change: a baseline skip, failure cap, evidence bar, item or `after` cell edited beside the swap needs the operator. The first pin has no approved contract, so that shape check does not apply, and a contract with no mutating item needs no review row.

Run `rebind --no-review` to pin or re-approve a loop without a review. It appends the same pin row as plain `rebind` plus `review_opt_out: true`, so an explicit opt-out is in the state log. `--no-review` together with `--require-review` is a usage error and exits `2`. A verify-cell swap under an opt-out still stops with `verify change needs approval`. `rebind` without either flag is unchanged apart from `loop_shape_sha256`.

### The loop progress artifact

When the packet has a loop progress artifact, the runner rebuilds it after a row that changes an item is written. Those rows are a `start`, a `record` of any status, a `rollback` and the final verify row of `next`; a row that changes no item, such as the baseline row a mutating item captures, refreshes nothing. Each refresh runs `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet <dir>` once, after the result line is printed, under a 10-second limit that ends the build with SIGKILL. After every build, however it ended, the whole process group the build started is ended with SIGKILL when it still lives, with no grace period. The runner looks for a `board.json` on the way from the real path of the packet up to the folder named `specs`, counts only regular files, and starts nothing without one or when its answer is `none`. The build's output is dropped. An artifact that fails, hangs, prints too much, is missing or kills itself costs one stderr line that starts with `loop: board not refreshed:` and holds at most 300 characters, and it never changes the exit status, the stdout line or the state log and never stops the loop. The artifact's own files never count in a fingerprint of the live tree, a scope digest, an isolated copy or its diff: the pages `board.html` and `board-live.html`, `board.json`, `board-notes.json`, their temporary files and the lock folder `board.lock` anywhere below a folder named `specs`, and the older pages `board--*.html` directly in one, so a rebuild never marks verified work stale. `status`, `check`, `rebind`, `review` and a `next` that writes no final row refresh nothing.

---

## 6. CHECKING A PACKET

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <dir>` to validate `goal.md` and `loop.md`. A valid packet prints one JSON line in this form:

```json
{"ok":true,"shape":"graph","cap":3,"items":[{"id":"define-contract","after":[],"executor":"local agent","mutates":false,"evidenceBar":"contract fields are listed","verify":"node check-contract.cjs"}],"repeat":null}
```

The `mutates` value is a boolean in the output. A valid repeat line appears as `{"items":["inspect","repair"],"areas":["source files","test files"]}`. A declared `final verify:` line appears as `"finalVerify":"<command>"`, and `scope:` lines appear as a `scopes` object keyed by item id, such as `{"inspect":["src/a.cjs","docs"]}`. A `trials:` line appears as a `trials` object keyed by item id, such as `{"inspect":8}`, an `isolate:` line appears as an `isolate` array of item ids, such as `["inspect","repair"]`, and `verify from: pinned` appears as `"verifyFrom":"pinned"`. No key is printed when its line is absent. An invalid contract prints one JSON line with `ok` set to `false` and an `errors` array.

The command exits with code `0` for a valid contract, `1` when a contract rule fails and `2` for a usage error such as an unknown subcommand, a missing `--packet` argument or a packet without `goal.md` or `loop.md`.
