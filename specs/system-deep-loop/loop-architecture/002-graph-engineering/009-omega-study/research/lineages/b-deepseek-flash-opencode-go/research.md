# Omega Study — Synthesis for system-deep-loop

> Lineage: `b-deepseek-flash-opencode-go` (detached fan-out)
> Topic: concrete improvements for the `system-deep-loop` hub from the vendored `future-agi/omega` repository (commit `00e2dc56`)
> Run: 10 iterations, stop policy `max-iterations`, stop reason `maxIterationsReached`
> Scope: deep-research, deep-review and deep-loop modes, plus the shared runtime, commands and operator surfaces

---

## 1. Executive Summary

Omega is a much larger framework than deep-loop's bounded loop system, but the useful comparison is not size. Omega makes a small number of *evidence and lifecycle laws* explicit and enforces them with deterministic code: a budget stop is a structured, resumable record; verification carries an oracle kind and a trust tier; a promotion needs an independent grader; self-improvement refuses edits to its own success criteria; fan-out scheduling has a fairness and anti-starvation law; and documentation claims are tied to executed checks.

Deep-loop already does several of these things as well as or better than omega: its declarative Loop-row contract, single-writer narrowing, runner-executed verify, append-gateway-backed ledger verification, convergence quality guards, fan-out retry and cost accounting, conflict-safe merge, fresh-context research loop and deep-review legal-stop gates are all serious mechanisms. The synthesis therefore separates **real gaps** from **parity**.

The highest-priority real gap is a security trust failure: a `workspace-write` request can run as `danger-full-access` for some executors, and the widening is recorded rather than refused. That is P0. The next tier (P1) is evidence substance: capture and bind research sources, give verification claims an oracle/trust tier, enforce producer/verifier independence, unify and enforce budgets on single-executor runs, and carry retry lineage/checkpoints into single-executor execution. The P2 tier is operational leverage: experiment policy and benchmark receipts, fan-out scheduling fairness, scheduled/event runs, a cross-run index, executable review refutation, the RSI ladder/firewall, docs gates and secret handling.

---

## 2. Method and Evidence Base

- Ten research iterations, each writing a narrative and a delta, recording one canonical iteration row through `append-mode-event.cjs --mode research`, then running `reduce-state.cjs --artifact-dir`.
- Every finding names an omega source path and line, the deep-loop file it would change, the change, benefit, cost/risk and priority.
- Parity findings are stated explicitly. Where the lineage initially over-claimed (fan-out budgets, fan-out retry accounting), iteration 10 corrects the scope.
- Contradictions are preserved, not smoothed: the deep-review security fix-replay contract is documented as SPEC ONLY while the workflow and convergence script implement a gate; both sides are cited in §6.
- All state records are durable in the lineage ledger; the final synthesis closeout is recorded with `stopReason: maxIterationsReached`.

---

## 3. Findings by Theme

### A. Loop logic, stop rules, state and resume

1. **P0 — Refuse a silent sandbox widening.** Omega's executor capability table says an accepted `sandboxMode` does not imply confinement; deep-loop's protocol records that some executors run `workspace-write` as `danger-full-access` with `sandboxWidenedFrom` and `sandboxEnforcement: none` `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280]` `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288]`. The requested boundary is not honored even though the widening is logged. **Change:** fail closed unless an explicit `--allow-sandbox-widening` is passed; record the refusal as a capability failure. **Benefit:** the permission boundary the operator chose is the one that runs. **Cost/risk:** some executors become unusable for write iterations until they gain confinement; that is the honest trade. *(This finding is cross-listed under Security.)*

2. **P1 — A structured, resumable budget stop with a write-effect ledger.** Omega's budget exhaustion carries the dimension, limit, usage, a continuation line, and `completedWrites`/`uncertainWrites` from a write ledger; an interrupted session with a started write is refused until the workspace is inspected `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:109]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:132]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:148]`. Deep-loop's stop model covers `blocked|done|no_progress|capped` and duration/stuck/error stops `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699]` `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1045]`, but no stop record says which effects are uncertain. **Change:** add the write ledger and continuation line to loop and research stops. **Benefit:** no blind retry after a write-bearing stop. **Cost/risk:** executors must identify write tools; schema growth.

