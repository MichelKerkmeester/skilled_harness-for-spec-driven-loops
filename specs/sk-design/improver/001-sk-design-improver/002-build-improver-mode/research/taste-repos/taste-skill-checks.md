# Findings: what repo/ (Leonxlnx--taste-skill) measures that mode/ lacks

## What I read

- mode/SKILL.md, mode/test-result.md, mode/references/improve-workflow.md, generic-design-signs.md, report-format.md, fresh-eyes.md, review-vocabulary.md, accepted-exceptions.md, and the first 60 lines of each mobile guide.
- repo/skills/taste-skill/scripts/: screen-checks.mjs (full), rule-checks.mjs (first 180 lines + check registry), craft-checks.mjs (full), finish-checks.mjs (first 80 lines), inspect.mjs (first 120 lines), gate.mjs (first 100 lines), copy-lint.mjs (first 80 lines), motion-lint.mjs (first 60 lines), study-checks.mjs (check registry + fortyPass), slip-checks.mjs (check registry), layout.mjs (full), page-rhythm.mjs (full), look.mjs (first 80 lines), type.mjs (first 50 lines), heading-copy.mjs (first 60 lines).
- repo/skills/taste-skill/references/gate.md (full).
- repo/skills/taste-skill/SKILL.md (full).
- repo/CHANGELOG.md (first 80 lines + grep for evidence claims).
- repo/README.md (first 100 lines).
- repo/tests/: craft.mjs (first 60 lines), inspect.mjs (first 60 lines), readable-size.mjs (full), rules-254.mjs (first 50 lines).
- repo/tools/: lineup.mjs (first 60 lines), lineup-screens.mjs (first 60 lines).
- repo/skills/taste-skill/scripts/lib/look-report.mjs (compareLayouts at line 396).

## What I did not read

- repo/skills/taste-skill/scripts/start.mjs (2705 lines, the largest script -- deals plans for new builds).
- repo/skills/taste-skill/scripts/photos.mjs (1598 lines), moments.mjs (1014 lines), direct.mjs (722 lines), library.mjs (688 lines), scene-deal.mjs (820 lines), and about 40 other scripts in scripts/ and scripts/lib/.
- repo/skills/taste-skill/references/ other than gate.md (about 50 files: craft.md, compose.md, system.md, motion.md, layouts.md, etc.).
- repo/skills/taste-skill/assets/ (the component library, exemplars, effects -- hundreds of files).
- repo/skills/taste-copywriting/ (a separate skill).
- Most of repo/tests/ (about 130 test files; I read 4).
- repo/examples/ (built example sites).
- repo/skills/taste-skill/scripts/lib/ other than look-report.mjs (about 100 lib files).
- consistency.mjs -- referenced everywhere but does NOT exist in the repo (see below).
- references/research.md -- cited at CHANGELOG.md:492 but does NOT exist in the repo.

---

## Ranked candidates (at most 8)

### 1. no-scale-contrast: measure the type hierarchy ratio on a rendered screen

- **What the repo does:** craft-checks.mjs measures, in a real browser at 1440, every text size inside a type-only hero or a type-led section. If the largest text is under 4x the smallest, it WARNs: "a caption, not a composition" (craft-checks.mjs, the type block at lines 174-186; the check is registered at line 12 of the header comment and described in gate.md:43). The fix text says: "make one thing large: the headline six times the smallest text or more, three sizes at most."
- **Exact file and line:** repo/skills/taste-skill/scripts/craft-checks.mjs, lines 174-186 (the `sizes` collection and the `k < SCALE` emit). The constant `SCALE = 4` is at line 28 (`export const CRAFT = { drawMin: 200, colours: 8, stroked: 20, opaque: 4, scale: 4 };`).
- **Which weakness it fixes:** Cause (a). The mode's weak-screen arm "centred one message, moved strings to another file" and never touched the flat hierarchy. The blind judges all said "the headlines were the same" (mode/test-result.md, line 16). A measured type-ratio check would have flagged the flat hierarchy as a finding before any edit.
- **Where it would go in the mode:** references/improve-workflow.md, step 5 (Diagnose). Add a measured type-hierarchy check to the detector scan or as a new script. The mode's scripts/ folder has scan.cjs, record.js, dom-probe.js -- this would be a fourth.
- **Smallest version (2-5 lines, pasteable):**
  ```
  In the rendered screen, collect the computed font-size of every visible text node.
  If the largest is under 4x the smallest, flag: "flat type hierarchy: largest text is
  Npx, only K.x times the smallest (Mpx). Make the main headline at least 4x the
  smallest text on the screen."
  ```
