# Iteration 5: (f) evidence that the mode improves a real screen, a test that could fail, earlier research

## Focus

Question (f): what evidence would show that sk-design-improver improves a real screen, given both repositories' scores and examples are self-reported or absent; propose a small test that could fail; read the earlier related research in the archived Hallmark design-skill research. Selected interpretation: "a small test that could fail" means a concrete pass/fail procedure with explicit failure conditions, not a metric proposal.

## Findings

1. **Both repositories' published evidence is self-reported, with one partial exception.** unslop's QuizHub example states "We ran `/unslopovich treat the quiz setup screen` ... and changed nothing by hand. Score 10 to 18 out of 24. Detector findings on this screen 39 to 0." The skill scores its own work; no independent grader is named. It does disclose limitations ("The sandbox blocked Firestore and Open Trivia DB, so the folders, tests and topics in the screenshots are sample data") and publishes a replay protocol ("Replaying the failure" with browser captures at a stated viewport). apple-design-skill publishes no scores at all; its evals/ harness exists but no results are committed. [SOURCE: external/unslop-anything/docs/examples/quizhub/README.md:1-20] [SOURCE: external/apple-design-skill/evals/README.md:1-15]
2. **The repository's evidence doctrine sets the bar the test must meet.** evidence-and-proof.md:58: "A receipt confirms only what could have contradicted it. If the claim being false would have left the receipt unchanged, the receipt is not an observation of that claim." And on comparisons: "'No regressions' is a comparison, and a comparison needs a before ... Report the delta, including the parts that did not move ... An unmeasured performance claim is not a caveat, it is a fabrication." [SOURCE: .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:58-62] [SOURCE: .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:120-127]
3. **The earlier Hallmark research already answered this question's shape for a third external skill.** Its Acceptance Gates are pass/fail conditions with fixtures: gate 3, "Every new Audit tell has positive, clean, and legitimate-exception fixtures with registry/reference/playbook parity"; gate 6, "fabricated, missing-source, and estimated-token fixtures fail". Its Eliminated Alternatives include "Copy all 58 gates", which parallels this lineage's question (d) smallest-build verdict, and its synthesis format (Executive Verdict, Reuse Matrix, Acceptance Gates, Eliminated Alternatives, Divergence Map) is a template this lineage's synthesis can follow. [SOURCE: specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/research/lineages/sol-opencode/research.md:141-171]
4. **The strongest existing harness pattern is apple's evals/ design.** Three arms (none, upstream, merged), a fresh conversation per arm, blind grading: "The grader sees the three answers shuffled and labelled ... and never the arm names", with expected and forbidden behaviors per case. Found in iteration 2; reused here as the blinding pattern. [SOURCE: external/apple-design-skill/evals/README.md:3-13]
5. **Proposed small test that could fail: a fixture-based before/after run on real packet artifacts.** Concretely: (a) pick three real artifacts the packet produces (one chart template, one diagram template, one DESIGN.md); (b) run the improver review on each and record the findings; (c) apply the treatment; (d) re-run the whole check set (detector subset, contrast check, citation check), not the subset being iterated on, and report the delta including what did not move; (e) grade before/after screens blind. [INFERENCE: based on findings 2 and 4]
6. **The test carries explicit failure conditions and three fixture classes.** Following the Hallmark gate-3 pattern, every check needs positive, clean and legitimate-exception fixtures. The test FAILS if: the detector subset flags the packet's own prescribed styles (the tracked-caps eyebrow) without an accepted-exceptions entry; the contrast or citation check fails on a template that passed before the treatment; the review produces zero findings on a deliberately slopped fixture (positive control, the "watch it fail first" requirement); or findings appear on a clean fixture (negative control). [SOURCE: specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/research/lineages/sol-opencode/research.md:143-146] [SOURCE: .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:60-62]
7. **A clean run means nothing until the detector is demonstrated on a known instance.** evidence-and-proof.md:60-62: "A search that found nothing: demonstrate the search on a known instance of what you claim is absent, or you have tested your pattern, not the claim." Applied here: before any "the mode found no slop" claim, the detector subset must fire on a fixture known to contain slop (for example a template with a purple gradient and an em-dash slogan), and the accepted-exceptions record must be shown to suppress exactly the prescribed-style hits and nothing else. [SOURCE: .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:60-62]
8. **Blind grading is required for the improvement claim itself.** Per the apple evals pattern, before/after screens should be graded shuffled and unlabelled against a rubric derived from the shared tell vocabulary; the test fails if blind raters cannot distinguish treated from original above chance. UNKNOWN items: no independent evaluation exists for either source repository, so any claim that the merged mode improves a real screen remains UNKNOWN until this test runs; the rubric, rater count and sample size are UNKNOWN pending a first trial. [SOURCE: external/apple-design-skill/evals/README.md:13] [INFERENCE: based on findings 1, 4 and 5]

