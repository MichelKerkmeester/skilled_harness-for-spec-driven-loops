# Findings: what repo/ (design-taste) offers the design improver

## What I read

All files in `mode/` (SKILL.md, test-result.md, all 9 files in `references/`). All files in `repo/` that exist on disk: SKILL.md, README.md, CHANGELOG.md, all 6 files in `reference/`, all 5 files in `scripts/`, `templates/build/anatomy-keyboard.mjs`, `.claude-plugin/plugin.json`.

## What I did not read

- `repo/templates/swiss-report.html`, `repo/templates/depth-launch.html`, `repo/templates/depth-launch-lite.html`: referenced in README.md and CHANGELOG.md but **not present in this checkout**. UNKNOWN what they contain.
- `repo/NOTICE`: referenced by README.md, CHANGELOG.md and both test files but **not present in this checkout**. UNKNOWN what it says.
- `repo/scripts/fixtures/dirty.html` and `repo/scripts/fixtures/clean.html`: referenced by both test files but **not present in this checkout**. The tests that use them cannot run here.
- `repo/docs/images/`: referenced by README.md but **not present in this checkout**.
- `repo/LICENSE` and `repo/LICENSES/Apache-2.0.txt`: legal texts, not design guidance. Not read.
- `mode/scripts/` (scan.cjs, record.js, dom-probe.js): referenced throughout `mode/SKILL.md` and `mode/references/improve-workflow.md` but **not present in `mode/`**. UNKNOWN what rules the detector actually implements.

---

## Ranked candidates (at most 8)

### 1. Modernisation levers in priority order

- **What the repo does:** Lists six fix types in priority order. "1. Typography refresh - biggest visual lift per unit of risk. 2. Spacing & rhythm. 3. Color recalibration. 4. Motion layer. 5. Hero & key-section recomposition. 6. Full block replacement - only when the existing block is unsalvageable." (repo/reference/design-systems.md, lines 353-360, section 11.D)
- **Fixes:** Cause (a). The mode made invisible edits (centred a message, moved strings) and skipped the flat hierarchy. The repo says: fix typography first because it has the biggest visible lift. The mode's step 9 orders fixes by finding, not by type (mode/references/improve-workflow.md, line 53: "then screens in the order of the findings").
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 9 (Fix shared tokens first), after line 53.
- **Smallest version:**
  ```
  Pick fixes in this order. Stop when the screen is fixed.
  1. Type size and weight. The biggest visible change per unit of risk.
  2. Spacing and grouping.
  3. Color.
  4. Motion.
  Never pick a fix lower on the list while a higher one is unfixed.
  ```
- **Cost:** 5 lines. No run time. False alarms: low, it only orders existing findings.
- **Test:** Rerun the Insights screen from the blind test. Check whether the mode now changes the headline size (lever 1) instead of centring a message (not on the list). Compare blind against the sk-code arm that won.

### 2. Before/After/Why table required per edit

- **What the repo does:** "When reviewing UI code, you MUST use a markdown table with Before/After columns. Do NOT use a list." Shows a table with `| Before | After | Why |` and one row per issue. (repo/reference/pre-flight.md, lines 7-27, Review Format)
- **Fixes:** Cause (a). The mode centred one message and moved strings to another file. Both are nearly invisible in a screenshot. If every edit needed a visible before/after row, these edits would be exposed as non-visual before they are made. The mode's report format has a "Before and after" section (mode/references/report-format.md, line 34) but it is written after the edits, not required before each one.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 7 (Agree the change), after line 45. Require the table before the first edit, not after the last.
- **Smallest version:**
  ```
  Before any edit, write one row per planned change:
  | Before | After | Why |
  Describe what the screen looks like now and after, in visual terms.
  If you cannot name a visible difference, do not make the edit.
  ```
- **Cost:** 3 lines. Adds one table per edit to the workflow. False alarms: an edit with no visible difference gets caught, which is the point.
- **Test:** Rerun both test screens. Count how many edits have a visible before/after. The mode arm of Insights had two edits, neither visible. If the table stops invisible edits, the blind comparison should improve.

### 3. Minimum type scale ratio (1.25)

- **What the repo does:** "Hierarchy through scale + weight contrast (≥1.25 ratio between steps). Avoid flat scales." (repo/SKILL.md, line 50, Core design rules > Typography)
- **Fixes:** Cause (a). The mode's sign list says "One size and weight for every task... A single size flattens the hierarchy. Use a type scale." (mode/references/generic-design-signs.md, line 107, `default-font`) but gives no number. "Use a type scale" is not actionable. "Each step at least 1.25x the one below" is.
- **Where it goes in the mode:** `mode/references/generic-design-signs.md`, line 107, attached to the `default-font` sign.
- **Smallest version:**
  ```
  A type scale needs a minimum step ratio of 1.25 between levels.
  If two text roles that do different jobs sit within 1.25x of each other,
  the hierarchy is flat. Increase the difference.
  ```
