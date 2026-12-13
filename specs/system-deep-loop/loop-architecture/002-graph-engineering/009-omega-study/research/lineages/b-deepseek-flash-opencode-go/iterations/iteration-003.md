# Iteration 3: Recursive self-improvement (omega rsi/) versus deep-loop graph mode

## Focus
Studied omega's `rsi/` module as an operating system for self-improvement: population genetics, the promotion ladder, fitness attribution, the source-path firewall, operator governance and the git-backed matrix. Compared it with deep-loop's graph-shaped loop contracts and the improvement-graph material under `deep-loop/`. The question was which RSI mechanisms are safe and valuable to borrow and where deep-loop is already sufficient.

## Actions Taken
1. Read `rsi/README.md` for the genome-as-branch model, governance rules and safety posture.
2. Read the pure components that define promotion tiers, replication and quota staging (`promotion-ladder.mjs`, `genome-evolution.mjs`) and fitness credit (`fitness-attribution.mjs`).
3. Read the source-path firewall rules and deny list (`source-path-firewall.mjs`).
4. Read the git matrix's promotion and worktree handling (`rsi-git-matrix.mjs`, selected sections).
5. Read the deep-loop graph/rotation contract runner (`loop.cjs`), its status model and the deep-loop command workflow (`deep-loop.yaml`) to find the actual comparison surface.

## Findings

1. **P1 — Adopt a multi-tier promotion ladder with statistical fitness bands instead of a binary verified/failed state.** Omega's ladder moves a candidate through `proposed → exploring → niche-elite → candidate → champion → archived`, where each tier answers a different question and demands a different evidence strength; near-neutral edits survive in `exploring` when their Wilson upper bound is not clearly below the champion's lower bound, so valley-crossing improvements can accumulate until a branch is strong enough to challenge `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:31]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:65]`. Omega also stages population quota with a probe floor and a Wilson-lower-bound ramp so a new variant is never starved before it can prove out `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/genome-evolution.mjs:60]`. Deep-loop's runner exposes only `verified`, `failed` and `repaired` rows and a stop model of `done|no_progress|capped|blocked` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1054]`; one failed verify makes the item recoverable but the improvement has no exploration tier. Change `loop.cjs` and `loop.md` semantics to add a candidate/exploration lifecycle for graph-mode improvement items, using Wilson intervals over repeated trials rather than a single pass. Benefit: multi-step improvements stop being discarded after one noisy failure. Cost and risk: requires repeated trials and a stable fitness definition; statistical promotion must not weaken the champion gate.

2. **P1 — Add a protected-path firewall to every self-improvement loop that touches deep-loop itself.** Omega's firewall treats files that define reward, selection, verification or the firewall as operator-only, refuses a self-edit touching them at every stage (proposal, selection, promotion), and includes a real incident where pre-firewall rewrites reached the fitness canary `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:16]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:149]`. Deep-loop's graph items declare `mutates` but the runner has no path-level guard: an item can edit its own `verify` command, the loop contract, or the runner between iterations, and the next `record --run` would execute the edited command. The contract digests protect `goal.md` and `loop.md` against edits without rebind `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:383]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994]`, but not the code the verify invokes. Change `checkPacket`/`record` to carry a protected-path list and refuse a mutating item whose touched paths include the loop runner, the verify scripts, the spec validators or the state writer. Benefit: a loop cannot reward-hack by editing its own grader. Cost and risk: maintaining the list and wiring it into each executor's diff reporting; false positives on legitimate runner improvements need an operator-approved rebind path.

3. **P1 — Attribute fitness to the producing change/genome and dedupe retries.** Omega's fitness attribution exists because the shared brain keyed wins by task, not lineage; the runner stamps each executed grade with its genome id and the aggregator dedupes by `(agentId, benchmark, task)` keeping the last verdict, so replays and retries cannot inflate fitness `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:23]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:129]`. Deep-loop's `loop-state.jsonl` records the item, round, verify result and repair, but there is no durable fitness series keyed by the improvement branch, so a second round cannot tell whether a change improved anything beyond the single latest row. Change the graph-mode state schema to append an `attribution` row per executed verify keyed by item/branch/round, and have the reducer aggregate a per-branch success rate. Benefit: promotions and rotations can be driven by measured outcomes rather than recency. Cost and risk: duplicate counting must be prevented; the attribution store must stay append-only.