## Ruled Out

- Adopting unslop's self-assigned score scale (10 to 18 out of 24) as evidence: the skill scores its own work, which the evidence doctrine classifies as a receipt that could not have contradicted the claim.
- Adopting detector hit-count reduction (39 to 0) alone as the improvement measure: a detector can be silenced by deleting rules or by accepted exceptions, so hit count needs the positive-control demonstration of finding 7 beside it.
- Publishing before/after screenshots without blinding: unblinded raters know which screen the mode treated, which is the exact bias the apple evals design removes.
- Reusing the Hallmark research's gates verbatim: its gates target Hallmark-specific assets (motion fields, MD-GENERATOR provenance); the pattern transfers, the gate texts do not.

## Dead Ends

- Finding any independent, published evaluation of either source repository: none exists in either repository (unslop self-scores with disclosed limitations; apple publishes no results). Recorded as UNKNOWN rather than inferred.

## Edge Cases

- Ambiguous input: "evidence that the mode improves a real screen" could mean measured user outcomes or artifact quality; selected artifact quality with blind grading, because user-outcome measurement is out of scope for a mode authoring decision, and recorded the alternative here.
- Contradictory evidence: none.
- Missing dependencies: no independent evaluation of either repository exists; the proposed test is the fallback, marked as unrun.
- Partial success: the test is proposed with failure conditions but not executed; executing it requires the mode to exist, which is outside this research lineage's write surface.

## Sources Consulted

- external/unslop-anything/docs/examples/quizhub/README.md:1-20
- external/unslop-anything/skills/unslop-anything/reference/report.md:1-25
- external/apple-design-skill/evals/README.md:1-15
- .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:55-72, 120-135
- specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/spec.md:1-40
- specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/research/lineages/sol-opencode/research.md:1-50, 141-178

## Assessment

- New information ratio: 0.88 (6 of 8 findings fully new; finding 1 partially new because self-reported evidence was dispatch-stated while the QuizHub specifics are new; finding 4 partially new because the evals harness was found in iteration 2)
- Questions addressed: (f)
- Questions answered: (f), with the improvement claim itself marked UNKNOWN pending the proposed test

## Reflection

- What worked and why: reading the archived Hallmark research's Acceptance Gates and Eliminated Alternatives gave a proven in-repository format for pass/fail evidence gates, so the proposed test reuses a pattern the repository has already accepted once; the evidence doctrine supplied the two rules (receipt must be able to contradict, comparison needs a before) that turn a vague "test" into explicit failure conditions.
- What did not work and why: nothing blocked; the improvement claim itself cannot be verified inside a research lineage because the mode does not exist yet.
- What I would do differently: read the earlier research's synthesis sections list before its spec, to find the Acceptance Gates section faster.

## Recommended Next Focus

All six questions (a)-(f) are answered. Recommended next step outside this lineage: phase_synthesis merges the six answers into research.md with Supported Claims and Non-Claims sections, following the Hallmark synthesis format (Executive Verdict, Reuse Matrix, Acceptance Gates, Eliminated Alternatives, Divergence Map).
