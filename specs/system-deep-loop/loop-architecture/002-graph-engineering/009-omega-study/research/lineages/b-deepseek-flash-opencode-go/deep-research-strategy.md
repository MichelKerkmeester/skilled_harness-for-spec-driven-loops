---
title: Deep Research Strategy - omega study (lineage b-deepseek-flash-opencode-go)
description: Session tracking for the fan-out lineage studying the vendored omega repository for concrete system-deep-loop improvements.
trigger_phrases:
  - "omega study strategy"
importance_tier: normal
contextType: planning
---

# Deep Research Strategy - Session Tracking

## 1. OVERVIEW

Persistent brain for fan-out lineage `b-deepseek-flash-opencode-go`. The reducer rewrites machine-owned sections after each iteration. This lineage reports findings only; it never edits the researched targets.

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
- Studying omega product surfaces unrelated to agent loops (robotics, telephony, hosted product control plane) beyond a short parity note.
- Re-deriving the whole deep-loop hub; comparisons target the files named in each finding.

---

## 5. STOP CONDITIONS
- `stopPolicy: max-iterations` — run all 10 iterations; convergence is telemetry only.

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
- reading the deepest runtime primitives first (budget, checkpoints, process tree) produced transferable mechanisms with exact line evidence, and only then reading deep-loop's runner made the gaps concrete instead of generic. (iteration 1)
- starting from omega's contract and promotion types made the property space (tier, producer, verifier, quorum, hygiene, rollback) explicit, and reading deep-loop's verifier afterward showed exactly which properties it already has and which it lacks. (iteration 2)
- the RSI components are pure functions with explicit research provenance, so the ladder and attribution rules could be read as transferable policy rather than as fleet code. (iteration 3)
- reading the policy before the benchmark catalog made the gaps about evidence governance rather than about missing tools, which is the actionable layer for deep-loop. (iteration 4)
- reading the pure scheduler first made the missing scheduling law precise, and reading the fan-out pool afterward showed which lifecycle properties were already solved. (iteration 5)
- reading the claim-packet fields next to omega's deterministic refutation validator exposed the exact missing property — execution of the counterevidence — rather than a vague "more verification" recommendation. (iteration 6)
- the citation-binding comment names the deep-research first-proof workflow directly, which made the gap precise and high-value instead of a generic "add hashes" suggestion. (iteration 7)
- the executor capability table and the loop-protocol note are unusually honest about what is and is not confined, which made the gap between a requested mode and an actual boundary precise. (iteration 8)
- reading the docs gate's failure modes (stale snippet, moved citation, dead link) made the transfer concrete and tied each recommendation to a specific check. (iteration 9)
- re-running the gap searches before writing the ledger caught two over-broad claims (fan-out budgets and retry accounting) and prevented the synthesis from recommending something that already exists. (iteration 10)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- a keyword sweep for a declarative loop contract in omega returned nothing because omega encodes policy in code; the negative result is recorded as a dead end rather than stretched into a finding. (iteration 1)
- trying to find a research-specific omega evaluator produced a clean no-hit; omega's evaluators are benchmark-shaped, so the transfer had to be at the mechanism level. (iteration 2)
- a one-to-one comparison with deep-loop's graph mode failed because deep-loop's graph is a dependency DAG, not a population; naming that mismatch early kept the findings honest. (iteration 3)
- an attempt to compare public benchmark suites one-to-one was a category error; deep-loop's subject is loop behavior, so only the evidence discipline transfers. (iteration 4)
- an attempt to compare operator UX one-to-one hit a product-surface mismatch (TUI/Studio versus CLI/packet); narrowing to cross-run history produced an actionable gap instead. (iteration 5)
- the reference doc's stale status banner initially made the fix-replay gate look absent; checking the workflow and convergence script resolved the code side but exposed the documentation contradiction, which is now a finding. (iteration 6)
- trying to map the layered memory one-to-one onto the strategy/registry files found overlap; the useful distinction is episodic source reads versus semantic claims versus procedural search routes. (iteration 7)
- an attempt to treat the write-containment guard as equivalent to a sandbox failed on inspection — it preserves bytes after a breach, so it cannot prevent or undo a leak outside the tracked tree. (iteration 8)
- a proposal to mark every prose claim was rejected as noise; the useful boundary is executable commands and load-bearing capability claims. (iteration 9)
- treating every finding as independent produced two duplicate budget recommendations; merging them required comparing the stop-record and enforcement layers directly. (iteration 10)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation.

### Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area.

### Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery.

### Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary.

### Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine.

### Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules.

### Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation.

### Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real.

### Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker.

### Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet.

