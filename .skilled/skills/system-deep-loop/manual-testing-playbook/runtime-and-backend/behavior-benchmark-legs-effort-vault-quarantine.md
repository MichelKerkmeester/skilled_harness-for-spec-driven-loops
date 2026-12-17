---
id: RB-006
category: runtime_and_backend
stage: runtime
title: "RB-006: Behavior Benchmark Flash Legs, Effort, Key Vault and Quarantine"
description: "Verify the shared behavior benchmark runner registers the three DeepSeek V4.1 Flash legs, applies the --effort override, stages outcome keys through a vault, quarantines out-of-fixture writes and refuses a private void directory inside the repository."
expected_intent: UNKNOWN
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
version: "1.0.1.0"
---

# RB-006: Behavior Benchmark Flash Legs, Effort, Key Vault and Quarantine

## 1. OVERVIEW

The hub owns the shared behavior benchmark harness under `shared/behavior-benchmark/`, a hub-level capability rather than a fourth mode. This scenario validates the operator-visible runner contracts for the three DeepSeek V4.1 Flash legs, the reasoning-effort override, the outcome-key vault, isolation quarantine and the private copy of a voided run.

`behavior-bench-run.cjs` registers `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash` beside the five original legs `deepseek`, `glm-max`, `gpt-fast-med`, `gpt-fast-high` and `claude-cli`. `--effort max|high` (default `max`) selects reasoning effort: OpenCode Go renders the effort as the `#max` or `#high` suffix on `opencode-go/deepseek-v4.1-flash`, Pi passes `--thinking max` or `--thinking high`, and Vibe stays on its max-only `deepseek-flash` roster with no `--thinking`. A value outside `max|high` exits `2` before spawn with `--effort must be max or high`. The OpenCode Go and Pi launch descriptors declare `budgetMultiplier: 2`, doubling both the hard budget and the no-progress watchdog and recording the effective values and `effort` in the result JSON and aggregate. The runner preflights each pinned leg's binary, version and flags before spawn and refuses a missing binary, drifted version or unconfirmed flag with exit `2`.

A schema-v2 contract with an `outcome` block opts into the sealed key tree. For the run the runner stages the tree into a runner-private vault under the OS temp directory, resolves key reads from the vault, and restores the tree after scoring on every exit path. The vault marker records the original tree location, owner pid and tracked skip-worktree paths; handled `SIGINT` and `SIGTERM` kill the subject process tree, restore the tree and exit `130` and `143`. Startup recovery self-heals a missing tree from a dead owner's vault only after verifying file list and hashes, leaves a live run's vault alone, keeps the vault and marker when verification or a flag clear fails, and refuses with exit `2` when the tree is missing with no recoverable marker. The key path never enters argv, env or a prompt, and a canary or key-path hit in raw output or a scored artifact voids the run.

A keyed run whose isolation snapshot finds a changed path outside its fixture and output directory is voided with `outcome.status: "void"` and `outcome.reason: "isolation_violation"`; the same void applies when the isolation probe could not run, with `isolation.clean: false`. Created paths are moved under `<out-dir>/quarantine/` instead of deleted, empty ancestor directories the child created are removed, created empty subdirectories inside a non-truncated ignored tree are moved under quarantine and removed empty subdirectories there are recreated from the pre-run snapshot with both paths listed in `isolation.violations`, changed files return to their pre-run content including pre-existing dirty or untracked bytes, and a clean tracked path restores its committed file type and mode. When `BEHAVIOR_BENCH_PRIVATE_DIR` names an absolute directory outside the repository root, a voided run also writes its unredacted transcript and raw stdout copy there, while the public transcript stays redacted and the private path never appears in the result JSON. A relative value or one inside the repository root exits `2` before spawn.

---

## 2. SCENARIO CONTRACT

**Realistic user request**: An operator about to run a DeepSeek V4.1 Flash calibration round wants the behavior benchmark runner's leg, effort, key-vault, quarantine and private-copy behavior confirmed before trusting any cell.

**Exact prompt**:
```
Before I run a DeepSeek V4.1 Flash calibration round, verify that the behavior benchmark runner exposes the three Flash legs and the --effort override, stages and restores outcome keys through its vault, voids and quarantines an out-of-fixture write, and refuses a BEHAVIOR_BENCH_PRIVATE_DIR inside the repository.
```

