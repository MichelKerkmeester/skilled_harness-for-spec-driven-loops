# Findings: what repo/ (madebymustafa--design-taste) offers the design improver

## What I read

All files in `mode/` (SKILL.md, test-result.md, and all 9 files in `mode/references/`).
All files in `repo/`: README.md, LICENSE, SECURITY.md, docs/CONTRIBUTING.md, docs/INSTALL.md,
gallery/README.md, scripts/capture-screenshots.mjs, scripts/install.sh, scripts/validate.sh,
and all 24 files in `repo/skills/*/SKILL.md`.

## What I did not read

- `repo/examples/` — this directory does not exist in this checkout. The README references
  `examples/before.html` and `examples/after.html` (repo/README.md lines 25, 43-52) but no
  HTML files exist anywhere in repo/. UNKNOWN whether they exist upstream.
- `repo/gallery/*.png` — no PNG files exist. gallery/README.md lines 20-29 reference
  before/after PNGs for all 10 packs. None are present.
- `repo/media/` — no media directory. README.md lines 13-15 reference a GIF and MP4. Absent.
- `mode/ROUTER.md` — referenced at mode/SKILL.md line 32 but not present in mode/.
- `mode/scripts/scan.cjs`, `mode/scripts/record.js`, `mode/scripts/dom-probe.js` — referenced
  throughout mode/SKILL.md and mode/references/improve-workflow.md but not present in mode/.
- The contract at `../001-research-merge-unslop-anything-and/research/research.md` section 8,
  referenced at mode/test-result.md line 4. Not in scope (outside mode/ and repo/).

## The problem, restated from mode/test-result.md

- Cause (a): on the weak screen (Insights), the mode centred one empty message and moved
  strings to a copy file. Neither is visible in a screenshot. It did not fix the flat type
  hierarchy. The sk-code arm enlarged the story card headline from 16px semibold to 20px
  medium and won the blind comparison (test-result.md line 13, lines 14-16).
- Cause (b): on the healthy screen (About), the mode called the case "light" instead of
  "healthy" and made five edits without offering them first (test-result.md line 19).
- Point 1 (blind preference) FAIL. Point 4 (healthy screen untouched) FAIL.
  Points 2 and 3 PASS (test-result.md lines 16-19).

---

## Ranked candidates (at most 8, by expected effect on a blind before/after comparison)

### 1. Name the ONE change before fixing anything

- **What the repo does:** taste-design-review requires the audit to end with a verdict that
  names one single most-important change. "The verdict names ONE change — if you can't name
  one, the audit didn't find the real issue" (repo/skills/taste-design-review/SKILL.md line 86).
  The report template asks "What single change would improve the page most?" (line 83).
- **Exact file and line:** repo/skills/taste-design-review/SKILL.md lines 83 and 86.
- **Which weakness it fixes:** Cause (a). The mode made two invisible edits (centred a message,
  moved strings) and skipped the flat hierarchy. The winning arm made one visible change
  (headline 16px to 20px). Naming one change forces the mode to pick the highest-impact fix.
  It also helps cause (b): on a healthy screen the one change may be "none".
- **Where it would go in the mode:** mode/references/improve-workflow.md, step 6 (Call it
  heavy, light or healthy), as a required output of that step. Also referenced in step 7
  (Agree the change).
- **Smallest version (paste-ready):**
  Before you fix anything, name the ONE change that would improve this screen most.
  If you cannot name one, call the screen healthy and stop.
  Fix that one change first. List every other finding as optional.
- **Cost:** About 3 lines added to the workflow. No run time. False alarms: low. A screen
  with several real problems still gets them listed; only the fix order changes.
- **How to test:** Run the mode on the same Insights screen. Check whether the report names
  "enlarge the story card headline" as the one change. Then run the blind comparison again.

### 2. Capture a screenshot before the first edit

- **What the repo does:** taste-design-review makes screenshot capture step 1 of the audit:
  "Capture: full-page screenshots of every viewport... Review what is, not what you think
  is" (repo/skills/taste-design-review/SKILL.md line 22). Its checklist fails the audit if
  "No screenshots were taken/reviewed (never audit from code alone)" (line 90).
