---
title: "Feature Specification: Phase 1: executor-runtime-code"
description: "Remove the cli-devin, cli-cursor and cli-deepseek-harness executor kinds from the system-deep-loop runtime and command assets, then from system-skilled-bots, the advisor's executor surfaces and the cli-dispatch rules, because the operator runs none of the three."
trigger_phrases:
  - "executor runtime code"
  - "phase 1 executor runtime code"
  - "remove cli-devin cli-cursor cli-deepseek-harness executors"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: executor-runtime-code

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
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-runtime-hosting-support |
| **Handoff Criteria** | Neither residue area prints a hit that names an executor kind outside the generated files phase 004 rebuilds, and all four suite gates print `new_failures=0` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled specification.

**Scope Boundary**: Executor kinds and dispatch rules. The `EXECUTOR_KINDS` registry, the per-kind config, the audit and fan-out builders, the deep command assets, the bots' sandbox and cost rules, the advisor's executor-delegation scorer, the dsh hook adapter and the cli-dispatch preflight rules. Phase 002 owns the session readers, the remaining hook adapters and the tooling outside `cli-dispatch`, phase 003 owns the mode packets, the three runtime folders and the root documents, and phase 004 rebuilds the derived indexes and records the changelog.

**Dependencies**:
- Parent decisions D1 to D5, which bind this phase.
- The checker excludes `specs/`, released changelogs and pinned fixtures, so `specs/`, `.skilled/changelog/` and the benchmark reports stay as written.
- Two baselines are already recorded at the parent, `deep-loop` at 4,145 passing with 6 known failures and `cli-dispatch` at 74 passing with 1 known failure on 2026-12-13. `bots` has no baseline, so Setup records it before the first delete, and every later run compares against that file.
- The generated files phase 004 rebuilds carry executor names until it runs, so the areas are measured over their sources.

