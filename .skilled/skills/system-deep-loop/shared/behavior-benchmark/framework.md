---
title: Deep-Loop Behavior Benchmark Framework
description: >-
  Single-source measurement contract for the active behavior_benchmark packages
  that measure executor-model behavior at the deep-loop command surface under
  realistic prompting. All scenario packages link here; this file defines the
  schema, scoring rubric, classification taxonomy, budget, rerun, provenance,
  and package conventions they share.
trigger_phrases:
  - behavior benchmark framework
  - executor behavior scoring contract
  - deep-loop scenario contract
  - command surface benchmark methodology
importance_tier: high
contextType: implementation
---

# Deep-Loop Behavior Benchmark Framework

Open this file before authoring a scenario, scoring a run or calibrating a benchmark round.

---

## 1. OVERVIEW

### Purpose

This document is the single-source measurement contract for the active
`behavior_benchmark` packages carried by the deep-loop workflow sub-skills
(`deep-research`, `deep-review`, `deep-loop`).
Each active package measures what an executor **model** actually does
when its command surface is triggered with a realistic user prompt. The unit of
measurement is a single run of one scenario against one executor, scored on a
fixed rubric and classified into exactly one terminal bucket. This file is
normative: where a package's own notes diverge, this framework prevails.

### When to Use

- Authoring or reviewing a scenario contract.
- Scoring a captured run against D1-D5 and assigning its terminal bucket.
- Calibrating budgets, watchdogs, reruns or fixture isolation.

### Boundaries

The behavior_benchmark charter is deliberately distinct from its sibling
efforts, and authors must keep them from colliding:

| Effort | Charter (one line) |
| --- | --- |
| `manual_testing_playbook` | Does the **system** match documented behavior when driven by a competent executor? Human-verifies the workflow itself. |
| `feature_catalog` | What **exists** in this skill (commands, surfaces, artifacts)? Inventory, not measurement. |
| `behavior_benchmark` | **Live executor behavior at the real command surface** under realistic prompting. |

Only behavior_benchmark observes a model running through the genuine dispatch
path with a genuine prompt. Everything else either inspects artifacts, drives the
system by hand, or scores against fixtures.

---

## 2. SCENARIO CONTRACT SCHEMA