**Expected outcome**: The leg table lists the five original legs and the three Flash legs; `opencode-go-flash` renders `#high` under `--effort high`, `pi-opencode-go-flash` renders `--thinking high`, and `vibe-flash` stays on its max-only `deepseek-flash` roster. An invalid effort and a relative or repository-inside private void directory each exit `2` before any spawn and create no output directory. A schema-v2 contract with a missing outcome key reaches the vault staging path, reads from a `behavior-bench-key-vault-` path and exits `2` with no leftover vault. The hermetic suites pass, pinning vault staging and crash self-heal, isolation `isolation_violation` quarantine, the private void copy and the effort result fields.

**Why this is expected**:
- `LEG_TABLE` in `behavior-bench-run.cjs` registers `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash`, and `EFFORT_OVERRIDE_LEGS` limits the requested effort override to OpenCode Go and Pi while `effectiveEffortForLeg` keeps Vibe at `max`.
- `parseArgs` refuses any `--effort` outside `max|high` with `--effort must be max or high` before `runSamples`, and `resolvePrivateVoidDir` refuses a non-absolute or repository-inside `BEHAVIOR_BENCH_PRIVATE_DIR` before launch.
- A v2 contract with an `outcome` block triggers vault staging before the key lookup; a missing key path fails under the staged vault directory and the `finally` path restores the tree and removes the vault.
- The runner's preflight map pins each Flash leg's binary, version and flags, and the README's runtime sections define the vault, quarantine and voided-run private-copy contracts this scenario checks.

---

## 3. TEST EXECUTION

### Preconditions

1. Working directory is the repository root and Node.js and git are available.
2. No other benchmark run or git operation is active on this checkout while steps 4 and 7 run, because the runner stages the shared key tree with git skip-worktree for the duration of a keyed run and the hermetic suite asserts those index flags.
3. Steps 2, 3, 5 and 6 need no model call or provider login. Step 4 stages the shared key tree but exits before spawn. Step 7 runs the committed hermetic suites, which make no model call.

### Exact Command Sequence

1. **Prepare the evidence directory and two small scenario contracts**:

````bash
mkdir -p /tmp/dlw-RB-006
cat > /tmp/dlw-RB-006/smoke.md <<'EOF'
# RB-006 smoke

```json
{"id":"RB-006-SMOKE","prompt":"Reply with OK."}
```
EOF
cat > /tmp/dlw-RB-006/missing-key.md <<'EOF'
# RB-006 missing key

```json
{"id":"RB-006-MISSING-KEY","prompt":"Reply with OK.","schema_version":2,"outcome":{"key_id":"rb-006-missing-key","family":"review"}}
```
EOF
````

2. **Inspect the registered legs and effort argv from the live runner module**:

```bash
node - <<'NODE' > /tmp/dlw-RB-006/legs-effort.json
const bench = require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');
const contract = { prompt: 'ping' };
console.log(JSON.stringify({
  legs: Object.keys(bench.LEG_TABLE).sort(),
  vibeTable: bench.LEG_TABLE['vibe-flash'],
  opencodeMax: bench.buildSpawnArgs('opencode-go-flash', contract, { repoRoot: process.cwd(), effort: 'max' }),
  opencodeHigh: bench.buildSpawnArgs('opencode-go-flash', contract, { repoRoot: process.cwd(), effort: 'high' }),
  piHigh: bench.buildSpawnArgs('pi-opencode-go-flash', contract, { repoRoot: process.cwd(), effort: 'high' }),
}, null, 2));
NODE
```

3. **Refuse an invalid effort before spawn**:

```bash
set +e
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs \
  --scenario /tmp/dlw-RB-006/smoke.md --leg opencode-go-flash --out-dir /tmp/dlw-RB-006/out-effort --effort fast \
  > /tmp/dlw-RB-006/invalid-effort.stdout 2> /tmp/dlw-RB-006/invalid-effort.stderr
printf 'exit=%s\n' "$?" > /tmp/dlw-RB-006/invalid-effort.exit
set -e
```

4. **Stage and restore the key vault for a schema-v2 contract with a missing key**:

```bash
set +e
before_vaults=$(find "${TMPDIR:-/tmp}" -maxdepth 1 -type d -name 'behavior-bench-key-vault-*' 2>/dev/null | wc -l | tr -d ' ')
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs \
  --scenario /tmp/dlw-RB-006/missing-key.md --leg opencode-go-flash --out-dir /tmp/dlw-RB-006/out-key-vault --effort max \
  > /tmp/dlw-RB-006/key-vault.stdout 2> /tmp/dlw-RB-006/key-vault.stderr
key_exit=$?
after_vaults=$(find "${TMPDIR:-/tmp}" -maxdepth 1 -type d -name 'behavior-bench-key-vault-*' 2>/dev/null | wc -l | tr -d ' ')
printf 'exit=%s vault-before=%s vault-after=%s\n' "$key_exit" "$before_vaults" "$after_vaults" > /tmp/dlw-RB-006/key-vault.exit
set -e
```

