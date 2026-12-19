---
title: "Feature Specification: Deep-loop setup always asks for a max iteration limit"
description: "/deep:research, /deep:review and /deep:loop start without an operator-chosen iteration cap when no flag names one. Setup now always obtains the cap from the operator, in :auto too, and refuses to start without it."
trigger_phrases:
  - "always ask max iterations"
  - "deep loop setup always asks for a max"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Deep-loop setup always asks for a max iteration limit

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When `--max-iterations` is absent, `/deep:research` and `/deep:review` fill the cap from a default (10 and 7), and under `:auto` they never ask. `/deep:loop` has the drafter pick the Loop row's round cap itself. A cross-phase review dispatched with no cap ran 97 iterations, which the operator judged too many.

### Purpose
Every new deep-loop run starts only with an iteration cap the operator gave or chose, and a run with none refuses to start.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "Defaults: maxIterations=[0-9]+|Q3\. Max Iterations \(if not set via flag\)" .skilled/commands/deep/assets/deep-research-presentation.txt .skilled/commands/deep/assets/deep-review-presentation.txt | cut -c1-140
.skilled/commands/deep/assets/deep-research-presentation.txt:198:   +-- Defaults: maxIterations=10 (max_iterations_source=`default`), conver
.skilled/commands/deep/assets/deep-research-presentation.txt:242:   Q3. Max Iterations (if not set via flag):
.skilled/commands/deep/assets/deep-review-presentation.txt:231:   +-- Defaults: maxIterations=7 (max_iterations_source=`default`), convergen
.skilled/commands/deep/assets/deep-review-presentation.txt:292:   Q3. Max Iterations (if not set via flag):
$ rg -c "max-iterations|maxIterations|round cap" .skilled/commands/deep/assets/deep-loop-presentation.txt; echo "exit=$?"
exit=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove the `maxIterations` default from the research and review setup contracts, make it a targeted ask under `:auto`, and fail fast when no question can be asked.
- Keep seed sizing under `--depth-mode=expansive` as an explicit choice: a setup option, or `--max-iterations=seed`, both binding `max_iterations_source = default`.
- Make the advisor offer's composed invocation always carry the cap, so the operator approves a number.
- Add a round-cap question and `--max-iterations=N` to `/deep:loop` setup, written into the Loop row's `Round cap:` key.
- Reword every skill doc sentence that says the cap is "left at its default", and regenerate the two compiled contracts.

### Out of Scope
- Script defaults such as `LOOP_DEFAULT_MAX_ITERATIONS` in `frontier-admit.cjs` - setup always passes a value now, and the scripts still need a floor for a lineage dealt no seed node.
- Enforcing the round cap for list and graph loops in `loop.cjs` - those shapes end on item completion or the failure cap; changing the runner is a separate decision.
- Manual testing playbook scenarios that cite the script-level default - they test the runner, which keeps its default.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/deep/research.md` | Modify | Flag row and auto setup rule for the cap |
| `.skilled/commands/deep/review.md` | Modify | Same for review |
| `.skilled/commands/deep/loop.md` | Modify | `--max-iterations` flag, cap in the input gate |
| `.skilled/commands/deep/assets/deep-research-presentation.txt` | Modify | Offer, resolution table, Q3, defaults line |
| `.skilled/commands/deep/assets/deep-review-presentation.txt` | Modify | Same for review |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modify | Round-cap row and question |
| `.skilled/commands/deep/assets/deep-{research,review,loop}.yaml` | Modify | Input descriptions, draft step uses the bound cap |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerate | `compile-command-contracts.cjs --write` |
| `.skilled/skills/system-deep-loop/deep-{research,review}/**/*.md` | Modify | "left at its default" sentences |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The research and review Default Resolution Tables give `maxIterations` no default and mark it a Tier-2 targeted ask. The Tier 3 rule names `maxIterations` when it cannot be resolved or asked. |
| REQ-002 | The research and review consolidated prompts ask Q3 whenever no flag, marker, matrix value, `--extend` or explicit `--lineage-mode=resume` sets the cap, with no "default" option, and the parse step never falls back to a number. |
| REQ-003 | `/deep:loop` setup asks for the round cap when `--max-iterations` is absent on a new loop, the draft step writes `Round cap: at most <N> rounds`, and `:auto` stops with the fail-fast display when it cannot ask. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Under `--depth-mode=expansive`, Q3 offers "size from the seed, at most 24" and `--max-iterations=seed` is accepted, both binding `max_iterations_source = default`; `seed` without expansive depth is refused. |
| REQ-005 | The advisor offer's option A always carries `--max-iterations=<N>` or `--max-iterations=seed`. |
| REQ-006 | No skill doc under `deep-research/` or `deep-review/` still says the cap is "left at its default", and both compiled contracts are regenerated from the edited sources. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `rg -n "Defaults: maxIterations=|if not set via flag|default 10\]|default 7\]" .skilled/commands/deep/assets/*.txt` prints nothing.
- **SC-002**: The deep-loop runtime vitest suite that pins the command contracts passes after the compiled contracts are regenerated.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Contract vitest suites pin literal strings from the presentation and YAML files | A reworded line turns a test red | Run the suites that grep these assets and update a pinned string only where the contract changed |
| Risk | A dispatched `:auto` child with no question tool now fails where it used to run | Orchestrators that relied on the default stop | The fail-fast names `maxIterations`, and the PRE-BOUND marker and the flag both satisfy it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no flag, no marker, no matrix value, `:auto` with no question tool: setup stops with the named-missing-inputs display listing `maxIterations` and loads no YAML.
- Maximum input: a fan-out matrix whose every lineage carries `iterations` needs no question, because each lineage already has a cap.
- Failure path: `--max-iterations=seed` without `--depth-mode=expansive` stops with a usage error naming the flag.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Contract and doc text across three commands, about 20 files, no script logic |
| Risk | 8/25 | Changes when `:auto` runs may start; pinned-string tests |
| Research | 4/20 | Read the setup flow, the resume path and the seed-sizing gate |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Seed sizing stays as an explicit answer (operator, 2026-12-19). An explicit `--lineage-mode=resume` keeps the cap the run's config stored, because `convergence.cjs` keeps stopping on that stored value whatever setup binds. `--extend=N` computes its own ceiling. Any other run that finds a stored config asks, offering the stored cap as the recommended option.
<!-- /ANCHOR:questions -->

---