**Deliverables**:
- `EXECUTOR_KINDS` lists six kinds and no table, branch or model allowlist names one of the three.
- No bots, advisor or cli-dispatch path routes to, scores, audits or documents one of the three.
- All four suite gates match their recorded baselines.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled lists three executor kinds the operator never runs. `EXECUTOR_KINDS` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` carries nine names, and every dispatch path reads it: the config schema and its per-kind table, the audit table, the fan-out builder, the dispatch-iteration script, three stress adapter suites with their shims and matrix rows, the bots' sandbox, stall and cost rules, the advisor's executor-delegation scorer, the dsh hook adapter and the cli-dispatch preflight rules. The residue checker measured 851 live reference lines across 49 files in the deep-loop area and 831 across 73 files in the bots, advisor and dispatch area on 2026-12-13, so every change to a dispatch rule had to keep three unused executors working.

### Purpose
Remove the three kinds from every executor table, dispatch rule and document, so the six remaining kinds carry the whole dispatch path and nothing scores, audits or documents an executor the operator never runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area deep-loop | tail -1
residue area=deep-loop hits=851
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area bots-advisor-dispatch | tail -1
residue area=bots-advisor-dispatch hits=831
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area deep-loop | sed 's/:.*//' | sort -u | wc -l
      49
$ node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area bots-advisor-dispatch | sed 's/:.*//' | sort -u | wc -l
      73
$ node -p 'const d=require("./specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/baseline/deep-loop.json"); `deep-loop passed=${d.passed} failed=${d.failed.length}`'
deep-loop passed=4145 failed=6
$ node -p 'const d=require("./specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/baseline/cli-dispatch.json"); `cli-dispatch passed=${d.passed} failed=${d.failed.length}`'
cli-dispatch passed=74 failed=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Drop the three kinds from `EXECUTOR_KINDS`, the per-kind config table, the audit table and the fan-out builder in `.skilled/skills/system-deep-loop/runtime/{lib/deep-loop,scripts}`, leaving six kinds, and confirm the deep-ai-council seat map and its feature catalog name none of them.
- Delete the three stress adapter suites, their shims, the matrix rows and the live contracts in `runtime/tests/stress/cli-adapter`, and rewrite every unit case, fixture and golden default that names a kind.
- Drop the three from `deep-research.yaml`, `deep-review.yaml`, the two presentation text files, `research.md` and `review.md` under `.skilled/commands/deep`, and from the feature catalog and skill docs.
- Drop the three from the bots' sandbox, stall, cost and dispatch rules, their tests, `assets/bot-template.txt`, `USER-GUIDE.md`, the bot references and the feature catalogs.
- Delete the advisor's `hooks/dsh` adapter and its test, and drop the three from the executor-delegation scorer, its fixture, the routing-accuracy scripts, the command offer, the projection keyword, the leaf manifests and the advisor documents.
- Delete the `cursor`, `devin` and `dsh` adapter folders under `.skilled/hooks/cli-dispatch`, and drop the three from `dispatch-audit`, `dispatch-rule-checks`, the pi preflight lint and their tests.

### Out of Scope
- `.skilled/commands/deep/assets/compiled/*.contract.markdown` and `system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json` - phase 004 rebuilds both from their sources
- `.skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json` - phase 004 regenerates it
- `.skilled/hooks/**` outside `cli-dispatch`, the spec-kit runtime, the doctor, git hooks, the launcher and CI - phase 002 owns them
- The three mode packets, `.devin/`, `.cursor/` and `.dsh/`, and the root documents - phase 003 deletes them
- The changelog, the trigger index, compiled routing and the skill graph - phase 004 regenerates or records them
- The bots' own polling cursor (`cursor: true` and the `SKILLED_BOT_CURSOR` variable), the `.cursor` field calls and terminal-name comment lines in `bots-tui/src`, and the prose that names Cursor as an editor - neither is an executor reference, and D1 does not cover them

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/{executor-config.ts,executor-audit.ts}`, `runtime/scripts/{fanout-run.cjs,dispatch-iteration.cjs}` | Modify | The kind list, the per-kind table, the audit table and the dispatch CLI lose three entries |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/**` | Delete/Modify | Three adapter suites, three shims, the matrix rows and the live contracts |
| `.skilled/skills/system-deep-loop/runtime/tests/{unit,fixtures}/**` | Modify | Every case, fixture and golden default that names a kind |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/**`, `deep-research/SKILL.md`, `deep-review/SKILL.md`, `deep-research/references/protocol/loop-protocol.md`, `deep-review/references/protocol/loop-protocol.md`, `deep-review/feature-catalog/loop-lifecycle/executor-selection-contract.md` | Modify | Catalog pages and skill docs drop the three |
| `.skilled/commands/deep/assets/{deep-research,deep-review}.yaml`, `*-presentation.txt`, `research.md`, `review.md` | Modify | Single-executor branches, allowlists and dry-run prose drop the three |
| `.skilled/skills/system-skilled-bots/runtime/{lib,tests}/**`, `assets/bot-template.txt`, `USER-GUIDE.md`, `INSTALL-GUIDE.md`, `skilled-bot-creation/references/bot-definition.md`, `skilled-bot-status/references/terminal-screen.md`, feature catalogs | Modify | Sandbox, stall and cost rules, tests and docs drop the three |
| `.skilled/skills/system-skilled-advisor/hooks/dsh/`, `hooks/tests/dsh-prompt-advisor.test.mjs` | Delete | The dsh hook adapter, its README and its suite |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/**`, `runtime/tests/parity/**`, `runtime/tests/**/*.vitest.ts`, `runtime/scripts/routing-accuracy/**`, `runtime/scripts/check-prompt-quality-card-sync.sh`, `runtime/lib/scorer/**`, `runtime/lib/advisor-runtime-values.ts`, `references/**`, `hooks/dsh/`, `hooks/tests/dsh-prompt-advisor.test.mjs`, `hooks/skill-advisor-hook.md`, `SKILL.md`, `ARCHITECTURE.md`, `INSTALL-GUIDE.md`, `leaf-*.json`, `feature-catalog/**` | Modify/Delete | The scorer, its fixture, the routing scripts, the dsh hook and the docs drop the three |
| `.skilled/hooks/cli-dispatch/{cursor,devin,dsh}/` | Delete | Three dispatch adapters |
| `.skilled/hooks/cli-dispatch/{lib,pi,tests}/**`, READMEs | Modify | Audit, rule checks, preflight lint, their suites and the four READMEs |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | No executor table, branch, model allowlist or flag check names cli-devin, cli-cursor or cli-deepseek-harness, and `EXECUTOR_KINDS` lists native, cli-codex, cli-claude-code, cli-opencode, cli-pi and cli-mistral-vibe |
| REQ-002 | No bots, advisor or cli-dispatch path routes to, scores, audits or documents one of the three, and no adapter folder for one remains under `.skilled/hooks/cli-dispatch` |
| REQ-003 | No deep-loop or deep command test, fixture or golden default names one of the three kinds, and no catalog page or skill doc does either |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | All four suites, deep-loop, bots, advisor and cli-dispatch, report no failure outside the baseline recorded at setup, and the six remaining kinds keep their dispatch behavior |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `residue-check.cjs --area deep-loop` prints no hit that names an executor kind outside `.skilled/commands/deep/assets/compiled/`, and the two compiled copies keep the 17 lines phase 004 rebuilds
- **SC-002**: `residue-check.cjs --area bots-advisor-dispatch` prints no hit that names an executor kind outside `command-bridges.generated.json`, which keeps its 1 line for phase 004, and `scratch/residue-split.md` lists every line the checker matches that is not one
- **SC-003**: `rg -n "'cli-(devin|cursor|deepseek-harness)'" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` prints no line and `sed -n 11,18p` of the same file lists six kinds
- **SC-004**: `suite-gate.cjs deep-loop`, `bots`, `advisor` and `cli-dispatch` each print `new_failures=0` and exit 0
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The deep-loop area covers `.skilled/commands/deep/assets/compiled/`, which phase 004 rebuilds | The area cannot print `hits=0` before phase 004, because 17 lines sit in the two compiled copies | Measure the source tree in this phase, then rerun the area once phase 004 regenerates the copies |
| Risk | The checker's brand and dot forms also match the bots' polling cursor key, the `.cursor` field calls in `bots-tui/src` and the prose that names Cursor as an editor | High | Split those lines into `scratch/residue-split.md`, keep the key as written, and let the operator decide before any rename reaches a `BOT.md` a user authored |
| Risk | The generated command-bridge JSON keeps one executor keyword until phase 004 rebuilds it | Low | Record it in `scratch/residue-split.md` with the two compiled contracts, so the area's kept line has a named owner |
| Risk | A dispatch path stops routing to a kind the operator still runs | Medium | Record each remaining kind in the baseline run and keep `native`, `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi` and `cli-mistral-vibe` cases in the suite |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase removes executor kinds and their dispatch rules, runs no service, and adds no request path, so it sets no performance, security or uptime target.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a config a user already wrote with a removed kind is refused by the schema as an unknown kind, and the refusal names it, so no dispatch silently falls back to `native`
- Maximum input: the deep-loop suite runs 4,145 passing cases at baseline, so a rewrite that drops a case lowers the passing count and the gate names the file
- Failure path: a remaining kind that a deleted branch fed runs `native` and prints the unknown-kind refusal, which the adapter suite cases for the six remaining kinds catch
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 22/25 | 122 files and 1,682 residue lines over two areas |
| Risk | 14/25 | The kind registry drives every dispatch path, and the preflight rules are shared by the six remaining executors |
| Research | 6/20 | Grep inventory, two recorded baselines and one baseline to record |
| **Total** | **42/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose the executor removal and the phase split on 2026-12-13, and the two residue areas fix what each phase owns. The checker's over-match on `.cursor` and on the bots' polling cursor key is recorded in `scratch/residue-split.md`, never answered by renaming a key a bot author sets in `BOT.md`.
<!-- /ANCHOR:questions -->

---