- **Exact file and line:** repo/skills/taste-design-review/SKILL.md lines 22 and 90.
- **Which weakness it fixes:** Cause (a). The mode read code and made edits it could not see.
  Its own report format admits "Code reading alone cannot back a claim about how the screen
  looks" (mode/references/report-format.md line 28) but nothing requires looking at the screen
  before editing. A screenshot would have shown the flat hierarchy.
- **Where it would go in the mode:** mode/references/improve-workflow.md, step 3 (Form your
  own view). Add screenshot capture before the three-person walkthrough.
- **Smallest version (paste-ready):**
  Before any edit, capture a screenshot of each screen in scope and look at it.
  Name the one element your eye lands on first.
  If you cannot capture a screenshot, say so in the report and make no visual claims.
- **Cost:** Needs a browser, simulator, or the app's own screenshot test. On the Swift test
  app this means running ScreenshotReferenceRenderTests, which the test setup already does
  (test-result.md line 12). False alarms: low. The main cost is run time and tooling.
- **How to test:** Run the mode on Insights with screenshot capture required. Check whether
  the diagnosis now mentions hierarchy or headline size, which the code-only run missed.

### 3. Check hierarchy first: one dominant element per screen

- **What the repo does:** taste-design-review lists "Hierarchy: one dominant element per
  viewport; does the eye land where the business wants it?" as the first visual check
  (repo/skills/taste-design-review/SKILL.md line 32). taste-typography states "One display
  size per section. If two headings on a page are equally large, neither is a heading"
  (repo/skills/taste-typography/SKILL.md line 39) and gives a concrete fail condition:
  "A heading below 20px with body beside it at 16px (no hierarchy)" (line 72).
- **Exact file and line:** repo/skills/taste-design-review/SKILL.md line 32;
  repo/skills/taste-typography/SKILL.md lines 39 and 72.
- **Which weakness it fixes:** Cause (a). The flat hierarchy was the main unfixed problem on
  Insights. The mode's sign list has "One size and weight for every task... A single size
  flattens the hierarchy" (mode/references/generic-design-signs.md line 107) but buries it in
  section 6 of 7, after friction, truth, platform fit, interaction, and the old generated
  look. Nothing tells the mode to check hierarchy before anything else visual.
- **Where it would go in the mode:** mode/references/improve-workflow.md, step 5 (Diagnose).
  Add a hierarchy check before the sign list walk. Or promote the existing sign at
  generic-design-signs.md line 107 to the top of the visual section.
- **Smallest version (paste-ready):**
  Check hierarchy before any other visual sign.
  Name the one element the eye should land on first.
  If no element is clearly larger, heavier, or higher in contrast than the rest,
  the hierarchy is flat. Fix that before any other visual finding.
- **Cost:** About 4 lines. No run time. False alarms: possible on screens with intentionally
  uniform lists (settings rows, table cells). Mitigate by scoping the check to headings and
  primary actions, not list rows.
- **How to test:** Run on Insights. Check whether "flat hierarchy" appears as a finding and
  whether the fix changes the headline size. Compare blind preference against the current
  mode output.

### 4. Never fix while reviewing

- **What the repo does:** taste-design-review states "Never fix while reviewing" as the first
  rule of its process (repo/skills/taste-design-review/SKILL.md line 20). Its checklist fails
  the audit if "Anything on the page was fixed before the full audit pass completed" (line 93).
- **Exact file and line:** repo/skills/taste-design-review/SKILL.md lines 20 and 93.
- **Which weakness it fixes:** Cause (b). The mode called About "light" and went ahead with
  five edits. Its workflow says "For a light case, say which findings you will fix and go
  ahead" (mode/references/improve-workflow.md line 45). This rule would force the mode to
  finish the full diagnosis, list every finding, and stop before any edit.
- **Where it would go in the mode:** mode/references/improve-workflow.md, step 7 (Agree the
  change). Replace "For a light case, say which findings you will fix and go ahead" with a
  requirement to list all findings and wait.
