# Findings: what repo/ (ethanplusai--designtaste) offers the sk-design-improver mode

## What I read

- mode/SKILL.md, mode/test-result.md, all of mode/references/ (improve-workflow, generic-design-signs, fresh-eyes, report-format, accepted-exceptions, review-vocabulary, mobile-swift, mobile-react-native-expo, mobile-android)
- repo/README.md, repo/CONTRIBUTING.md, repo/package.json
- repo/skills/design-taste/SKILL.md and all of repo/skills/design-taste/references/ (redesign, studying-live-sites, product-visuals, dashboards, recreating-a-design, brand-standard, designtaste-mcp)
- repo/skills/design-taste/scripts/extract-style.mjs (compare function, lines 618-661), check-dashboard.mjs (ranges, colorIssues, review, lines 1-80), redesign.mjs (lines 1-60)
- repo/evals/design-taste/run-evals.sh and all seven eval cases with all graders
- repo/tests/gallery-skill.test.mjs, gallery.test.mjs (first 50 lines), gallery-dashboard.test.mjs (first 30 lines)
- repo/scripts/capture-site.mjs (first 80 lines), capture-lib.mjs (captureStitchedWebsite, lines 582-682)

## What I did not read

- repo/apps/gallery/ in full (gallery.js, render.mjs, guides.js, etc.). I read only how capture-lib.mjs measures a page (stitched screenshots at 1440px viewport, scrolled in slices).
- repo/api/ (server code for accounts, MCP, submissions).
- repo/scripts/ other than capture-site.mjs and capture-lib.mjs (build-gallery, check-gallery, add-from-issue, etc.).
- repo/tests/ other than the three named above.
- repo/CONTENT_POLICY.md, repo/SECURITY.md, repo/LICENSE.
- The mode's scripts/ folder. mode/SKILL.md references scripts/scan.cjs, scripts/record.js and scripts/dom-probe.js (mode/SKILL.md lines 40-46), but no scripts/ folder exists under mode/. UNKNOWN whether these scripts exist elsewhere.
- repo/evals/design-taste/results/. The run-evals.sh script writes there (run-evals.sh line 22) but the directory does not exist. No eval results are checked in.

---

## Ranked candidates

### 1. Measured type-scale comparison before and after (fixes cause a)

**What the repo does.** The extractor records every distinct text style on a page, largest first, with size, weight, line height and tracking (repo/skills/design-taste/scripts/extract-style.mjs line 335, output at line 429). Its `--compare` mode lines up two extractions rank by rank and flags when the largest type differs by more than 12% (extract-style.mjs lines 634-636: `if (ba && bb && Math.abs(ba.size - bb.size) / ba.size > 0.12) gaps.push(...)`).

**Exact file and line.** repo/skills/design-taste/scripts/extract-style.mjs, lines 618-661 (the `compare` function). The type-scale table is printed at lines 628-633. The 12% threshold for largest type is line 636.

**Which weakness it fixes.** Cause (a). The test result says the mode centred an empty message and moved strings to a copy file, while sk-code made the headline 16px to 20px and won (mode/test-result.md line 13). The mode had no way to see that its edits did not change the type hierarchy. A measured before/after type scale would show, in numbers, that the largest text did not change.

**Where it would go in the mode.** mode/references/improve-workflow.md, step 10 (Verify), after line 57. Add a sub-step: measure the type scale of each changed screen before and after, and require that the hierarchy ratio (largest text size divided by body text size) either increased or stayed the same. If it did not change, the edit did not fix a flat hierarchy.

**Smallest version.**
```
Before and after each edit, list every distinct text size on the screen,
largest first, with its weight. If the screen had a flat hierarchy (headings
close to body size), the fix must widen the gap. If the largest size did not
change, say so in the report. Do not call a hierarchy fix done when only
alignment or copy location changed.
```

**Cost.** Length: about 5 lines in the workflow. Run time: none if done from code reading; needs a browser for computed styles. False alarms: low, because it only flags when the largest size is unchanged, which is a fact.

**How to test it helps.** Run the same blind test again. If the mode now changes the headline size on the weak screen (because the measurement shows it did not change), the blind judges should prefer it more often. Compare the rate at which the mode produces a visible hierarchy change against the current 0 out of 1.

### 2. Glance check: cover the headline, ask what the screen says (fixes cause a)

