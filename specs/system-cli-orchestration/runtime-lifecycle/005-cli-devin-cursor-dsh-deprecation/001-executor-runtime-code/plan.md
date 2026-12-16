---
title: "Implementation Plan: Phase 1: executor-runtime-code"
description: "Remove the cli-devin, cli-cursor and cli-deepseek-harness executor kinds from the deep-loop registry, scripts, tests and catalogs and from the deep command assets, then from the bots' rules, the advisor's executor surfaces and the cli-dispatch preflight rules, and rerun both residue areas and four suite gates."
trigger_phrases:
  - "executor runtime code plan"
  - "phase 1 executor runtime code implementation plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: executor-runtime-code

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, Node.js CommonJS and ESM, Bash, Rust comments |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest, node --test |

### Overview
Remove the three executor kinds from the kind registry, the dispatch scripts, the stress adapter matrix and the deep command assets, then from the bots, the advisor's executor surfaces and the cli-dispatch rules. Prove the removal with the two residue areas and the four suite gates recorded before the first delete.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] Neither area prints a hit that names an executor kind outside the generated files phase 004 rebuilds, and all four suite gates print `new_failures=0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Table-driven removal. Every roster that names an executor kind loses that entry, and the six remaining kinds keep their behavior.

### Key Components
- **Kind registry**: `EXECUTOR_KINDS` and the per-kind table in `runtime/lib/deep-loop/executor-config.ts`, the one list every dispatch path reads
- **Dispatch paths**: `fanout-run.cjs` and `dispatch-iteration.cjs` build a command per kind, the audit table records its receipts and the stress adapter matrix pins one suite per kind
- **Consumers of the registry**: the bots' sandbox, stall and cost rules, the advisor's executor-delegation scorer and the cli-dispatch preflight rules each read the kind name to decide sandbox mode, allowlist or rule set

### Data Flow
A request names an executor kind, the registry validates it, and the dispatch path builds a command, a receipt and a routing decision from it. With three kinds gone, the registry lists six, a removed name is refused as unknown, and no consumer branch carries code for it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/lib/deep-loop/{executor-config,executor-audit}.ts` | Hold the kind list, the per-kind config and the audit table | update | `rg` over the folder prints no kind and the executor-config cases pass |
| `runtime/scripts/{fanout-run,dispatch-iteration}.cjs` | Build a command per kind and parse its flags | update | `rg` over the folder prints no kind and the dispatch-iteration cases pass |
| `runtime/tests/stress/cli-adapter/**` | One suite, shim, matrix row and live contract per kind | delete/update | The three suites are gone and six adapter cases remain |
| `runtime/tests/{unit,fixtures}/**` | Cases, fixtures and golden defaults that name a kind | update | `rg` over both folders prints no kind and the deep-loop gate holds its baseline |
| Deep command assets | One single-executor branch and one allowlist per kind, plus dry-run prose | update | `rg` over `.skilled/commands/deep` outside `assets/compiled/` prints no kind |
| Feature catalog and skill docs | Catalog pages, both SKILL files and the two loop protocols | update | `rg` over the skill prints no kind outside the generated files |
| Bots rules and docs | Sandbox, stall and cost rules, tests, the template and the user guide | update | `rg` over the bots skill prints no kind |
| Advisor scorer, hook and docs | The delegation scorer, its fixture, the `dsh` hook adapter, the routing scripts and the manifests | delete/update | `ls` over `hooks` prints no `dsh` and the advisor gate holds its baseline |
| cli-dispatch adapters and rules | Three adapter folders, the audit table, the rule checks and the pi preflight lint | delete/update | `rg` over `.skilled/hooks/cli-dispatch` prints no kind and the dispatch gate holds its baseline |

Required inventories:
- Same-class producers: `rg -n -i -e 'cli-devin|cli-cursor|cli-deepseek-harness|deepseek[ _-]harness' -e '\bdevin\b|\bdsh\b' -e 'cursor-agent' <area>`, or `residue-check.cjs --area <area> --summary`.
- Consumers of changed symbols: every table, branch, shim, fixture and doc that reads `EXECUTOR_KINDS` is updated in the same task that shortens the list, so no run reads a name that no longer exists.
- Matrix axes: one axis, the executor kind. The adapter matrix keeps `native`, `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi` and `cli-mistral-vibe` and loses the other three rows.
- Algorithm invariant: a dispatch for one of the six remaining kinds builds the same command, the same receipt fields and the same refusal on a failed guard.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification checkboxes and the task state. Setup records the missing baseline, both residue counts, the file inventory and the split of non-executor matches. Implementation shortens the registry and the dispatch paths, deletes the three adapter suites, then cleans the deep command assets, the bots, the advisor and the cli-dispatch rules. Verification reruns both residue areas, all four suite gates, the typechecks and `validate.sh`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Kind registry, audit table, dispatch-iteration flags, executor-delegation scorer, dispatch rule checks | vitest, node --test |
| Integration | Fan-out builder and preview, adapter matrix over the six remaining kinds, bots dispatch and cost rules | vitest |
| Manual | One `/deep:research` and one `/deep:review` run on a remaining kind, and one bots dispatch | CLI |

The parent recorded `deep-loop` at `passed=4145` with 6 known failures and `cli-dispatch` at `passed=74` with 1 known failure on 2026-12-13. `bots` had no baseline, so setup records it with `--record` before the first delete and every later run compares against those files.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the vendored `.skilled/node_modules` | Internal | Green | The deep-loop, bots, advisor and cli-dispatch suites cannot run |
| The two recorded baselines and the setup record | Internal | Green | A gate cannot tell a new failure from a known one |
| The generated copies phase 004 rebuilds | Internal | Yellow | The areas keep executor names in two compiled contracts and one command bridge file until phase 004 runs |
| The operator's word on the checker's over-match | Internal | Yellow | A `.cursor` field call in `bots-tui/src` or a bot's own cursor key could be renamed, which this packet must not do without one |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A remaining kind stops dispatching because of the removal, or the operator reverses the decision.
- **Procedure**: The work lives on branch `worktrees/747-deprecate-devin-cursor-dsh`. Before merge, discard the branch. After merge, `git revert` the merge commit, and every deleted suite, shim and file returns from git history.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | The recorded baselines and the residue split | Verification |
| Verification | Implementation | The next phase |
<!-- /ANCHOR:phase-deps -->

---