- **Smallest version (paste-ready):**
  Complete the full diagnosis before you fix anything.
  List every finding with its severity.
  Then offer the fixes and wait for the answer.
  Never edit while you are still finding things.
- **Cost:** Adds one turn (the offer). In a non-interactive run this means the mode stops
  after diagnosis, which is the intended behavior for cause (b). False alarms: none. The
  risk is that heavy cases also stop, but step 7 already requires agreement for heavy cases.
- **How to test:** Run on About. The mode should produce a findings list and zero edits.
  Point 4 of the contract (test-result.md line 8) should pass.

### 5. Cap findings at three per screen; polish findings are listed, not fixed

- **What the repo does:** taste-code-review states "Never exceed ~10 findings on a diff that
  deserves fewer" (repo/skills/taste-code-review/SKILL.md line 35). taste-design-review
  states "P3 items are listed but never fixed in the same session as P1s" (repo/skills/
  taste-design-review/SKILL.md line 86).
- **Exact file and line:** repo/skills/taste-code-review/SKILL.md line 35;
  repo/skills/taste-design-review/SKILL.md line 86.
- **Which weakness it fixes:** Cause (b). The mode made five edits on a healthy screen. A cap
  of three findings, with polish items listed but not fixed, would have reduced this to zero
  or one edit.
- **Where it would go in the mode:** mode/references/report-format.md, section 1 (Severity).
  Add a cap rule. Or mode/references/improve-workflow.md step 6.
- **Smallest version (paste-ready):**
  List at most three findings per screen.
  If you have more, the screen is heavy and needs a direction, not a list of small fixes.
  Polish findings are listed in the report but not fixed unless the person asks.
- **Cost:** About 3 lines. False alarms: a genuinely bad screen may have more than three real
  problems. Mitigate by allowing more findings when the case is called heavy.
- **How to test:** Run on About. Count the edits. Should be zero. Run on a genuinely heavy
  screen and confirm the cap does not hide real problems.

### 6. Use a named UI type scale with specific sizes

- **What the repo does:** taste-typography gives a fixed UI scale: "13 / 14 / 15 / 16 / 20 /
  24 — never below 12px, never above 24px inside UI surfaces" (repo/skills/taste-typography/
  SKILL.md line 36). It also gives a display scale for marketing (line 34).
- **Exact file and line:** repo/skills/taste-typography/SKILL.md lines 34 and 36.
- **Which weakness it fixes:** Cause (a). The winning change was a headline going from 16px
  to 20px. The mode's sign list says "Use a type scale" (mode/references/generic-design-signs.md
  line 107) but names no sizes. Concrete numbers give the mode something to check against and
  a specific target to fix toward.
- **Where it would go in the mode:** mode/references/generic-design-signs.md, section 6, as a
  sub-bullet under the existing "One size and weight for every task" sign (line 107). Or a new
  short reference file on type scales for app screens.
- **Smallest version (paste-ready):**
  For app screens, use this type scale: 13 / 14 / 15 / 16 / 20 / 24.
  A heading below 20px next to 16px body text has no hierarchy.
  Pick sizes from the scale, not by eye.
- **Cost:** About 3 lines. False alarms: medium. Platform conventions differ. iOS uses
  Dynamic Type text styles, not pixel sizes (mode/references/mobile-swift.md line 46). The
  scale should be labeled "web and React Native" only, or adapted per stack.
- **How to test:** Run on Insights (Swift). If the scale is web-only, confirm the mode skips
  it on Swift. Run on a web screen with a 16px heading and check whether the mode flags it.

### 7. Spend the quality budget on type first

- **What the repo does:** design-taste states "Most 'premium' verdicts come from type. Spend
  your quality budget here first" (repo/skills/design-taste/SKILL.md line 57) and devotes its
  section 2 to typography before color, layout, depth, and motion (lines 55-64). taste-design-review
  puts type checks before color and alignment in its taste pass (repo/skills/taste-design-review/
  SKILL.md lines 33-36).
