# Deep Research Strategy - Session Tracking

## 1. OVERVIEW

Deep-research lineage for merging two external design skills (unslop-anything and apple-design-skill) into a new sk-design mode called sk-design-improver.

---

## 2. TOPIC
How should two external design skills, unslop-anything (MIT, v4.1.0, commit cb36b17) and apple-design-skill (MIT, commit 1a49b22), be merged into one new sk-design mode called sk-design-improver? Answer six questions: (a) Ownership against sk-code-frontend, the design agent, and 021-deprecate-fundamentals; (b) per-source asset disposition and licence treatment; (c) what belongs in sk-design/shared and how chart, diagram, md-generator and loop-artifact modes connect; (d) adopt vs rewrite detector/record/contrast tooling; (e) mode files, router signals, command and checks; (f) falsifiable evidence that the mode improves a real screen. Read the earlier research at specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research. Mark anything unverifiable as UNKNOWN.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Ownership: what should sk-design-improver own, and how should it settle the existing conflict with sk-code-frontend (web-visual-hierarchy.md H37-H39 and section 6 review pass), the design agent, and the completed 021-deprecate-fundamentals decision?
- [x] Per-source asset disposition: for each reference, script, hook and check in unslop-anything and apple-design-skill, should the mode adapt, learn from or skip it, and what licence treatment applies (including Apple guideline text not covered by MIT)?
- [x] Shared layer and mode connections: which parts belong in .skilled/skills/sk-design/shared, how should chart, diagram, md-generator and loop-artifact modes connect, and how should the diagram tracked-capitals and chart CSS false-positive conflict be resolved?
- [x] Tooling build vs adopt: should the detector (detect.js, 57 rules), wiring record (record.js) and contrast script (contrast.mjs) be taken as they are or replaced by something smaller, weighing size, maintenance, offline use and false positives?
- [x] Mode shape and falsifiable evidence: what are the mode files, router signals, command and checks (following existing sk-design modes, mode-registry.json, hub-router.json and skill-hub-routing.md), and what small test could show the mode improves a real screen and fail if it does not?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Do not implement or modify any skill, mode, or external repository in this research phase.
- Do not commit Apple guideline text or any third-party copyrighted text to this repository.
- Do not re-litigate the 021-deprecate-fundamentals decision; treat it as settled and propose a compatible ownership split.

---

## 5. STOP CONDITIONS
- Run all 5 iterations (stopPolicy max-iterations) and synthesize with stopReason maxIterationsReached.
- Stop early only if evidence proves the merge cannot work under the recorded licence constraints.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Ownership: what should sk-design-improver own, and how should it settle the existing conflict with sk-code-frontend (web-visual-hierarchy.md H37-H39 and section 6 review pass), the design agent, and the completed 021-deprecate-fundamentals decision?
- Per-source asset disposition: for each reference, script, hook and check in unslop-anything and apple-design-skill, should the mode adapt, learn from or skip it, and what licence treatment applies (including Apple guideline text not covered by MIT)?
- Shared layer and mode connections: which parts belong in .skilled/skills/sk-design/shared, how should chart, diagram, md-generator and loop-artifact modes connect, and how should the diagram tracked-capitals and chart CSS false-positive conflict be resolved?
- Tooling build vs adopt: should the detector (detect.js, 57 rules), wiring record (record.js) and contrast script (contrast.mjs) be taken as they are or replaced by something smaller, weighing size, maintenance, offline use and false positives?
- Mode shape and falsifiable evidence: what are the mode files, router signals, command and checks (following existing sk-design modes, mode-registry.json, hub-router.json and skill-hub-routing.md), and what small test could show the mode improves a real screen and fail if it does not?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
[None yet]

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
[None yet]

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
[No exhausted approach categories yet]

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
[None yet]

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

<!-- ANCHOR:sources-already-read -->
## 10B. SOURCES ALREADY READ
[None yet]

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter001-001 (iteration 1, weak): .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510-512, .skilled/skills/sk-design/SKILL.md:29-29
- f-iter001-002 (iteration 1, weak): specs/sk-design/hub-and-global/021-deprecate-fundamentals/002-retire-fundamentals/implementation-summary.md:57-57, specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37-38
- f-iter001-003 (iteration 1, weak): .skilled/agents/design.md:24-24
- f-iter001-004 (iteration 1, weak): .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279-279, .skilled/skills/sk-design/SKILL.md:29-29
- f-iter002-001 (iteration 2, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/LICENSE:1-3, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/reference/tells.md:3-3
- f-iter002-002 (iteration 2, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:30-30
- f-iter002-003 (iteration 2, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:8-8, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/SKILL.md:151-151
- f-iter002-004 (iteration 2, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/LICENSE:1-3
- f-iter003-001 (iteration 3, weak): .skilled/skills/sk-design/shared/scripts/README.md:15-15
- f-iter003-002 (iteration 3, weak): .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30-30
- f-iter003-003 (iteration 3, weak): .skilled/skills/sk-design/sk-design-chart/references/design-md-theming.md:24-24, .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:32-32
- f-iter003-004 (iteration 3, weak): .skilled/skills/sk-design/sk-design-diagram/SKILL.md:89-89, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/src/test/page-tells.test.ts:21-21
- f-iter004-001 (iteration 4, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5-5
- f-iter004-002 (iteration 4, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/scripts/record.js:5-6
- f-iter004-003 (iteration 4, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:25-25, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:3-3
- f-iter004-004 (iteration 4, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:22-22
- f-iter005-001 (iteration 5, weak): .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:2-7
- f-iter005-002 (iteration 5, weak): .skilled/skills/sk-design/hub-router.json:20-20, .skilled/skills/sk-design/mode-registry.json:167-167
- f-iter005-003 (iteration 5, weak): .skilled/skills/sk-design/command-metadata.json:129-129
- f-iter005-004 (iteration 5, weak): .skilled/skills/sk-design/SKILL.md:45-45
- f-iter005-005 (iteration 5, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:23-23, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:27-27, specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/examples/opus-5.5/bakery/run1/report.md:10-10
- f-iter005-006 (iteration 5, weak): specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:38-38

<!-- /ANCHOR:confirmed-claims -->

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
Offline copies of the two external skills sit under the spec folder's external/ directory (gitignored; search with rg --no-ignore). Existing sk-design modes and shared layer live under .skilled/skills/sk-design/. Earlier related research is in specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 5
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output
- Current generation: 1
- Started: 2027-01-01T11:04:39.985Z
