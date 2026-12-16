---
title: Deep Research Strategy - omega study (lineage a-opus-medium)
description: Session tracking for the fan-out lineage studying omega for system-deep-loop improvements.
trigger_phrases:
  - "omega study strategy"
importance_tier: normal
contextType: planning
---

# Deep Research Strategy - Session Tracking

## 1. OVERVIEW

Persistent brain for fan-out lineage a-opus-medium. Machine-owned sections are rewritten by the reducer.

---

## 2. TOPIC
Study the omega repository (future-agi/omega at commit 00e2dc56, vendored at specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega) to find concrete improvements for the system-deep-loop hub (.skilled/skills/system-deep-loop/, with its runtime/ scripts and the /deep:research, /deep:review and /deep:loop commands under .skilled/commands/deep/) and its three modes: deep-research, deep-review and deep-loop (the bounded list, rotation and graph loop runner in deep-loop/scripts/loop.cjs). Cover loop logic and stop rules, state, convergence and resume, verification and evidence trust, recursive self-improvement (omega's rsi/ folder), benchmarking and experiments, multi-agent orchestration and fan-out, automation, integration with the rest of the framework, and operator UX. Read omega's ARCHITECTURE.md and README.md first, then its packages, rsi, bench and experiments folders. For every finding name the omega source path and line, the deep-loop file it would change, what changes, the benefit, the cost and risk, and a priority (P0, P1 or P2). Say plainly when omega does something the deep-loop hub already does as well or better, so the synthesis can separate real gaps from parity.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] How do omega's loop logic, stop rules, state, convergence and resume compare with the deep-loop runtime, and what should change?
- [x] How does omega establish verification and evidence trust, and which mechanisms should deep-research and deep-review adopt?
- [x] What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?
- [x] What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?
- [x] How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Implementing any change; this lineage reports findings only.
- Studying omega product surfaces unrelated to agent loops (robotics, telephony, realtime UI) beyond a parity note.

---

## 5. STOP CONDITIONS
- stopPolicy max-iterations: run all 10 iterations; convergence is telemetry only.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- How do omega's loop logic, stop rules, state, convergence and resume compare with the deep-loop runtime, and what should change?
- How does omega establish verification and evidence trust, and which mechanisms should deep-research and deep-review adopt?
- What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?
- What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading omega's budget and stall modules against loop.cjs's state model exposed concrete retry gaps, because both files express their rules as code rather than prose. (iteration 1)
- going to modules whose headers state a trust premise gave direct comparisons, because omega documents the failure each module prevents. (iteration 2)
- the rsi README states each safety rule with its motivating incident, which mapped directly onto loop.cjs's trust boundaries. (iteration 3)
- omega's policy files are short and normative, so each rule could be matched against a deep-loop file directly. (iteration 4)
- reading the merge's trust code before writing settled a suspected gap as parity. (iteration 5)
- listing runtime/lib before claiming a gap surfaced existing code that changed two earlier findings. (iteration 6)
- checking for an existing deep-loop mechanism before writing each finding kept parity notes honest. (iteration 7)
- re-checking the P0 against the exact refusal code turned a design proposal into a small, mechanical fix. (iteration 8)
- searching the workflow YAML, not just the scripts, was the right refutation test, because deep-loop puts much of its policy in YAML prose. (iteration 9)
- clustering by the deep-loop file each change touches made duplicates obvious. (iteration 10)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- omega's core folder has about 3,700 files, so name filtering was needed; the build and discovery loops looked relevant by name but carry no stop logic. (iteration 1)
- nothing failed; evidence-ledger.ts is long, so only its header was read. (iteration 2)
- the population-genetics components are large and do not map to a single bounded loop. (iteration 3)
- omega's bench catalog targets external agent benchmarks and has little to say about loop outcome quality, so the outcome-suite proposal is my synthesis rather than a port. (iteration 4)
- fanout-run.cjs is 6,600 lines, so only targeted greps were feasible. (iteration 5)
- iteration 2 checked only the scripts, not the library, so it overstated the design gap. (iteration 6)
- omega's CLI folder has over 1,400 files and most concern its chat product, so only steering and /why were relevant. (iteration 7)
- omega's skills folder was a dead end for loop control. (iteration 8)
- the remaining omega core modules mostly restate principles already covered. (iteration 9)
- nothing failed; this pass adds structure, not evidence. (iteration 10)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### Adding a live multi-round debate between lineages: lineages are separate CLI processes with no shared channel, so a critique round would need a new orchestration layer; reporting contested findings gets most of the value. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Adding a live multi-round debate between lineages: lineages are separate CLI processes with no shared channel, so a critique round would need a new orchestration layer; reporting contested findings gets most of the value.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adding a live multi-round debate between lineages: lineages are separate CLI processes with no shared channel, so a critique round would need a new orchestration layer; reporting contested findings gets most of the value.

