---
title: Improve Workflow
description: The twelve steps of an improve run, from reading context to writing the report.
trigger_phrases:
  - "improve workflow steps"
  - "how to run an improve pass"
  - "design improver process"
importance_tier: important
contextType: implementation
version: 1.0.3.0
---

# Improve Workflow

Read this before the first edit. It holds the twelve steps of an improve run, in order.

## 1. Read the context and the accepted exceptions

Read the project config and any design decisions it records. Read the accepted exceptions in the project's `.unslop-anything/config.json`: `ignoreRules` and `ignorePaths`. How a project records them is in [accepted-exceptions.md](accepted-exceptions.md). Do not re-flag what they accept. If the file is missing, work out what you can from the code and note that in the report.

## 2. Set the scope

Use the screens the person named. If the person names none, use the first-run path and the main screen for someone who comes back. Name the one or two tasks people come to do there. Do not sweep the whole product unasked.

## 3. Form your own view

Look at a picture of the screen before any edit, drawn now or saved in the project. Name the one element that should lead the screen. When nothing leads or the wrong thing leads, that is the first finding. Without a picture, say so in the report and make no claim about how the screen looks.

Walk each top task as three people before you run the detector: a first-time user, a returning user in a hurry and a user with the largest text who uses a screen reader. Note what slows each of them, so the sign list does not become the review.

## 4. Scan

Run `node scripts/scan.cjs <paths> [--platform web|mobile|universal]`. Pass `--platform web` for plain web files, because without a package.json the detector also applies phone-only rules. Pass `--platform mobile` or `--platform universal` when the project ships to more than one target. The rule `welcome-back` can misread a class name such as `.band-hi`. A scan hit is a lead, not a finding. Read the code around every hit before you report it.

## 5. Diagnose

Check the signs in [generic-design-signs.md](generic-design-signs.md). Verify numbers, live indicators, keyboard use and zoom with [review-vocabulary.md](review-vocabulary.md). For a mobile screen, read the guide of its stack: [mobile-react-native-expo.md](mobile-react-native-expo.md), [mobile-swift.md](mobile-swift.md) or [mobile-android.md](mobile-android.md). Put anything that blocks or slows a task before anything that is only visual. List the leader finding first among the visual findings.

## 6. Call it heavy, light or healthy

- **Heavy.** Generic signs across color, type, icons, copy and layout, or a core task that is blocked. Plan the full treatment.
- **Light.** A mostly designed screen with a few signs left. Offer the fixes and edit only what the person accepts. Keep the palette, type and layout.
- **Healthy.** Say so plainly. Offer small refinements and apply them only if the person agrees. Never change a good screen to make it different.

Plan the visual work in this order: type size and weight, then spacing and grouping, then color, then motion. A blocked or slowed task still comes before anything visual.

## 7. Agree the change

List every planned edit as one row of a table with Before, After and Why. Write the cells in words about what a person sees or can do. Leave out an edit that changes nothing a person can see or use, such as moving strings to another file. Accessibility fixes count as something a person can use.

For a heavy case, write a short direction from what the product does and who uses it. Show it with the diagnosis and wait for the answer before the first edit.

For a light or healthy case, the rows of the table are the offers. Edit only what the person accepts. Only an answer to the listed offers or a request that names the exact edit accepts one.

A request to improve the screen is not an acceptance and neither is a yes given in advance for a redesign nor general instructions to a worker, such as a gate that is already resolved, write access or "do not stop to confirm".

**Exit for a light or healthy case.** Under `:auto` or when nobody can answer, skip steps 8 to 11 and go to step 12. Change and create no file in the project. The report with the offers is the finished result, so this is neither a stop nor a question.

## 8. Record the wiring

When there is an agreed or accepted edit, run `node scripts/record.js <paths>` on the files in scope before the first edit. It saves every link, field and handler.

## 9. Fix shared tokens first

Fix tokens and shared components before single screens, then screens in the order of the findings. Limit the diff to the agreed screens and the shared code those screens need.

Pick the one change that helps the screen most and make it first, still through shared tokens where they exist. A step between type sizes needs a ratio of about 1.25 to be seen. A ratio of 1.125 to 1.2 is enough in a dense app screen.

## 10. Verify

Rebuild and re-check the changed screens. Run the detector again on the changed files. Run `node scripts/record.js --check`: exit code 2 means something went missing. Restore it or ask first. Never drop a control silently. Run the page probe `scripts/dom-probe.js` when a browser is available. Without one, the report says "not checked" for what it would have measured.

Put before and after next to each other at the same size and enlarge the changed regions. When the biggest visible difference is not the one you meant, make one more pass and no more. Without pictures, this goes under Not checked.

## 11. Fresh eyes

Start one reviewer as [fresh-eyes.md](fresh-eyes.md) describes, and act on what it finds.

## 12. Report

Write the report as [report-format.md](report-format.md) describes. Say plainly what you could not check.
