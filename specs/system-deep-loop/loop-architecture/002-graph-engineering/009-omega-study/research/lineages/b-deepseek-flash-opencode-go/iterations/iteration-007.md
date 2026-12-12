# Iteration 7: Research-mode context, memory and citation binding

## Focus
Examined omega's research-support primitives — content-addressed citation binding, context pruning and layered memory — against deep-research's citation rule, bounded context snapshot and registry/strategy state. The objective was to find research-quality improvements that are distinct from the review findings and do not duplicate the evidence-trust work of iteration 2.

## Actions Taken
1. Read omega's citation-binding contract and refusal codes, the comment naming it the deep-research first-proof gap.
2. Read omega's context-pruning component and its budget/report algorithm.
3. Read omega's layered brain-memory component and its retrieval model.
4. Read deep-research's citation rule, context-snapshot protocol and prompt-pack state sections.
5. Compared the mechanisms and recorded three gaps plus one parity finding.

## Findings

1. **P1 — Bind every load-bearing research claim to a captured, content-addressed source; fail closed on an unsourced, dangling or unarchived citation.** Omega's citation-binding primitive exists specifically for the deep-research first-proof workflow: every load-bearing claim must resolve to a captured source whose snapshot is a sha256 content-addressed artifact in an artifact store, with an optional excerpt hash pinning the exact supporting passage; an unsourced claim, a dangling citation id, or a source whose content address is missing or malformed is a typed refusal `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:56]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:69]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:186]`. Deep-research requires every finding to cite `[SOURCE: url]` or `[SOURCE: file:line]` `[SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:205]`, and `validate.sh` checks that the path and line exist, but nothing captures the source bytes or proves the cited line still says what the finding claims. Change the iteration and registry schema to carry `capturedSources[{id, sourceUrl, capturedAt, artifactHash, excerptHash}]` and make synthesis refuse or downgrade a load-bearing claim without a bound source. Benefit: research evidence survives link rot and file drift, and "verified" means content-addressed, not merely addressable. Cost and risk: snapshot storage, privacy review and hashing overhead; local code citations need a repo-revision hash rather than a snapshot copy.

2. **P2 — Prune the iteration prompt by salience density with a pinned set and an explicit prune report.** Omega's `pruneContext` keeps pinned items plus a greedy salience-density selection within a token budget, never drops silently, reports kept and dropped tokens, and flags `overBudget` honestly when the pinned set alone exceeds the budget `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:30]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:47]`. Deep-research's prompt pack renders the state summary, remaining questions, carried-forward questions and the last three iteration summaries without a token budget or a prune report `[SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:8]` `[SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:16]`. As the strategy and registry grow, the prompt can bury the current focus in low-value history. Change the prompt renderer to mark pinned sections (topic, current focus, iteration number, allowed paths) and prune the rest by salience density, printing what was cut. Benefit: the agent stays on the current focus and the prompt budget is explicit. Cost and risk: a salience heuristic can drop a needed context line; the report and a deterministic ordering keep it reviewable.

3. **P2 — Add a layered research memory: episodic source reads, semantic confirmed claims and procedural search patterns.** Omega's layered memory separates a small recency-decayed working set, time-stamped episodic events, consolidated semantic facts and procedural how-to knowledge, and ranks recall by BM25 plus recency plus spreading activation rather than lexical match alone `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs:12]`. Deep-research keeps a strategy file and a findings registry but no episodic record of which sources were already read in which iteration and no procedural record of which search routes worked, so a resumed or broadened run can repeat the same reads. Change the reducer to maintain three append-only streams keyed by iteration: source-read episodes, confirmed semantic claims, and search recipes that produced new findings. Benefit: less duplicate reading and a better next-focus recommendation. Cost and risk: extra state to prune; semantic claims must not be promoted without the citation binding from Finding 1.

4. **P2 — Define a capture-retention and redaction policy for archived research sources.** A content-addressed snapshot is stronger evidence but also a copy of potentially sensitive material. Omega's own experiment policy forbids committing raw prompts, provider responses, browser captures, private grader content and credentials, and keeps private artifacts in an approved store or ignored output root `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:6]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:36]`. Deep-research has no source-capture policy because it captures nothing. Change the research packet to store snapshots under a gitignored or external artifact root, redact secrets on capture, and retain only the snapshot/excerpt needed for the claim, with a hash in the tracked record. Benefit: the evidence upgrade does not create a secret-leak or repository-bloat problem. Cost and risk: retention and deletion rules; hashes alone do not let a future reader re-read the source, so a retrieval hint must accompany them.

5. **Parity — deep-research's fresh-context-per-iteration design already beats context pruning for the loop boundary; keep it.** The hub deliberately gives each iteration a fresh context window and carries continuity through files rather than memory, which is the strongest answer to context rot for a multi-iteration research loop `[SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:169]`. Omega's pruning operates inside one long-running agent context; it complements rather than replaces the fresh-context design. Adopt the pruning budget for within-iteration prompt assembly (Finding 2), not as a reason to keep a long-lived research context.

## Ruled Out
- Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine.
- Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later.

## Dead Ends
- Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim.

## Edge Cases
- Ambiguous input: "context and memory" can mean the prompt context, the cross-iteration state, or human memory. This iteration covers prompt assembly and cross-iteration research state, not the agent's memory tooling.
- Contradictory evidence: none in this slice.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- None newly answered; this iteration deepens research-mode evidence quality under the already-answered verification question.

## Questions Remaining
- All five key questions are answered; remaining work is synthesis and cross-checking.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:56
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:69
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts:186
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:30
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs:47
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs:12
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:6
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:36
- .skilled/skills/system-deep-loop/deep-research/SKILL.md:169
- .skilled/skills/system-deep-loop/deep-research/SKILL.md:205
- .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:8
- .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:16
- .skilled/skills/system-deep-loop/deep-research/references/protocol/context-snapshot.md:40

## Assessment
- New information ratio: 0.82 (three fully new research-quality mechanisms, one partially new retention policy, one parity finding)
- Questions addressed: research-mode context, memory and citation binding (deepening)
- Questions answered: none newly; the underlying key question was answered in iteration 2

## Reflection
- What worked and why: the citation-binding comment names the deep-research first-proof workflow directly, which made the gap precise and high-value instead of a generic "add hashes" suggestion.
- What did not work and why: trying to map the layered memory one-to-one onto the strategy/registry files found overlap; the useful distinction is episodic source reads versus semantic claims versus procedural search routes.
- What I would do differently: read the citation-binding refusal codes before the memory components, because the citation gap is the load-bearing one and would have anchored the iteration sooner.

## Recommended Next Focus
Security, containment and secret handling: omega's sandbox conformance, secret redaction and source firewall versus deep-loop's executor sandbox modes, containment baseline and prompt-level write contract, looking for concrete safety upgrades and parity.
