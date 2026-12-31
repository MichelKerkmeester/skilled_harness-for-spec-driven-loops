---
title: "Implementation Plan: Phase 6: screen-routing-followup"
description: "Move screen design prompts from sk-design to sk-code through advisor vocabulary, then give sk-code-frontend the concept-screen, register and distinctiveness rules. Prove it with a 26-prompt replay and the routing gates."
trigger_phrases:
  - "screen routing followup plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: screen-routing-followup

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JSON routing metadata, Markdown skill docs and JSONL fixtures |
| **Framework** | The skill advisor and the compiled hub routers |
| **Storage** | None |
| **Testing** | A 26-prompt advisor replay, vitest and the Node and Python routing gates |

### Overview
Remove the bare `design` keyword that gave sk-design a 0.7 explicit score on any prompt with that word, and add multi-word screen and mockup phrases to sk-code. Add three rules to `sk-code-frontend` for the work those prompts ask for. Prove the routes with the replay, the routing gates and the full advisor suite, compared with an unmodified export of HEAD where a check fails.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] The 26-prompt replay prints 24 / 26 or better with every sk-design row correct
- [x] `node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` prints `router-sync: 5/5 checks passed`
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-design/hub-and-global/021-deprecate-fundamentals/006-screen-routing-followup --strict` prints `RESULT: PASSED`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Vocabulary change only, with no scorer code.

### Key Components
- **The sk-design keyword comment**: Scored by the explicit lane. The bare word `design` in it pulled every design prompt to the hub.
- **The sk-design intent signals**: Lose four phrases of the retired fundamentals mode and gain six chart and diagram phrases, so those requests still reach the hub.
- **The sk-code `code-frontend-visual` class**: The authored source of the screen and mockup phrases. The hub `ROUTER.md`, the frontend `ROUTER.md` and the graph metadata carry copies.
- **`web-visual-hierarchy.md`**: Owns the concept-screen procedure (H37), the register rule (H38) and the distinctiveness rule (H39).

### Data Flow
A prompt reaches the advisor, which scores the keyword comment and the graph-metadata intent signals and ranks a hub. The hub's compiled manifest then selects the mode, and the frontend `ROUTER.md` selects the reference file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes a class of misrouted prompts, so the section applies.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/sk-design/SKILL.md` | Holds the scored keyword comment | update | The comment has no bare `design` term |
| `.skilled/skills/sk-design/graph-metadata.json` | Holds the scored intent signals | update | The ten sk-design replay rows stay correct |
| `.skilled/skills/sk-code/hub-router.json` | Authors the hub vocabulary | update | `ci-hub-vocabulary-source.cjs` exits 0 |
| `.skilled/skills/sk-code/ROUTER.md`, the frontend `ROUTER.md` and `graph-metadata.json` | Carry copies of that vocabulary | update | `verify-router-sync.cjs` prints 5/5 and `generate-router-intent-signals.cjs --check` exits 0 |
| Both copies of the two activation manifests and `skill-graph.json` | Generated from the files above | regenerate | `compiled-route-guard.cjs` and `skill-graph-freshness.cjs --strict` exit 0 |
| `gate2-golden-prompts.jsonl` and `behaviour-fresh-prompts.jsonl` | Pin expected routes | update | The golden-prompt suite passes |
| The pinned routing corpus | Measures advisor accuracy | unchanged | The sha256 pins still match |
| Advisor scorer code | Reads the vocabulary | unchanged | The diff holds no scorer file |

Required inventories:
- Same-class producers: `rg -n '<!-- Keywords:' .skilled/skills/*/SKILL.md` lists every scored keyword comment.
- Consumers of the vocabulary: `ci-hub-vocabulary-source.cjs` and `verify-router-sync.cjs` compare every copy.
- Matrix axes: the expected owner of a prompt, which is sk-code (12 rows), sk-design (10 rows) or neither (4 rows).
- Algorithm invariant: no bare generic word is a signal, so one shared word never decides a hub.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures the 26-prompt baseline, Implementation changes the vocabulary and adds the three rules, and Verification runs the replay, the routing gates and the advisor suite.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The advisor suite with the four new golden rows | vitest |
| Integration | The compiled-routing, vocabulary, graph and corpus gates of `routing-registry-drift.yml` | Node and Python scripts |
| Manual | The 26-prompt replay against the live advisor and a read of the full diff | `skill-advisor.cjs`, no browser |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node, npx and Python 3 | External | Green | No gate runs |
| The advisor runtime and its installed packages | Internal | Green | No replay and no suite |
| The compiled routing generators | Internal | Green | Stale manifests drop a hub to legacy routing |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Chart, diagram or style reference prompts stop reaching sk-design, or the compiled-route guard reports a stale hub.
- **Procedure**: Revert the phase commit. It carries the generated manifests and `skill-graph.json`, so no separate regeneration is needed unless another change touched them since.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```text
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---