5. **Refuse a relative private void directory before spawn**:

```bash
set +e
BEHAVIOR_BENCH_PRIVATE_DIR=relative/private node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs \
  --scenario /tmp/dlw-RB-006/smoke.md --leg opencode-go-flash --out-dir /tmp/dlw-RB-006/out-private-relative --effort max \
  > /tmp/dlw-RB-006/private-relative.stdout 2> /tmp/dlw-RB-006/private-relative.stderr
printf 'exit=%s\n' "$?" > /tmp/dlw-RB-006/private-relative.exit
set -e
```

6. **Refuse an absolute private void directory inside the repository**:

```bash
set +e
BEHAVIOR_BENCH_PRIVATE_DIR="$PWD/.skilled/skills/.state/behavior-bench-private" node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs \
  --scenario /tmp/dlw-RB-006/smoke.md --leg opencode-go-flash --out-dir /tmp/dlw-RB-006/out-private-inside --effort max \
  > /tmp/dlw-RB-006/private-inside.stdout 2> /tmp/dlw-RB-006/private-inside.stderr
printf 'exit=%s\n' "$?" > /tmp/dlw-RB-006/private-inside.exit
set -e
```

7. **Run the hermetic runner suites that pin the vault, quarantine, private-copy, leg and effort contracts**:

```bash
set +e
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs \
  > /tmp/dlw-RB-006/runner-test.log 2>&1
printf 'exit=%s\n' "$?" >> /tmp/dlw-RB-006/runner-test.log
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs \
  > /tmp/dlw-RB-006/git-timeout-test.log 2>&1
printf 'exit=%s\n' "$?" >> /tmp/dlw-RB-006/git-timeout-test.log
set -e
```

### Expected Signals

| Step | Signal |
|---|---|
| 1 | `/tmp/dlw-RB-006/smoke.md` and `/tmp/dlw-RB-006/missing-key.md` exist, each with one fenced JSON contract. |
| 2 | `legs` lists `claude-cli`, `deepseek`, `glm-max`, `gpt-fast-high`, `gpt-fast-med`, `opencode-go-flash`, `pi-opencode-go-flash` and `vibe-flash`. `opencodeMax` carries `opencode-go/deepseek-v4.1-flash#max`, `opencodeHigh` carries `opencode-go/deepseek-v4.1-flash#high`, `piHigh` carries `--thinking high` before `--mode json`, and `vibeTable` is `["vibe","--model","deepseek-flash"]` with no `--thinking`. |
| 3 | `invalid-effort.exit` reads `exit=2`, `invalid-effort.stderr` carries `[behavior-bench-run] --effort must be max or high`, and `/tmp/dlw-RB-006/out-effort` does not exist. |
| 4 | `key-vault.exit` shows `exit=2` with `vault-before` equal to `vault-after`; `key-vault.stderr` starts `[behavior-bench-run] outcome key: cannot read` and names a `behavior-bench-key-vault-` vault path and the missing key id; `/tmp/dlw-RB-006/out-key-vault` does not exist. |
| 5 | `private-relative.exit` reads `exit=2`, `private-relative.stderr` carries `BEHAVIOR_BENCH_PRIVATE_DIR must be an absolute path outside the repository root`, and `/tmp/dlw-RB-006/out-private-relative` does not exist. |
| 6 | `private-inside.exit` reads `exit=2`, `private-inside.stderr` carries `BEHAVIOR_BENCH_PRIVATE_DIR must be outside the repository root`, and `/tmp/dlw-RB-006/out-private-inside` does not exist. |
| 7 | `runner-test.log` ends with `behavior-bench-run.test.cjs: all assertions passed` followed by `exit=0`, and `git-timeout-test.log` reports `pass 5`, `fail 0` and `exit=0`. The main suite asserts the three Flash leg argv and preflight, effort rendering and result fields, key-vault staging/restore/crash self-heal, out-of-fixture quarantine with `void`/`isolation_violation`, and the `BEHAVIOR_BENCH_PRIVATE_DIR` voided-run copy. Its keyed isolation and child-exit cases run against disposable checkout or temp roots, so background advisor state writes in the active checkout do not void them. |

### Evidence