### Ed25519 operator-signed ledger clears: too heavy for a local loop runner; rebind already requires an operator. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Ed25519 operator-signed ledger clears: too heavy for a local loop runner; rebind already requires an operator.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Ed25519 operator-signed ledger clears: too heavy for a local loop runner; rebind already requires an operator.

### Looking for a repair count cap in the deep-loop YAML: none exists. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Looking for a repair count cap in the deep-loop YAML: none exists.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a repair count cap in the deep-loop YAML: none exists.

### omega `build-loop.ts` and `discovery-loop.ts` as stop-rule sources: they are pure proposal composers with no stop logic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1]. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: omega `build-loop.ts` and `discovery-loop.ts` as stop-rule sources: they are pure proposal composers with no stop logic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omega `build-loop.ts` and `discovery-loop.ts` as stop-rule sources: they are pure proposal composers with no stop logic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1].

### omega pre-write-verify as a model: model-judged and fail-open, weaker than deep-loop's observed checks. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: omega pre-write-verify as a model: model-judged and fail-open, weaker than deep-loop's observed checks.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omega pre-write-verify as a model: model-judged and fail-open, weaker than deep-loop's observed checks.

### omega skills/ folder: it holds migration and integration-authoring skills for omega users, with nothing on loop control. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: omega skills/ folder: it holds migration and integration-authoring skills for omega users, with nothing on loop control.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omega skills/ folder: it holds migration and integration-authoring skills for omega users, with nothing on loop control.

### omega's genome population and recombination model (evolution-drives, promotion tiers beyond admission): deep-loop runs one bounded loop per packet, so a population of competing branches is out of scope. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: omega's genome population and recombination model (evolution-drives, promotion tiers beyond admission): deep-loop runs one bounded loop per packet, so a population of competing branches is out of scope.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omega's genome population and recombination model (evolution-drives, promotion tiers beyond admission): deep-loop runs one bounded loop per packet, so a population of competing branches is out of scope.

### Porting omega's multi-tenant durable run store: deep-loop runs are packet-local and single-owner. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Porting omega's multi-tenant durable run store: deep-loop runs are packet-local and single-owner.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting omega's multi-tenant durable run store: deep-loop runs are packet-local and single-owner.

### Porting omega's TUI chat surfaces: deep-loop runs are packet-based and mostly detached. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Porting omega's TUI chat surfaces: deep-loop runs are packet-based and mostly detached.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting omega's TUI chat surfaces: deep-loop runs are packet-based and mostly detached.

### Porting omega's twenty-suite external benchmark catalog: those suites measure a general agent, not a research or review loop. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Porting omega's twenty-suite external benchmark catalog: those suites measure a general agent, not a research or review loop.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting omega's twenty-suite external benchmark catalog: those suites measure a general agent, not a research or review loop.

### Re-opening any parity call: no new evidence contradicted one. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Re-opening any parity call: no new evidence contradicted one.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-opening any parity call: no new evidence contradicted one.

### Treating omega's evidence ledger as a stronger gate than deep-research's guard: it is advisory only. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Treating omega's evidence ledger as a stronger gate than deep-research's guard: it is advisory only.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating omega's evidence ledger as a stronger gate than deep-research's guard: it is advisory only.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- omega `build-loop.ts` and `discovery-loop.ts` as stop-rule sources: they are pure proposal composers with no stop logic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1]. (iteration 1)
- Treating omega's evidence ledger as a stronger gate than deep-research's guard: it is advisory only. (iteration 2)
- Ed25519 operator-signed ledger clears: too heavy for a local loop runner; rebind already requires an operator. (iteration 3)
- omega's genome population and recombination model (evolution-drives, promotion tiers beyond admission): deep-loop runs one bounded loop per packet, so a population of competing branches is out of scope. (iteration 3)
- Porting omega's twenty-suite external benchmark catalog: those suites measure a general agent, not a research or review loop. (iteration 4)
- Adding a live multi-round debate between lineages: lineages are separate CLI processes with no shared channel, so a critique round would need a new orchestration layer; reporting contested findings gets most of the value. (iteration 5)
- Porting omega's multi-tenant durable run store: deep-loop runs are packet-local and single-owner. (iteration 6)
- Porting omega's TUI chat surfaces: deep-loop runs are packet-based and mostly detached. (iteration 7)
- omega skills/ folder: it holds migration and integration-authoring skills for omega users, with nothing on loop control. (iteration 8)
- Looking for a repair count cap in the deep-loop YAML: none exists. (iteration 9)
- omega pre-write-verify as a model: model-judged and fail-open, weaker than deep-loop's observed checks. (iteration 9)
- Re-opening any parity call: no new evidence contradicted one. (iteration 10)

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
None. resource-map.md not present; skipping coverage gate.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 10
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true
- Lineage session id: fanout-a-opus-medium-1797103135644-s63syc
- Current generation: 1
- Started: 2026-12-12T19:19:58Z
- Write surface: this lineage directory only.