4. **P1 — Isolate mutating candidates in git worktrees and promote only after evidence.** Omega's matrix keeps a snapshot repository, makes each genome a branch/worktree, and never hot-edits the live runner; a promote is a git-native operation that compounds ancestry for the next generation `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:5]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:253]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:371]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:427]`. Deep-loop's graph mode dispatches mutating items in the project tree directly; a failed experiment leaves the tree dirty and the next item inherits it. Change the deep-loop runner's mutating-item dispatch to run in a disposable worktree or snapshot, record the diff, and apply the patch only after the verify passes. Benefit: safe exploration and clean rollback, with a diff as review evidence. Cost and risk: git/worktree lifecycle, disk usage and cleanup failures; not every executor can run outside the main tree.

5. **P2 — Gate self-modification with an operator-signed governance ledger.** Omega records policy violations in a governance ledger, blocks a flagged genome from promotion and parent selection, and only an operator clears a violation with a signed row using an Ed25519 key `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:72]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:76]`. Deep-loop has no policy ledger or operator signature: the only gate is the runner's own verify and the rebind digest. Change the graph-mode contract to record policy violations and require an explicit operator clearance before a self-modifying item may re-enter the ready set. Benefit: separation of powers for changes that affect the loop itself. Cost and risk: key management and an extra approval step; most loops do not self-modify, so this should be opt-in.

6. **Parity — deep-loop's contract pinning and refusal semantics are sufficient foundations; do not port the whole matrix.** The deep-loop runner pins the approved `goal.md`/`loop.md` digests and refuses a changed contract without an explicit rebind `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:383]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994]`, refuses records for work that is not currently offered, and reports `no_progress`/`capped` explicitly `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:728]`. Those are the contract-integrity properties the RSI ladder needs to build on. Port the ladder, firewall, attribution and worktree isolation as layers; keep the existing runner as the state machine.

## Ruled Out
- Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet.
- Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything.

## Dead Ends
- Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real.

## Edge Cases
- Ambiguous input: "RSI design for improvement graphs" can mean the graph-mode loop contract or a future self-modifying population. This iteration covered both, treating the contract runner as the current substrate and the RSI ladder as the proposed layer.
- Contradictory evidence: omega's README describes aggressive self-improvement while its firewall and governance are conservative and default-off; the code and governance rules were treated as authoritative.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?

## Questions Remaining
- What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:72
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:31
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:65
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/genome-evolution.mjs:60
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:23
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs:129
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:149
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:5
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs:427
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:383
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:728
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1054
- .skilled/commands/deep/assets/deep-loop.yaml:58
- .skilled/commands/deep/assets/deep-loop.yaml:95

## Assessment
- New information ratio: 0.88 (four fully new RSI mechanisms, one partially new governance mechanism, one parity finding)
- Questions addressed: recursive self-improvement and graph-mode improvement
- Questions answered: 1 of 5 key questions (third overall)

## Reflection
- What worked and why: the RSI components are pure functions with explicit research provenance, so the ladder and attribution rules could be read as transferable policy rather than as fleet code.
- What did not work and why: a one-to-one comparison with deep-loop's graph mode failed because deep-loop's graph is a dependency DAG, not a population; naming that mismatch early kept the findings honest.
- What I would do differently: read the deep-loop `loop.md` contract reference before the RSI matrix, so the graph-versus-population distinction is explicit before comparing state models.

## Recommended Next Focus
Benchmarking and experiments: read omega's `bench/` and `experiments/` catalogs, policy and promotion gates, and compare them with deep-loop's absence or presence of experiment policy, benchmark harnesses and result promotion.