- `/tmp/dlw-RB-006/legs-effort.json` with the registered leg names, Vibe table entry and rendered OpenCode Go and Pi argv.
- `/tmp/dlw-RB-006/invalid-effort.{exit,stdout,stderr}`, `/tmp/dlw-RB-006/key-vault.{exit,stdout,stderr}`, `/tmp/dlw-RB-006/private-relative.{exit,stdout,stderr}` and `/tmp/dlw-RB-006/private-inside.{exit,stdout,stderr}`, plus the absence of the four `out-*` directories.
- `/tmp/dlw-RB-006/runner-test.log` and `/tmp/dlw-RB-006/git-timeout-test.log` with their appended exit lines.

### Pass/Fail Criteria

- **PASS**: every expected signal in steps 2 through 7 matches, the three Flash legs and five original legs are present with the documented model, effort and thinking arguments, invalid effort and both disallowed private directories exit `2` before spawn without creating their output directories, the missing-key v2 contract fails under a `behavior-bench-key-vault-` path with unchanged vault count, and both hermetic suites exit `0` with their documented pass lines.
- **FAIL**: a Flash leg is missing or renders the wrong model, effort suffix or thinking flag; invalid effort or a relative or repository-inside `BEHAVIOR_BENCH_PRIVATE_DIR` is accepted or creates an output directory; the v2 missing-key contract does not resolve its key through a vault path or leaves a vault behind; either hermetic suite exits non-zero or reports a failed assertion; or the runner README/source contract for vault staging, quarantine voiding or the voided-run private copy disagrees with the observed output.

### Failure Triage

1. A missing Flash leg or wrong model/effort argument: inspect `LEG_TABLE`, `EFFORT_OVERRIDE_LEGS` and `spawnArgvForPrompt` in `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`. Vibe stays on max-only `deepseek-flash` by design through `effectiveEffortForLeg`, so `--effort high` must not add `--thinking` or change its roster.
2. Invalid effort or private directory accepted, or an output directory created: check that `parseArgs` and `resolvePrivateVoidDir` run before `runSamples` and before any directory write, and that `resolvePrivateVoidDir` rejects a path both lexically and after resolving existing symlink ancestors against the repository root.
3. Missing-key run prints a directory or git error instead of the staged vault path: another git process or live benchmark run held the checkout index while the runner marked skip-worktree, or a recoverable vault marker is waiting. Let concurrent git work finish, then inspect `recoverOutcomeKeyTree` startup output; do not delete a vault marker or the key tree by hand because the marker is the recovery source.
4. Main hermetic suite fails on `index.lock` or `update-index`: stop parallel git operations and rerun step 7; the suite stages the key tree with skip-worktree flags and needs exclusive use of the checkout index.
5. Main hermetic suite fails on key or quarantine assertions: inspect `stageOutcomeKeyTree`, `recoverOutcomeKeyTree`, `isolationViolations` and `quarantineIsolationViolations` in `behavior-bench-run.cjs` and the case map in `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md`. A leftover `<out-dir>/quarantine/` file or a missing restored tracked file means the quarantine pass did not complete; a leftover vault directory means restore kept it intentionally for recovery.
6. Git timeout suite fails: inspect `probeGitStatusEntries` and the isolation-unavailable cases in `behavior-bench-run-git-timeout.test.cjs`; a failed git status must return null and void a keyed run with `isolation.clean: false` rather than read as a clean snapshot.

---

## 4. SOURCE FILES

- `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` - leg table, effort resolution, preflight, key-vault staging and recovery, isolation snapshot/quarantine and private void directory.
- `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md` - operator contract for the Flash legs, effort rule, vault, quarantine and voided-run private copy.
- `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` - hermetic suite pinning the runner, leg, effort, vault, quarantine and private-copy contracts.
- `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs` - bounded git status and isolation-unavailable suite.
- `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` - case map and expected suite output lines.
- `.skilled/skills/system-deep-loop/ROUTER.md` - hub-level behavior benchmark capability summary.
- [manual-testing-playbook.md](../manual-testing-playbook.md) - root directory page and scenario summary.

---

## 5. SOURCE METADATA

- **Critical path**: No
- **Destructive**: No
- **Sandbox**: `/tmp/dlw-RB-006/` for evidence and the two contract files; the hermetic suites use their own temp directories.
- **Concurrent-safe**: No - steps 4 and 7 stage the committed key tree with git skip-worktree, so run them without another benchmark run or git operation on the checkout.
- **Last validated**: pending first manual run

Automated coverage lives in the two hermetic suites above. This scenario exists because the operator-facing contract spans the live CLI pre-spawn refusals, the module's leg and effort rendering, the visible vault path on a keyed contract, and the quarantine/private-copy paths the suites pin without a live model call.
