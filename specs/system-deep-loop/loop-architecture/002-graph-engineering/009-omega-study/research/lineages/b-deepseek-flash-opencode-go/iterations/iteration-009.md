# Iteration 9: Declarative claims and documentation trust

## Focus
Looked at how omega keeps documentation claims tied to executable evidence — `verified-by` markers, source-included fences, live citations and a citation lock — and compared that with system-deep-loop's skill and command documentation. The trigger was the spec-versus-code contradiction found in iteration 6: several deep-loop docs make strong behavioral claims with no mechanical link to the code that would prove them.

## Actions Taken
1. Read omega's public-docs gate header and its check list (`scripts/check-public-docs.mjs`).
2. Read the `verified-by` markers in omega's README and benchmarking docs and the docs-gate tests that enforce them.
3. Read the citation-lock description and its heal path.
4. Inspected deep-loop skill docs and command docs for `verified-by`, citation locks and generated fences.
5. Compared the mechanisms and recorded three documentation-trust gaps plus one parity finding.

## Findings

1. **P1 — Add a `verified-by` docs gate so a shell command in deep-loop documentation is proven by the test or script that runs it.** Omega's docs gate requires every shell fence to be preceded by `<!-- verified-by: <repo-relative path> -->` naming a file that exists and that CI executes; a missing script or a marker with no fence fails the gate `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:23]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:136]`, and the README uses it on install, setup, update and demo commands `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:57]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:83]`. Deep-loop's skill and command docs carry many shell commands (loop runner, gateway, state inspection) with no marker and no gate. Change the hub's docs to put a `verified-by` marker on each shell fence, pointing at the test or manual-validation script that runs it, and add a lightweight check to the hub's own test surface. Benefit: a command that stops working fails a test instead of misleading an operator. Cost and risk: docs churn and a test per command group; the marker is only as good as the named script, so the gate must also verify the script exists and is run in CI.

2. **P2 — Add a citation lock that hashes the cited text, not just checks that the line exists.** Omega's citation gate rejects a `path:line` that does not resolve, and the citation lock goes further: it records the trimmed first cited line and a hash of the cited lines per occurrence, so a citation whose text changed fails with `citation-lock-changed`, and a citation repointed to its locked text under new numbers can be healed `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:31]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:40]`. Deep-loop's spec validator resolves `[SOURCE: path:line]` tags but only proves the path and line exist `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14]`; a refactor that shifts a cited line by ten rows still passes. Change the docs and iteration validation to store a short text hash for each load-bearing citation, or at minimum for the capability claims in the skill docs, and report a moved citation. Benefit: a documentation citation cannot silently point at unrelated code after a refactor. Cost and risk: every legitimate edit needs a lock refresh; the lock must be advisory for iteration files, whose prose changes constantly.

3. **P2 — Generate documented code fences from source with include markers instead of pasting them.** Omega's docs gate requires code fences tagged js/ts/json/py and similar to be preceded by an `include` marker naming a repo-relative file and line range, and the fence body must equal exactly those lines; `--fix` rewrites the fence from the file `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:17]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:21]`. Deep-loop's references contain hand-copied YAML/JSON snippets and command examples that can drift. Change the reference authoring convention to include from a canonical example file, and let a fixer regenerate the fence. Benefit: example drift becomes a check failure rather than an operator surprise. Cost and risk: the included file must be the real contract, not a decorative sample; some examples need redaction.

4. **P2 — Treat page status and implementation status as one checked field.** Omega's docs-gate list includes a `page-meta` check and additional gates such as `visible-citations` and `no-internal-ids` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:81]`. Deep-loop already has a concrete failure of this class: the deep-review convergence reference says the security-sensitive fix replay is SPEC ONLY while the workflow and convergence script implement a gate `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956]`. Change the doc header to a status field (`implemented`, `partial`, `spec-only`) that a check compares with the presence of the named step or gate, and fail the docs check on disagreement. Benefit: a reader can trust the status banner without reading three files. Cost and risk: the mapping from a status field to code presence must be explicit; an automated guess would recreate the same ambiguity.

5. **Parity — deep-loop already has structural skill checks; keep them and add executable-claim checks on top.** The hub has a routing registry, a graph-metadata invariant, feature catalogs and a manual-testing playbook `[SOURCE: .skilled/skills/system-deep-loop/SKILL.md:1]`, and the deep-loop contract runner validates the packet contract before a loop starts `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:327]`. Those checks protect structure, not documentation truth. Keep them; Findings 1-4 add a truth layer for the claims operators rely on.

## Ruled Out
- Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery.
- Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker.

## Dead Ends
- Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real.

## Edge Cases
- Ambiguous input: "documentation trust" can mean factual accuracy, structural validity or freshness. This iteration covers the mechanical link from a claim to executable evidence and leaves prose accuracy to review.
- Contradictory evidence: iteration 6 recorded the spec-only banner versus implemented gate; this iteration treats it as the motivating example, not a new contradiction.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- None newly answered; this iteration extends the verification/evidence-trust question into documentation.

## Questions Remaining
- All five key questions are answered; remaining work is synthesis and cross-checking.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:17
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:23
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:31
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:40
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:81
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs:136
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:57
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:83
- .skilled/skills/system-deep-loop/SKILL.md:1
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:327
- .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14
- .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:956

## Assessment
- New information ratio: 0.76 (three fully new docs-trust mechanisms, one partially new status-consistency mechanism, one parity finding)
- Questions addressed: documentation claims tied to executable evidence
- Questions answered: none newly; the verification question was answered in iteration 2

## Reflection
- What worked and why: reading the docs gate's failure modes (stale snippet, moved citation, dead link) made the transfer concrete and tied each recommendation to a specific check.
- What did not work and why: a proposal to mark every prose claim was rejected as noise; the useful boundary is executable commands and load-bearing capability claims.
- What I would do differently: start from the iteration-6 contradiction and work backward to the gate that would have caught it; that would have produced the status-consistency finding first.

## Recommended Next Focus
Synthesis hardening: verify the highest-priority findings against the current files, remove any duplicate or over-claimed recommendations, and build a final gap-versus-parity ledger with a dependency order for implementation.
