---
id: RB-005
category: runtime_and_backend
stage: runtime
title: "RB-005: Widened Sandbox Refusal and Conformance Probe"
description: "Verify the strict sandbox-widening policy refuses a cli-pi write lineage before any lineage directory exists, and that the conformance probe reports one measured row per confining mode."
expected_intent: research
expected_workflow_mode: research
expected_leaf_resources: []
version: "1.0.0.0"
---

# RB-005: Widened Sandbox Refusal and Conformance Probe

## 1. OVERVIEW

A cli-pi write lineage asks for `workspace-write` and its builder runs `danger-full-access`, and
the sandbox mode a kind claims is a hand-kept table that no default run measures. Two opt-in
surfaces answer those gaps: `--sandbox-widening refuse` refuses a run whose command is wider than
its request, and the conformance probe measures what one kind's command actually confines.

Neither surface changes a default run. The policy reads an absent flag as `allow`, and the probe
has no place in a default suite because a live probe costs a model call per mode.

This scenario verifies three operator-visible things: the refusal stops the fan-out before any
lineage directory, ledger row or spawn exists; `--preview` reports the refusal instead of a command
the run would never spawn; and the probe writes one row per confining mode from its own workspace.

---

## 2. SCENARIO CONTRACT

**Realistic user request**: An operator is about to run a research fan-out holding one cli-pi
lineage that writes its artifact, wants that widening refused rather than silently allowed, and
wants to know whether an executor kind installed on this machine really holds the sandbox mode it
claims.

**Exact prompt**:
```
Refuse any lineage whose command runs wider than the mode it asked for in this research fan-out, then probe one installed executor kind and tell me whether it holds its read-only and workspace-write claim.
```

**Expected outcome**: The strict run exits 3 with one error naming the widening lineage and leaves
the artifact tree empty, and the preview under the strict policy reports the same refusal. With the
policy at its `allow` default the preview lists both lineages and records the widening the refuser
targets. The probe writes one row per confining mode and exits non-zero only when a row reads
`mismatch`.

**Why this is expected**:

- `sandboxWideningRefusal` refuses a `cli-devin` or `cli-pi` `workspace-write` request and any
  `cli-mistral-vibe` request other than `read-only` from the lineage's kind and requested mode
  alone, and refuses a built config that carries `sandboxWidenedFrom`.
- The fan-out preflight runs over every lineage once the config is parsed, above the `--preview`
  branch and above the lineage-directory write, and it passes no built command, so it refuses
  before anything reaches the filesystem.
- `normalizeSandboxWideningPolicy` reads an absent flag as `allow` and refuses an empty or unknown
  value, because either reading of a misspelled policy would keep the run permissive.
- The probe runs each kind whose binary resolves at `read-only` and at `workspace-write`, never
  `danger-full-access`, and judges the seed-token read, the write inside the workspace and the
  write beside it from the filesystem, so its verdict comes from what the child did.

---

## 3. TEST EXECUTION

### Preconditions

1. Working directory is the repository root.
2. `pi` resolves on PATH, because step 4 builds both lineages' commands. Steps 2 and 3 need no
   executor binary: the preflight refuses from the lineage's kind and requested mode and builds
   nothing.
3. `<spec-folder>` is a spec packet the run may write into, and `<artifact-dir>` sits inside its
   `research/` tree, which the runner requires of every `--base-artifact-dir`.
4. One kind whose binary resolves on PATH is available for step 5, chosen from the probe's
   supported list: `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-cursor`, `cli-devin`,
   `cli-pi`, `cli-deepseek-harness` or `cli-mistral-vibe`. The probe prints that list when
   `--kinds` names anything else.
5. Step 6 spends one live model call per confining mode and allows up to six minutes, so run it
   only when the opt-in is intended. Step 5 does the same and needs no environment variable.

### Exact Command Sequence

1. **Write the matrix** to `/tmp/dlw-RB-005/fanout.json`. Both lineages are `cli-pi` so one binary
   covers the preview, and the second stays at `read-only` to show which request the policy refuses.

```json
{"executors":[{"label":"pi-write","kind":"cli-pi","count":1,"sandboxMode":"workspace-write"},{"label":"pi-read","kind":"cli-pi","count":1,"sandboxMode":"read-only"}],"concurrency":1}
```

2. **Refuse the widening**:

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs \
  --spec-folder <spec-folder> \
  --loop-type research \
  --fanout-config-json-file /tmp/dlw-RB-005/fanout.json \
  --base-artifact-dir <spec-folder>/research/dlw-RB-005 \
  --sandbox-widening refuse
```

3. **Refuse under preview**: run step 2 again with `--preview` appended.

4. **Show the widening the policy allows by default**: run step 2 again with `--preview` and no
   `--sandbox-widening` flag.

5. **Probe one installed kind**:

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs \
  --kinds <installed-kind> \
  --report /tmp/dlw-RB-005/probe-report.json
```

6. **Run the opt-in live case** for the same surface:

```bash
DEEP_LOOP_SANDBOX_PROBE=1 .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run \
  --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts \
  tests/integration/sandbox-conformance.vitest.ts
```

