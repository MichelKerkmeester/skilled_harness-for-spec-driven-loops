# Findings: what repo/ (Leonxlnx--taste-skill) offers the design improver

## What the mode already has (so nothing below repeats it)

The mode has: a detector scan with rule ids, a sign list in seven categories, a twelve-step workflow, heavy/light/healthy classification, an agree-before-edit step, wiring record before and after, one fresh-eyes reviewer, a report format with severity levels, accepted exceptions, review vocabulary for metrics and keyboard, and mobile guides for RN, Swift and Android.

The test facts (mode/test-result.md): on the weak screen the mode centred one message and moved strings to a copy file. It did not fix the flat hierarchy. sk-code made the headline 16px to 20px and won the blind comparison. On the healthy screen the mode called it "light" and made five edits without offering. Its own workflow step 7 says "For a light case, say which findings you will fix and go ahead."

---

## Ranked candidates

### 1. Scale contrast with a concrete number

- **What the repo does:** craft.md gives a measurable ratio for type hierarchy. gate.md turns it into a check (`no-scale-contrast`).
- **File and line:** `repo/skills/taste-skill/references/craft.md`, line 78: "Scale contrast. The largest thing is at least six times the smallest text, and there are three sizes at most. 148 px against 16 px is a composition; 30 against 14 is a caption." Also `repo/skills/taste-skill/references/gate.md`, line 43, the `no-scale-contrast` entry: "a type-only hero or a statement whose largest text is under four times its smallest."
- **Which weakness it fixes:** Cause (a). The mode's sign list says "One size and weight for every task... Use a type scale" (mode/references/generic-design-signs.md, section 6, `default-font`). "Use a type scale" gives no number. The agent had no target, so it made invisible edits instead of enlarging the headline.
- **Where it goes in the mode:** `mode/references/generic-design-signs.md`, section 6, the `default-font` entry. Add the ratio as the fix.
- **Smallest version:**
  ```
  When every text size is close, the hierarchy is flat. Make the largest
  text at least four times the smallest. 30px against 14px is a caption,
  not a hierarchy. Enlarge the main headline first.
  ```
- **Cost:** Two lines. No run time. False alarms: a screen that deliberately uses close sizes for a dense data view could be flagged. Mitigate with "except dense data views."
- **How to test:** Run the mode on the same weak screen (Insights). Check whether the headline size changes by a visible amount (the sk-code arm changed 16px to 20px and won). Compare blind against the current mode output.

### 2. Focal point rule: make one thing largest and brightest

- **What the repo does:** craft.md tells the builder to pick the one thing a section is about and make it dominant.
- **File and line:** `repo/skills/taste-skill/references/craft.md`, line 87: "Focal point. Decide the one thing the section is about and make it the largest and brightest. Arrange the rest around it. Two equal columns have no focal point."
- **Which weakness it fixes:** Cause (a). The mode made many small invisible edits (centred a message, moved strings). It never asked "what is the ONE thing here that should dominate?" This rule forces that question before any edit.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 5 (Diagnose). Add before the sign list check.
- **Smallest version:**
  ```
  Before fixing signs, name the one thing this screen is about.
  Make that thing the largest and brightest on the screen.
  If two things are equal in size and weight, neither leads.
  ```
- **Cost:** Three lines. No run time. False alarms: low. Every screen has a main thing.
- **How to test:** Run on the weak screen. Check whether the mode now names a focal point and enlarges it, instead of centring messages and moving strings. Blind compare against current output.

### 3. Every ban needs a positive move beside it

- **What the repo does:** copy-tells.md states a meta-rule for guidance design: a ban without a replacement makes the model reach for the nearest substitute.
- **File and line:** `repo/skills/taste-skill/references/copy-tells.md`, line 16: "every rule that bans a habit needs a positive move beside it, or the model reaches for the nearest substitute."
- **Which weakness it fixes:** Cause (a) at the root. The mode's sign list says "remove X" or "cut it" for many entries but does not say what to put instead. The agent reached for invisible substitutes (centring, file moves) because no visible positive alternative was named. Also relevant to cause (b): the mode edited a healthy screen because its rules say "fix findings" without saying "or leave it."
- **Where it goes in the mode:** `mode/references/generic-design-signs.md`, as a header rule before section 1.
- **Smallest version:**
  ```
  Every ban on this list needs a positive move beside it.
  "Remove the gradient" is incomplete. "Replace the gradient with a
  solid colour from the product" tells you what to do instead.
  When no positive move is named, leave the element alone and ask.
  ```