3. **P1 — Multi-dimensional budget enforcement for single-executor research.** Fan-out already enforces `maxCostUnitsPerLineage`, `maxAggregateCostUnits`, `maxTokenBudget` and `maxTokenBudgetPerLineage` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:35]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:428]`; the single-executor research config exposes only `maxDurationMinutes` and `maxToolCallsPerIteration` `[SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:18]`. **Change:** unify budget field names and enforce USD/tokens/model calls per run and per session, with a helper reserve so housekeeping cannot consume the last request `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts:12]`. **Benefit:** runaway single-executor loops stop on money as well as novelty. **Cost/risk:** provider usage variability; opt-in defaults.

4. **P1 — Retry-from-checkpoint attempt lineage for single-executor runs.** Omega spawns a new process with the same identity, permissions, budget, policy and parent, records `retryOf` and an accumulated `retryCount`, never mutates the dead record, and fails closed at `maxRetries` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process/tree.ts:167]`. Deep-loop redispatches a failed iteration once `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1731]`; fan-out already counts `retry_scheduled`/`orphan_requeued` rows and requeues orphans `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:409]`. **Change:** give single-executor research the same attempt lineage and a per-focus retry ceiling. **Benefit:** bounded, auditable retries. **Cost/risk:** executor attempt ids; keep one-redispatch default until proven.

5. **P2 — Advisory checkpoint index with state-prefix digests.** Omega keeps up to 500 checkpoints with turn/message/step/model-call counts, a SHA-256 prefix digest and `committed|completed`, explicitly advisory with committed state as truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:36]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:97]`. Deep-loop resume classifies on file presence and agreement only `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:590]`. **Change:** record an advisory digest per iteration boundary and expose a rollback/branch surface. **Benefit:** detect a truncated or hand-edited state log; branch experiments. **Cost/risk:** I/O and a second source of truth if misused.

6. **P2 — Resumable preemption at iteration safe points.** Omega preempts as `running → paused` with a marker and defers the leased work item without spending a retry `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/durable-process-kernel.ts:53]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/preemption-controller.ts:6]`. Deep-loop's pause sentinel is checked only at the loop boundary `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1072]`. **Benefit:** priority scheduling without losing an iteration. **Cost/risk:** safe-point semantics across CLIs; pair with the write ledger.

### B. Verification and evidence trust

7. **P1 — Content-addressed citation binding for research claims.** Omega's citation-binding primitive exists for the deep-research first proof: every load-bearing claim resolves to a captured source whose snapshot is a sha256 artifact, with an optional excerpt hash; unsourced, dangling and unarchived citations are typed refusals `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:69]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:186]`. Deep-research cites `[SOURCE: url]` or `[SOURCE: file:line]` `[SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:205]`, and validation proves the path/line exists, not that the content supports the claim. **Change:** capture source snapshots and hashes; refuse or downgrade a load-bearing claim without a bound source. **Benefit:** evidence survives link rot and file drift. **Cost/risk:** storage, privacy, local repo-revision hashes.

8. **P1 — Oracle kind and trust tier on every verification claim.** Omega separates a ground-truth contract (what strength is demanded) from a receipt (what the verifier found) with `weak < medium < strong`, and its release gate caps recorded execution at `medium`, reserving `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/contracts/ground-truth.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`. Deep-loop's iteration verifier checks shape, route proof and ledger backing but records no tier `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14]`. **Change:** add `oracleKind`, `trustTier`, `verifierId`; synthesis and review promotion refuse below the required tier. **Benefit:** citation-only claims cannot masquerade as executed evidence. **Cost/risk:** policy-driven tier assignment, not self-report.

9. **P1 — Producer/verifier independence and effective quorum.** Omega rejects a passing receipt graded by the producer and requires a declared producer identity `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:329]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:350]`; its triangulation gate requires independence ≥ 0.5, a quorum and low conflict mass `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:91]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:261]`. Deep-loop's convergence guard counts sources, not independent verifier identities `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:469]`. **Change:** record reviewer family and evidence source; require a decorrelated second lens for P0. **Benefit:** correlated blind spots stop looking like confirmation. **Cost/risk:** extra pass and heuristic scoring.

10. **P2 — Evidence hygiene and freshness flags.** Omega rejects undeclared benchmark-gold and private-data use and enforces receipt freshness `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/types.ts:35]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:197]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:365]`. **Change:** add `evidenceHygiene` and a freshness budget to iteration and synthesis records. **Benefit:** contaminated evidence cannot silently become a key finding. **Cost/risk:** explicit declaration burden.

11. **P2 — Repairs as promotion decisions with rollback linkage.** Omega records promotion decisions and a rollback as a `reject` linked by `rollbackRef`, never a fresh attempt `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:155]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:205]`. Deep-loop records `repaired` rows but no supersedable promotion/rollback unit `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1068]`. **Change:** add promotion and rollback rows with `supersedes` linkage. **Benefit:** auditable, reversible repairs. **Cost/risk:** more state surface.

### C. Recursive self-improvement

12. **P1 — Multi-tier promotion ladder with Wilson bands.** Omega's ladder (`proposed → exploring → niche-elite → candidate → champion → archived`) lets near-neutral edits survive exploration when their Wilson upper bound is not clearly below the champion, while the champion gate stays strict `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:31]`. Deep-loop exposes only `verified|failed|repaired` and `done|no_progress|capped|blocked` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699]`. **Change:** add an exploration tier and repeated-trial fitness for graph-mode improvement items. **Benefit:** valley-crossing improvements accumulate. **Cost/risk:** evaluation trials and a stable fitness definition.