- **Exact file and line:** repo/skills/design-taste/SKILL.md lines 55-57;
  repo/skills/taste-design-review/SKILL.md lines 33-36.
- **Which weakness it fixes:** Cause (a). The mode's sign list orders friction first, then
  truth, then platform fit, then interaction, then looks (mode/references/generic-design-signs.md
  line 15). Type is in section 6 of 7. The blind test was won on a type change. Putting type
  first in the visual checks would have surfaced the headline size.
- **Where it would go in the mode:** mode/references/improve-workflow.md, step 5 (Diagnose).
  Reorder the visual checks to type, then color, then layout, then everything else.
- **Smallest version (paste-ready):**
  Check type before color, layout, or decoration.
  Type carries most of the design quality on a screen.
  If the type hierarchy is flat, fix that before anything else visual.
- **Cost:** About 3 lines. No run time. False alarms: low. This is a reordering, not a new
  check. Note: the repo's claim that "most premium verdicts come from type" has no evidence
  in the repo (see Claims without proof, item 1). The reordering is justified by our own
  test result, not by the repo's claim.
- **How to test:** Run on Insights. Check whether type findings appear before color or spacing
  findings in the report. Compare blind preference.

### 8. Every finding needs a one-sentence fix, not just a location

- **What the repo does:** taste-code-review requires every finding to have "the problem in one
  sentence, the fix in one sentence. A review with no location or no fix is a complaint, not
  a review" (repo/skills/taste-code-review/SKILL.md line 31).
- **Exact file and line:** repo/skills/taste-code-review/SKILL.md line 31.
- **Which weakness it fixes:** Cause (a), indirectly. The mode's report format requires file
  and line (mode/references/report-format.md line 28) but does not require a proposed fix.
  The mode centred a message and moved strings; these are fixes in search of a problem.
  Requiring a one-sentence fix forces the mode to articulate what would visibly improve the
  screen.
- **Where it would go in the mode:** mode/references/report-format.md, section 2 (Evidence).
- **Smallest version (paste-ready):**
  Every finding names its file and line, the problem in one sentence, and the fix in one
  sentence. A finding with no fix is not a finding.
- **Cost:** About 2 lines. False alarms: low. Some findings (e.g., "this copy is generic")
  may not have an obvious fix; the mode can write "ask the owner" as the fix.
- **How to test:** Read the mode's next report. Check that every finding has a proposed fix.
  Check whether the fixes are visible changes or invisible ones.

---

## Rejected

Things that look tempting but do not fit an improver for existing screens.

1. **All 10 genre packs** (editorial-minimal, brutalist-industrial, quiet-luxury, dark-tech,
   playful-color, retro-print, japanese-minimal, neo-brutalism, corporate-trust,
   cinematic-motion). These are fixed style presets for building new pages. Each one
   prescribes exact hex values, font choices, and composition rules for a greenfield build
   (e.g., repo/skills/editorial-minimal/SKILL.md lines 17-31). They do not help diagnose or
   fix an existing screen. Applying one to an existing screen would change its visual
   identity, which the mode correctly escalates (mode/SKILL.md line 64).

2. **taste-landing-page** (repo/skills/taste-landing-page/SKILL.md). About landing page
   structure, conversion, pricing psychology, and the 8-second marketing read (line 17:
   "A landing page has one job: move the reader from curiosity to a decision"). The mode
   covers app screens and product UI, not marketing pages. The 8-second read asks about
   product, audience, and primary action "without scrolling" (line 23), which does not
   apply to a settings screen or an insights card.

3. **taste-brand-identity** (repo/skills/taste-brand-identity/SKILL.md). About creating
   logos, wordmarks, lockups, favicons, and og-images (lines 47-52). This is asset creation
   for new brands, not fixing existing screens.

4. **taste-gsap** (repo/skills/taste-gsap/SKILL.md). GSAP implementation craft: timeline
   architecture, pin and scrub hygiene, SplitText (lines 22-55). Too specific to one
   animation library. The mode's sign list already covers motion defects at the pattern
   level (mode/references/generic-design-signs.md lines 67-70).