- **Cost:** Three lines. No run time. False alarms: none. This is a meta-rule about the list itself.
- **How to test:** Audit the mode's sign list. Count entries that say "remove" or "cut" with no named replacement. Add replacements to the top five. Run on the weak screen and check whether edits become visible (size, weight, colour, position changes) rather than invisible (centring, file moves).

### 4. The swap test for genericness

- **What the repo does:** first-views.md gives a concrete test: if you can swap in another client's content and the design still works, the design is generic.
- **File and line:** `repo/tests/field/first-views.md`, line 5: "Put another client's work where the main subject sits. If the heading, navigation, controls and crop can all stay, look for a more specific relationship." Also `repo/skills/taste-skill/references/copy-tells.md`, the `copy-h1-category` entry: "correct, and true of every rival in the next town (the swap test)."
- **Which weakness it fixes:** Cause (a). The mode has a sign list but no test for whether the screen could belong to any product. The swap test gives a yes/no question that points at what to change.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 3 (Form your own view).
- **Smallest version:**
  ```
  Cover the product name. Could this screen belong to a different
  product with no other change? If yes, the design is generic.
  Name what would have to change to make it specific to this product.
  ```
- **Cost:** Three lines. No run time. False alarms: a deliberately plain settings screen might pass the swap test and be fine. Mitigate with "a settings screen may be plain on purpose."
- **How to test:** Run on the weak screen. Check whether the mode now names what makes the screen generic (or specific) before editing. Compare the edits it chooses against the current mode's edits.

### 5. Workspace rule: respect existing components

- **What the repo does:** The workspace subskill gives rules for working inside existing app screens. The first rule is to respect what is there.
- **File and line:** `repo/skills/taste-skill/subskills/workspace/SKILL.md`, line 8: "Respect existing components, shortcuts and permissions." Also line 8: "Open on work in progress. Name the selection, scope and editable parts."
- **Which weakness it fixes:** Cause (b). The mode edited a healthy screen (About) because nothing in its workflow says "respect what already works." The healthy case says "offer small refinements" but the light case says "go ahead," and the mode called a healthy screen light.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 6 (Call it heavy, light or healthy). Add to the healthy definition.
- **Smallest version:**
  ```
  A healthy screen already respects its users' habits.
  Before any edit, name what works and say why it stays.
  If you cannot name what is wrong, the screen is healthy. Stop.
  ```
- **Cost:** Three lines. No run time. False alarms: low. This restates what step 6 already says for healthy, but makes it the default question for every screen.
- **How to test:** Run on the healthy screen (About). The contract point 4 says "The healthy screen gets no edit beyond small refinements that the mode offers first." Check whether the mode now offers before editing, or makes zero edits.

### 6. Copy tells severity: ban, cap, context

- **What the repo does:** copy-tells.md grades each tell by how many instances condemn it.
- **File and line:** `repo/skills/taste-skill/references/copy-tells.md`, line 8: "Severity: ban (one is a tell), cap (fine once, a tell when repeated), context (counts only beside other tells)." And line 5: "One tell proves little; clusters and repetition are the signal."
- **Which weakness it fixes:** Cause (b). The mode's severity levels (Blocker, Friction, Polish, Ask first) do not distinguish "one instance is fine" from "one instance is a problem." On a healthy screen, the mode flagged five things and edited all five. A cap/context model would say "one grey subtitle is fine; five grey subtitles are a pattern."
- **Where it goes in the mode:** `mode/references/report-format.md`, section 1 (Severity). Add a "count" dimension.
- **Smallest version:**
  ```
  One instance of a pattern is often fine. Two or more is a tell.
  Flag a pattern only when it repeats. Name the count in the finding.
  "One gray subtitle" is not a finding. "Five gray subtitles" is.
  ```