13. **P1 — Protected-path firewall for self-improvement.** Omega refuses a self-edit touching reward, selection, verification or the firewall at every stage, backed by a real incident `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:16]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:149]`. Deep-loop's digest pinning protects `goal.md`/`loop.md` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:383]`, not the code the verify invokes. **Change:** add a protected-path list to `checkPacket`/`record`. **Benefit:** a loop cannot edit its own grader. **Cost/risk:** list maintenance and diff reporting.

14. **P1 — Fitness attribution and worktree-isolated candidates.** Omega attributes each executed grade to the producing genome and dedupes by `(agentId, benchmark, task)` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:129]`, and runs each genome in a branch/worktree with a git-native promotion `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:5]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:427]`. **Change:** append attribution rows per executed verify and isolate mutating items in disposable worktrees. **Benefit:** measured improvement and safe rollback. **Cost/risk:** git lifecycle and attribution dedupe.

15. **P2 — Operator-signed governance for self-modification.** Omega blocks an uncleared policy violation from promotion and parent selection, cleared only by an Ed25519-signed operator row `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:72]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:76]`. **Change:** add an opt-in policy ledger and clearance gate. **Benefit:** separation of powers for changes that affect the loop itself. **Cost/risk:** key management and an approval step.

### D. Benchmarking and experiments

16. **P1 — Experiment policy, manifest and decision record.** Omega freezes the question, owner, commit, dirty-state hash, inputs, grader, budget and success threshold, separates fixtures/simulations/live/external/microVM evidence, and records `adopt|reject|iterate|inconclusive` with supersede-not-revise `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:29]`. Deep-loop's benchmark archive is frozen historical evidence with no re-run path `[SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]` `[SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:58]`. **Change:** add a policy + manifest template and a decision record for every comparison that justifies a runtime change. **Benefit:** reproducible evidence trails. **Cost/risk:** process overhead; keep it lightweight.

17. **P1 — Benchmark receipts and paired held-out selection.** Omega's bench wrapper binds corpus/spec hashes, selected ids, command and outcome, distinguishes selected/dry-run/graded/incomplete and official/port/ours/unknown graders `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:36]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:42]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:50]`; its selection promotes a challenger only when the Wilson lower bound on paired held-out tasks clears the incumbent `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:53]`. **Change:** require receipts and paired challenger/champion runs for loop variants. **Benefit:** no promotion on a noisy single round. **Cost/risk:** at least two runs per variant.

18. **P2 — Evidence-class taxonomy, fan-out overhead benchmark, behavior benchmark parity.** Omega labels evidence classes and keeps run dirs private `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:44]`; it has a fan-out overhead benchmark and a zero-overshoot scale test `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/fan-out-overhead/run.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/society/distributed-society-scale.test.ts:38]`. Deep-loop's behavior-benchmark framework (five dimensions, terminal buckets, env_error retry, no-progress watchdog, capture provenance) is ahead for command-surface behavior and should be kept `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:230]` `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:346]`.

### E. Orchestration, fan-out, automation and operator UX

19. **P1 — Priority, fairness and age-up for fan-out scheduling.** Omega's scheduler applies priority bands, weighted tenant fairness and an age-up rule so a hot critical stream cannot starve low work `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:65]`. Deep-loop's pool is a FIFO index queue `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:532]`. **Change:** accept a per-lineage priority and fairness key, age up waiting lineages, keep FIFO as the default. **Benefit:** urgent short work is not starved behind long research. **Cost/risk:** scheduling state and reproducibility.

20. **P2 — Scheduled/event-triggered runs and a cross-run index.** Omega's cron scheduler starts one run per firing with an idempotency key and re-checks scope at fire time `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:102]`. Deep-loop has run-now/pause sentinels but no schedule surface `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1072]`, and its status is per artifact directory `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:1036]`. **Change:** add external-scheduler entry with a deterministic firing key, and an append-only run index for history. **Benefit:** recurring sweeps and an answer to "what ran last night". **Cost/risk:** duplicate-run protection and index staleness.

### F. Research context and memory

21. **P2 — Salience-density prompt pruning, layered memory and capture policy.** Omega prunes a prompt to a pinned set plus a greedy salience-density selection with a kept/dropped report `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:47]`; its layered memory separates working, episodic, semantic and procedural stores with recency and spreading activation `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs:1]`. Deep-research's prompt pack grows without a budget `[SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:16]` and keeps no episodic source-read record. **Change:** add a prune report, source-read episodes and a capture retention/redaction policy. **Benefit:** focus, less duplicate reading and safe snapshots. **Cost/risk:** salience heuristic and extra state.

### G. Review claim adjudication

22. **P2 — Executable refutation and independence guard.** Deep-review already has typed claim packets (`claim, evidenceRefs, counterevidenceSought, alternativeExplanation, finalSeverity, confidence, downgradeTrigger`) and a claim-adjudication gate `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2024]` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]`; the missing property is execution. Omega executes a refutation checkScript, caps prose-only refutations at minor and refuses infra failures as refutations `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:56]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs:184]`; its triangulation gate demands an orthogonal lens `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs:261]`. **Change:** add a reproducer field and run it in claim adjudication; record reviewer family and require a second lens for P0. **Benefit:** a P0 is falsifiable and not a single-lens opinion. **Cost/risk:** not every finding has a command; evidence-class aware downgrade.

