---
title: "Implementation Plan: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover"
description: "Add a detached form to /deep:loop: a CLI that starts, reads and stops a driver process of its own, a driver that leads the loop in wakes of claude -p, the command flags and question, the handoff note line and the docs and versions that go with them."
trigger_phrases:
  - "detached loop runs plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | CommonJS on Node, only Node built-ins |
| **Framework** | None |
| **Storage** | JSON and JSONL files under `<packet>/.detached/`, plus the loop state log |
| **Testing** | `node --test` over `deep-loop/scripts/tests/`, with a fake `claude` first in `PATH` |

### Overview
Add two scripts under `.skilled/skills/system-deep-loop/deep-loop/scripts/`: `detached.cjs`, the CLI with `start`, `status`, `stop` and `note-line`, and `detached-driver.cjs`, the process that leads the loop in wakes of `claude -p`. Thread the form through `loop.cjs status`, the `/deep:loop` command, the handoff protocol and the docs. Prove it with the tests of `deep-loop/scripts/tests/`, where a fake `claude` stands first in `PATH` and no test calls a model.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test` over `deep-loop/scripts/tests/` exits 0 and prints 0 failed, with a fake `claude` first in `PATH`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Detached supervisor process.

### Key Components
- **`detached.cjs`**: the CLI. It starts the driver, reads its state, stops it and prints the handoff note line.
- **`detached-driver.cjs`**: the leader. It wakes `claude -p` once per round, reads `loop.cjs status` after each wake and writes `status.json` and the heartbeat every 20 seconds.
- **`<packet>/.detached/`**: the run state. `driver.json`, `driver.log`, `status.json`, `heartbeat`, `STOP`, `wakes/<NNN>.jsonl` and `.err`, under a `.gitignore` that contains `*`.
- **`loop.cjs status`**: gains a block `detached` when `driver.json` exists, with the shared reads in one place.
- **`/deep:loop`**: gains the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>`, the question in `:confirm` and the rule for `:auto`.
- **The handoff note**: gains the `note-line` entry under `Running workers:`, so a later session finds the run again.

### Data Flow
`start` checks the loop state, then spawns the driver with its own session and group and returns at once. The driver wakes `claude -p` with a prompt that names the packet, and the wake records only through `loop.cjs`. After each wake the driver reads `loop.cjs status` and ends the run on `done`, `capped`, `no_progress`, `stuck`, `needs-sign-in` or `wrong-model`. `status` and `note-line` read the run files, and a later session compares the start time before it trusts a pid.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet builds a feature, but the change touches env precedence, persistence, public responses and shared policy, so the surfaces are named here.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `detached.cjs` | No detached CLI exists | create | The tests of `deep-loop/scripts/tests/` |
| `detached-driver.cjs` | No detached leader exists | create | The wake and end-state cases in the tests |
| `loop.cjs status` | Prints `stop`, `reason`, `open_items` and `findings` | update | The status cases of `loop.test.cjs` |
| The env of the driver child | Inherits the parent session variables | update | A test asserts only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` pass through |
| `session-handover.cjs` `prepare` | Parses the `Running workers:` line | unchanged | The handover tests exit 0 and `rg -n 'pid <digits>'` on the parser prints the unchanged rule |
| `deep-loop.yaml` and `loop.md` | The command contract of `/deep:loop` | update | The command contract tests |
| `handoff-protocol.md` and its README | Name the worker form only | update | `rg -n 'detached'` on both prints the new lines |

Required inventories:
- Same-class producers: `rg -n 'processStartToken' .skilled/skills/system-deep-loop --glob '*.ts' --glob '*.cjs'` finds every reader of the start time rule.
- Consumers of changed symbols: `rg -n 'detached' .skilled/commands .skilled/hooks/session-handover .skilled/skills/system-deep-loop --glob '*.md' --glob '*.cjs' --glob '*.ts'` after the build.
- Matrix axes: the subcommands `start`, `status`, `stop` and `note-line` against the states `alive`, `dead`, `reused` and `none`. The lead forms `one` and `fresh` against the end phases.
- Algorithm invariant: a pid alone never proves identity. The start time is compared by the rule of `processStartToken`, and TERM goes to the process group only when it still matches.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the contract and the loop scripts. Implementation builds the five parts: `scripts and tests`, `skill texts`, `command`, `handover and orchestration` and `packet`. Verification runs a fresh review, the validators and the generated files, and then the lead lands the work. `tasks.md` owns the ordered tasks and their state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The subcommands of `detached.cjs`, the wake argv and the end states of the driver | `node --test`, a fake `claude` first in `PATH` |
| Integration | The `detached` block of `loop.cjs status`, the handoff note line and the unchanged `prepare` parser | `node --test` over the loop and handover tests |
| Manual | One real detached start with the recorded yes of the operator | `node detached.cjs start --packet <dir>` |

The waits are shortened for tests by environment variables that start with `DEEP_LOOP_DETACHED_TEST_`. No test calls a model.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node built-ins only | Internal | Green | None, no new package is needed |
| The `claude` CLI | External | Green | Real runs cannot wake, tests fake it first in `PATH` |
| `ps -o lstart= -p <pid>` | External | Green | The start time cannot be compared, identity reads would rest on a pid alone |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A detached run misbehaves or a refusal or exit code proves wrong.
- **Procedure**: Stop the run with `node detached.cjs stop --packet <dir>`, then revert the commits of the packet. The run files under `<packet>/.detached/` are gitignored, so they stay local and commit nothing.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Five build parts ──► Fresh review ──► Validators and generated files ──► Landing
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The contract and the neighbouring packets | The five build parts |
| Five build parts | Setup | The fresh review |
| Fresh review | All five build parts | The validators |
| Validators and generated files | The fresh review | The landing |
| Landing | The validators and the generated files | The close of the packet |
<!-- /ANCHOR:phase-deps -->

---