- **Cost:** About 30 lines of in-page JS. Runs in the same browser pass as the existing dom-probe.js. False alarms: a screen that is intentionally all-one-size (a plain settings list) would flag; the repo limits the check to "type-only hero or type-led section" to avoid this. The mode would need a similar scope limit.
- **How to test it helps:** Run it on the mode's weak screen (Insights) before and after. If the after still flags, the mode did not fix the hierarchy. Compare blind-judge preference on screens where the check fired vs. did not fire.

### 2. type-scale: no visible text reaches 3.5vw means no headline leads

- **What the repo does:** study-checks.mjs walks the page at 1440 and finds the largest visible text. If nothing reaches 3.5vw (about 50px at 1440), it WARNs: "no headline leads" (study-checks.mjs lines 768-774, registered at line 1165). It also WARNs when two or more composed scenes set headings over 7vw ("giant type in scene after scene reads loud, not clean").
- **Exact file and line:** repo/skills/taste-skill/scripts/study-checks.mjs, lines 768-774 (the `fortyFindings` function) and line 1165 (registry entry). The measurement is inside `fortyPass` at lines 197-230.
- **Which weakness it fixes:** Cause (a). Same as candidate 1 but at page level rather than section level. The sk-code arm won by making "the headline of the story card go from 16px semibold to 20px medium" (mode/test-result.md, line 14). A 3.5vw floor would have told the mode the headline was too small to lead.
- **Where it would go in the mode:** references/improve-workflow.md, step 5 (Diagnose), same script as candidate 1.
- **Smallest version:**
  ```
  Walk the rendered screen. Find the largest visible text. If it is under 3.5% of the
  viewport width, flag: "no headline leads: the largest text is Npx (Kvw). The main
  headline should reach at least 3.5vw."
  ```
- **Cost:** About 20 lines. Same browser pass. False alarms: a dense dashboard where no single headline should dominate. The repo scopes this to marketing-style pages; the mode would need to scope it to screens where a headline is expected.
- **How to test it helps:** Same as candidate 1. Check whether the flag fires on the weak screen and clears after a fix that a blind judge prefers.

### 3. The polish record: force a before/after round with a written Changed list

- **What the repo does:** inspect.mjs --round writes a fingerprinted round to .taste-skill/polish.md with an empty **Changed** list for the builder to fill in (inspect.mjs lines 47-77, the `readPolish` and `STALE` functions). The gate then FAILS polish-missing (no round), polish-once (one round, or no round before the last lists a change), and polish-stale (the page changed after the last round by more than 5% or 80 lines) (gate.md, "The polish step" section; gate.mjs lines 47-77 area). The gate will not pass until at least two rounds exist and the last one lists a change.
- **Exact file and line:** repo/skills/taste-skill/scripts/inspect.mjs, lines 47-77 (`POLISH_FILE`, `SNAP_FILE`, `STALE`, `readPolish`). The gate enforcement is described at repo/skills/taste-skill/references/gate.md, the section titled "The polish step" (line 97 of that file).
- **Which weakness it fixes:** Cause (b). The mode "edited five things without offering them first" on a healthy screen (mode/test-result.md, line 18). A mandatory written Changed list before any edit would force the offer. The mode's workflow step 7 says "agree the change" but has no enforcement mechanism -- the repo's gate blocks the build until the record exists.
- **Where it would go in the mode:** references/improve-workflow.md, step 7 (Agree the change) and step 8 (Record the wiring). The mode already has record.js for wiring; this adds a second record for intended visual changes.
- **Smallest version:**
  ```
  Before the first edit, write .unslop-anything/changes.md with one bullet per planned
  visible change: "<selector>: <what changes>". After the last edit, check that every
  bullet is either done or struck through with a reason. If the file is missing or a
  bullet is unaccounted for, the run is incomplete.
  ```