### Porting omega's full process kernel as a replacement runtime. It is a general process-lifecycle substrate with SQLite/Postgres snapshots and typed transitions; deep-loop's executor surface is a per-iteration CLI dispatch, and replacing the loop runner would exceed the scope of an evidence-backed improvement. Borrow the specific records instead (Findings 1, 4, 5). -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Porting omega's full process kernel as a replacement runtime. It is a general process-lifecycle substrate with SQLite/Postgres snapshots and typed transitions; deep-loop's executor surface is a per-iteration CLI dispatch, and replacing the loop runner would exceed the scope of an evidence-backed improvement. Borrow the specific records instead (Findings 1, 4, 5).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting omega's full process kernel as a replacement runtime. It is a general process-lifecycle substrate with SQLite/Postgres snapshots and typed transitions; deep-loop's executor surface is a per-iteration CLI dispatch, and replacing the loop runner would exceed the scope of an evidence-backed improvement. Borrow the specific records instead (Findings 1, 4, 5).

### Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine.

### Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task.

### Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap.

### Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree.

### Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline.

### Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary.

### Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision.

### Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree.

### Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real.

### Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real.

### Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap.

### Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one.

### Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim.

### Searching omega for a direct equivalent of deep-loop's `goal.md` Loop-row contract found none; omega expresses loop policy through runtime code and agent profiles rather than a declarative per-packet contract. Further time on that comparison is unlikely to produce a gap. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Searching omega for a direct equivalent of deep-loop's `goal.md` Loop-row contract found none; omega expresses loop policy through runtime code and agent profiles rather than a declarative per-packet contract. Further time on that comparison is unlikely to produce a gap.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching omega for a direct equivalent of deep-loop's `goal.md` Loop-row contract found none; omega expresses loop policy through runtime code and agent profiles rather than a declarative per-packet contract. Further time on that comparison is unlikely to produce a gap.

### Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level.

### Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later.

### Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`.

### Treating omega's checkpoint list as authoritative state. The source explicitly calls the list advisory and keeps committed state as the truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:90]`; a deep-loop port must not become a second source of truth. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Treating omega's checkpoint list as authoritative state. The source explicitly calls the list advisory and keeps committed state as the truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:90]`; a deep-loop port must not become a second source of truth.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating omega's checkpoint list as authoritative state. The source explicitly calls the list advisory and keeps committed state as the truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:90]`; a deep-loop port must not become a second source of truth.

### Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Porting omega's full process kernel as a replacement runtime. It is a general process-lifecycle substrate with SQLite/Postgres snapshots and typed transitions; deep-loop's executor surface is a per-iteration CLI dispatch, and replacing the loop runner would exceed the scope of an evidence-backed improvement. Borrow the specific records instead (Findings 1, 4, 5). (iteration 1)
- Searching omega for a direct equivalent of deep-loop's `goal.md` Loop-row contract found none; omega expresses loop policy through runtime code and agent profiles rather than a declarative per-packet contract. Further time on that comparison is unlikely to produce a gap. (iteration 1)
- Treating omega's checkpoint list as authoritative state. The source explicitly calls the list advisory and keeps committed state as the truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:90]`; a deep-loop port must not become a second source of truth. (iteration 1)
- Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine. (iteration 2)
- Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level. (iteration 2)
- Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`. (iteration 2)
- Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real. (iteration 3)
- Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet. (iteration 3)
- Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything. (iteration 3)
- Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules. (iteration 4)
- Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree. (iteration 4)
- Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one. (iteration 4)
- Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area. (iteration 5)
- Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation. (iteration 5)
- Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline. (iteration 5)
- Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary. (iteration 6)
- Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision. (iteration 6)
- Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap. (iteration 6)
- Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine. (iteration 7)
- Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim. (iteration 7)
- Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later. (iteration 7)
- Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary. (iteration 8)
- Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree. (iteration 8)
- Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real. (iteration 8)
- Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery. (iteration 9)
- Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker. (iteration 9)
- Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real. (iteration 9)
- A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation. (iteration 10)
- Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task. (iteration 10)
- Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap. (iteration 10)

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
- Omega vendored at `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega` (future-agi/omega, commit 00e2dc56).
- Deep-loop hub at `.skilled/skills/system-deep-loop/`; command workflows at `.skilled/commands/deep/assets/*.yaml`; deep-loop runner at `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`.
- Research root packet at `specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/`; this lineage writes only inside its own lineage directory.

### Bounded Context Snapshot

- Source pointers: omega `ARCHITECTURE.md`, `README.md`, `packages/`, `rsi/`, `bench/`, `experiments/`, `hub/`, `skills/`, `scripts/`.
- Reuse candidates: deep-research YAML + reducer, deep-review severity pipeline, deep-loop graph runner, runtime scripts (`convergence.cjs`, `verify-iteration.cjs`, `fanout-run.cjs`, `append-mode-event.cjs`).
- Integration points: commands under `.skilled/commands/deep/`, shared runtime under `.skilled/skills/system-deep-loop/runtime/`.
- Constraints and risks: omega is a large monorepo; findings must stay tied to concrete file:line evidence and must state parity where the hub is already equal or stronger.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 10
- Convergence threshold: 0.05 (telemetry only under max-iterations stop policy)
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output (lineage-local)
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` (live); `fork` deferred
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A
- Question injection surface: lineage-local `inbox.jsonl` (not used by this run)
- Canonical pause sentinel: lineage-local `.deep-research-pause`
- Current generation: 1
- Started: 2026-12-12T19:21:30Z