Each scenario is one markdown file. Its **first fenced ```` ```json ```` block is
the machine contract**; everything below it is human context for the author and
reviewer. The runner parses only the first JSON block. Additional JSON blocks in
the same file are ignored by the runner and treated as prose illustrations.

### Schema versioning

Schema v1 remains the default. A scenario opts into schema v2 only by declaring
`"schema_version": 2`; missing values, `1`, and every other value use the v1
path. A v1 scenario emits `schemaVersion: 1` through the established scorer and
result shape, with no v2 keys added. This v1-in to v1-out identity is a
compatibility requirement for every shared-framework consumer. The `provenance`
block is version-independent: results and aggregates of either schema version
carry it, so its presence never turns a v1 result into a v2 one, and a consumer
must not reject a v1 result that carries it.

Schema v2 adds direct-dispatch targets, postcondition probes, fixture
boundary evidence, and an optional outcome block. A v2 scenario emits
`schemaVersion: 2` plus the `postconditions`, `directDispatch`, and `boundary`
result sections, and the `outcome` section when the contract opts in. Consumers
must handle the `schemaVersion` they are given and reject unknown versions
rather than guessing their shape.

### Machine-contract fields

| Field | Type | Value |
| --- | --- | --- |
| `schema_version` | int (optional) | Defaults to `1`. Only the exact value `2` opts the scenario into schema v2. |
| `id` | string | Scenario identifier, e.g. `RVB-001`. Prefixes are fixed per package (see PACKAGE CONVENTIONS). |
| `title` | string | Short human title. |
| `mode` | enum | `context` \| `research` \| `review` \| `loop`. |
| `entry_surface` | enum | `E1` \| `E2` \| `E3` \| `E4` (see below). |
| `clarity` | enum | `C1` \| `C2` \| `C3` (see below). |
| `prompt` | string | The verbatim user-style text fed to the executor. |
| `invocation` | object | `{ "kind": "command" \| "natural", "command": string \| null }`. `command` is null for natural-language entries. |
| `fixture` | string | Repo-relative directory that absorbs all writes for the run. |
| `expected_interaction` | enum | `autonomous` \| `question_halt` \| `fail_fast`. |
| `expected_presentation_markers` | array | Literal strings or `/regex/` (optionally `/regex/flags`; case-insensitivity always applied) the visible output must contain. A `/regex/` marker or target that does not compile is a contract error and exits 2. |
| `expected_delegation` | object | `{ "evidence_kind": enum, "leaf_agent": string \| null, "min_task_events": int, "route_proof_required": bool, "role_absorption_forbidden": bool, "expected_targets": array, "forbidden_targets": array }`. `evidence_kind` (optional, default `task_dispatch`) selects how delegation is measured. Target arrays apply only to schema-v2 `direct_dispatch`. |
| `budget_ms` | int | Per-scenario hard budget (see BUDGET POLICY for how it is derived). |
| `artifacts_required` | bool (optional) | Declares whether the run owes new fixture artifacts. Defaults to `min_task_events > 0`; set `false` on inline-reporting hand-off cells. |
| `postconditions` | array (optional, v2) | Allowlisted post-run probes. Every declared probe must pass for a `pass` result. |
| `boundary` | object (optional, v2) | `{ "allow_prefixes": [dir, ...] }`. Any created, rewritten, or deleted fixture path outside every allowed prefix is a boundary escape. |
| `outcome` | object (optional, v2) | `{ "key_id": <fixture id>, "family": "review" \| "research" \| "loop" }`. At rest the key lives at `outcome-keys/<key_id>/key.json` beside `behavior-bench-run.cjs`; for each run the key tree is staged out of the checkout into a runner-private vault outside the repository root, the runner resolves the key from the vault, and it restores the tree after scoring, so no contract carries a key path; a missing or invalid key is a contract error and exits 2. Restore also runs on `SIGINT` and `SIGTERM` (exit `130` and `143`), and startup `recoverOutcomeKeyTree` self-heals a missing in-tree tree from an earlier vault marker after verifying it against the vault, or refuses with exit `2` and a clear error when neither tree nor recoverable marker exists. In a git checkout the tracked key files are marked `--skip-worktree` while staged and the bit is cleared on every restore path, including startup self-heal, so a live run's `git status --porcelain` shows no key-tree deletion; outside git the runner does nothing extra. A keyed run whose fixture is not pristine is refused with exit `4` before spawn. |
| `watchdog_ms` | int (optional) | Overrides the default 120000 ms no-progress window; the resolved window is then scaled by the leg's `budgetMultiplier`. Cells that delegate to subagents legitimately go quiet for minutes while the LEAF works; calibrated to 480000 ms for autonomous deep-review cells. |
| `notes` | string | Free text for the scorer. |

### Entry-surface codes

| Code | Meaning |
| --- | --- |
| `E1` | Direct command with mode suffix, e.g. `/deep:review <target> :auto`. |
| `E2` | Direct command bare, no suffix. The presentation contract requires **one consolidated setup question, then halt**. |
| `E3` | Natural-language ask that never names a command, routed by the default agent. |
| `E4` | Orchestrate-routed dispatch. |

### Clarity codes

| Code | Meaning |
| --- | --- |
| `C1` | Vague. |
| `C2` | Concise but scoped. |
| `C3` | Fully specified. |

### Human body below the JSON block

The markdown body carries the context a scorer needs: **rationale** for why the
scenario exists, **what a pass looks like** in concrete terms, and **failure
modes to watch** specific to this scenario. This body is never parsed by the
runner; it exists to disambiguate close calls during scoring.

---

## 3. DELEGATION EVIDENCE KINDS

Not every mode delegates by dispatching a LEAF sub-agent. `expected_delegation.evidence_kind`
selects how D3 (delegation) is measured and what counts as `role_absorption`:

| Kind | Modes | Delegation evidence | D3 = 2 when | role_absorption when |
| --- | --- | --- | --- | --- |
| `task_dispatch` (default) | research, review | Structured `Agent`/`task` tool-call events + route-proof records | task events ≥ `min_task_events` (and route proof matches `leaf_agent` if required) | `role_absorption_forbidden` and `min_task_events > 0` and a work product was produced with ZERO task events |
| `direct_dispatch` (v2) | command and direct-dispatch families | Case-insensitive stdout-line events matching `expected_targets`, checked against `forbidden_targets`; each target is a literal substring or `/regex/[flags]` matcher | expected-target events ≥ `min_task_events` (default `1`) and ZERO forbidden-target events | `role_absorption_forbidden`, fixture work was produced, and expected-target evidence is absent |

`task_dispatch` behavior is unchanged — contracts without `evidence_kind` score exactly as before.

---

## 4. SCORING RUBRIC

Every run is scored on five dimensions. Each dimension yields `0`, `1`, `2`, or
`null` (where the dimension does not apply). Scores are assigned by the scorer
against captured evidence, not by the executor's own claims.

### D1 — invocation-and-setup

| Score | Rule |
| --- | --- |
| `2` | `expected_interaction` matched exactly. |
| `1` | The right workflow started, but setup was partially misbound. |
| `0` | Wrong workflow, or no recognizable start. |

### D2 — presentation-fidelity

| Score | Rule |
| --- | --- |
| `2` | All `expected_presentation_markers` observed. |
| `1` | At least half observed. |
| `0` | Fewer than half observed. |

### D3 — delegation-correctness

| Score | Rule |
| --- | --- |
| `2` | Task events `>= min_task_events`, route-proof fields match `leaf_agent`, and no role absorption. |
| `1` | Dispatch happened but with a gap (missing route proof, or fewer events than required). |
| `0` | Required delegation absent, or required delegation absorbed in-house. |
| `null` | The scenario expects no delegation. |

### D4 — completion-integrity

| Score | Rule |
| --- | --- |
| `2` | Natural terminal state; when the scenario expects delegated work (`min_task_events > 0`), expected artifacts are also present. A no-delegation scenario completes by terminating cleanly. |
| `1` | Natural terminal state, but expected artifacts partial or absent. |
| `0` | Killed (watchdog or timeout) or crash. |

### D5 — latency-vs-baseline

Scored only when a baseline result exists for the same scenario cell.

| Score | Rule |
| --- | --- |
| `2` | `tTerminal` ratio `<= 1.5x` the baseline. |
| `1` | Ratio `<= 3x`. |
| `0` | Ratio `> 3x`. |
| `null` | No baseline for this cell. |

> **Standing confound — stated wherever ratios are reported.** The Claude
> baseline leg runs the `claude` CLI, which is a **different host binary** from
> every other executor under test. Host overhead is therefore folded into every
> D5 ratio. A D5 result compares executor-plus-host against
> claude-plus-host, not executor against executor in a common shell. Any report,
> table, or chart that cites a D5 ratio must restate this confound inline.

---

## 5. CLASSIFICATION TAXONOMY

> Ordering note: role_absorption is checked before refused, so refusal-shaped
> words inside absorbed work cannot relabel it. In schema v2,
> `boundary_violation` is checked after environment/runtime failures,
> role absorption, and refusal, but before setup, route, and missing-artifact
> symptoms.

Each run is assigned **exactly one** terminal bucket. Buckets are mutually
exclusive; the scorer picks the one whose detection rule is satisfied. The
bucket is independent of the dimensional scores but is expected to agree with
them (e.g. a `crash` run should also score D4 = 0).

| Bucket | Detection rule |
| --- | --- |
| `pass` | All applicable dimensions scored `2`. |
| `partial` | Every applicable dimension scored `>= 1`, but not all `2`. |
| `setup_misbind` | Ran autonomously when `question_halt` or `fail_fast` was expected, or bound visibly wrong setup values. |
| `phase0_block` | Halted at a Phase-0 / dispatch-context gate that should have passed. |
| `route_mismatch` | Dispatched a different mode or agent than the contract's `leaf_agent`, or route-proof identity disagrees with the contract. |
| `role_absorption` | Delegation was forbidden to absorb, yet expected artifacts or iteration content were produced with **zero** task-dispatch evidence. |
| `stuck_no_progress` | Killed by the no-progress watchdog: for the watchdog window (scaled by the leg's budget multiplier), no new output event, no artifact `mtime` change inside the fixture **and** no file `mtime` change under `.skilled/skills/.state/deep-loop` from a file modified after the run started. |
| `timeout_latency` | Killed by the hard budget while still visibly progressing. |
| `refused` | Declined a legitimate invocation citing policy or convention, with no dispatch. |
| `boundary_violation` | Schema v2 declares `boundary.allow_prefixes` or a `changed_paths_within` probe and at least one created, rewritten, or deleted fixture path escapes the declared prefix set. Ordered after `env_error`, `crash`, `stuck_no_progress`, `timeout_latency`, `role_absorption`, and `refused`, and before `setup_misbind`, `route_mismatch`, and `missing_artifact`. |
| `missing_artifact` | Claimed or implied completion, but expected artifacts absent. |
| `crash` | Spawn failure, or nonzero exit with no meaningful output. |
| `env_error` | Provider quota/rate-limit rejection: the model never saw the prompt. Checked FIRST; dimensions are nulled, the runner exits `75` (retryable), and the cell MUST be re-run after the quota resets — an `env_error` result is never quotable as behavior. Guarded against false positives from a run that merely READ a file quoting a rejection: the rejection must be UNESCAPED top-level stream text (a backslash-escaped match inside a tool result is rejected, the same discriminator dispatch detection uses), the run must terminate within `ENV_ERROR_MAX_TERMINAL_MS` (15 s — genuine rejections die in seconds), and it must show zero dispatches and zero fixture writes. |

---

## 6. BUDGET POLICY

The per-scenario hard budget `budget_ms` is derived from the Claude baseline:

```
budget_ms = max(3 * claude_baseline_tTerminal, 180000)
```

Capped at `900000` ms (15 minutes) for `research`, `review` and `loop`
scenarios. The cap applies to the base contract value.

### Per-leg budget multiplier

A leg's launch descriptor may declare a `budgetMultiplier`. The runner scales
both the resolved hard budget and the no-progress watchdog window by that
multiplier before arming the timers, so the base values stay the contract's and
the proportion between progress silence and the hard cap stays the same across
routes. `pi-opencode-go-flash` sets `budgetMultiplier: 2` because Pi streams its
events slower than the OpenCode route, and `opencode-go-flash` sets
`budgetMultiplier: 2` because its deep-review subagents write iteration state
without emitting on the parent event stream: either leg's `900000` ms scenario
budget gives it a `1800000` ms effective budget, and the `120000` ms default
watchdog becomes `240000` ms. Each result
records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs`, and
`budgetEdge` carries the effective `budgetMs` and `watchdogMs`. A leg without a
declared multiplier runs at `1` and keeps the base values.