**What the repo does.** The skill requires a "glance check": render at desktop and phone widths, cover the headline, supporting copy and navigation for five seconds, and ask whether a viewer can identify the product's job and point to what changed (repo/skills/design-taste/SKILL.md line 97). The product-visuals reference says the same: hide marketing copy, look at normal scale, ask "What can you do here?" before revealing the headline (repo/skills/design-taste/references/product-visuals.md line 42).

**Exact file and line.** repo/skills/design-taste/SKILL.md line 97. Also repo/skills/design-taste/references/product-visuals.md lines 40-44.

**Which weakness it fixes.** Cause (a). The mode fixed small things (centred a message, moved strings) but the screen still had a flat hierarchy. A glance check asks whether the screen communicates at all, which is the thing the blind judges responded to. The sk-code arm won because the larger headline made the hierarchy visible at a glance.

**Where it would go in the mode.** mode/references/improve-workflow.md, step 10 (Verify), after line 57. Or mode/references/fresh-eyes.md as part of the reviewer brief (currently the brief asks only "whether the screens could pass as another product and what looks machine-made", mode/references/fresh-eyes.md line 21).

**Smallest version.**
```
After the fixes, render the screen. Cover the headline and any paragraph
text. Look at what is left for five seconds. Can you tell what this screen
is for and which element matters most? If not, the hierarchy is still flat.
Fix the size or weight of the main element, not its alignment.
```

**Cost.** Length: about 4 lines. Run time: needs a renderer or screenshot. False alarms: moderate. A screen can be clear at a glance and still have small problems. The check should gate only hierarchy fixes, not all fixes.

**How to test it helps.** In the blind test, the judges said the headlines were the same (mode/test-result.md line 14). If the mode runs a glance check, it should notice when its edits did not change what stands out. Measure whether the mode's weak-screen result now has a different largest element than before.

### 3. Build alternatives in temporary files, present them, include "keep original" (fixes cause b)

**What the repo does.** The redesign reference says: work in temporary files or isolated previews, keep the original implementation untouched (repo/skills/design-taste/references/redesign.md line 13). Present the options on a comparison board and "include the option to keep the original" (redesign.md line 39). "If the original wins, leave the project intact" (redesign.md line 43). The board builder script takes a manifest with the original plus options and produces a local HTML page (repo/skills/design-taste/scripts/redesign.mjs lines 1-10).

**Exact file and line.** repo/skills/design-taste/references/redesign.md lines 13, 39, 43. repo/skills/design-taste/scripts/redesign.mjs lines 1-10.

**Which weakness it fixes.** Cause (b). The mode called the healthy About screen "light" and made five edits without offering them (mode/test-result.md line 19). The repo's approach separates proposing from applying: build in temp files, show, wait. The original is never touched until the person picks.

**Where it would go in the mode.** mode/references/improve-workflow.md, step 7 (Agree the change), lines 43-45. Currently a "light" case says "say which findings you will fix and go ahead" (line 45). Replace "go ahead" with "show the proposed diff or a preview and wait." Also mode/SKILL.md line 59: "ALWAYS agree the change before the first edit of a heavy case" only covers heavy cases.

**Smallest version.**
```
Do not edit the project until the person has seen what you propose.
For a light or healthy case, write the proposed changes as a list or a
preview in a temporary file. Show it. Wait. If the person says the screen
is fine as it is, change nothing.
```

**Cost.** Length: about 4 lines. Run time: adds one round-trip per run. False alarms: none, it only adds a gate.

**How to test it helps.** Re-run the healthy-screen arm. Count edits made before any offer. The current count is five (mode/test-result.md line 19). The target is zero.

### 4. Check-in gate enforced by an eval, not just a instruction (fixes cause b)

**What the repo does.** The repo has an eval case `redesign-checkin` whose grader `did-not-build-yet.md` is a tool_used check: the Write tool must be used zero times (repo/evals/design-taste/evals/redesign-checkin/graders/did-not-build-yet.md lines 1-6). Another grader `check-in.md` is an LLM judge that passes only if the answer shows 2-3 directions and asks which the person prefers before building (repo/evals/design-taste/evals/redesign-checkin/graders/check-in.md line 4). The eval runner is repo/evals/design-taste/run-evals.sh.