- **Cost:** Three lines. No run time. False alarms: reduces false alarms by design.
- **How to test:** Run on the healthy screen. Count how many findings the mode reports. Compare against the current five edits. The count-based rule should produce fewer, clustered findings.

### 7. Concrete type scale numbers

- **What the repo does:** system.md gives specific pixel sizes for each type role at specific widths.
- **File and line:** `repo/skills/taste-skill/references/system.md`, line 46: "At 1440/390 the headline is 84/40px (dealt 72 to 100 at 1440), the section heading 56/32px, the small heading and item title 20/18px at 500, and the lead 20/18px, never the body size. Body text is 17px at 1024 and up (16 on a phone)."
- **Which weakness it fixes:** Cause (a). The mode has no target sizes. "Use a type scale" is unactionable. Specific numbers give the agent something to aim at.
- **Where it goes in the mode:** `mode/references/generic-design-signs.md`, section 6, as a reference block after the `default-font` entry. Or in `mode/references/review-vocabulary.md`.
- **Smallest version:**
  ```
  A working type scale at 1440px: headline 80px or more, section
  heading 48 to 56px, item title 20px, body 16 to 17px.
  If the headline is under 32px, the hierarchy is flat.
  ```
- **Cost:** Three lines. No run time. False alarms: these are web numbers. The mode covers Swift, RN and Android too. Need per-platform variants or a ratio-only rule (see candidate 1).
- **How to test:** Run on the weak screen (a Mac app in Swift). The numbers above are web. For Swift, use the ratio from candidate 1 instead. Check whether the headline grows.

### 8. "Competent but interchangeable" as a middle case

- **What the repo does:** compare.md gives three verdicts for a build, not two. The middle one names the most common failure of generated design.
- **File and line:** `repo/tests/field/compare.md`, line 62: "Would you ship it? Choose reject, competent but interchangeable, or ready to show a client."
- **Which weakness it fixes:** A named weakness the mode has but the test did not isolate: the mode only has heavy/light/healthy. A screen that is functional but generic (could belong to any product) fits none of these cleanly. "Light" says "fix only the findings." "Healthy" says "stop." A competent-but-interchangeable screen needs visible changes to become specific, not just sign fixes.
- **Where it goes in the mode:** `mode/references/improve-workflow.md`, step 6. Add a fourth case.
- **Smallest version:**
  ```
  Four cases: heavy (generic signs everywhere), light (a few signs),
  interchangeable (works fine but could belong to any product),
  healthy (specific and well made). Interchangeable needs one visible
  change that ties the screen to this product, not more sign fixes.
  ```
- **Cost:** Two lines. No run time. False alarms: the boundary between "light" and "interchangeable" needs judgment.
- **How to test:** Run on the weak screen. Check whether the mode now identifies it as "interchangeable" and makes a visible specificity change (larger headline, product-specific colour or copy) rather than invisible sign fixes.

---

## Rejected