23. **P2 — Resolve the spec-versus-code contradiction in the security fix replay.** The convergence reference says the security-sensitive override is SPEC ONLY and absent from config/YAML/reducer `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76]`, while the workflow has a claim-adjudication step, `fixCompletenessReplayGate` and replay flags `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1217]` `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]` and the convergence script contains the gate `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956]`. **Change:** reconcile the doc and code and add a status-consistency check. **Benefit:** the completion contract means one thing.

### H. Security and secrets

24. **P1 — Executed sandbox conformance and OS confinement.** Omega's conformance kit runs real probes for timeout kill, `path_escape`, and blocked network `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:211]`; deep-loop's write containment is post-hoc detection/preservation `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:6]`, and OpenCode workspace-write leaves Bash unconfined `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:286]`. **Change:** add per-kind probes and a container/Landlock/allowlist for write modes. **Benefit:** a claimed sandbox mode is a measured boundary. **Cost/risk:** platform support and probe cost. Landlock helper: `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py:12]`.

25. **P2 — Secret redaction and scoped grants.** Omega redacts secrets at every rendered/stored boundary with a placeholder or fingerprint and masks known token shapes in free text `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts:1]`; its broker injects a secret only under an unexpired, unrevoked grant, never logs the value and replays fail-closed `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts:1]`. Deep-loop masks provider keys in summary strings but has no general stored-artifact redaction pass `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1673]`. **Change:** add a redaction boundary and per-iteration grants. **Benefit:** a tool-echoed token cannot land in git history. **Cost/risk:** over-redaction, grant management.

### I. Documentation trust

26. **P1/P2 — Verified-by docs gate; citation lock, include fences and status consistency.** Omega's docs gate requires a shell fence to name an existing script that CI runs (`verified-by`), code fences to be source-included, citations to resolve, and a lock to hash the cited text `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:17]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:23]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:31]`. Deep-loop docs have no `verified-by`, include or citation lock. **Change:** add these checks to the hub; keep the docs gate lightweight. **Benefit:** a documented command or capability claim fails a test when it drifts. **Cost/risk:** docs churn; the named script must actually run in CI.

---

## 4. Final Gap and Parity Ledger