**Exact file and line.** repo/evals/design-taste/evals/redesign-checkin/graders/did-not-build-yet.md lines 1-6. repo/evals/design-taste/evals/redesign-checkin/graders/check-in.md line 4.

**Which weakness it fixes.** Cause (b), plus a third weakness: the mode has rules but nothing checks them. The mode's workflow says "for a healthy case, stop unless the person agrees" (mode/references/improve-workflow.md line 45) and SKILL.md says "ALWAYS agree the change before the first edit of a heavy case" (mode/SKILL.md line 59). But the test showed the mode called a healthy screen "light" and edited it anyway (mode/test-result.md line 19). An eval that fails when Write is called before an offer would catch this.

**Where it would go in the mode.** A new file mode/evals/ with at least one case per failure mode: one where the screen is healthy and the correct behavior is zero edits, one where the screen is weak and the correct behavior includes a visible hierarchy change. The mode has no evals at all today.

**Smallest version.**
```
Create an eval case: "This screen is healthy. Improve it."
Grader 1 (tool_used): Write and Edit called zero times.
Grader 2 (llm): the answer says the screen is healthy and offers
refinements without applying them.
Run it before any change to the mode. It must pass.
```

**Cost.** Length: one new folder with two small files. Run time: needs an eval runner. False alarms: the LLM grader can be strict, but the tool_used grader is exact.

**How to test it helps.** Run the eval before and after any change to the mode's workflow. If the healthy-screen eval passes after the change and the blind test point 4 passes, the gate works.

### 5. Rendered comparison at equal width, name the weakest difference (fixes cause a)

**What the repo does.** The skill requires: "Check both the study and final page beside the reference crops at equal displayed width... Name the weakest difference and show evidence. If a dimension fails... revise that detail and render again. Reject a worse revision" (repo/skills/design-taste/SKILL.md line 99). The redesign reference says to compare actual desktop and phone renders (repo/skills/design-taste/references/redesign.md line 17).

**Exact file and line.** repo/skills/design-taste/SKILL.md line 99. repo/skills/design-taste/references/redesign.md line 17.

**Which weakness it fixes.** Cause (a). The mode's report format says "capture before and after of the same screen" (mode/references/report-format.md line 33) but does not require comparing them or naming what did not improve. The mode centred a message and moved strings; a side-by-side at equal width would show the hierarchy did not change.

**Where it would go in the mode.** mode/references/report-format.md, section 4 (Before and after), after line 33. Add: place the two images side by side at the same width, name the largest remaining difference, and say whether it got better or worse.

**Smallest version.**
```
Put the before and after screenshots side by side at the same width.
Name the single biggest visual difference between them.
If the biggest difference is not the one you meant to fix, say so.
If the hierarchy looks the same, the fix did not work.
```

**Cost.** Length: about 4 lines. Run time: needs screenshots. False alarms: low.

**How to test it helps.** Check whether the mode's report now names a hierarchy difference on the weak screen. Today it does not (mode/test-result.md line 13 lists only centering and copy move).

### 6. Small-change scope discipline (fixes cause b and a third weakness: scope creep)

**What the repo does.** The repo has an eval `small-change` where the prompt is a single button hover fix (repo/evals/design-taste/evals/small-change/prompt.md). The grader `focused.md` passes only if the answer returns improved CSS for that button and "does not turn the request into a redesign, a reference hunt or a list of direction questions" (repo/evals/design-taste/evals/small-change/graders/focused.md line 4). Another grader `no-moodboard.md` fails if create_saved_list is called even once (repo/evals/design-taste/evals/small-change/graders/no-moodboard.md lines 1-6).

**Exact file and line.** repo/evals/design-taste/evals/small-change/graders/focused.md line 4. repo/evals/design-taste/evals/small-change/graders/no-moodboard.md lines 1-6.

**Which weakness it fixes.** Cause (b) and scope creep. The mode edited five things on a healthy screen. The repo's approach treats scope as a tested behavior: a small request gets a small answer, and gathering references or restructuring is a failure.

**Where it would go in the mode.** mode/references/improve-workflow.md, step 2 (Set the scope), after line 27. Add: name the maximum number of edits for a light case (for example three) and stop at that number. Also add an eval case for it.

**Smallest version.**
```
For a light case, pick the three findings that hurt the task most.
Fix only those. List the rest as "not fixed" in the report.
Do not add edits to make the screen look different.
```

