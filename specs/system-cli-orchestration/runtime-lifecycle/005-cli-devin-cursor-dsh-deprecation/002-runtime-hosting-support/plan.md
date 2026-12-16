---
title: "Implementation Plan: Phase 2: runtime-hosting-support"
description: "Delete the Cursor, Devin and DeepSeek Harness hook adapters, readers and sync scripts, then remove the doctor, pre-commit, launcher, workflow, sk-git and sk-doc support that checked them, and rerun each recorded suite and both residue areas."
trigger_phrases:
  - "runtime hosting support plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: runtime-hosting-support

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, Node.js CommonJS and ESM, Bash, Python 3 |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest, node --test, Bash test scripts, Python test scripts |

### Overview
Delete the three runtimes from every hook folder, the spec-kit runtime hook and sync trees, and the doctor, pre-commit, launcher, workflow, sk-git and sk-doc support that checked them. Prove the removal with the two residue commands and the five suites recorded at phase start.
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
- [ ] Both residue areas print `hits=0` and every touched suite matches its recorded baseline minus the deleted cases
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Removal.

### Key Components
- **Hook adapter layer**: one folder per runtime under each hook, read by the shared adapter loader to tell which runtime an invocation came from
- **Shared hook support**: the session readers, decision sweeps, relaunch core and hook flags turn a runtime transcript into continuity and decisions
- **Runtime and tooling layer**: the spec-kit runtime hook trees and the hook registry render registrations, and the doctor, pre-commit, launcher, workflow, sk-git and sk-doc scripts check them

### Data Flow
A runtime fires a hook, its adapter folder maps the payload onto a shared entry, and the shared entry writes continuity. With the runtime gone, no payload reaches an adapter, the registry renders no registration, and no tooling check reads a generated file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| 52 hook adapter folders | Map each runtime's payload onto a shared entry | delete | `find` over `.skilled/hooks` prints no such folder and the hooks residue count reaches 0 |
| Hook shared support | Three session readers, two sweeps, the relaunch core and the hook flags | delete/update | the reader suite exits 0 and the hooks residue count reaches 0 |
| Hook documents | `README.md`, `hook-flags.env.example`, `injection-contract.md`, `coverage-rationale.md` and the session-handover docs | update | `rg` over the hook tree prints no line |
| Spec-kit runtime hooks and sync | `runtime/hooks/{cursor,devin,dsh}` and `runtime/cli/dsh` | delete | `ls` lists no runtime entry and the touched runtime suites exit 0 |
| Runtime mirrors and tests | The registry blocks, bindings, pointer rule and the suites that load a deleted file | update | `sync-hook-registrations.cjs --check` and `sync-runtime-mirrors.cjs --check` exit 0 |
| Doctor | Manifest, wiring check, roster, overlay engine, reports, assets and fixtures | update | `run-all.sh` matches its baseline and `rg` prints no line |
| Git hooks, launcher and bin | DSH copy gate, orphan sweeper, launcher arms, shell shim and mirror crosswalk | update | `bash -n` exits 0, `rg` prints no line and the suites match baseline |
| CI workflows | Path triggers, job lists, the DSH mirror job and the bug template options | update | `rg` over `.github` prints no line and `command-tree-parity.yml` holds no `dsh-mirror` job |
| sk-git and sk-doc scripts | DSH adapters and the two baseline fixtures | delete/update/regenerate | the DSH hook folder is gone and the fixture scripts exit 0 |

Required inventories:
- Same-class producers: `rg -n -i -e 'cli-devin|cli-cursor|cli-deepseek-harness|deepseek[ _-]harness' -e '\bdevin\b|\bdsh\b' -e '\.(cursor|devin|dsh)/' <area>`.
- Consumers of changed symbols: the sessions readers index, the runtime mirrors checker and the doctor wiring check read a path this phase deletes, so each one is updated in the same task that deletes its target.
- Matrix axes: one axis, the runtime roster. Every roster that listed Cursor, Devin or DSH loses exactly those rows, and Claude, Codex, OpenCode, Pi and Vibe keep theirs.
- Algorithm invariant: no remaining runtime's payload shape, registration output, mirror tree or launch path changes.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification checkboxes and task state. Setup records the two residue counts, the 52 adapter folders and the five suite baselines. Implementation deletes the hook adapters and readers, then the runtime trees and mirrors, then the tooling support. Verification reruns both residue areas, every touched suite and `validate.sh`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Hook adapters gone, session readers, decision sweeps, relaunch core | vitest |
| Integration | Runtime mirrors and sync scripts, doctor run-all, pre-commit, sk-git and sk-doc scripts | node --test, Bash |
| Manual | One hook path for each remaining runtime and one doctor run | CLI |

The hooks tree printed `Tests  15 failed | 490 passed (505)` over 9 files on 2026-12-13, all 15 failures in `.skilled/hooks/session-handover/pi/session-handover.test.ts`. The doctor run-all and pre-commit suites ran past the 10-minute planning timeout, so the first run at phase start is their baseline.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the vendored `.skilled/node_modules` | Internal | Green | The hooks and runtime vitest suites cannot run |
| Python 3 | Internal | Green | The two sk-doc baseline fixtures stay stale |
| The generated `.cursor/hooks.json` and `.devin/hooks.v1.json` files | Internal | Yellow | The registry stops rendering files that still exist, until phase 003 deletes them |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A remaining runtime's hook stops firing because of the removal, or the operator reverses the decision.
- **Procedure**: The work lives on branch `worktrees/747-deprecate-devin-cursor-dsh`. Before merge, discard the branch. After merge, `git revert` the merge commit, and every deleted file returns from git history.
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
| Implementation | The recorded baselines | Verification |
| Verification | Implementation | The next phase |
<!-- /ANCHOR:phase-deps -->
