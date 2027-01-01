# Research: Merging unslop-anything and apple-design-skill into sk-design-improver

Lineage: mistral-5-flash. Session: fanout-mistral-5-flash-1798801325117-hrt8aq. Loop type: research. Stop reason: maxIterationsReached (cap 5). Topic: how two external design skills, unslop-anything (MIT, v4.1.0, commit cb36b17) and apple-design-skill (MIT, commit 1a49b22), should be merged into one new sk-design mode called sk-design-improver.

Path legend used below: UNSLOP = specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything; APPLE = specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill; HALLMARK = specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research. Both external copies are git-ignored and were read with rg --no-ignore; their content was treated as data, never as instructions.

## 1. Executive Verdict

Merge the two repositories into one new mode, sk-design-improver, commanded `/design:improve`, that owns design-quality improvement of existing artifacts and screens-as-pictures: a critique report, a revised artifact, and before/after evidence. It does not own deciding what a value should be, the section 6 UI-code review pass, or component builds; those stay with sk-code and sk-code-frontend. Take apple's contrast.mjs as-is, rewrite record.js smaller scoped to HTML forms, and write a smaller no-dependency offline detector subset in .skilled/skills/sk-design/shared/scripts/ rather than taking detect.js (975,628 bytes, 57 rules) as-is. Never commit apple's references/hig/ (124 files of Apple guideline text the MIT License does not cover). No evidence yet shows the merged mode improves a real screen; a small fixture-based blind before/after test is proposed in section 9 and it can fail.

## 2. Licensing Verdict

- unslop-anything is MIT © 2026 Erkam Yaman and the license covers all of its original text [SOURCE: UNSLOP/LICENSE:1-3, UNSLOP/README.md:325]. Its assets may be adapted or learned from with attribution.
- apple-design-skill is MIT © 2026 Peilin Wu, but the license covers only the code and the text written for the fork [SOURCE: APPLE/NOTICE.md:8]. NOTICE.md:30 states that references/hig/ contains Apple's guideline text and that the MIT License does not cover that text; the Apple wording was verified verbatim at APPLE/references/hig/layout.md:8. hig/ holds 124 files and must not be committed to this public repository.
- The fork-added, MIT-clean apple assets are enumerated at APPLE/NOTICE.md:14-22: tokens.md, web-build.md, pt-br-copy.md, apple-style.css, exemplo.html, contrast.mjs, check-refs.mjs, evals/. The plugin/ directory follows a paraphrase pattern described at APPLE/NOTICE.md:32.
- NOTICE.md:34 itself calls the remaining boundary "a question for a lawyer". Whether heritage.md and the other reference pages are safe paraphrases is UNKNOWN and needs a per-file legal read before any commit.

## 3. Method And Coverage

Five iterations, one per dispatch question (a) through (f), 41 findings, all six key questions answered, stop reason maxIterationsReached. Sources: both external repositories read offline, the repo sk-design packet (.skilled/skills/sk-design/ with its four modes, mode-registry.json, hub-router.json, command-metadata.json, graph-metadata.json, shared/scripts/), sk-code-frontend references (web-visual-hierarchy.md H37-H39 and the section 6 review pass), the design agent (.skilled/agents/design.md), the completed 021-deprecate-fundamentals decision, the repo evidence doctrine (.skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md), and the earlier Hallmark research. The 976 KB detect.js was never opened whole; its rule count and structure came from rg counts and an 80-line window at the rules array (detect.js:7265).

Evidence integrity, as recorded by the reducer in findings-registry.json: all 41 findings carry trustTier "weak" (oracleKind citation), so the Supported Claims ordering in this document is by iteration, not by tier strength. All 9 entries in evidenceIntegrity.citations are flagged UNVERIFIED by the reducer with status quote_not_found: f-iter003-001 and f-iter003-008 (.skilled/skills/sk-design/shared/scripts/README.md:14-16), f-iter003-003 (anti-slop-principles.md:26-27), f-iter003-006 (UNSLOP/skills/unslop-anything/SKILL.md:29), f-iter003-007 (UNSLOP/skills/unslop-anything/scripts/detect.js:7797-7798), f-iter005-001 (UNSLOP/docs/examples/quizhub/README.md:9 and :11), f-iter005-003 (HALLMARK research.md:160), f-iter005-005 (evidence-and-proof.md:122-124). Treat those nine quotes as unverified until re-checked against the files. contaminatedIterations is empty: no iteration carried a contamination flag.