- **Cost:** About 40 lines for read/write/check. No browser needed. False alarms: none -- it only records intent, does not judge. The cost is friction: the mode must stop and write before editing.
- **How to test it helps:** Run the mode on a healthy screen. Count edits made without a prior written offer. With the record, that count should be zero. Compare against the current run where five edits happened with no offer (mode/test-result.md, line 18).

### 4. hero-busy: measure whether a headline sits on a calm or busy ground

- **What the repo does:** slip-checks.mjs measures the ground under a hero headline by hiding the words, screenshotting the ground, and computing the L* spread from 5th to 95th percentile plus the pixel-to-pixel change along rows. If the spread is 25 L* or more and the row change is 1.5 L* or more, it FAILs: "a poster-size headline over a photo with a blue van" (slip-checks.mjs lines 262, 411-419; registered at line 450; described in gate.md under "The finish that slipped in round 26").
- **Exact file and line:** repo/skills/taste-skill/scripts/slip-checks.mjs, lines 262-280 (the probe) and 411-419 (the findings function). Registry at line 450.
- **Which weakness it fixes:** Cause (a), a different facet. The mode made edits "nobody could see" -- this check measures whether text is actually readable against its background, which is a visible difference a blind judge would catch.
- **Where it would go in the mode:** scripts/dom-probe.js (the mode's existing browser probe). Add a ground-busy measurement under each heading.
- **Smallest version:**
  ```
  For each heading on the rendered screen: hide the heading's text, screenshot the
  ground behind it, compute the lightness spread (p95 minus p5 in L*). If the spread
  is over 25, flag: "heading sits on a busy ground: lightness varies by N L* behind
  the words. Put a scrim under the text or move it to a calmer area."
  ```
- **Cost:** About 60 lines including the screenshot and pixel reading. Needs the browser. False alarms: a headline intentionally over a textured photo with a scrim already in place -- the repo handles this by measuring "through" the scrim. The mode would need the same.
- **How to test it helps:** Run on screens where judges complained about readability. Check whether the flag correlates with judge complaints.

### 5. block-empty: measure how much of a coloured block its content fills

- **What the repo does:** screen-checks.mjs measures every section and large box on a coloured ground. It computes what share of the box is filled by the bounding box of its content (words line by line, fields, buttons, pictures). If under 43% is filled, it FAILs: "a coloured block only where its content fills it" (screen-checks.mjs lines 582, 842; the probe is formGroundProbe at lines 40-160; described in gate.md under "The finish of round 25").
- **Exact file and line:** repo/skills/taste-skill/scripts/screen-checks.mjs, line 582 (the emit in `formGroundFindings`) and line 842 (registry). The constant `emptyMax: 0.57` is at line 31.
- **Which weakness it fixes:** Cause (a). The mode "centred one message" -- an invisible edit. This check measures whether the screen has dead coloured space, which is plainly visible in a screenshot.
- **Where it would go in the mode:** scripts/dom-probe.js. Add a content-fill measurement per section.
- **Smallest version:**
  ```
  For each section with its own background colour: compute the bounding box of all
  visible content inside it. If content fills under 43% of the section's area, flag:
  "section is N% empty: a coloured block with dead space around a few lines. Fill it
  or put it on the page ground."
  ```
- **Cost:** About 50 lines. Same browser pass. False alarms: a hero section intentionally mostly empty (a quiet moment). The repo scopes this to sections "after the hero" and boxes 40% wide and 60% tall.
- **How to test it helps:** Run on the weak screen. If it flags dead space the mode missed, and fixing it changes blind-judge preference, it helps.

### 6. twin-action: detect two controls that do one thing on one screen

- **What the repo does:** screen-checks.mjs walks the page half a screen at a step. At each resting step it collects every visible button or button-like link. Two with the same address or the same words on one screen are a pair; it WARNs (screen-checks.mjs lines 347-379, the `twinWalk` and `twinFindings` functions; registered at line 845; described in gate.md).
- **Exact file and line:** repo/skills/taste-skill/scripts/screen-checks.mjs, lines 347-385. Registry at line 845.
- **Which weakness it fixes:** Another named weakness -- the mode's sign list already has "Two buttons that do the same job" (generic-design-signs.md, section 6, last bullet) but only as a code-reading sign. This measures it on the rendered screen, which catches cases where CSS or JS creates the duplicate at runtime.
- **Where it would go in the mode:** scripts/dom-probe.js. Add a duplicate-action walk.
- **Smallest version:**
  ```
  Walk the rendered screen. At each scroll position, collect visible buttons and
  button-like links. If two share the same href or the same label text, flag:
  "two controls do one thing on this screen: '<label>' appears at <sel1> and <sel2>."
  ```
- **Cost:** About 40 lines. Same browser pass. False alarms: a repeated "Learn more" link in different sections is legitimate. The repo scopes to "one resting screen" -- both must be visible at the same scroll position.
- **How to test it helps:** Run on screens with known duplicate CTAs. Check whether the flag matches what a human reviewer would catch.

### 7. wordless-screen: detect scroll positions with no readable text

- **What the repo does:** study-checks.mjs walks the page half a screen at a step. If two steps in a row show no line of text of 16px or more (under the nav, at 30% opacity or more, not under a picture), it FAILs (study-checks.mjs lines 989-1056, the `wordlessWalk` and `wordlessFindings` functions; registered at line 1170; described in gate.md).
- **Exact file and line:** repo/skills/taste-skill/scripts/study-checks.mjs, lines 989-1076. Registry at line 1170.
- **Which weakness it fixes:** Cause (a). A screen section with no readable text is a visible difference. The mode's weak-screen arm moved strings to another file -- if that left a scroll position wordless, this would catch it.
- **Where it would go in the mode:** scripts/dom-probe.js. Add a wordless-step walk.
- **Smallest version:**
  ```
  Walk the rendered screen half a screen at a step. At each step, check for any
  visible text line of 16px or more. If two consecutive steps have none, flag:
  "scroll position N has no readable text: a screen of pictures with no words."
  ```
- **Cost:** About 40 lines. Same browser pass. False alarms: a full-bleed photo section between two text sections is intentional. The repo requires two consecutive wordless steps to reduce false alarms.
- **How to test it helps:** Run on screens with image-heavy sections. Check whether the flag matches judge complaints about "empty" or "dead" screens.

### 8. compareLayouts: detect when an edit did not change the visible layout

- **What the repo does:** look-report.mjs compares the layout "shape" (heading box, media box, action box, rhythm) of a page across two reports. If two or more features match at the same width, it flags the layouts as similar (look-report.mjs line 396, the `compareLayouts` function). The tool lineup.mjs uses this to compare reports across jobs (tools/lineup.mjs lines 1-60).
- **Exact file and line:** repo/skills/taste-skill/scripts/lib/look-report.mjs, line 396 (`export function compareLayouts`). Used by repo/tools/lineup.mjs.
- **Which weakness it fixes:** Cause (a) directly. The mode "made edits nobody could see." This check would compare the before and after layout shapes and flag when they are too similar -- proof that the edit was invisible.
- **Where it would go in the mode:** references/improve-workflow.md, step 10 (Verify). After the fix, capture the layout shape and compare with the before shape. If too similar, the report must say the edit may not be visible.
- **Smallest version:**
  ```
  Before editing, record each section's heading box, media box and action box
  (position and size as percentages of the screen). After editing, record again.
  If heading, media and action boxes all moved by under 7%, flag: "the layout did
  not visibly change: heading, media and action are in the same places as before."
  ```
- **Cost:** About 50 lines. Needs two browser passes (before and after). False alarms: a colour-only change that is genuinely visible but does not move boxes. The repo's threshold is 7% movement on at least two of three features.
- **How to test it helps:** Run on the mode's weak-screen result. The mode centred one message and moved strings -- did the layout shape change? If compareLayouts says "too similar" and the blind judges agreed nothing changed, the check has predictive value.

---

## Rejected

- **layout.mjs** (repo/skills/taste-skill/scripts/layout.mjs): Fits text onto a photograph at eight positions. This is for building new hero sections, not for improving an existing screen. The mode already has platform guides for existing screens.
- **page-rhythm.mjs** (repo/skills/taste-skill/scripts/page-rhythm.mjs): Deals section orders for new pages from a seed. Pure new-build guidance. Does not help an existing screen.
- **type.mjs wordmark/treatments** (repo/skills/taste-skill/scripts/type.mjs): Draws custom wordmarks and type treatments. Brand-level work for new builds. The mode's task is fixing weak hierarchy on existing screens, not creating brand assets.
- **style.mjs, direct.mjs, library.mjs**: Deal design directions and component libraries for new builds. The task explicitly excludes "guidance for building new pages, style presets, galleries, assets and brand looks."
- **photos.mjs, picture-idea.mjs, scene-deal.mjs, moments.mjs**: Photo fetching, grading and scene composition for new builds. Not applicable to improving an existing screen's hierarchy.
- **mascot.mjs, cast.mjs, sign.mjs, poster.mjs**: Draw mascots, lettering, signs and posters. Asset creation, not screen improvement.
- **motion-lint.mjs as a whole** (repo/skills/taste-skill/scripts/motion-lint.mjs): Static analysis of CSS/JS motion patterns. The mode's sign list already covers motion signs (entrance-everywhere, transition-all, etc.) at generic-design-signs.md section 4. The repo's motion-lint is more detailed but the mode's existing coverage is adequate for the blind-test problem.
- **copy-lint.mjs as a whole** (repo/skills/taste-skill/scripts/copy-lint.mjs): 1296 lines of copy analysis. The mode's sign list already covers copy signs (buzzword-copy, welcome-back, oops-error, etc.) at generic-design-signs.md section 7. The repo's copy-lint is more thorough but does not address the blind-test failure causes.
- **The gate system as a whole** (gate.mjs, 1778 lines): A build-armed Stop-hook gate that blocks agent stops until checks pass. This is infrastructure for new builds. The mode is a one-shot improvement pass, not a build process. However, candidate 3 (the polish record) extracts one useful mechanism from it.
- **ask-outcome.mjs** (27435 bytes): Maps each call-to-action to its expected outcome and checks the control can deliver. Useful for new builds where CTAs are being designed. For an existing screen, the mode's review-vocabulary.md already covers button-label checks.
- **perf.mjs** (43242 bytes): Performance measurement. Not a design-hierarchy concern.
- **security-static.mjs** (36860 bytes): Static security scanning. Out of scope.
- **The `composed licence`** (gate.md lines 20-22, lib/composed.mjs): Exempts certain sections from composition checks. This is a waiver mechanism for the gate's own false positives on kit-built scenes. The mode has accepted-exceptions.md for the same purpose.

---

## Claims without proof

### Claims the repo makes without evidence in the repo

1. **CHANGELOG.md:492**: "Five rounds of blind comparisons on six briefs... Final round, three briefs: v2 7.7, no skill 7.8, other skill 7.2, with v2 ranked first on two of three." The full record is cited as "skills/taste-skill/references/research.md §11" -- **that file does not exist in the repo**. The claim itself shows v2 LOSING to no skill (7.7 vs 7.8). This is the same pattern as the mode's test result (mode/test-result.md: the mode lost its blind test).

2. **CHANGELOG.md:421**: "Tested in four blind rounds of eight, six, five and three builds judged from screenshots against the reference screens; the warnings at the top of the chapter come from what the judges marked down." No data files, no judge outputs, no scores in the repo.

3. **CHANGELOG.md:238**: "What a 30-site test round of 2.5.2 (Haiku, Sonnet and Opus, low to xhigh, each beside a build without the skill) showed, fixed: empty screens, a gate that crashed on its own notes, photos that folded to nothing..." No test data in the repo.

4. **CHANGELOG.md:305**: "What a 44-site test of 2.5.0 showed, fixed: builds now iterate until the checker is clean, every page moves a little..." No test data in the repo.

5. **CHANGELOG.md:433**: "Captured on 18 October 2026 at 1440 and 390, with what moved and the CSS that loaded measured in the page, and read by a panel of one model reader per site (91 usable). Learning only: nothing a site owns is reproduced." The 91 readings are not in the repo.

6. **gate.md throughout**: Many checks cite calibration data -- "calibrated on the round 25 pages" (screen-checks.mjs:29-30), "calibrated on the round 10 pages and the kit (research/dec06/out/fix-17.md)" (finish-checks.mjs:32), "r25 Osteria f12-13", "r24 Tracewell's rust close 84%", etc. None of these round documents or research files exist in the repo. The thresholds (43% fill, 4x type ratio, 3.5vw, 25 L* spread, etc.) are presented as calibrated but the calibration data is not shipped.

7. **gate.md:43**: "no-scale-contrast (a type-only hero or a statement whose largest text is under four times its smallest)" -- the 4x threshold has no cited source for why 4x is the right number.

8. **SKILL.md** (repo/skills/taste-skill/SKILL.md): "At least eight distinct sections including the opening unless asked for less" -- no evidence for why eight.

### Evidence the repo does hold

1. **tests/craft.mjs**: Tests that the crude checks "catch at least 70% of the crude halves of the drawn pairs" and "each fires on its crude section of a fixture and not on its finished one" (tests/craft.mjs, header comment lines 1-16). CHANGELOG.md:161 states the result: "On the pairs they catch 17 of 22 crude halves and no finished one." This is a real test with a real pass threshold. What it shows: the checks can distinguish crude from finished drawings in the repo's own fixture gallery. What it does not show: that fixing those drawings improves blind-judge preference.

2. **tests/readable-size.mjs**: End-to-end test that readable-size WARNs on a 14px paragraph, 10px caption and 11px table text, and does not flag the footer (tests/readable-size.mjs, lines 30-45). What it shows: the check fires on the intended targets. What it does not show: that fixing small text improves blind-judge preference.

3. **tests/inspect.mjs**: Tests the polish record mechanism -- polish-missing, polish-once, polish-stale all FAIL and clear correctly (tests/inspect.mjs, header comment lines 1-14). What it shows: the record-keeping mechanism works as designed. What it does not show: that requiring a written change list improves edit quality.

4. **tests/rules-254.mjs**: Unit tests for finish-check boundaries (lopsidedNav, excessActionCopies, finishWarnings) and integration tests with the real starter shell (tests/rules-254.mjs, lines 1-50). What it shows: the check boundaries are exact. What it does not show: that the boundaries correspond to human perception.

5. **tests/big-webgl.mjs:42-51**: Tests that no-scale-contrast WARNs on "a quiet hero with no picture" and passes when "a quiet headline over a full photograph." What it shows: the check distinguishes picture heroes from type-only heroes. What it does not show: that the 4x ratio corresponds to what judges prefer.

6. **CHANGELOG.md:317**: "All 11 hero demos, the starter and two new pages... report no FAIL at those widths; before, 30 of 31 kit pages had one." Backed by tests/kit-clean.mjs. What it shows: the kit's own pages pass the kit's own checker. This is circular -- the checker was tuned until the kit passed.

### The missing file

**consistency.mjs does not exist in the repo.** It is referenced at:
- gate.mjs:32 ("consistency.mjs --quick --widths 1440,390 --json")
- gate.mjs:1130 (the gate runs it as a subprocess)
- screen-checks.mjs:3 ("consistency.mjs registers the block below in its MODULES list")
- rule-checks.mjs:3 (same)
- finish-checks.mjs:3 (same)
- craft-checks.mjs:21, 265 (same)
- tests/readable-size.mjs:33 (runs it)
- tests/inspect.mjs:38 (writes a stand-in for it)

The gate depends on this file to run the browser checks. Without it, the gate cannot function as described. The tests write stand-ins (tests/inspect.mjs:38 writes a one-line mock). This means the browser-measured checks (screen-checks, rule-checks, finish-checks, craft-checks, study-checks, slip-checks) have no runner in the shipped repo. Their measurement functions exist and are exported, but nothing calls them in production.

---

## The one change I would make first

**Add the no-scale-contrast check (candidate 1) to the mode's detector.**

Reason: Cause (a) is the mode's primary failure. The blind judges all said "the headlines were the same" (mode/test-result.md, line 16) because the mode never touched type size. The sk-code arm won by making one headline larger (16px to 20px). A measured type-ratio check -- "is the largest text at least 4x the smallest on this screen?" -- would have flagged the flat hierarchy as a finding before any edit, and would have told the mode that centering a message and moving strings does not fix the problem. It is the smallest, cheapest, most directly relevant check: about 30 lines of in-page JavaScript, runs in the mode's existing dom-probe.js browser pass, and produces a finding the mode's existing report format can carry.

The repo's own blind test (CHANGELOG.md:492) lost to no-skill for the same reason the mode lost: the checks measure craftsmanship (drawings, shadows, stroke weights) but the thing judges see first is whether one thing on the screen is clearly more important than everything else. The 4x type-ratio check measures exactly that.