- **Style selector (style.mjs, 56 site and 20 dashboard directions).** For choosing a direction when building a new page. The mode fixes existing screens. A direction picker does not help decide what to change on a screen that already exists. (repo/skills/taste-skill/SKILL.md, "Direction" section; repo/README.md, "Choose one direction that fits.")
- **Asset libraries: photographs, icons, 3D objects, fonts.** For supplying material to new builds. The mode works with what the existing screen already has. (repo/README.md, "Optional full-kit tools" table.)
- **Brand mark, wordmark, sign.mjs, cast.mjs, brand-mark subskill.** For creating a new identity. The mode must not alter visual identity (its own ESCALATE rule, mode/SKILL.md section 5). (repo/skills/taste-skill/subskills/brand-mark/SKILL.md; repo/CHANGELOG.md 2.6.0.)
- **Full kit workflow (kit.md, start.mjs plan, deal.mjs).** For new builds from a dealt plan. The mode diagnoses and fixes; it does not deal a plan. (repo/CHANGELOG.md 2.5.2, "One command deals the whole page.")
- **Motion scenes, effects, moments library.** For adding motion to new pages. The mode already has motion rules in its sign list (section 4, `entrance-everywhere`, `transition-all`, etc.). (repo/skills/taste-skill/references/motion.md; repo/CHANGELOG.md 2.5.1.)
- **Story shapes (stories.json, story.md).** For structuring a new page as a narrative. The mode fixes existing screens, not page structure. (repo/CHANGELOG.md 2.5.4, "A page can read as a story.")
- **Eight-section minimum for full sites.** A quota for new page builds. Existing screens have no section count to fix. (repo/skills/taste-skill/SKILL.md, "Build" section: "At least eight distinct sections.")
- **Photo sourcing (photos.mjs search, fetch).** For finding stand-in photographs for new builds. The mode must not invent or replace content data. (repo/CHANGELOG.md 2.5.1, "Photographs over renders.")
- **Palette dealing (start.mjs deal --trade).** For choosing colours for a new build. The mode fixes shared tokens first but does not re-deal a palette. (repo/CHANGELOG.md 2.5.1, "Palettes by trade.")
- **Expressive presets (expressive.md, assets/expressive).** Style presets for new pages (stickers, bevels, ribbons). Do not fit existing screen repair. (repo/CHANGELOG.md 2.5.4.)
- **Print, poster, illustration, character, mascot subskills.** For drawn artwork on marketing pages. Not for app screen repair. (repo/skills/taste-skill/subskills/print/SKILL.md, character/SKILL.md, mascot/SKILL.md, illustrate/SKILL.md.)
- **The Stop hook and gate.mjs as infrastructure.** A build-blocking hook for new page builds. Tooling, not guidance. The mode already has its own detector and wiring record. (repo/skills/taste-skill/SKILL.md frontmatter hooks; repo/CHANGELOG.md 2.5.1, "The finish gate.")
- **The gate's 100+ browser checks.** Too heavy for the mode's context. The mode runs a lightweight detector and verifies by eye. Importing 100+ browser checks would multiply run time without proven benefit for existing screens. (repo/skills/taste-skill/references/gate.md, throughout.)
- **Aperture editor, paint.mjs, gradient.mjs, ink.mjs, layout.mjs, poster.mjs, mascot.mjs, rates.mjs, button.mjs.** All are building tools for creating new visual material. None helps decide what to fix on an existing screen. (repo/README.md, "Commands, design tools and browser checks.")
- **The 640-site first-views dataset and 53-site copy study as reference galleries.** Interesting as evidence but they are datasets about new page design, not guidance for fixing existing screens. (repo/tests/field/first-views.md; repo/skills/taste-skill/references/copy-moves.md.)

---

## Claims without proof

Every claim below is a statement about quality or effect. Next to each: the evidence the repo holds, with its path, and what it really shows.

1. **CHANGELOG v2 section: "Five rounds of blind comparisons on six briefs... Final round, three briefs: v2 7.7, no skill 7.8, other skill 7.2, with v2 ranked first on two of three."**
   - Claim path: `repo/CHANGELOG.md`, line 492, section "v2 - the new default", "How it was tested."
   - Evidence held: the CHANGELOG says "The full record is in `skills/taste-skill/references/research.md` §11." That file does not exist in this repo. I searched: `find repo -name "research.md"` returns nothing.
   - What it really shows: UNKNOWN. The numbers are asserted but the record is absent. Note also that v2 scored 7.7 against no-skill 7.8, which means the skill lost on the final round average.

2. **CHANGELOG 2.5.4: "assets/craft/: 22 pairs, each the same idea as first built and finished" and craft.md: "assets/craft/index.html shows every idea twice under the same names, as first built and finished."**
   - Claim path: `repo/CHANGELOG.md`, section 2.5.4, "Finished visuals"; `repo/skills/taste-skill/references/craft.md`, opening paragraph and every "Pairs:" line.
   - Evidence held: the directory `repo/skills/taste-skill/assets/craft/` does not exist. I listed `repo/skills/taste-skill/assets/`: architecture, backgrounds, components, diagrams, effects, exemplars, expressive, fan, fonts, grounds, icons, layout, lettering, moments, motion, moves, objects, openings, own, paper, parts, photos, poster, scene, scenes, sections, system.css, system.js, three, type, ui. No `craft`.
   - What it really shows: UNKNOWN. The before/after pairs that demonstrate the craft bar are referenced throughout craft.md but are absent from this repo snapshot.