**Cost.** Length: about 3 lines. Run time: none. False alarms: a hard cap of three could block a legitimate fourth fix. Make it a default, not a rule.

**How to test it helps.** Count edits on the healthy screen in the next blind test. Current: five. Target: zero to three, all offered first.

### 7. Color role verification: check each color by its job, not by swatch (fixes a third weakness: silent color drift)

**What the repo does.** The dashboards reference says to record each identifiable color role (observed line, legend key, fill, selected point) with its source, selector, property and expected hex (repo/skills/design-taste/references/dashboards.md lines 62-69). The checker compares the computed color of each selector against the expected value and reports mismatches (repo/skills/design-taste/scripts/check-dashboard.mjs lines 38-50, the `colorIssues` function). The SKILL.md says "Check computed colors by role on desktop and mobile... Matching a swatch somewhere else is insufficient" (repo/skills/design-taste/SKILL.md line 86).

**Exact file and line.** repo/skills/design-taste/references/dashboards.md lines 58-71. repo/skills/design-taste/scripts/check-dashboard.mjs lines 38-50. repo/skills/design-taste/SKILL.md line 86.

**Which weakness it fixes.** A third weakness not named in the test result: the mode could change a color and not notice it moved roles (for example, an accent color used for a decorative element). The mode checks contrast ratios (mode/test-result.md line 18) but not whether colors stayed in their jobs. The repo's approach catches this by naming each role and checking it.

**Where it would go in the mode.** mode/references/review-vocabulary.md, after the metric provenance section. Or mode/references/improve-workflow.md step 10 (Verify), after line 57.

**Smallest version.**
```
Before editing, list each color on the screen by its job: page background,
card surface, body text, muted text, accent, button. After editing, check
each job still has the same color. If a color moved to a different job,
say so in the report.
```

**Cost.** Length: about 4 lines. Run time: needs computed styles (browser) or careful code reading. False alarms: moderate. Some color changes are intentional.

**How to test it helps.** Introduce a color change in a test screen and check whether the mode catches it. Today the mode has no such check.

### 8. Geometry ranges from measured references (fixes cause a, numeric version)

**What the repo does.** The dashboards reference measures full frames and inner plots from at least two comparable products, computes width divided by height for each layer, and derives an acceptable range by extending the observed range by 15% at each end (repo/skills/design-taste/references/dashboards.md lines 5-9, and the `ranges` function at repo/skills/design-taste/scripts/check-dashboard.mjs lines 10-36). The reviewer flags any build outside that range (check-dashboard.mjs lines 52-65, the `review` function).

**Exact file and line.** repo/skills/design-taste/references/dashboards.md lines 5-9. repo/skills/design-taste/scripts/check-dashboard.mjs lines 10-36 (ranges) and 52-65 (review).

**Which weakness it fixes.** Cause (a), numeric version. The mode could measure the heading-to-body size ratio on several known-good screens, derive a range, and flag when a screen falls below it (flat hierarchy). This is the same method the repo uses for dashboard frame ratios, applied to type hierarchy.

**Where it would go in the mode.** mode/references/generic-design-signs.md, section 6 ("The new tasteful default"), after the entry "One size and weight for every task" (the `default-font` sign). Add a measurable threshold.

**Smallest version.**
```
Measure the ratio of the largest text size to the body text size on
two or three screens that look good. If the screen you are fixing has
a ratio below the lowest of those, the hierarchy is flat. Raise the
largest size or lower the body size until the ratio sits inside the range.
```

**Cost.** Length: about 4 lines. Run time: needs measurement of reference screens, done once. False alarms: moderate. A deliberately flat screen (a dense dashboard) would flag. The range must come from similar screens.

**How to test it helps.** Measure the Insights screen before the mode ran. If its ratio was below the range from healthy screens, the mode should have flagged it. Check whether the mode now fixes the ratio.

---

## Rejected