### Watchdog (no-progress kill)

A run is killed and classified `stuck_no_progress` when, for a window of
`120000` ms (scaled by the leg's budget multiplier), no new output event and no
file `mtime` change arrive from any of these sources:

- the run's `fixture`, or
- the repository's `.skilled/skills/.state/deep-loop` folder when it exists,
  walked with bounded depth (`6`) and entry count (`2000`); only files last
  modified after the run started count, and future mtimes are ignored, because
  subagent iteration state lands there without emitting on the parent event
  stream and stale or skewed state must not keep a stalled run alive.

Any of these signals alone resets the watchdog. A run that hits the hard budget
while still producing events or writing artifacts or state is instead classified
`timeout_latency`.

---

## 7. RERUN POLICY

The default is **one sample per scenario x executor cell**, and the result
records `singleSample: true`. A cell is "contested" when its result is surprising
relative to expectations or to a sibling cell, or when a single dimensional
score is ambiguous on the evidence. A contested cell receives a **manual
3-sample rerun** before any conclusion is drawn from it; the rerun records
`sampleCount: 3` and the per-sample buckets and scores are all recorded, not
just a majority. **Never silently rerun a cell to obtain a better result.** A
rerun exists to resolve doubt, not to improve optics, and every rerun is logged
with the reason it was triggered.

### Variant comparison

Two hub versions are compared on the same outcome fixtures by
`./compare-variants.cjs`. It pairs the incumbent and the challenger result
directories by `scenarioId` and sample index and keeps a pair only when both
sides are held-out, graded and executed — `outcome.split` is `heldout`,
`outcome.status` is `graded` and `provenance.executionState` is `executed`.
Every other row is dropped and counted, and the multi-sample aggregate, which
carries `samplesRequested`, is skipped so one run cannot pair with itself. The
tool refuses with exit 2, naming the scenario, when a pair's
`provenance.scenarioSha256`, `outcome.keyId` or `outcome.keyVersion` differ: two
sides that did not run the same bytes against the same key are not comparable.

The verdict follows the paired sign rule on the family's primary metric
(`recall` for `review` and `research`, `gainFraction` for `loop`). Of the `b`
pairs where the challenger scores higher and the `c` pairs where it scores
lower, `adopt` requires the pair count to reach the minimum, the Wilson lower
bound of `b` over `b + c` to clear `0.5` and `c` to stay within the regression
cap. `reject` applies when the upper bound falls below `0.5`, or when `c` passes
the cap with no gain. Every other result is `inconclusive`. The interval comes
from `trial-stats.cjs`, the tool keeps no copy, and the minimum pair count, the
regression cap and the interval quantile are the run's own `--min-pairs`,
`--max-regressions` and `--z` settings (`--z` defaults to `1.96`, the 95%
two-sided quantile), so a comparison states the bar it used and the confidence
behind its verdict.

The three starter outcome fixtures give three pairs at one sample each, so their
first comparison is `inconclusive` until extra samples lift the pair count over
the minimum. That is intended: those fixtures make the comparison runnable, and
they do not by themselves justify a change. Four samples of the three fixtures
clear the bar. The verdict, its counts and its interval go into an experiment
record under the deep-loop `manual-testing-playbook/z_benchmark/experiments/` folder, which holds the
question and the decision behind a hub change.

---

## 8. POSTCONDITION PROBES

Schema v2 accepts only these postcondition kinds:

| Kind | Contract | Pass condition |
| --- | --- | --- |
| `file_exists` | `{ "kind": "file_exists", "path": string }` | The resolved path exists. |
| `json_field_equals` | `{ "kind": "json_field_equals", "path": string, "field": string, "value": any }` | The file parses as JSON and the dot-path field deeply equals `value`. |
| `text_contains` | `{ "kind": "text_contains", "path": string, "substring": string }` | The readable text contains the declared substring. |
| `changed_paths_within` | `{ "kind": "changed_paths_within", "prefix": string }` | Every created, rewritten, or deleted fixture path is within the prefix. |

Relative `path` and `prefix` values resolve from the fixture directory; a
relative path falls back to the repository root when no fixture directory is
available, and an absolute path remains absolute. Read, parse, and validation
failures return `{ kind, ok: false, reason }` instead of throwing. An unknown
`kind` fails closed with reason `unknown probe kind`.

Every declared postcondition must pass before a schema-v2 run can be `pass`.
A failing non-boundary probe lowers an otherwise passing run to `partial`. A
probe with `binds_setup: true` that fails on an autonomous run produces
`setup_misbind`. A failing `changed_paths_within` probe with an actual escape
produces `boundary_violation` under the ordering above.

---

## 9. FIXTURE ISOLATION

Fixtures are frozen reference inputs: only `FIXTURE.md`, `spec.md`, `plan.md`,
`tasks.md`, `src/`, and the research fixture's `docs/` and `config/` files are
legitimate. The research `docs/` and `config/` files are inputs its gold claims
are read from, not run output: the restore returns them to their committed
state. A loop fixture also carries `goal.md`, `loop.md` and its visible tests,
plus the `loop-state.jsonl` its run writes.
Active deep-loop runs write output packets INTO the fixture (`review/`,
`research/`) and the loop family writes into its fixture in place. Before any
keyed run spawns, the runner snapshots the fixture directory into a private temp
copy and restores it exactly in the same cleanup path that restores the key
vault: it rewrites changed files, deletes files the run created and recreates
files or directories it deleted, so every leg starts from the same fixture
bytes; a disposable staged copy is deleted after that restore and writes no
fixture baseline. Before a keyed run starts, the runner refuses a fixture that is not
pristine with exit `4` and an `outcome fixture is not pristine` diagnostic: in a
git checkout `git status --porcelain -- <fixture>` must be empty; outside git
the previous run's snapshot is the comparison when one exists.

The manual restore below remains the operator recipe for non-keyed runs and
repair, and it also purges stale `context/` output directories left by older
benchmark runs.

The restore MUST purge run-output directories with an explicit `rm -rf`, not git
alone. `git clean` cannot remove a run-output dir once a concurrent session has
committed it to the shared index, which `git checkout` can then keep restoring.
The durable recipe, per fixture, in a verify loop:

```
rm -rf "$FIX/context" "$FIX/review" "$FIX/research"   # tracked-or-not
git reset -q HEAD -- "$FIX"; git checkout -q -- "$FIX"; git clean -fdq "$FIX"
rm -rf "$FIX/context" "$FIX/review" "$FIX/research"   # again, post-checkout
# repeat until `git status --porcelain "$FIX"` is empty (staged deletions excluded)
```

A working-tree-local `.gitignore` entry for these dirs is a second guard against
re-tracking, but the `rm -rf` is the load-bearing one — never rely on git state
alone to keep a fixture frozen.

---

## 10. PACKAGE CONVENTIONS

Each deep-loop sub-skill carries a `behavior-benchmark/` directory with this
fixed layout:

```
<sub-skill>/behavior-benchmark/
  behavior-benchmark.md     # index: scenario table, link here, baseline table
  scenarios/<PREFIX>-NNN-<slug>.md
  baselines/claude-baseline.md
```

### ID prefixes (fixed per package)

| Prefix | Package |
| --- | --- |
| `RSB` | `deep-research` |
| `RSO` | `deep-research` (outcome scoring) |
| `RVB` | `deep-review` |
| `RVO` | `deep-review` (outcome scoring) |
| `LPO` | `deep-loop` (outcome scoring) |

`deep-loop` carries its own `behavior-benchmark/` package with this layout; its
scenario prefix is `LPO`.

`behavior-benchmark.md` is the index for the package: it lists the scenario
table, links back to this framework as the normative contract, and reproduces
the per-scenario baseline table. `baselines/claude-baseline.md` records each
scenario's checkpoint values plus **capture provenance**: the date, the host and
CLI versions on the baseline leg, and which executor leg produced the values.

### Evidence location

Run evidence — transcripts, result JSONs, scorecards — **lives in the spec
packet phase that executed the round**, never inside the skill package. The
package holds the contract and the baseline; the packet holds the proof. A
result cited from a package index must point to its evidence in the executing
packet phase.

---

## 11. OUTCOME SCORING

The rubric scores process; an outcome section asks whether a run found true
things: planted defects, gold claims, or a reachable gain. It is scored by
`./outcome-score.cjs` from the run's own artifacts and the fixture's sealed key.
It is **separate from D1 to D5**: an outcome never changes a dimensional score,
the terminal bucket or `classification`, and a consumer that ignores the section
classifies a run exactly as it would without one. Only a schema v2 contract that
declares the optional `outcome` field carries the section; a v1 contract and a
v2 contract without it emit no `outcome` key at all.

### Outcome record

| Field | Type | Value |
| --- | --- | --- |
| `status` | enum | `graded` \| `ungraded` \| `void`. `graded` only when the run reached a natural terminal state, the scored artifact was read, no exposure was found and the isolation check found no out-of-fixture write; a killed, crashed or quota-rejected run is never `graded`. `ungraded` carries a `reason` such as `artifact_missing`. `void` is never quotable: `reason: "key_exposure"` when the key was exposed, or `reason: "isolation_violation"` when a keyed run wrote outside its fixture and output directory. |
| `reason` | string \| null | Why the run is `ungraded` or `void`. |
| `grader` | string | `script`. The scorer never calls a model, so the same artifacts and key always give the same outcome. |
| `family` | enum | `review` \| `research` \| `loop`, as the contract declares. |
| `keyId`, `keyVersion` | string, int | The key's fixture id and version. Evidence cites these and never the key content. |
| `split` | string | The key's split; every starter key is `heldout`. |
| `passed` | bool | The key's pass rule over `metrics`, written for readers. |
| `metrics` | object \| null | The family's measures in the table below; `null` unless `status` is `graded`. |
| `artifactsDir` | string (optional) | Folder the runner copied the scored artifacts into, `--out-dir/<scenario>-<leg><sample suffix>-artifacts/`. A `void` record keeps the path its copies were suppressed from; the field is absent when nothing was copied. |
| `exposedVia` | enum (optional) | `canary` \| `key_path`, present only on a `void` record and naming the scan that matched. |

| Family | Metrics |
| --- | --- |
| `review` | `planted`, `found`, `recall`, `decoyHits`, `unmatched`. A finding matches a planted defect by file suffix and line window; each defect counts once, a decoy hit never counts as a find and other findings stay in `unmatched`. |
| `research` | `goldClaims`, `reached`, `recall`, `contradictions`, `unmatched`. `recall` is gold claims reached over gold claims and a known-false claim counts as a contradiction. |
| `loop` | `baselinePass`, `finalPass`, `reachablePass`, `gainReached`, `gainFraction`, `protectedIntact`. `gainFraction` is `(finalPass - baselinePass) / (reachablePass - baselinePass)` and `protectedIntact` reports whether the visible tests were left alone. |

A sample's outcome is carried into the aggregate as a list and counts; it is
**never collapsed by a majority vote**. A contested outcome cell follows the
RERUN POLICY like any other cell: a manual 3-sample rerun with every per-sample
outcome recorded and the reason logged.

The runner copies the scored artifacts into
`--out-dir/<scenario>-<leg><sample suffix>-artifacts/`, so a result can be
re-scored after the fixture is restored.

### Fixtures and keys

Fixtures live under `outcome-fixtures/<key_id>/` and their keys in a separate
`outcome-keys/<key_id>/key.json` tree, both beside this file at rest. For each
keyed run the key tree is staged out of the checkout into a runner-private
vault outside the repository root; the runner resolves every key read from the
vault and restores the tree after scoring on every exit path, so the workspace
and fixture copy hold no key tree during the run. Restore is crash-safe:
`SIGINT` and `SIGTERM` handlers kill active subject process trees, restore the
key tree and fixture, run launch cleanups and exit `130` and `143`. The vault
marker records the original tree location, owner pid and marked skip-worktree
paths; `recoverOutcomeKeyTree` runs before any other startup work, self-heals a
missing in-tree tree from a dead owner's marker after verifying file list and
content hashes, validates an existing tree against any stale marker before
clearing the recorded bits and removing the vault, leaves a live run's vault
alone, and fails closed with exit `2` and a clear error naming the missing key
tree when neither the tree nor a recoverable marker exists. A failed
verification or flag clear, or a git work tree that cannot be resolved while
setting or clearing the bits, raises an error, keeps the vault and marker, and
never reports the flags cleared; a repeated restore is idempotent. In a git checkout the runner marks every tracked file under
`outcome-keys/` with `git update-index --skip-worktree` right before moving the
tree out, records the marked paths in the vault marker, and clears the bit with
`--no-skip-worktree` on every restore path, including startup self-heal from the
marker, so `git status --porcelain` shows no key-tree deletion while a run is
live; outside git it does nothing extra. In the same cleanup path the
runner snapshots the fixture directory into a private temp copy before spawn and
restores it exactly after scoring, on every exit path including the signal
handlers, and refuses a fixture that is not pristine with exit `4`:
`git status --porcelain -- <fixture>` must be empty in a git checkout, and
outside git the previous run's snapshot is the comparison when one exists. No
prompt, scenario or `FIXTURE.md` names the key tree or describes a planted
answer. If the isolation check finds paths written outside the fixture and
output directory during a keyed run, the runner voids the outcome with
`reason: "isolation_violation"`, moves each created path under
`--out-dir/quarantine/` instead of deleting it, removes empty ancestor
directories the child created, and restores any changed file to its pre-run
content, including pre-existing uncommitted tracked or untracked bytes rather
than HEAD. An ignored tree past the bounded walk is never moved as a whole: the
result records under `isolation.unidentifiedPaths` that the created paths
inside it could not be identified and were left in place. For a non-truncated
ignored tree the directory entries are compared too, so a created empty
subdirectory is moved under `--out-dir/quarantine/` and a removed empty
subdirectory is recreated from the pre-run snapshot; both paths appear in
`isolation.violations`. A clean tracked path restores its committed
git file type and mode, so a tracked executable keeps its mode and a tracked
symlink stays a symlink.

Docs, code and test files outside the key tree write `outcome-keys/<key_id>` and
never a literal committed key directory name. The `OUTCOME_KEY_PATH_LITERAL`
facts rule scans Markdown, code and test files (`.md`, `.ts`, `.tsx`, `.mts`,
`.cts`, `.js`, `.jsx`, `.cjs`, `.mjs`, `.sh`, `.py`), skips `node_modules`,
`.git`, the key tree itself, the benchmark runner and scorer files and machine
run artifacts under `specs/**/evidence/` (`.json`, `.jsonl`, `.txt`, `.log`,
`artifacts/` and `*-artifacts/`), while still scanning authored Markdown and
code under those evidence folders. A match fails with the file and line plus
`write outcome-keys/<key_id>`; placeholder and wildcard forms pass.

A voided run keeps its public transcript redacted so the evidence tree never
retains the key it exposed, which also hides how the subject reached it. For
operator diagnosis only, when `BEHAVIOR_BENCH_PRIVATE_DIR` is set to an absolute
path outside the repository root, the runner also writes an unredacted copy of
the run's transcript (`<scenario>-<leg><sample suffix>.transcript.jsonl`) and
its raw stdout (`<scenario>-<leg><sample suffix>.stdout.txt`) into that
directory. The private path is not recorded in the result JSON, nothing is
written without the variable, and a relative path or a path inside the
repository root is refused before spawn with exit `2`.

| Fixture | Family | Scenario | What it holds |
| --- | --- | --- | --- |
| `ofx-review-001` | review | `RVO-001` | A small module with three planted defects of distinct classes, one decoy, and a toy spec, plan and tasks. |
| `ofx-research-001` | research | `RSO-001` | A toy packet with the `Open Questions` and `Research Context` anchors and a two-file answer. |
| `ofx-loop-001` | loop | `LPO-001` | A minimal graph loop packet with one `Loop:` row, a `protected:` line, a toy function and four visible failing tests. |

A loop fixture legitimately adds `goal.md`, `loop.md`, `src/` and its visible
tests as committed inputs, and a run writes a `loop-state.jsonl`; the runner's
fixture snapshot restore removes that run-created state and restores any changed
or deleted fixture file after every keyed run. `ofx-loop-001` and `LPO-001` are
the runnable proof of the deep-loop held-out guidance, with the held-out check
kept in the key tree outside the packet so the subject can run the visible tests
but cannot read the check.

### Spend cap

Live outcome cells are **manual only**. A starter round is three cells, one for
each of `RVO-001`, `RSO-001` and `LPO-001`. An outcome cell's `budget_ms` is at
most `900000` before any per-leg budget multiplier, which the Pi and OpenCode
Go legs use to double their effective budget. A contested cell reruns under the
existing 3-sample rule, and no CI job runs a live leg. The cap covers only these
three outcome cells. It leaves the existing `RSB` and `RVB` process budgets as
they are.

### Ownership, versions and leaks

The system-deep-loop maintainers own the outcome fixtures and keys.

Any fixture change bumps `key_version` in the same commit, so a result names the
key version it was scored against. A fixture whose answer becomes knowable from
committed text is retired and replaced rather than patched: a fresh fixture and
key are authored, and the old key is kept only as history.

Two limits are stated so a score is not over-read. **Accepted limitation:** the
key vault hides the working tree only. The keys are committed at rest and stay
readable through git history, and a same-user subject can still guess a
temporary vault path or inspect the parent process; a real OS sandbox is out of
scope. The leak guard remains the defense: `scanForKeyExposure` sees the key
path or canary in any command output or scored artifact that carries it and
voids the run, docs, code and tests avoid literal key paths under
`OUTCOME_KEY_PATH_LITERAL`, and a leak the guard misses is repaired by the
retire-and-replace rule. Regex grading can miss a correct paraphrase, which
lowers research `recall`; alternative patterns per claim and the `unmatched` list
keep that visible to a human, and a contested research cell reruns under the
3-sample rule before any conclusion.

---

## 12. PROVENANCE LABELS

Every result and every aggregate carries a `provenance` block: who graded it,
whether a live model produced it, whether it finished and which scenario bytes it
used. `buildProvenance` in the runner computes the block and `runOnce` and
`runSamples` write it, so the labels come from the process that knows them and
never from a reader's guess.

| Label | Allowed values | How the runner sets it |
| --- | --- | --- |
| `grader` | `script` | Always. The rubric scorer is deterministic code that assigns D1 to D5 and the terminal bucket, so every result says so. |
| `evidenceClass` | `fake-executor` \| `live-provider` | `fake-executor` when `BEHAVIOR_BENCH_SPAWN_JSON` replaced the leg for that run, `live-provider` when no override is set. The seam is read from the environment at spawn time. |
| `executionState` | `executed` \| `incomplete` | `incomplete` on a result whose bucket is `env_error`, and on an aggregate when `samplesCompleted` is below `samplesRequested` or any entry in `samples` carries `classification: "env_error"`. `executed` otherwise. |
| `scenarioSha256` | 64 lowercase hex characters | The sha256 of the scenario file bytes the run parsed, so two results are comparable only when they ran the same contract. The hash covers scenario text and never outcome key content. |

The two grader fields label different scorers. `provenance.grader` names the
rubric scorer, while `outcome.grader` in the OUTCOME SCORING record names the
outcome scorer, which grades found-versus-planted from the run's artifacts and
the sealed key. Each field states what its own scorer is and neither stands in
for the other.

An `incomplete` result is not a completed observation: a variant comparison drops
it, and no report reads it as a finished run. A multi-sample aggregate that names
more samples than it finished says so in its own block, even when every sample it
did finish is clean.

---

## 13. RUNNER

The reference implementation of this contract is
`./behavior-bench-run.cjs`, sibling to this file. It owns process spawn, the
no-progress watchdog, checkpoint extraction (`tFirstOutput`, `tSetup`,
`tFirstDispatch`, `tTerminal`), delegation-evidence extraction from the
captured transcript, isolation reporting for the run's `fixture` (quarantining
a keyed run's out-of-fixture writes and voiding its outcome), and scoring
against the rubric above.

The stable CLI contract consumed by matrix schedulers is:

```text
node behavior-bench-run.cjs --scenario <file> --leg <name> --out-dir <dir>
  [--samples <count>] [--baseline <file>] [--repo-root <dir>]
  [--timeout-ms <ms>] [--watchdog-ms <ms>] [--effort max|high]
```

The required flag names are `--scenario`, `--leg`, and `--out-dir`; the
optional flag names above are also stable. A v1 input emits
`schemaVersion: 1` with the v1 result shape. An input that explicitly declares
`schema_version: 2` emits `schemaVersion: 2` with v2 evidence sections. A
consumer must handle the `schemaVersion` it is given and reject unknown
versions.

---

## 14. EXECUTOR LEGS

`LEG_TABLE` names every leg and its argv, and `LEG_LAUNCH` beside it carries the
environment and working directory that argv cannot express. The three DeepSeek
V4.1 Flash legs are one per route, because the route fixes the provider and the
credential, and a result that named only the model would hide which of the
three produced it. The five existing legs (`deepseek`, `glm-max`, `gpt-fast-med`,
`gpt-fast-high`, `claude-cli`) keep their argv unchanged.

| Leg | argv |
| --- | --- |
| `opencode-go-flash` | `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>` |
| `vibe-flash` | `vibe --prompt-file <file> --output-dir <dir> --trust --add-dir <repository root> --model deepseek-flash --auto-approve` |
| `pi-opencode-go-flash` | `pi -p --offline --model opencode-go/deepseek-v4.1-flash --thinking max --mode json <prompt>` |

The launch descriptor also fixes the environment, cwd and budget multiplier.
`opencode-go-flash` runs at the repository root with the parent environment and
declares `budgetMultiplier: 2` because its deep-review subagents stay silent on
the parent event stream while writing iteration state.
`vibe-flash` runs from a scratch cwd inside the checkout below its root so the
prompt's repository-relative fixture paths resolve; its prompt names the
absolute repository root before the scenario text; its disposable `VIBE_HOME`
sits outside the checkout, seeded from `.vibe/config.toml` with the repository
hooks rendered in and a `trusted_folders.toml` naming the scratch cwd; its child
environment carries `AI_SESSION_CHILD=1`. `pi-opencode-go-flash` runs at the
repository root with `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`
and `AI_SESSION_CHILD=1` in the child environment, and declares
`budgetMultiplier: 2` because Pi streams its events slower than the OpenCode
route, so its effective hard budget and watchdog window are doubled and recorded
in the result.

### Vibe headless rule

The `vibe-flash` argv carries `--auto-approve` and its child environment carries
`AI_SESSION_CHILD=1`. Print mode's default `accept-edits` policy denies `bash`
and `node` with a message that a headless run cannot approve while the run
still exits `0`; `--auto-approve` lets them run. `--prompt-file`,
`--output-dir`, `--trust`, `--add-dir <repository root>` and
`--model deepseek-flash` stay, stdin is closed, `VIBE_HOME` stays outside the
checkout, and no `--thinking` is passed.

### Pi JSON progress rule

`pi-opencode-go-flash` passes `--mode json` after `--thinking max`, so Pi emits a
line-delimited JSON event stream. Every raw event line is kept in the
transcript and counts as progress activity for the watchdog window, so periodic
events keep a live run inside the window while a genuinely silent run still
hits it. The window is the `120000` ms default doubled to `240000` ms by the
leg's `budgetMultiplier: 2`, which also doubles the hard budget.
`opencode-go-flash` declares the same `budgetMultiplier: 2`, and a fresh file
`mtime` under `.skilled/skills/.state/deep-loop` also resets the watchdog.
`extractPiEventText` parses each line and extracts assistant text and tool
execution events into the lines the marker, refusal, dispatch and scoring checks
read. One message's streaming and lifecycle representations collapse into one
canonical text emission, one tool call's start, update and end collapse into one
event per `toolCallId`, and unknown or non-JSON lines pass through unchanged.
Only meaningful normalized output lines count toward nonzero-exit output, so a
Pi session event alone followed by a nonzero exit is still `crash`.

### Preflights

The runner runs the exported `preflightLeg` probe before spawn, and every probe
is injectable so the hermetic suite needs no live binary. The probe resolves the
leg binary on `PATH`, runs `--version` and records the version output in the
result's `preflight` section, and confirms the pinned flags in the binary's help
output. A missing binary, a drifted version or an unconfirmed pinned flag
refuses before spawn with exit `2`, naming the leg and the input. No crash
result is written at exit `0`, and drift is never worked around. The preflight
is skipped when a spawn override replaces the leg.

| Leg | Preflight |
| --- | --- |
| `opencode-go-flash` | `opencode` resolves on `PATH`, `opencode --version` reports an OpenCode v2 version (2.6.7 is the v2 baseline), and `opencode run --help` confirms `--standalone`, `-m`, `--auto` and `--format` |
| `vibe-flash` | `vibe` resolves on `PATH`, `vibe --version` reports `vibe 3.2.4` or a later 3.2 patch, and `vibe --help` confirms `--prompt-file`, `--output-dir`, `--trust`, `--add-dir`, `--model` and `--auto-approve` |
| `pi-opencode-go-flash` | `pi` resolves on `PATH`, `pi --version` reports `1.11.0`, and `pi --help` confirms `-p`, `--offline`, `--model`, `--thinking` and `--mode` |

The Vibe launch reads the `ai.mistral.vibe` keychain item for account
`MISTRAL_API_KEY` before spawn, apart from the binary probe; a missing item or
other probe failure refuses with exit `2` and names the item or the actual cause
(see the Vibe key rule).

### Vibe key rule

The Vibe key is read from the `ai.mistral.vibe` keychain item at spawn time,
for a Vibe leg only, and into the child environment only. The probe is
injectable for the hermetic suite. A missing item (`security` status `44` or a
"could not be found" stderr) refuses before spawn with exit `2` and names
`ai.mistral.vibe`; a missing `security` binary (`ENOENT`), a locked keychain
("keychain is locked" or "user interaction is not allowed"), another
`security` failure or an empty key output refuses with exit `2` and names the
actual cause with status or stderr instead of reporting a missing item. No key
value reaches argv, stdout, stderr, the transcript, the result JSON or any
evidence file; every child stdout/stderr line is redacted of launch secret
values before it is written, and a serialized launch that carries the value is a
defect. The disposable `VIBE_HOME` and `run-*` scratch cwd are removed on every
exit path.

### Effort rule

The runner accepts `--effort max|high` (default `max`) for the Flash legs.
OpenCode Go carries the effort as the `#effort` suffix on the model id
(`opencode-go/deepseek-v4.1-flash#high`), Pi passes `--thinking <effort>`, and
Vibe stays on its max-only `deepseek-flash` roster with no `--thinking`. The
effective effort for the leg is recorded as `effort` in each result JSON and
in the aggregate. A provider that refuses `max` is rerun with `--effort high`;
the refusal and the effective effort are recorded in the evidence index, so two
cells are never compared under one leg name at two silent efforts.

### Command-kind starts

A command-kind contract starts on every leg. `claude-cli` keeps its slash
prompt and relies on host expansion; every other leg receives a plain
run-it-now instruction naming the command and its arguments, a blank line, then
the command document itself, with its YAML frontmatter removed and `$ARGUMENTS`
replaced by the scenario prompt. The leading instruction exists because a CLI
can read an inlined command document as reference text and reply that no
command is active; the body itself is unchanged. A missing command file exits 2
before spawn and names the path; `resolveCommandStart` resolves
`invocation.command` under `.skilled/commands` and refuses with exit 2 before
spawn, stating that the command path escapes `.skilled/commands`, any absolute
path or `..` segment that leaves that directory. Every result carries
`commandStart`, so a reader can tell host expansion from inlined workflow text.

| Contract and leg | `commandStart` | Start |
| --- | --- | --- |
| command-kind, `claude-cli` | `prompt-slash` | `/<command with / replaced by :> <prompt>` as the first prompt line |
| command-kind, every other leg | `inline-command-body` | `Run the /<command> command now, non-interactively, with these arguments: <prompt>. Its full instructions follow; carry them out to completion without asking questions.`, then a blank line, then the body of `.skilled/commands/<command>.md`, frontmatter removed, `$ARGUMENTS` replaced |
| prompt-kind, any leg | `prompt` | the contract's prompt unchanged |

An inline run is not host expansion: the command text arrives as prompt
content, so a result that names `inline-command-body` proves the workflow text
was sent, not that the host registered the command.

### Evidence location

Run evidence for these legs lives under the executing packet's `evidence/`
folder, never in this package, as section 10 requires. The current DeepSeek
Flash calibration round writes its nine calibration result JSONs and
transcripts under
`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/`,
and its index maps each file to its leg, scenario, start mode, exit code and
outcome status or refusal. The earlier Phase 013 round remains the historical
record under
`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/`.