5. **taste-web-performance** (repo/skills/taste-web-performance/SKILL.md). Core Web Vitals
   budgets, font loading, image optimization (lines 22-53). Performance is not visible in a
   blind before/after screenshot comparison. A faster page looks the same in a still.

6. **taste-design-system** three-tier token architecture (repo/skills/taste-design-system/
   SKILL.md lines 18-24). About building token systems for new projects. The mode already
   fixes shared tokens first (mode/references/improve-workflow.md step 9, line 51). The
   repo's primitive/semantic/component tier model is for building systems, not for fixing
   one screen.

7. **taste-code-craft** (repo/skills/taste-code-craft/SKILL.md). Semantic HTML, CSS
   specificity, zero inline styles (lines 20-58). Mostly code quality, not visual design.
   The mode's detector already covers clickable-div, img-no-alt, and similar code-level
   signs. The CSS architecture rules (no !important, max nesting depth 2) do not produce
   visible screen improvements.

8. **The 60-30-10 color rule** (repo/skills/taste-color/SKILL.md lines 18-26). Palette
   architecture for new designs. The mode already checks color signs (mode/references/
   generic-design-signs.md lines 84-96, 112). The 60-30-10 ratio is a building rule, not a
   diagnostic for an existing screen.

9. **OKLCH color ramps** (repo/skills/taste-color/SKILL.md lines 28-33). About building
   perceptually even color ramps from scratch. Not applicable to fixing an existing screen
   that already has colors.

10. **Motion duration and easing tokens** (repo/skills/taste-motion/SKILL.md lines 18-35).
    Specific timing values (100-150ms, 200-300ms, etc.) and easing curves. The mode already
    covers motion signs at the pattern level. Specific millisecond values are building
    guidance, not diagnostic guidance.

11. **The pre-flight checklist from design-taste** (repo/skills/design-taste/SKILL.md lines
    96-110). This is a self-review checklist for pages the agent just built ("Read your own
    output as a stranger would"). It asks "could this have been made by typing 'landing
    page' into the same agent?" (line 100), which assumes the agent authored the page. The
    mode fixes screens it did not build.

12. **Nielsen's 10 heuristics as a checklist** (repo/skills/taste-design-review/SKILL.md
    lines 38-49). Tempting because they are well-known. But the mode's sign list already
    covers most of them at a more specific level (visibility of system status maps to the
    mode's "false affordance" and "pressed state" signs; error prevention maps to
    "destructive actions"; consistency maps to "two buttons that do the same job"). Adding
    Nielsen on top would duplicate without adding diagnostic power.

---

## Claims without proof

Every claim of quality or effect in repo/ for which the repo holds no evidence, and what
evidence it does hold.

### Claims with no evidence in the repo

1. **"Most 'premium' verdicts come from type"** (repo/skills/design-taste/SKILL.md line 57).
   No eval, no user study, no before/after that isolates type as the cause. The repo holds
   no evidence for this.

2. **"Taste isn't in the training data"** (repo/README.md line 7). A claim about model
   capabilities. No experiment, no citation.

3. **"Every AI coding agent defaults to the same look: indigo-purple gradients, a centered
   hero, three feature cards, Inter, slate-900, rounded-2xl"** (repo/README.md line 5). No
   study of multiple agents. No data.

4. **"First-person labels lift clicks on consumer pages"** (repo/skills/taste-landing-page/
   SKILL.md line 57; also repo/skills/taste-ux-copy/SKILL.md line 45). A conversion claim.
   No A/B test, no data.

5. **"A solid, saturated accent performs better and looks better"** (repo/skills/
   design-taste/SKILL.md line 85). "Performs better" is a conversion claim. No data.

6. **"Small-ish bold text reads 'template'"** (repo/skills/design-taste/SKILL.md line 60).
   No user study. No evidence.

7. **"Asymmetry reads as designed"** (repo/skills/design-taste/SKILL.md line 74). No
   evidence.