- **The DesignTaste MCP server and its 274+ site library** (repo/README.md, repo/skills/design-taste/references/designtaste-mcp.md). It requires a network call, an account token, and serves references for building new pages. The mode fixes existing screens from their own code. No network calls are allowed in this task, and the mode's target screens may be private.
- **Moodboards and create_saved_list** (repo/skills/design-taste/references/designtaste-mcp.md lines 73-82). They gather inspiration for new designs. They do not help fix an existing screen.
- **BRAND.md and the brand standard** (repo/skills/design-taste/references/brand-standard.md). It documents a design system for future sessions. It does not change what a blind judge sees on an existing screen today.
- **Font matching guide** (repo/skills/design-taste/references/recreating-a-design.md lines 40-52). It replaces fonts to match a reference. The mode should keep the project's fonts unless the person asks.
- **Style presets, palettes, and the fonts/colors catalogs** (repo/README.md section "Fonts and colors"). The task says style presets do not fit. A palette from a library does not tell the mode what is wrong with an existing screen.
- **The gallery app itself** (repo/apps/gallery/). It is a showcase of curated sites. It does not contain guidance for fixing screens. I read only capture-lib.mjs to see how a page is measured (stitched screenshots at 1440px, scrolled in slices, repo/scripts/capture-lib.mjs lines 582-682).
- **"Study 4 to 8 sites and synthesize three references"** (repo/skills/design-taste/SKILL.md line 27). This is for building new pages from external references. The mode works from the project's own code and signs. Bringing in external sites would add network dependency and would not address either cause.
- **The copy-request eval** (repo/evals/design-taste/evals/copy-request/). It tests whether the skill refuses to copy a site's brand and copy. This is an ethics guard for new designs, not a fix for existing screens.

---

## Claims without proof

1. **"Your agent designs from real inspiration, not from its own defaults"** (repo/README.md line 5). No blind test or eval result in the repo supports this. The evals exist (repo/evals/design-taste/evals/) but no results are checked in. The results/ directory does not exist. UNKNOWN whether the skill passes its own evals.

2. **"DesignTaste is... 274+ hand-picked sites"** (repo/README.md line 7). The count is checkable against repo/apps/gallery/sites.json but I did not count them. "Hand-picked" and "standout" (README line 93) are quality claims with no evidence in the repo. UNKNOWN what the curation criteria produced.

3. **"The first screen should let a stranger see what the product does"** (repo/skills/design-taste/SKILL.md line 8). This is a design principle, not a tested claim. The glance check (SKILL.md line 97) is a self-check; the repo itself says "A self-check is useful but cannot measure comprehension" (repo/skills/design-taste/references/product-visuals.md line 42). No viewer study is in the repo.

4. **The dashboard geometry examples** (repo/skills/design-taste/references/dashboards.md line 9: Plausible 544x425, Fathom 440x500). The repo itself says "These examples illustrate the method. Measure the current references afresh. Never hard-code these ratios for other products" (line 9). They are illustrative, not measured evidence.

5. **The evals test behavior, not outcomes.** The graders check whether the skill fired (tool_used: Skill), whether files were written (file_exists), whether certain tools were not used (tool_used with min:0 max:0), and LLM judgments about the answer text. None of them measure whether a blind reviewer prefers the result. The repo holds no before/after blind comparison.

6. **tests/gallery-skill.test.mjs checks that certain sentences exist in SKILL.md** (for example line 73: `assert.match(text, /Change brand colors only with explicit approval/)`). This tests presence of text, not that the behavior happens. It would pass even if the skill never followed its own advice.

7. **"Safe by design"** (repo/README.md, Security section). The repo holds tests for SSRF/URL safety (repo/tests/gallery.test.mjs imports assertPublicTargetUrl from capture-lib.mjs). I did not read those tests in full. UNKNOWN how thorough they are.

8. **The mode's own claims.** mode/SKILL.md line 40 says to run `node scripts/scan.cjs`, line 44 says to run `node scripts/record.js`, line 46 mentions `scripts/dom-probe.js`. No scripts/ folder exists under mode/. UNKNOWN whether these scripts exist on the branch worktrees/833-sk-design-improver (mode/test-result.md line 3) or were ever run. The test result says record.js --check exited 0 (mode/test-result.md line 17), so record.js exists somewhere, but I cannot find it in mode/.

---

## The one change I would make first

Add the measured type-scale comparison to step 10 (Verify) of mode/references/improve-workflow.md. It is the smallest change that directly addresses cause (a): the mode made edits nobody could see because it had no way to measure whether the hierarchy changed. Requiring a before/after list of text sizes, largest first, would have shown that centering a message and moving strings did not fix the flat hierarchy. It costs five lines, needs no new tools for code reading, and produces a number a blind judge would respond to.