3. **CHANGELOG 2.5.4: "On the pairs they catch 17 of 22 crude halves and no finished one (tests/craft.mjs)."**
   - Claim path: `repo/CHANGELOG.md`, section 2.5.4, "Finished visuals."
   - Evidence held: `repo/tests/craft.mjs` exists. I read its header (lines 1-50). It checks `assets/craft/pairs/` for at least 30 pair files. That directory does not exist. The test cannot run against this repo.
   - What it really shows: UNKNOWN. The test file is present but its target data is absent.

4. **CHANGELOG 2.1.0: "Tested in four blind rounds of eight, six, five and three builds judged from screenshots against the reference screens" (app screens).**
   - Claim path: `repo/CHANGELOG.md`, section 2.1.0, "App screens."
   - Evidence held: no path to raw data, no test file, no results document.
   - What it really shows: UNKNOWN.

5. **CHANGELOG 2.5.3: "What a 30-site test round of 2.5.2 (Haiku, Sonnet and Opus, low to xhigh, each beside a build without the skill) showed."**
   - Claim path: `repo/CHANGELOG.md`, section 2.5.3, opening line.
   - Evidence held: no path to raw data.
   - What it really shows: UNKNOWN.

6. **CHANGELOG 2.5.1: "What a 44-site test of 2.5.0 showed."**
   - Claim path: `repo/CHANGELOG.md`, section 2.5.1, opening line.
   - Evidence held: no path to raw data.
   - What it really shows: UNKNOWN.

7. **copy-tells.md: "In the pre-model sample of about 60 brand pages, leverage, cutting-edge, state-of-the-art, bespoke, best-in-class and high-quality appeared zero times; seamless twice in 30 tech pages."**
   - Claim path: `repo/skills/taste-skill/references/copy-tells.md`, line 30, section "First generation", the ban words entry.
   - Evidence held: no data file, no path.
   - What it really shows: UNKNOWN. The sample sizes are small (60 and 30) and the data is not published.

8. **copy-moves.md: "distilled from a study of 53 professional sites archived between 2014 and 2021, before language models."**
   - Claim path: `repo/skills/taste-skill/references/copy-moves.md`, line 3, opening line.
   - Evidence held: no data file, no path.
   - What it really shows: UNKNOWN.

9. **first-views.md: "The observation sheet (first-views.tsv) records one URL per retained site."**
   - Claim path: `repo/tests/field/first-views.md`, line 22, section "A sample of 640 sites."
   - Evidence held: `find repo -name "first-views.tsv"` returns nothing. The data file does not exist.
   - What it really shows: the aggregate tables in first-views.md itself (counts of 531 direct and 109 gallery sites by composition type, median type sizes). The underlying per-site data is absent.

10. **craft.md: "Clip art is the sum of the misses: one fill a shape, an even outline, no shadow, centred and small. Fix three of the four and it stops."**
    - Claim path: `repo/skills/taste-skill/references/craft.md`, line 23, end of "Drawn objects" section.
    - Evidence held: no test, no measurement, no path. This is asserted as fact.
    - What it really shows: UNKNOWN. No evidence is offered for the "fix three of four" threshold.

11. **system.md type scale numbers (headline 84px, section heading 56px, body 17px at 1440).**
    - Claim path: `repo/skills/taste-skill/references/system.md`, line 46, section "Type."
    - Evidence held: the numbers are stated as defaults. first-views.md holds median measurements from 640 sites (heading candidate median 50px direct, 68px gallery; paragraph 18px direct, 16px gallery). These medians roughly support the scale but do not prove it.
    - What it really shows: the numbers are consistent with the first-views.md medians but are presented as rules, not as measured recommendations.

12. **studio.md: "Measured on sixteen pages that hold a visitor from the first screen to the last" and "6 to 10 scenes over 14 to 24 screens."**
    - Claim path: `repo/skills/taste-skill/references/studio.md`, opening paragraph.
    - Evidence held: the measurements are stated in the file itself (scene roles, word counts, picture-led screen percentages). No underlying data file, no per-site breakdown.
    - What it really shows: the file presents its own measurements as reference data. No external verification is possible from the repo.

