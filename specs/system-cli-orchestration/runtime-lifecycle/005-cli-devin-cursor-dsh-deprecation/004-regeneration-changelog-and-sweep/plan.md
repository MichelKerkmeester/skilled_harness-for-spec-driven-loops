---
title: "Implementation Plan: Phase 4: regeneration-changelog-and-sweep"
description: "Sync the authored routing closure and re-mint the manifests, regenerate the deep contracts, trigger index and skill graph, write the changelog entries, then run the residue sweep and the independent review."
trigger_phrases:
  - "regeneration changelog and sweep plan"
  - "regenerate after devin cursor dsh removal"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: regeneration-changelog-and-sweep

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS and ESM, Python 3 for the skill graph |
| **Framework** | None |
| **Storage** | None |
| **Testing** | compiled-route `node --test`, vitest through `suite-gate.cjs`, `validate_document.py` |

### Overview
Rebuild every derived layer with the generator that owns it, then write the global and per-skill changelog entries. Prove the result with the freshness checks, the nine suite gates from phases 001-003, a repository-wide residue sweep and an independent review of the whole diff.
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
- [ ] `node .skilled/bin/compiled-route-sync.cjs --check` prints `all ... served copies match their authored files`
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs --check --quiet` exits 0
- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` prints `residue area=all hits=0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Regeneration. Every generated surface is rebuilt from its authored source, and no served copy is edited by hand.

### Key Components
- **Authored routing closure**: `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/` is the live source that the served mirror is traced from
- **Generators**: `compiled-route-sync.cjs`, `compile-command-contracts.cjs`, `generate-trigger-index.mjs` and `skill_graph_compiler.py` each own one artifact
- **Changelog set**: the global entry plus one entry per skill phase 001-003 changed

### Data Flow
Source edits change the policy hashes and rosters. Manifests pinned to the old hash go stale and routing falls back to the legacy path. Re-minting pins the new hash and restores compiled serving. The trigger index and skill graph read the same edited corpus and are rebuilt after the source settles.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Compiled routing closure | Serves every hub's routing | update | `compiled-route-sync.cjs --check` and `--verify` |
| Deep command contracts | Compiled command bodies | regenerate | `check-contract-drift.cjs` prints `OK commands=2` |
| Trigger index | Gate 1 lookup corpus | regenerate | `generate-trigger-index.mjs --check --quiet` |
| Advisor skill graph | Advisor lookup and scoring | regenerate | `skill_graph_compiler.py --validate-only` |
| Changelog folders | Release and skill history | create | six entries dated 2026-12-13 |
| Whole diff | Review surface | review | cli-codex report with no open P0 or P1 |

- Same-class producers: `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness|devin|cursor|dsh' <area> --glob '!**/node_modules/**' --glob '!**/changelog/**'`.
- Consumers of changed symbols: the nine suite gates named in the Testing Strategy, run before and after.
- Matrix axes: one axis, the mode roster; every roster that listed the three integrations loses exactly three rows.
- Algorithm invariant: no remaining mode's command, environment or routing changes.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the earlier phases are done, records the pre-phase drift and checks the review tool. Implementation rebuilds the derived layers and writes the changelog entries. Verification reruns the freshness checks, all nine suite gates, the residue sweep, the cli-codex review and the parent validator.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Compiled routing, contract render and drift, trigger index | `node --test`, vitest |
| Integration | Deep-loop, bots, advisor, hooks, spec-kit, doctor, git hooks and sk-git hooks | `suite-gate.cjs` against the phase 001 baseline |
| Manual | Residue sweep and independent whole-diff review | `residue-check.cjs`, cli-codex |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phases 001-003 complete | Internal | Green | The generated layers would still regenerate from a half-edited source |
| Nine recorded baselines | Internal | Green | A suite gate cannot separate a new failure from a pre-existing one |
| `node`, `npx`, `python3` and `rg` | Internal | Green | No generator or check can run |
| cli-codex with ChatGPT OAuth | External | Green | The independent review cannot run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A remaining mode or runtime breaks because of the removal, or the operator reverses the decision.
- **Procedure**: The work lives on branch `worktrees/747-deprecate-devin-cursor-dsh`. Before merge, discard the branch. After merge, `git revert` the merge commit; every deleted file returns from git history and the regenerated artifacts can be rebuilt from the restored sources.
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
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Parent close |
<!-- /ANCHOR:phase-deps -->

---