8. **"Hairlines (1px rgba(ink, 0.1-0.2)) are the cheap way to look expensive"** (repo/
   skills/design-taste/SKILL.md line 78). No evidence.

9. **"AI-generated UI is inaccessible by default"** (repo/skills/taste-accessibility/
   SKILL.md line 16). No study of AI-generated UI accessibility. No data.

10. **"60fps guaranteed"** by animating only transform and opacity (repo/skills/taste-motion/
    SKILL.md line 39). Technically incorrect. Transform and opacity animations can still
    jank on low-end devices, during layout, or with too many concurrent animations. No
    benchmark data in the repo.

11. **"Untested skills get rejected"** (repo/docs/CONTRIBUTING.md line 46). The repo holds
    no test results for any skill. The validate.sh script (repo/scripts/validate.sh) only
    checks frontmatter format, name/folder match, description length, minimum line count,
    and presence of certain section headers. It does not test design quality or correctness
    of advice.

12. **"If the typography works, people will say the site 'feels premium' and not know why"**
    (repo/skills/taste-typography/SKILL.md line 79). No user research. No evidence.

13. **"One undeniably intentional page beats a polished template"** (repo/skills/
    design-taste/SKILL.md line 110). No evidence.

14. **"Dark ≠ premium automatically"** (repo/skills/design-taste/SKILL.md line 69). No
    evidence.

15. **"Three families = soup. One neutral sans = template"** (repo/skills/taste-typography/
    SKILL.md line 28). No evidence.


### Evidence the repo does hold, and what it really shows

1. **Gallery before/after pairs** (repo/gallery/README.md lines 3, 16-29). The README claims
   "Proof, not promises. Every pack in this repo has a before/after pair generated with a
   real agent" (line 3). The method: same prompt, with and without the skill, screenshot
   both (lines 7-12). What it really shows: the skills produce different outputs from the
   default. It does NOT show the outputs are better. There is no blind judgment, no
   preference test, no control for the fact that the "after" is always more stylized and
   more dramatic than the "before". The same default "before" is used for all 10 packs
   (line 16), so the comparison is "default vs. stylized", not "default vs. better".
   Furthermore, none of these PNG files exist in this checkout (see What I did not read).

2. **The capture-screenshots.mjs script** (repo/scripts/capture-screenshots.mjs). A
   deterministic screenshot pipeline using Playwright. It inlines fonts and CDN scripts,
   scrolls through the page to settle animations, and captures full-page screenshots. This
   is infrastructure for producing evidence, not evidence itself. It shows the repo authors
   care about reproducibility (gallery/README.md line 39: "Reproducibility is the trust
   layer").

3. **The validate.sh script** (repo/scripts/validate.sh). Checks that each skill file has
   valid frontmatter, a matching name, a description of at least 2 lines, at least 40 lines
   of body, and certain section headers. This is a format check, not a quality check. It
   would pass a skill file full of wrong advice.

4. **README.md lines 21-27**: "Open these side by side in a browser... Five seconds, no
   tutorial needed. That's the whole pitch." This is an invitation for the reader to judge,
   not a judgment result. No preference data is collected or reported.

5. **The examples/ directory** is referenced throughout (repo/README.md lines 25, 43-52;
   repo/gallery/README.md lines 20-29) but does not exist in this checkout. UNKNOWN whether
   the HTML demo files exist upstream. If they do, they would show what each skill produces,
   but still not whether it is better.

---

## The one change I would make first

**Name the ONE change before fixing anything** (candidate 1).

It is the smallest change (3 lines in one file). It directly addresses cause (a): the mode
made invisible edits because nothing forced it to pick the highest-impact fix. It directly
addresses cause (b): on a healthy screen, the one change is "none". And it matches what
won the blind test: the sk-code arm made one visible change (headline 16px to 20px) and won.
The mode made two invisible changes and lost.

The paste-ready version:

Before you fix anything, name the ONE change that would improve this screen most.
If you cannot name one, call the screen healthy and stop.
Fix that one change first. List every other finding as optional.

Goes in mode/references/improve-workflow.md, step 6 (Call it heavy, light or healthy).