- **Cost:** 3 lines. No run time. False alarms: moderate. A 1.25 ratio is a heuristic, not a law. Some dense UIs legitimately use tighter steps (the repo's own Operate addendum says 1.125-1.2 for app UI, repo/reference/pre-flight.md line 124).
- **Test:** Measure the type sizes on the Insights screen before and after. Check whether the mode now flags the flat hierarchy it missed. Compare the size difference it produces against the sk-code arm (16px to 20px, a 1.25x step).

### 4. What Never Changes Silently list

- **What the repo does:** "Never modify without explicit user approval: URL structure / route slugs. Primary nav labels. Form field names or order. Brand logo or wordmark. Existing legal / consent / cookie copy." (repo/reference/design-systems.md, lines 367-373, section 11.F)
- **Fixes:** Cause (b). The mode edited a healthy screen five times without offering. The mode has one ESCALATE rule (mode/SKILL.md, line 64: "ESCALATE when a fix would move a frequently used control, change the navigation or alter the visual identity") but no concrete list of things that always need approval.
- **Where it goes in the mode:** `mode/SKILL.md`, RULES section, after line 64.
- **Smallest version:**
  ```
  NEVER change these without explicit approval first:
  navigation labels, form field names or order, brand marks,
  legal or consent copy, anything the wiring record tracks.
  Offer them as findings instead.
  ```
- **Cost:** 4 lines. No run time. False alarms: low. The list is short and concrete.
- **Test:** Rerun the About screen. Check whether the mode offers its five edits instead of making them. Point 4 of the contract (mode/test-result.md, line 8) should pass.

### 5. Operate register: what is correct on app screens

- **What the repo does:** "Product can afford system fonts and familiar sans defaults, standard navigation patterns... and consistency over surprise; equal stat cards, dense tables and many labels are correct here." (repo/reference/pre-flight.md, line 129, Addendum: Operate)
- **Fixes:** Cause (b), and a named weakness: the mode applies one sign list to all screens. The mode's sign list flags "A row of three stats leading off every main screen" (mode/references/generic-design-signs.md, section 6) as a sign of generic design. The repo says equal stat cards are correct on app/dashboard screens. This prevents false alarms on healthy app screens.
- **Where it goes in the mode:** `mode/references/generic-design-signs.md`, as a preamble note before section 1, or in `mode/references/improve-workflow.md` step 5 (Diagnose).
- **Smallest version:**
  ```
  On an app screen (dashboard, settings, tool, form), some patterns are correct:
  equal stat cards, dense tables, many labels, system fonts, standard navigation.
  Do not flag these. Reserve the sign list for marketing and landing pages.
  ```
- **Cost:** 4 lines. No run time. False alarms: reduces them. Risk: the mode covers mobile screens too, where "app screen" needs a clear definition.
- **Test:** Rerun the About screen (a Mac app settings screen). Count how many findings the mode raises. If the Operate note stops it flagging correct patterns, the healthy-screen call should be easier to get right.

### 6. Audit before touching: patterns to preserve vs patterns to retire

- **What the repo does:** "Document the current state before proposing changes: ... Patterns to preserve - signature interactions, recognisable hero, copy voice. Patterns to retire - AI-slop tells, broken layouts, dead links..." (repo/reference/design-systems.md, lines 336-344, section 11.B)
- **Fixes:** Cause (b). The mode's step 3 (Form your own view, mode/references/improve-workflow.md lines 31-33) has the reviewer walk tasks as three people but never writes down what should stay. A written preserve list makes the healthy call concrete: if the preserve list is long and the retire list is short, the screen is healthy.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 3 (Form your own view), after line 33.
- **Smallest version:**
  ```
  Before proposing changes, write two lists:
  Preserve: what works and should stay.
  Retire: what is weak and should change.
  If Retire is empty or near-empty, call the screen healthy.
  ```
- **Cost:** 3 lines. Adds one writing step. False alarms: low.
- **Test:** Rerun the About screen. Check whether the mode writes a preserve list and whether that list stops it from editing. Point 4 should pass.

### 7. Product slop test: reframe what "bad" means for app UI

- **What the repo does:** "Product slop test passed: a category-fluent user trusts the interface immediately, no pause at a subtly-off component; failure mode is strangeness without purpose (over-decorated buttons, mismatched controls, gratuitous motion, display fonts as labels), not flatness; the tool disappears into the task?" (repo/reference/pre-flight.md, line 123, Addendum: Operate)
- **Fixes:** Cause (b) and a named weakness. The mode's sign list treats flatness as a defect (section 6, many entries about hierarchy). The repo says that on app screens the failure mode is strangeness without purpose, not flatness. A flat settings screen may be correct. This reframe could stop the mode from "fixing" healthy screens.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 6 (Call it heavy, light or healthy), after line 42.
- **Smallest version:**
  ```
  On an app screen, ask: does anything here surprise a user who knows the platform?
  Strange-for-no-reason is a defect. Flat and calm is not.
  Do not add decoration to fix flatness on a tool screen.
  ```
- **Cost:** 3 lines. No run time. False alarms: reduces them. Risk: "strange-for-no-reason" is subjective.
- **Test:** Rerun the About screen. Check whether the mode still calls it "light" when the lead called it "healthy." The test result says the mode disagreed with the lead (mode/test-result.md, line 19).

### 8. The Iron Law: critique-refine loop, not one pass

- **What the repo does:** "The first version is a draft. It exists to be critiqued. The polish that separates premium work from generic lives in the second and third passes." With the loop: "Read the brief → Build → Critique with fresh eyes → Refine → Pre-flight → Ship." (repo/SKILL.md, lines 22-29)
- **Fixes:** Cause (a), process level. The mode does one pass: diagnose, agree, fix, verify, fresh-eyes, report (mode/references/improve-workflow.md, twelve steps). The repo mandates a critique of the result and a refine pass before shipping. The mode's fresh-eyes step (step 11) happens once, after fixes, and its output is advisory ("Treat the answer as one opinion, not a verdict," mode/references/fresh-eyes.md line 35).
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, between step 10 (Verify) and step 11 (Fresh eyes). Add a refine loop.
- **Smallest version:**
  ```
  After verifying, critique your own result before reporting.
  Ask: did I change what a user would actually see?
  If the visible change is small, make one more pass on the biggest lever.
  ```
- **Cost:** 3 lines. Adds one review pass per run. False alarms: low. Run time: one extra model pass.
- **Test:** Rerun the Insights screen. Check whether the self-critique catches that centring a message is invisible and pushes a second pass toward the headline.

---

## Rejected

Things that look tempting in repo/ but do not fit the improver's task (fixing existing screens):

1. **Three intensity dials** (DESIGN_VARIANCE / MOTION_INTENSITY / VISUAL_DENSITY, repo/reference/design-systems.md section 1, lines 55-80). These set a aesthetic target for new builds. The mode already has heavy/light/healthy for existing screens. Adding dials would duplicate that call without helping it.

2. **Design Read one-liner** (repo/reference/design-systems.md section 0.B, lines 27-35). "Reading this as: <page kind> for <audience>..." This is for greenfield briefs. The mode already reads project context in step 1.

3. **Templates** (swiss-report.html, depth-launch.html). Finished marketing pages. Not relevant to fixing an existing app screen. Also not present in this checkout, so UNKNOWN what they contain.

4. **GSAP scroll choreography skeletons** (repo/reference/design-systems.md section 5, lines 175-280). Code for building new scroll-driven pages. The mode fixes existing screens; it does not build new scroll experiences.

5. **Design system install commands** (repo/reference/design-systems.md, Install Commands section, lines 377-421). For picking a design system on a new build. The mode works with the project's existing code.

6. **Premium-consumer palette ban and rotation** (repo/reference/core-rules.md section 4.2, lines 40-70). About choosing brand palettes for new builds. Not about fixing existing screens.

7. **Image generation strategy** (repo/reference/core-rules.md section 4.8, lines 72-110). About sourcing images for new pages. The mode does not add images to existing screens.

8. **Dark mode protocol** (repo/reference/core-rules.md section 8, lines 145-167). Mostly about building new pages with dual-mode support. The mode's sign list already covers contrast and related concerns.

9. **Category-reflex check** (repo/reference/anti-slop.md, lines 30-40). About avoiding default aesthetics when building new things. Not directly applicable to fixing an existing screen that already has its aesthetic.

10. **Spring animation physics and Sonner principles** (repo/reference/motion.md, lines 95-200 and 335-380). Detailed craft for building new animated components. The mode's sign list already covers motion anti-patterns (section 4 of generic-design-signs.md).

11. **Upstream drift checker** (repo/scripts/upstream-drift.sh). A repo maintenance tool. Not design guidance.

12. **Preflight scanner rules not already in the mode's detector** (repo/scripts/preflight.mjs). The scanner catches em-dash, transition:all, scale(0), outline:none, z-index 999, scroll listeners, gradient text, side-stripe borders, etc. Many overlap with the mode's sign list. Adding more detector rules is tooling, not guidance. It would not have changed the blind test outcome.

---

## Claims without proof

Every claim below is made in repo/ about quality or effect. None has evidence in the repo unless noted.

### Claims with no evidence in the repo

1. **"Elite frontend design taste"** (repo/SKILL.md line 1, repo/.claude-plugin/plugin.json line 3). No evals, no blind tests, no comparisons.

2. **"interfaces that feel premium instead of generic"** (repo/README.md line 1). No before/after evidence.

3. **"Taste is trained, not innate"** (repo/SKILL.md, Philosophy section, line 17). Asserted, not proven.

4. **"Unseen details compound... the aggregate of invisible correctness is what makes interfaces people love without knowing why"** (repo/SKILL.md, Philosophy section, lines 18-19). No study cited.

5. **"Beauty is leverage. People pick tools based on the whole experience, not just function"** (repo/SKILL.md, Philosophy section, line 20). No citation.

6. **"it appears on 55-95% of generations regardless of brief"** (repo/reference/anti-slop.md, about tracked eyebrow labels, Part 1 section). Specific number, no cited study.

7. **"the single most-tested AI tell in production rounds"** (repo/reference/core-rules.md section 4.1, about serif defaults, line 23). Claims testing was done. No test data in the repo.

8. **"These patterns came out of real LLM-generated landing-page tests"** (repo/reference/anti-slop.md section 9.F, line 95). Claims tests were run. No test data, no methodology, no results.

9. **"the #1 visual Tell in production tests"** (repo/reference/anti-slop.md section 9.G, about em-dash, line 130). No production test data.

10. **"The agent has historically ignored em-dash limits when phrased as 'use sparingly'"** (repo/reference/anti-slop.md section 9.G, line 145). Historical claim, no data.

11. **"~70% of value at ~40% of risk"** (repo/reference/design-systems.md section 11.E, line 363). Specific numbers, no study.

12. **"SEO migration is the #1 redesign risk"** (repo/reference/design-systems.md section 11.B, line 344). Asserted, no source.

13. **"Misclassifying the mode is the single biggest source of bad redesign output"** (repo/reference/design-systems.md section 11, line 332). Asserted, no data.

14. **"Scrubbing holds 60 fps on a 390 px phone profile with 4x CPU throttle"** (repo/README.md, about the depth-launch template). Performance claim. The template file is not in this checkout. UNKNOWN whether this was measured.

15. **"Sonner (13M+ weekly npm downloads)"** (repo/reference/motion.md, Sonner Principles section). External claim, not verifiable from the repo.

16. **"At Vercel, the dashboard tab animation... dropped frames during page loads. Switching to CSS animations fixed it"** (repo/reference/motion.md, Performance Rules section). Anecdote, no data, no link.

17. **"Raycast has no open/close animation. That is the optimal experience for something used hundreds of times a day"** (repo/reference/motion.md, line 26). Asserted as fact, no source.

18. **"A faster-spinning spinner makes the app feel like it loads faster (same load time, different perception)"** (repo/reference/motion.md, Perceived performance section). Perception claim, no citation.

19. **"Muted gray body text on a tinted near-white is the single most common failure"** (repo/SKILL.md, Color section). "Single most common" is a frequency claim with no data.

### Evidence the repo does hold

1. **scripts/preflight.test.mjs** (533 lines, 17 tests per CHANGELOG line 47). Tests that scanner rules fire on dirty fixtures, stay silent on clean fixtures, handle edge cases (z-index tokens, outline semantics, en-dash variants, font-family dedup), resolve citation cross-references, and enforce routing table shape. **What it really shows:** the scanner works as coded. It says nothing about whether the design guidance improves screens.

2. **scripts/preflight.gaps.test.mjs** (428 lines, 36 tests total per CHANGELOG line 47). Additional edge cases, negative fixtures for known-safe patterns, routing contract tests, provenance completeness checks. **What it really shows:** repo hygiene and scanner correctness. Again, nothing about design outcomes.

3. **CHANGELOG.md** documents scanner fixes with test coverage, e.g. "SIDE_STRIPE_BORDER no longer fires when the side border sits on the same line as a top or bottom border... Two tests cover the negative and positive case" (CHANGELOG line 20, version 2.2.0). **What it really shows:** the scanner was debugged. Not that the design advice works.

4. **No blind tests, no evals, no before/after outcome studies** exist anywhere in the repo. The repo's evidence is entirely about its own tooling correctness, not about whether its guidance makes design better.

---

## The one change I would make first

**Add the modernisation levers priority order to step 9 of the workflow.**

Five lines. It directly addresses cause (a), which was the primary failure (Point 1 FAIL, mode/test-result.md line 16). The mode picked invisible edits (centring, string-moving) over the visible hierarchy fix. The levers list says: typography first, biggest visual lift per unit of risk. On the Insights screen, that means the headline size change (16px to 20px) gets made before anything else, which is exactly the change that won the blind comparison.

It is also the cheapest candidate: no new tools, no new steps, no extra model passes. Just a priority order on fixes the mode already makes.
