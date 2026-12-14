---
title: "Feature Specification: Phase 2: runtime-hosting-support"
description: "Remove the Cursor, Devin and DeepSeek Harness hook adapters, session readers and sync scripts from the hook tree and the spec-kit runtime, then remove the doctor, git hook, launcher, workflow, sk-git and sk-doc support that checked or launched them."
trigger_phrases:
  - "runtime hosting support"
  - "phase 2 runtime hosting support"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: runtime-hosting-support

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/747-deprecate-devin-cursor-dsh` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-executor-runtime-code |
| **Successor** | 003-packets-folders-and-docs |
| **Handoff Criteria** | Both residue areas print `hits=0` and every touched suite matches its recorded baseline minus the deleted cases |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled specification.

**Scope Boundary**: Hook hosting and tooling. The hook tree except `.skilled/hooks/cli-dispatch`, the spec-kit runtime hook and sync trees, and the doctor, scripts, bin, CI, sk-git and sk-doc support that checks, launches or mirrors the three runtimes. Phase 001 owns the cli-dispatch executors, phase 003 owns the mode packets, the three runtime folders and the root documents.

**Dependencies**:
- Parent decisions D1 to D5, which bind this phase.
- The residue checker excludes `.skilled/hooks/cli-dispatch/` from the hooks area, so phase 001 can run in parallel.
- The five suite baselines recorded at the start of this phase.

**Deliverables**:
- No per-runtime adapter folder remains under a hook outside cli-dispatch.
- No hook, runtime, doctor, git hook, launcher or workflow path registers, launches or mirrors Cursor, Devin or DeepSeek Harness.
- Every touched suite matches its recorded baseline minus the deleted cases.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled hosts Cursor, Devin and DeepSeek Harness in a per-runtime folder under almost every hook, in three session readers, a `dsh` package, two decision sweeps and a relaunch core. The same three runtimes reach the spec-kit runtime hook trees, the hook registry, the doctor's manifest and checks, the pre-commit mirror gate, the launcher and five workflows. The residue checker measured 2,219 live reference lines in the hooks area and 641 in the tooling area on 2026-12-13, so every hook and tooling change had to keep three unused integrations working.

### Purpose
Remove the hosting support from every hook and tooling path, so nothing checks, launches, mirrors or documents the three runtimes outside the history the parent keeps.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area hooks | tail -1
residue area=hooks hits=2219
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area tooling | tail -1
residue area=tooling hits=641
$ find .skilled/hooks -mindepth 2 -maxdepth 2 -type d \( -name cursor -o -name devin -o -name dsh \) -not -path './.skilled/hooks/cli-dispatch/*' | wc -l
      52
$ .skilled/node_modules/.bin/vitest run --config .skilled/hooks/vitest.config.ts | tail -4
 Test Files  1 failed | 8 passed (9)
      Tests  15 failed | 490 passed (505)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete the 52 per-runtime adapter folders under `.skilled/hooks/<hook>/`, except `.skilled/hooks/cli-dispatch`.
- Delete the Cursor, Devin and DSH session readers, their type files and tests, the `dsh` package and its loader test from `.skilled/hooks/shared`.
- Delete the `sweep-devin` and `sweep-dsh` decision sweeps, and drop the three runtimes from the session-handover relaunch core, its tests and the hook documents.
- Delete `runtime/hooks/{cursor,devin,dsh}` and `runtime/cli/dsh`, drop the runtime blocks from `runtime-mirrors`, and update the spec-kit tests that load a deleted file.
- Remove the three runtimes from the doctor manifest and checks, the pre-commit mirror gate, the orphan sweeper, the launcher and its shell shim, the mirror crosswalk, the five workflows, the bug template, and the sk-git and sk-doc scripts.

### Out of Scope
- `.skilled/hooks/cli-dispatch/**` - phase 001 owns the executor modes and their adapters
- `.skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}/`, `.cursor/`, `.devin/`, `.dsh/` and the root documents - phase 003 deletes them
- Compiled routing, the trigger index, deep command contracts and changelog entries - phase 004 regenerates or records them
- `specs/`, released changelogs, pinned fixtures and user-level installs - parent D3 keeps them as written

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/<hook>/{cursor,devin,dsh}/` | Delete | 52 per-runtime adapter folders, cli-dispatch excluded |
| `.skilled/hooks/shared/session-readers/{cursor,devin,dsh}.*`, `tests/session-readers/{cursor,devin,dsh}.test.mjs` | Delete | Three readers, three type pairs and three suites |
| `.skilled/hooks/shared/dsh/`, `tests/dsh-llm.test.mjs`, `tests/dsh-plugin-harness.mjs` | Delete | The dsh package, its loader test and its fake context |
| `.skilled/hooks/decision-capture/bin/sweep-{devin,dsh}.*` | Delete | Two sweeps and their tests |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs`, `tests/**` | Modify | Drop Cursor and Devin from the runtime lists, model selection and goal records |
| `.skilled/hooks/{README.md,hook-flags.env.example,injection-contract.md,coverage-rationale.md}`, `session-handover/*.md`, hook READMEs | Modify | Drop the three runtimes from the index, flags, contract, coverage rationale and hook docs |
| `.skilled/skills/system-spec-kit/runtime/hooks/{cursor,devin,dsh}/` | Delete | Three runtime hook trees |
| `.skilled/skills/system-spec-kit/runtime/cli/dsh/` | Delete | Three mirror sync scripts and their README |
| `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/*.cjs`, `hook-registry.json` | Modify | Drop the runtime blocks, bindings, pointer rule and DSH links |
| `.skilled/skills/system-spec-kit/runtime/{tests,cli/tests}/**` | Modify/Delete | Drop the suites and cases that load a deleted hook or sync script |
| `.skilled/commands/doctor/**` | Modify/Delete | Manifest, wiring, roster, overlay, report and fixture references |
| `.skilled/scripts/git-hooks/pre-commit`, `tests/pre-commit.test.sh`, `orphan-mcp-sweeper.sh` | Modify | Drop the DSH copy gate, its test cases and the session pattern |
| `.skilled/bin/skilled-loop`, `skilled-loop-shell.sh`, `agent-mirror-crosswalk.md`, `README.md`, `tests/**`, `lib/mirror-sync-verify.cjs` | Modify | Drop the launcher arms, functions, rows and suites |
| `.github/workflows/*.yml`, `README.md`, `ISSUE_TEMPLATE/bug-report.yml` | Modify | Drop the runtime jobs, path triggers and report options |
| `.skilled/skills/sk-git/scripts/hooks/dsh/`, `git-*.mjs`, `README.md` | Delete/Modify | Delete the DSH adapters and the runtime rows |
| `.skilled/skills/sk-doc/scripts/tests/test_rule_experiment.py`, `tests/code-folder/*.json` | Modify/Regenerate | Drop the Devin helper and rebuild the two baseline fixtures |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | No cursor, devin or dsh adapter folder remains under `.skilled/hooks` outside `.skilled/hooks/cli-dispatch`, and no shared hook file, hook flag or hook document names one of the three runtimes |
| REQ-002 | No spec-kit runtime file under `runtime/hooks`, `runtime/cli/dsh` or `runtime/cli/runtime-mirrors` registers, syncs or documents a cursor, devin or dsh runtime |
| REQ-003 | No doctor check, pre-commit gate, launcher arm, workflow job or sk-git or sk-doc script checks, launches or mirrors the three runtimes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Every touched suite matches its recorded baseline minus the deleted cases, and claude, codex, opencode, pi and vibe keep their behavior |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area hooks` prints `residue area=hooks hits=0` and exits 0, down from 2,219
- **SC-002**: The same checker with `--area tooling` prints `residue area=tooling hits=0` and exits 0, down from 641
- **SC-003**: `ls .skilled/skills/system-spec-kit/runtime/hooks` lists claude, codex, lib, opencode, pi, vibe and the two shared `.ts` files only, and `ls .skilled/skills/system-spec-kit/runtime/cli` lists no `dsh` entry
- **SC-004**: The five suite commands in `plan.md` section 5 report no failure outside their recorded baselines
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The generated `.cursor/hooks.json` and `.devin/hooks.v1.json` files | The registry stops rendering them in this phase, so their content is frozen until phase 003 deletes the runtime folders | Remove the pre-commit copy checks in the same change, and let phase 003 delete the files before merge |
| Risk | A reader stays in `session-readers/index.mjs` after its module is deleted, so every runtime's session start fails | High | Update the index, the declarations and the matrix in the same task, then run the reader suite |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase deletes hook and tooling support and runs no service, so it sets no performance, security or uptime target.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an adapter folder that holds only a README loses the folder and its index row, and the residue checker counts neither
- Maximum input: the residue checker walks hidden files and skips `.git`, `node_modules`, `dist` and the released changelogs, so a quiet rerun prints the same count
- Failure path: a reader left in the index after its file is deleted makes `node --test` fail on the import, and the matrix case names the runtime
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | 52 adapter folders, about 200 hook files and 80 tooling files |
| Risk | 12/25 | Generated registrations, mirror gates and live hooks |
| Research | 6/20 | Grep inventory and suite baselines |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose the full removal and the phase split on 2026-12-13, and the residue areas fix what each phase owns.
<!-- /ANCHOR:questions -->