| # | Priority | Recommendation | Target file(s) | Depends on |
|---|---|---|---|---|
| 1 | P0 | Refuse silent sandbox widening; explicit widening flag and capability failure | runtime/lib/deep-loop/executor-config.ts, runtime/scripts/dispatch-iteration.cjs | — |
| 2 | P1 | Executed sandbox conformance per executor kind | runtime tests, runtime/lib/deep-loop/* | 1 |
| 3 | P1 | OS confinement or Bash allowlist where the executor has no preventive boundary | runtime/scripts/dispatch-iteration.cjs | 1, 2 |
| 4 | P1 | Content-addressed citation binding for load-bearing research claims | deep-research schema + synthesis, capture helper | — |
| 5 | P1 | Oracle kind, trust tier and verifier identity on verification claims | verify-iteration.cjs, iteration schema, convergence.cjs | 4 |
| 6 | P1 | Producer/verifier independence and effective quorum | deep-review claim packets, convergence.cjs | 5 |
| 7 | P1 | Unified budget ledger + structured stop record + write-effect ledger | research config, convergence.cjs, loop.cjs | — |
| 8 | P1 | Retry-from-checkpoint attempt lineage for single-executor runs | deep-research.yaml dispatch step, iteration schema | 7 |
| 9 | P2 | Advisory checkpoint index with state-prefix digests | append gateway or sibling checkpoint writer | 8 |
| 10 | P2 | Experiment policy, manifest, decision record and benchmark receipts | benchmark/ folder, new policy + schema | — |
| 11 | P2 | Priority/fairness/age-up scheduling for fan-out | runtime/scripts/fanout-pool.cjs | — |
| 12 | P2 | Scheduled/event runs with idempotency keys | command layer, scheduler integration | — |
| 13 | P2 | Cross-run index and status command | runtime/scripts/fanout-pool.cjs, new command | — |
| 14 | P2 | Executable refutation and independence guard in deep-review | deep-review.yaml claim adjudication, convergence.cjs | 5, 6 |
| 15 | P2 | RSI promotion ladder, protected-path firewall, fitness attribution, worktree isolation | deep-loop runner + contract reference | 10 |
| 16 | P2 | Verified-by docs gate and status consistency | skill docs, new docs check | — |
| 17 | P2 | Secret redaction boundary and scoped secret grants | receipts, runtime env handling | 3 |

**Dependency reading:** P0/1 items 1-8 form the trust backbone. Items 10-17 are operational leverage and should not block the backbone. The RSI work (15) depends on the experiment and firewall layers; do not start it first.

---

## 5. Parity: Where Omega Is Not Better

These are confirmed equal or stronger in deep-loop and should not be "fixed":

- **Declarative loop contract, single-writer narrowing and runner-executed verify.** `loop.cjs` parses the Loop row with a cap and no-progress exit, refuses a second mutating writer, and only the runner records `verified` after executing the verify command `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:94]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:833]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960]`. Omega's process kernel does not supersede it.
- **Gateway-backed ledger verification and convergence quality guards.** `verify-iteration.cjs` cross-checks the state log against the gateway watermark and refuses a receipt-less projection `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:28]`; `convergence.cjs` blocks stops on source diversity, evidence depth, uncovered questions, contradiction density and unverified claims `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:477]`. Omega's recorded-verdict release gate needs a translation layer to stay honest; deep-loop's direct check is stronger.
- **Fan-out accounting.** Retry counts, orphan requeue, per-lineage/aggregate cost caps and token budgets already exist `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:35]`. The gap is only single-executor research.
- **Conflict-safe merge with provenance.** Content-digest variants, `_conflictOf` linkage, lineage labels and a refusal of unconfirmable provenance `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:480]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:713]`. Keep it.
- **Fresh context per research iteration.** Deep-research gives each iteration a fresh context and carries continuity through files `[SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:169]`; this is a stronger answer to context rot than omega's within-agent pruning.
- **Deep-review legal-stop gates and typed claim packets.** Nine gates including claim adjudication and fix replay, a verdict lock, and typed packets `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]` `[SOURCE: .skilled/skills/system-deep-loop/deep-review/SKILL.md:194]`. The gap is execution and independence, not the pipeline.
- **Structural skill checks.** Routing registry, graph-metadata invariant, feature catalogs and loop contract validation `[SOURCE: .skilled/skills/system-deep-loop/SKILL.md:1]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:327]`. The docs gap is executable claims, not structure.

---

## 6. Contradictions and Open Issues

1. **Deep-review security fix replay: spec-only vs implemented.** The reference says SPEC ONLY and absent from config/YAML/reducer `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76]`; the workflow and convergence script implement a gate `[SOURCE: .skilled/commands/deep/assets/deep-review.yaml:1323]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956]`. Both are cited; the recommendation is to reconcile and add a status check, not to silently pick one.
2. **Silent sandbox widening.** The code records `sandboxWidenedFrom` and `sandboxEnforcement: none` `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280]`; the operator-facing mode is still `workspace-write`. Treat as P0.
3. **Benchmark status.** The hub's benchmark README says the reports cannot be regenerated and the improvement lane is retired `[SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]`; any new claim must use new evidence, not the frozen 71/100 baseline.

---

## 7. Recommended Sequence

**Phase 1 — safety and evidence backbone (P0/P1):** 1-8 from the ledger. Start with the sandbox-widening refusal and conformance probe; in parallel add citation capture/binding and the trust-tier fields; then unify the single-executor budget and retry lineage.

**Phase 2 — operational leverage (P2):** 10-17. Experiment policy and benchmark receipts first, then fan-out scheduling and scheduled runs, then RSI ladder/firewall, then docs and secret handling.

**Do not invert the order:** an RSI ladder on top of an unproven benchmark and an unguarded sandbox would optimize the wrong thing and widen the blast radius.

---

## 8. Residual Risks and Limitations

- The study compares mechanisms, not measured outcomes. No deep-loop runtime benchmark was executed; performance and cost claims are design-level.
- Omega's code is treated as the authority over its README claims. Where omega's own docs overstate (for example always-on autonomy vs a server-mounted cron surface), the code was used.
- Some deep-loop references are stale (the spec-only banner). The synthesis treats code presence as the stronger signal and recommends a status check rather than asserting a resolution.
- Tier and independence scoring are policy choices; copying omega's thresholds without calibration would be a mistake. Start advisory, then block.
- Citation capture adds storage and privacy duties; without a retention policy it could create a new leak surface.

---

## 9. Open Questions

None of the five strategy questions remains open. The residual design questions are implementation policies (which tier is required for which claim, which findings need an executable reproducer, which executor gains confinement first); they are decisions for the implementation packet, not missing research.

---

## 10. Key Sources

- Omega architecture and README: `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/ARCHITECTURE.md`, `README.md`
- Budget and checkpoints: `.../packages/agent-harness/src/agents/budget.ts`, `session-checkpoints.ts`
- Process lifecycle: `.../packages/core/src/harness-os/runtime/durable-process-kernel.ts`, `preemption-controller.ts`, `process/tree.ts`
- Promotion and trust: `.../packages/core/src/harness-os/contracts/ground-truth.ts`, `promotion/rules.ts`, `promotion/engine.ts`, `runtime/release-gate.ts`
- Citation binding: `.../packages/core/src/harness-os/work-agent/citation-binding.ts`
- RSI: `.../rsi/README.md`, `rsi/components/promotion-ladder.mjs`, `fitness-attribution.mjs`, `source-path-firewall.mjs`, `triangulate.mjs`, `adversarial-refutation.mjs`, `rsi/runtime/rsi-git-matrix.mjs`
- Bench and experiments: `.../bench/README.md`, `bench/suites.json`, `experiments/POLICY.md`, `experiments/README.md`, `rsi/components/population-selection.mjs`
- Orchestration and automation: `.../packages/core/src/harness-os/process-queue/scheduler.ts`, `.../packages/agent-server/src/serve/crons.ts`
- Security: `.../packages/core/src/harness-os/sandbox-conformance/cases.ts`, `secret-redaction.ts`, `sandbox-secrets/broker.ts`, `rsi/components/landlock-exec.py`
- Docs gate: `.../scripts/check-public-docs.mjs`
- Deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`, `.skilled/skills/system-deep-loop/runtime/scripts/{verify-iteration,convergence,fanout-run,fanout-pool,fanout-merge}.cjs`, `runtime/lib/deep-loop/{executor-config,write-containment}.ts`

---

## Appendix: Convergence Report

- Stop reason: `maxIterationsReached`
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: 0
- Iteration ratios: 0.92, 0.85, 0.88, 0.83, 0.80, 0.78, 0.82, 0.90, 0.76, 0.35
- Last 3 summaries: iter 8 security/containment (0.90); iter 9 documentation trust (0.76); iter 10 synthesis hardening (0.35)
- Convergence threshold: 0.05 (telemetry only under `max-iterations`)
- Divergence summary: no divergent pivots were used; the run pursued five planned themes plus four deepening passes and one consolidation pass.
- Provenance: every iteration was recorded through the append gateway; the reducer refreshed the registry, dashboard and strategy after each iteration; the coverage graph was upserted after each iteration; the synthesis closeout records this appendix's stop reason.