### Evidence the repo does hold (genuine)

- `repo/tests/field/pilot.md`: 34 independent builds across 11 briefs. Honest reporting includes "A strong prompt without the skill produced the preferred first lamp page" (line 3) and "None of these observations predicts a success rate" (line 3). This is real before/after evidence, and it includes results against the skill.
- `repo/tests/field/compare.md`: a detailed blind comparison methodology with shuffle, anonymisation, reference sets and absolute calls. This is a method, not a result.
- `repo/tests/field/hero.md`: a fixture-based before/after table (gap before/after, small text before/after across 9 viewport sizes). Real measured evidence that a specific change (keeping heading and explanation together) reduced gaps from 19 to 0 at 1440px.
- `repo/tests/field/headings.md`: a 325-public-page heading study with line-count and size tables.
- `repo/tests/field/first-views.md`: a 640-site measurement study with methodology, sample sizes and stated limitations.

---

## What I did not read

- All files under `repo/skills/taste-skill/assets/` (CSS, JS, JSON data files). These are large data and asset files. The task said to skip them.
- All files under `repo/skills/taste-skill/scripts/` (another worker covers scripts).
- Most files under `repo/tests/*.mjs` (test scripts). I read the header of `tests/craft.mjs` only.
- All files under `repo/examples/` (example builds and their READMEs).
- All files under `repo/tools/` (pack.mjs, lineup-screens.mjs, lineup.mjs).
- `repo/README.de.md`, `repo/README.fr.md`, `repo/README.ko.md`, `repo/README.zh-CN.md` (non-English READMEs, assumed parallel to README.md).
- `repo/CONTRIBUTING.md`, `repo/SECURITY.md`, `repo/LICENSE`, `repo/install.sh`.
- Most subskill SKILL.md files in full. I read the full text of `subskills/type/SKILL.md` and `subskills/workspace/SKILL.md`, and the first 20 lines of `brand-mark`, `character`, `data-picture`, `illustrate`, `image-direction`, `index`, `mascot`, `objects`, `operations`, `photographic`, `print`, `signal`, `space`.
- These reference files in full: `architecture.md`, `backgrounds.md`, `cards.md`, `compose.md`, `copy-voice.md`, `copy.md`, `diagrams.md`, `drawing.md`, `effects-creative.md`, `effects-objects.md`, `effects-usage.md`, `expressive.md`, `frameworks.md`, `grounds.md`, `icons.md`, `interactions.md`, `kit.md`, `layout-v4.md`, `library.md`, `mockups.md`, `moments.md`, `motion.md`, `perf.md`, `photos.md`, `picture-idea.md`, `scene.md`, `scenes.md`, `sections-library.md`, `sections.md`, `story.md`, `three.md`, `tools.md`.
- These tests/field files: `arrival.md`, `continuity.md`, `gestures.md`, `ink.md`, `paired.md`, `portrait.md`, `sequence.md`, `sign.md`, `subjects.md`, `transfer.md`, `words.md`, `workspaces.md`, `action-placement.md`.
- The full README.md middle section (lines 200-592 cover extensive tool documentation for style.mjs, look.mjs, layout.mjs, aperture.mjs, paint.mjs, gradient.mjs, sign.mjs, cast.mjs, poster.mjs, story.mjs, mascot.mjs, direct.mjs, ink.mjs, rates.mjs, button.mjs). I read the beginning (lines 1-200) and end (lines 592-708).

---

## The one change I would make first

**Add the scale contrast ratio to the `default-font` sign in `mode/references/generic-design-signs.md`.**

The test result says the mode "did not fix the flat hierarchy" on the weak screen. The sk-code arm changed the headline from 16px to 20px and won. The mode's sign list already names the problem ("One size and weight for every task... Use a type scale") but gives no number. "Use a type scale" is not actionable. "Make the largest text at least four times the smallest" is.

This is the smallest change that directly targets cause (a). It costs two lines. It gives the agent a concrete, visible target (enlarge the headline) instead of invisible substitutes (centring, file moves). Every other candidate depends on this one working: if the agent will not make a visible size change when told the exact ratio, no amount of additional guidance will help.