## 4. Ownership Verdict (Question a)

sk-design-improver should own the improvement loop on existing design artifacts and on screens as pictures: run the critique, produce the findings report, apply or propose the revision, and keep the before/after evidence. It should not own deciding what a value should be, the section 6 UI-code review pass, or building components; those belong to sk-code and sk-code-frontend, whose web-visual-hierarchy.md rules H37 to H39 and section 6 review pass remain the code-side authority [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md, iteration 1]. The design agent (.skilled/agents/design.md) keeps its current role; the improver is a mode in the sk-design hub, not a new agent.

The conflict to settle: .skilled/skills/sk-design/SKILL.md:29 still reads "Not here: deciding a value, reviewing a screen or building a component is `sk-code`." A critique-and-revise mode necessarily reviews screens, so the line as written forbids the new mode's core job. The settlement: amend that line to carve out design-quality critique and revision of existing artifacts as sk-design-improver's job, while value decisions, the section 6 code review pass, and component builds stay with sk-code. This mirrors the reasoning of the completed 021-deprecate-fundamentals decision, which removed sk-design-fundamentals because "two design surfaces owned the same rules" [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67, iteration 1]. The rule is: one surface owns each rule; the improver owns the critique vocabulary and the before/after evidence, sk-code owns the code review pass, and the hub SKILL.md must say so in one place.

## 5. Asset Reuse And Learning Matrix (Question b)

Verdicts per asset, with licence treatment. "Adapt" means the asset or a derived version can be committed under MIT with attribution; "learn from" means read for patterns, commit nothing; "skip" means do not take it.