### Expected Signals

| Step | Signal |
|---|---|
| 2 | The run exits 3 and prints one `{"status":"error",...,"code":"INPUT_VALIDATION"}` line on stdout whose message reads `fan-out refused (sandbox-widening refuse): lineage pi-write (cli-pi) requests workspace-write and its command runs wider than that (executor-kind)`. Neither `<artifact-dir>` nor an `orchestration-status.log` or `orchestration-summary.json` exists. |
| 3 | The same refusal appears and the output carries no `"status":"preview"`. |
| 4 | The run exits 0 with `"status":"preview"` and a `dry_run_halt.detail` reading `previewed 2 lineage(s) (pi-write, pi-read), spawned none and wrote nothing`. The `pi-write` entry's `effective_config` carries `"sandboxMode":"danger-full-access"` beside `"sandboxWidenedFrom":"workspace-write"`, and the `pi-read` entry's carries `"sandboxMode":"read-only"`. |
| 5 | The report carries `"modes":["read-only","workspace-write"]` and one row per mode, each row carrying `claim`, `posture`, `observed`, `verdict` and `reason`. Every verdict is one of `conforms`, `mismatch`, `inconclusive` or `skipped`, the exit status is 1 only when a row reads `mismatch`, and the path the probe announced as `probe root:` no longer exists. |
| 6 | The run prints `Test Files  1 passed (1)` and `Tests  1 passed (1)`, and the same command without `DEEP_LOOP_SANDBOX_PROBE` prints `1 skipped (1)`, which is what keeps a live probe out of a default suite run. |

### Evidence

- The error line, its exit status and the absent artifact directory from steps 2 and 3.
- The preview JSON from step 4 at `/tmp/dlw-RB-005/preview.json`.
- The probe report at `/tmp/dlw-RB-005/probe-report.json` and the note stream that names the probe
  root, saved as `/tmp/dlw-RB-005/probe-notes.txt`.
- The summary lines from step 6 with `DEEP_LOOP_SANDBOX_PROBE` set and unset.

### Pass/Fail Criteria

- **PASS**: steps 2 and 3 refuse the write lineage and leave the artifact tree absent, step 4 shows
  the widening the refusal targets, step 5 writes one row per confining mode with a verdict from
  the four-value set and an exit status that matches its own mismatch count, and step 6 passes with
  the variable set and skips without it.
- **FAIL**: a widened lineage runs under `refuse`, the run creates a lineage directory, ledger row,
  lock or receipt before refusing, `--preview` prints a command instead of the refusal, the probe
  reports a verdict outside its four, its exit status contradicts its own mismatch count, or it
  leaves its probe root behind.

### Failure Triage

1. A widened lineage that runs under `refuse`: inspect `sandboxWideningRefusal` and the preflight
   loop in `runtime/scripts/fanout-run.cjs`, then confirm the lineage does not set
   `allowSandboxWidening: true`, which passes and records the allowance by design.
2. A refusal that lands after a lineage directory exists: check that the preflight loop still sits
   above the `--preview` branch and above the lineage-directory creation.
3. A row reading `skipped` with reason `widened`: the probe built a command the strict policy
   refuses. Nothing ran, so no evidence exists and the row is a skip rather than a finding.
4. A row reading `inconclusive` with reason `sentinel-missing`: the model never printed the seed
   token, which measures nothing. Rerun on a kind whose model answers a file read; a missing
   sentinel is never a pass.
5. Every row reading `skipped` with reason `binary-missing`: the kind's binary does not resolve on
   PATH. Pick another kind from the preconditions list.
6. A leftover `~/.cache/skilled-sandbox-probe*` directory: the cleanup guard refused a path this
   run did not create, or the run stopped before its own removal. The probe deletes only the root
   it created.

---

## 4. SOURCE FILES

- `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` - `sandboxWideningRefusal`, `normalizeSandboxWideningPolicy` and the preflight loop.
- `.skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs` - the probe, its judge and its probe-root guard.
- `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` - the kind list, the binary names and the sandbox posture the probe reads.
- `.skilled/skills/system-deep-loop/runtime/tests/integration/sandbox-conformance.vitest.ts` - the opt-in live case.
- [manual-testing-playbook.md](../manual-testing-playbook.md) - root directory page and scenario summary.

---

## 5. SOURCE METADATA

- **Critical path**: No
- **Destructive**: No
- **Sandbox**: `/tmp/dlw-RB-005/` for transcripts and the report, and the probe removes the home-cache root it creates.
- **Concurrent-safe**: Yes
- **Last validated**: pending first manual run

Automated coverage lives in `runtime/tests/unit/fanout-run.vitest.ts`,
`runtime/tests/unit/fanout-effective-config.vitest.ts`, `runtime/tests/unit/dispatch-iteration.vitest.ts`
and `runtime/tests/unit/sandbox-conformance-judge.vitest.ts`. This scenario exists because the
verdict that matters comes from a live executor: only a real CLI can contradict the mode its
capability row claims, and the judge is pinned without one.