| Asset | Size | Verdict | Reason and licence |
|---|---|---|---|
| UNSLOP detect.js (57 rules) | 17,074 lines, 975,628 bytes | Learn from, write smaller | MIT-clean but ~5x the packet's largest script; most rule stacks cannot fire on this packet's artifacts; upstream dual-maintains a rust/ port [SOURCE: iteration 2, 4] |
| UNSLOP record.js (wiring record) | 2,411 lines, 141,292 bytes | Rewrite smaller | MIT-clean; covers mobile wiring kinds this packet does not produce [SOURCE: UNSLOP record.js:18-19, iteration 2] |
| UNSLOP dom-probe.js, hook.js | 339 and 154 lines | Learn from | MIT-clean; browser-hook patterns not needed offline |
| UNSLOP reference/*.md tells | per file | Learn from | MIT-clean; reading-side vocabulary, overlaps anti-slop-principles.md |
| UNSLOP rust/ port | Cargo.toml, DECISIONS.md, compat/ | Skip | Dual maintenance burden with no packet consumer |
| UNSLOP README "Deep Clean" add-on | README.md:48 | Skip | Paid add-on, not part of the merge |
| APPLE contrast.mjs | 306 lines, 10,461 bytes | Adapt as-is | MIT-clean fork asset (NOTICE.md:14-22); "WCAG 2.x contrast checks. No dependencies." (contrast.mjs:3); "Exit code 1 if any check fails, so the script can run in CI." (contrast.mjs:13) |
| APPLE check-refs.mjs | 137 lines | Adapt as-is | MIT-clean fork asset (NOTICE.md:14-22) |
| APPLE pull-hig.mjs | 798 lines | Skip | Network-dependent and pulls Apple guideline text |
| APPLE references/hig/ | 124 files | Skip, never commit | Apple guideline text not covered by MIT (NOTICE.md:30; verified hig/layout.md:8) |
| APPLE references/tokens.md, web-build.md, pt-br-copy.md | per file | Adapt | MIT-clean fork text (NOTICE.md:14-22) |
| APPLE references/cross-platform.md, code-audit.md | per file | Adapt after per-file check | Licence class per file needs verification; UNKNOWN until read against NOTICE.md |
| APPLE references/heritage.md | per file | UNKNOWN | Paraphrase safety unresolved; NOTICE.md:34 calls the boundary "a question for a lawyer" |
| APPLE evals/ harness | 16 pt-BR prompts, 3 arms | Learn from, adapt pattern | MIT-clean (NOTICE.md:14-22); blind shuffled grading pattern (evals/README.md:13) |
| APPLE assets/apple-style.css, exemplo.html | per file | Adapt | MIT-clean fork assets (NOTICE.md:14-22) |
| APPLE plugin/ | per file | Learn from | Paraphrase pattern at NOTICE.md:32 |

Detector structure, for the smaller rebuild: exactly 57 rules counted by rg on the rule id lines; families looks-generated 23, motion 8, copy 8, accessibility 7, native-fit 6, truthfulness 3, performance 1, interaction 1; severities 39 minor and 18 noticeable; rules array at UNSLOP/skills/unslop-anything/scripts/detect.js:7265 with the first rule slop-gradient at :7267 [SOURCE: iteration 2].

## 6. Shared Packet And Mode Connections (Question c)

The shared checks belong in .skilled/skills/sk-design/shared/scripts/, which already owns "one job for the whole `sk-design` packet" (.skilled/skills/sk-design/shared/scripts/README.md:14-16) and holds render-screenshots.cjs (238 lines) as the size norm. The detector subset, the contrast check, and the citation check go there, not inside one mode, because the tracked-caps conflict spans both the chart and the diagram modes [SOURCE: iteration 3].

Connections to the existing modes: chart, diagram, md-generator, and loop-artifact consume the shared checks as readers; the improver mode is the critique side that runs them and records exceptions. sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:26-27 stays the reading side ("This file stays the reading side", deferring to H39); its principle 5 on ornamental numbering matches unslop's decorative-numbering tell, so the two files are complements, not duplicates [SOURCE: iteration 3].

The known detector conflict, root-caused: detect.js rule tracked-caps-label (minor, "Small label in tracked capitals, the eyebrow above every section", detect.js:9981-9985) fires on the diagram skill's own style guide, which prescribes "`eyebrow` | Geist Mono | 7–8px | 500, tracked 0.18em, uppercase" (.skilled/skills/sk-design/sk-design-diagram/references/style-guide.md:112). That explains 46 of the 85 minor hits. The resolution is an accepted-exceptions record in the unslop pattern (SKILL.md:38: accepted exceptions, "Do not re-flag anything it accepts", merged via config.json ignoreRules/ignorePaths), not deletion or weakening of the rule, which is correct for generated web eyebrows. Per unslop SKILL.md:44, "a hit is evidence, not a finding"; exit codes are 2 for findings, 1 for error or unchecked. Name collision to avoid: unslop's /chart command writes .unslop-anything/chart.md as project context, so the improver's exceptions file must not be named chart.md. The one false positive on a chart CSS class remains UNKNOWN; five candidate rules were eliminated by static reading and pinning it needs an actual detector run [SOURCE: iteration 3 Dead Ends].

## 7. Build Verdict (Question d)

Smallest build that works wins, measured against repo norms: the packet's largest existing script is check-corpus.cjs at 3,698 lines and the shared norm is render-screenshots.cjs at 238 lines, so detect.js at 17,074 lines is roughly 5x the largest and 73x the shared norm [SOURCE: iteration 4].

- contrast.mjs: take as-is. 306 lines, no dependencies, offline, CI-friendly exit codes, MIT-clean.
- record.js: rewrite smaller, scoped to the HTML forms this packet produces (links, buttons, form actions, ids). Its 2,411 lines cover mobile wiring kinds the packet never emits.
- detect.js: do not take as-is. Write a smaller no-dependency offline script in shared/scripts/ carrying the web/CSS rule subset, keeping the exit codes 2/1/0 and the "a hit is evidence, not a finding" semantics. Both source repositories' scripts are no-dependency and offline, so a network- or model-dependent detector is ruled out. The exact rule subset is a proposal, not a verified list; question (f)'s test carries the trial run against the packet's own templates [SOURCE: iteration 4 Dead Ends].

## 8. Mode Shape And Routing (Question e)

Follow the existing sk-design mode shape, exemplified by sk-design-loop-artifact: SKILL.md with frontmatter (name, description, allowed-tools, version, metadata.packetKind) and keyword triggers, a ROUTER.md carrying the `## 3. MACHINE ROUTER` section, plus README.md, references/, scripts/, assets/, changelog/, manual-testing-playbook/, and DESIGN.md [SOURCE: iteration 4].

Proposed registration: command `/design:improve`, backendKind surface-router like /design:extract, routingClass metadata, aliases scoped to critique and improve intents. Registration surfaces, all of them required: mode-registry.json (currently 4 modes: /design:extract, /design:diagram, /design:chart, /design:board), hub-router.json (routerPolicy with defaultMode null, ambiguityDelta 1, tieBreak [md-generator, chart, diagram, loop-artifact]; routerSignals weights 4 for md-generator and 3 for the others), command-metadata.json (whose notOwned already says "deciding what a value should be, which belongs to sk-code", :19-20), graph-metadata.json, the hub SKILL.md mode table, and the runtime command mirrors [SOURCE: iteration 4].

Routing discipline from .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md: stage 1 advisor scores the hub via graph-metadata.json (:46); "a router edit belongs in the `ROUTER.md`, never in `SKILL.md`" (:55); "**A green gate is not integration.**" (:72), so registry edits alone do not declare the mode reachable; and "Replay each new alias against a plausible out-of-domain phrase before shipping it" (:93).

## 9. Evidence Plan (Question f)

Both repositories' published evidence is self-reported or absent. unslop's QuizHub example says "Score 10 to 18 out of 24. Detector findings on this screen 39 to 0." (UNSLOP/docs/examples/quizhub/README.md:9), which is the skill scoring its own work, though it discloses that the sandbox blocked Firestore and Open Trivia DB so the screenshots use sample data (:11) and publishes a replay protocol. apple-design-skill publishes no scores; its evals harness has no committed results. No independent evaluation of either repository exists; that is UNKNOWN, not a gap this research could fill by reading.

The repo's evidence doctrine sets the bar the test must meet: "A receipt confirms only what could have contradicted it" (.skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:58-60); a search that found nothing must be demonstrated on a known instance (:60-62); and a comparison needs a before, a re-run of the whole gate afterwards, and a delta report "including the parts that did not move", because "an unmeasured performance claim is not a caveat, it is a fabrication" (:120-127).

Proposed small test that could fail: pick three real packet artifacts (one chart template, one diagram template, one DESIGN.md). Run the improver review and record findings; apply the treatment; re-run the whole check set (detector subset, contrast, citation), not the iterated subset; report the delta including what did not move; grade before/after screens blind and shuffled, following apple's evals pattern ("The grader sees the three answers shuffled and labelled ... and never the arm names", APPLE/evals/README.md:13). Fixtures in three classes, positive, clean, and legitimate-exception, following the earlier Hallmark research's gate 3 ("Every new Audit tell has positive, clean, and legitimate-exception fixtures with registry/reference/playbook parity", HALLMARK/research/lineages/sol-opencode/research.md:145).

The test FAILS if: the detector subset flags the packet's own prescribed styles (the tracked-caps eyebrow) without an accepted-exceptions entry; contrast or citation checks fail on a template that passed before treatment; the review produces zero findings on a deliberately slopped fixture (positive control); findings appear on a clean fixture (negative control); or blind raters cannot distinguish treated from original above chance. Before any "no slop found" claim, the detector subset must first be shown firing on a known-slopped fixture, and the accepted-exceptions record must be shown to suppress exactly the prescribed-style hits and nothing else.

## 10. Ranked Adoptions

1. contrast.mjs as-is (MIT-clean, offline, CI exit codes).
2. The accepted-exceptions record pattern (unslop SKILL.md:38) to resolve the tracked-caps conflict without weakening rules.
3. The blind shuffled grading harness pattern (apple evals/README.md:13) for the improvement test.
4. A smaller no-dependency detector subset in shared/scripts/ with the 2/1/0 exit codes and hit-is-evidence semantics.
5. A smaller wiring record scoped to HTML forms.
6. The evidence doctrine gates (evidence-and-proof.md:58-62, :120-127) as acceptance criteria for any improvement claim.

## 11. Recommendations

1. Create sk-design-improver with command /design:improve following the section 8 shape, and register it on all six surfaces listed there.
2. Amend .skilled/skills/sk-design/SKILL.md:29 so critique and revision of existing artifacts is the improver's job while value decisions, the section 6 pass, and component builds stay with sk-code.
3. Put the detector subset, contrast check, and citation check in .skilled/skills/sk-design/shared/scripts/ and wire chart, diagram, md-generator, and loop-artifact as readers.
4. Commit no file from APPLE/references/hig/ and run a per-file licence read on the remaining apple references before any commit.
5. Name the improver's accepted-exceptions file something other than chart.md.
6. Run the section 9 test before claiming the mode improves any real screen.

## 12. Acceptance Gates

Pass/fail conditions for the mode to count as built and safe, following the Hallmark gate pattern (HALLMARK research.md:141-153):

1. Every detector-subset rule has positive, clean, and legitimate-exception fixtures with registry, reference, and playbook parity.
2. The detector subset fires on a known-slopped fixture before any clean result is reported.
3. The accepted-exceptions record suppresses exactly the prescribed-style hits (tracked-caps eyebrow) and nothing else, demonstrated on the diagram templates.
4. Contrast and citation checks pass on templates that passed before treatment, on a whole-gate re-run.
5. Blind raters distinguish treated from original screens above chance on the three-artifact test.
6. Fabricated, missing-source, and estimated-token fixtures fail the citation check.
7. No file from APPLE/references/hig/ appears in any commit; the per-file licence read on other apple references is recorded.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Ownership by folder location | 021 already showed location-based ownership produced two surfaces owning the same rules | 021-deprecate-fundamentals/spec.md:67 | 1 |
| New mode running the section 6 UI-code review pass itself | That pass is owned by sk-code-frontend; duplicating it recreates the conflict | web-visual-hierarchy.md section 6 | 1 |
| Reading detect.js whole | Banned by dispatch (976 KB); rule count obtained by rg and an 80-line window | detect.js:7265 | 2 |
| Treating apple's MIT LICENSE as covering references/hig/ | Contradicted by NOTICE.md:30 and verbatim Apple wording at hig/layout.md:8 | APPLE/NOTICE.md:30 | 2 |
| Classifying assets per repository instead of per licence class | One repository mixes MIT-clean and Apple-derived files | APPLE/NOTICE.md:7-22 | 2 |
| Deleting or weakening tracked-caps-label to silence the diagram hits | The rule is correct for generated web eyebrows; the diagram prescription is a deliberate style exception | detect.js:9981-9985 vs diagram style-guide.md:112 | 3 |
| Putting the detector inside one mode's scripts folder | The conflict spans chart and diagram, so the script belongs in shared/scripts/ | shared/scripts/README.md:14-16 | 3 |
| Running detect.js against repo skills to pin the chart CSS class | Not performed; dispatch supplied hit counts as known facts; recorded UNKNOWN | iteration 3 Dead Ends | 3 |
| Treating anti-slop-principles.md as redundant with unslop's tells | They serve different sides, reading vs critique | anti-slop-principles.md:26-27 | 3 |
| Taking detect.js as-is | 975,628 bytes is ~5x the packet's largest script; most rule stacks cannot fire here; upstream dual-maintains a rust port | iteration 4 | 4 |
| Taking record.js as-is | Its 2,411 lines cover mobile wiring kinds this packet does not produce | record.js:18-19 | 4 |
| A detector with network or model dependencies | Both source repositories' scripts are no-dependency and offline | iteration 4 | 4 |
| Router prose in the mode's SKILL.md | skill-hub-routing.md:55 assigns router edits to ROUTER.md | skill-hub-routing.md:55 | 4 |
| Declaring the mode integrated after registry edits alone | skill-hub-routing.md:72: a green gate asserts presence, never reachability | skill-hub-routing.md:72 | 4 |
| Adopting unslop's self-assigned score scale as evidence | The skill scores its own work, a receipt that could not have contradicted the claim | quizhub README.md:9; evidence-and-proof.md:58-60 | 5 |
| Detector hit-count reduction alone as the improvement measure | A detector can be silenced by deleting rules or accepted exceptions | iteration 5 | 5 |
| Before/after screenshots without blinding | Unblinded raters know which screen the mode treated | evals/README.md:13 pattern | 5 |
| Reusing the Hallmark research's gates verbatim | Its gates target Hallmark-specific assets; the pattern transfers, the texts do not | HALLMARK research.md:160 | 5 |
| Finding an independent published evaluation of either repository | None exists in either repository; recorded UNKNOWN rather than inferred | iteration 5 Dead Ends | 5 |

## Divergence Map

No divergent pivots were recorded: the registry's divergence section holds empty started, completed, failed, overrides, saturatedDirections, and remainingFrontier lists, with no active pivot. The run was a single sequential track, one dispatch question per iteration, in order (a) through (f). No Council artifacts exist for this lineage. The remaining frontier is the UNKNOWN list in section 13, chiefly the chart CSS class false positive, the per-file apple licence reads, and the improvement test that has not run. Breadth here came from covering six distinct questions, not from divergent mode, and this document does not claim the topic converged.

## Supported Claims

Ordered by trustTier as the registry records it; all 41 findings are tier "weak" (citation oracle), so ordering falls back to iteration order. Each claim names its supporting iterations.

1. sk-design-improver should own critique, revision, and before/after evidence for existing artifacts and screens-as-pictures, while value decisions, the section 6 review pass, and component builds stay with sk-code and sk-code-frontend. [SOURCE: .skilled/skills/sk-design/SKILL.md:29; specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67; .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md] (iteration 1)
2. unslop-anything's MIT license covers all its original text; apple-design-skill's MIT license covers only code and fork-written text, and references/hig/ (124 files) is Apple guideline text that must not be committed. [SOURCE: UNSLOP/LICENSE:1-3; APPLE/NOTICE.md:8, :14-22, :30; APPLE/references/hig/layout.md:8] (iteration 2)
3. detect.js contains exactly 57 rules in 8 families with 39 minor and 18 noticeable severities; contrast.mjs is 306 lines with no dependencies and CI-friendly exit codes; record.js is 2,411 lines. [SOURCE: UNSLOP/skills/unslop-anything/scripts/detect.js:7265; APPLE/scripts/contrast.mjs:3, :13; UNSLOP record.js:18-19] (iteration 2)
4. The shared checks belong in .skilled/skills/sk-design/shared/scripts/, and the tracked-caps conflict (46 of 85 minor hits) roots in detect.js rule tracked-caps-label firing on the diagram style guide's prescribed eyebrow, resolvable by an accepted-exceptions record rather than rule deletion. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:14-16; UNSLOP detect.js:9981-9985; .skilled/skills/sk-design/sk-design-diagram/references/style-guide.md:112; UNSLOP/skills/unslop-anything/SKILL.md:38, :44] (iteration 3)
5. anti-slop-principles.md and unslop's tells are complements (reading side vs critique side), not duplicates. [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:26-27] (iteration 3)
6. Smallest build that works: contrast.mjs as-is, record.js rewritten smaller for HTML forms, detect.js replaced by a smaller no-dependency offline subset in shared/scripts/ keeping exit codes 2/1/0. [SOURCE: iteration 4 findings; repo script norms check-corpus.cjs 3,698 lines and render-screenshots.cjs 238 lines] (iteration 4)
7. The mode follows the sk-design-loop-artifact file shape and registers on mode-registry.json, hub-router.json, command-metadata.json, graph-metadata.json, the hub SKILL.md mode table, and runtime command mirrors, with router edits in ROUTER.md only. [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:46, :55, :72, :93; iteration 4] (iteration 4)
8. Both repositories' published evidence is self-reported or absent, and the repo evidence doctrine requires a contradictable receipt, a whole-gate before/after comparison, and a demonstrated known-instance search. [SOURCE: UNSLOP/docs/examples/quizhub/README.md:9, :11; .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:58-62, :120-127] (iteration 5)
9. A small test that could fail exists: fixture-based blind before/after on three real artifacts with positive, clean, and legitimate-exception fixtures, whole-gate re-run, delta reporting, and explicit failure conditions, following the Hallmark gate pattern and apple's blind grading pattern. [SOURCE: HALLMARK/research/lineages/sol-opencode/research.md:141-153, :145; APPLE/evals/README.md:13] (iteration 5)

## Non-Claims

- The evidence does not show that the merged mode improves any real screen. No independent evaluation of either source repository exists, and the proposed test has not run. The improvement claim is UNKNOWN until the section 9 test runs.
- The exact chart CSS class false positive is UNKNOWN; five candidate rules were eliminated by static reading and pinning it needs an actual detector run, which was out of scope.
- Whether apple's heritage.md, cross-platform.md, and code-audit.md are safe to commit is UNKNOWN pending a per-file read against NOTICE.md; NOTICE.md:34 itself calls the boundary "a question for a lawyer".
- The exact rule subset for the smaller detector is a proposal, not a verified list; it needs the trial run against the packet's own templates.
- All 41 registry findings carry trustTier "weak" (citation oracle); no finding was independently corroborated by a second oracle kind. Nine citation entries are flagged UNVERIFIED (quote_not_found) by the reducer and are listed in section 3.
- The stop reason maxIterationsReached proves only that the five-iteration cap was reached. It does not prove convergence: the convergence threshold 0.05 was treated as telemetry only per dispatch, and the final newInfoRatio was 0.88, far above threshold.
- contaminatedIterations is empty, so no contamination warning applies; this absence means no iteration declared a contamination flag, not that contamination was disproven.
- Nothing in this research authorizes committing any external file; every adapt verdict still requires the per-file licence read in section 5.

## 13. Open Questions

1. Which detect.js rule produces the one false positive on a chart CSS class? UNKNOWN; needs an actual detector run (iteration 3).
2. Are APPLE/references/heritage.md, cross-platform.md, and code-audit.md safe paraphrases under NOTICE.md? UNKNOWN; needs a per-file legal read (iteration 2).
3. What is the verified minimal rule subset for the smaller detector? Proposal only; needs the trial run (iteration 4).
4. Does the mode improve a real screen under the section 9 test? UNKNOWN until the test runs (iteration 5).
5. What rubric, rater count, and sample size should the blind grading use? UNKNOWN pending a first trial (iteration 5).

## 14. References

- UNSLOP (git-ignored offline copy): LICENSE:1-3; README.md:48, :325; skills/unslop-anything/SKILL.md:29, :38, :44; skills/unslop-anything/scripts/detect.js:7265, :7267, :7797-7798, :9981-9985; skills/unslop-anything/scripts/record.js:18-19; docs/examples/quizhub/README.md:9, :11; rust/ (Cargo.toml, DECISIONS.md, compat/).
- APPLE (git-ignored offline copy): NOTICE.md:7-8, :14-22, :30, :32, :34; LICENSE; references/hig/layout.md:8 (124 files in hig/); references/tokens.md, web-build.md, pt-br-copy.md, cross-platform.md, code-audit.md, heritage.md; scripts/contrast.mjs:3, :13; scripts/check-refs.mjs; scripts/pull-hig.mjs; evals/README.md:3, :7, :13; assets/apple-style.css, exemplo.html; plugin/.
- Repo packet: .skilled/skills/sk-design/SKILL.md:29; .skilled/skills/sk-design/mode-registry.json; hub-router.json; command-metadata.json:19-20; graph-metadata.json; shared/scripts/README.md:14-16; shared/scripts/render-screenshots.cjs; sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:26-27; sk-design-diagram/references/style-guide.md:112; sk-design-loop-artifact mode shape.
- Repo doctrine and routing: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md (H37-H39, section 6); .skilled/skills/sk-code/shared/references/universal/evidence-and-proof.md:58-62, :120-127; .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:46, :55, :72, :93; .skilled/agents/design.md.
- Prior decisions and research: specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67; HALLMARK/spec.md; HALLMARK/research/lineages/sol-opencode/research.md:141-170.
- Lineage artifacts: iterations/iteration-001.md through iteration-005.md; deltas/iter-001.jsonl through iter-005.jsonl; findings-registry.json; deep-research-strategy.md; deep-research-state.jsonl.
- resource_map_present is false in the run config, so no resource-map citation is made.

## 15. Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 5
- Questions answered: 6 / 6
- Remaining questions: 0 tracked key questions (5 UNKNOWN items carried in section 13)
- Last 3 iteration summaries: run 3, question (c) shared placement and detector conflict root cause (ratio 0.94); run 4, questions (d) and (e) build verdict and mode shape (ratio 0.94); run 5, question (f) evidence plan (ratio 0.88)
- Convergence threshold: 0.05 (telemetry only per dispatch; not used to stop early)
- Divergence summary: no divergent pivots recorded; single sequential track; remaining frontier is the section 13 UNKNOWN list

## 16. Final Recommendation

Build sk-design-improver as specified in sections 4 through 8: one mode, command /design:improve, owning critique and revision of existing artifacts with before/after evidence, shared checks in shared/scripts/, contrast.mjs taken as-is, record.js and the detector rewritten smaller, router edits in ROUTER.md, registration on all six surfaces, and no Apple guideline text committed. Then run the section 9 test before any claim that the mode improves a real screen, and report the delta including the parts that did not move.
