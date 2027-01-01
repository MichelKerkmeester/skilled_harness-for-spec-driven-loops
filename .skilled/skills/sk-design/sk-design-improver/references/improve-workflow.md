---
title: Improve Workflow
description: The twelve steps of an improve run, from reading context to writing the report.
trigger_phrases:
  - "improve workflow steps"
  - "how to run an improve pass"
  - "design improver process"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# Improve Workflow

Read this before the first edit. It holds the twelve steps of an improve run, in order.

## 1. Read the context and the accepted exceptions

Read the project config and any design decisions it records. Read the accepted exceptions in the project's `.unslop-anything/config.json`: `ignoreRules` and `ignorePaths`. How a project records them is in [accepted-exceptions.md](accepted-exceptions.md). Do not re-flag what they accept. If the file is missing, work out what you can from the code and note that in the report.

## 2. Set the scope

Use the screens the person named. If the person names none, use the first-run path and the main screen for someone who comes back. Name the one or two tasks people come to do there. Do not sweep the whole product unasked.

## 3. Form your own view

Walk each top task as three people before you run the detector: a first-time user, a returning user in a hurry and a user with the largest text who uses a screen reader. Note what slows each of them, so the sign list does not become the review.

## 4. Scan

Run `node scripts/scan.cjs <paths> [--platform web|mobile|universal]`. Pass `--platform web` for plain web files, because without a package.json the detector also applies phone-only rules. Pass `--platform mobile` or `--platform universal` when the project ships to more than one target. The rule `welcome-back` can misread a class name such as `.band-hi`. A scan hit is a lead, not a finding. Read the code around every hit before you report it.

## 5. Diagnose

Check the signs in [generic-design-signs.md](generic-design-signs.md). Verify numbers, live indicators, keyboard use and zoom with [review-vocabulary.md](review-vocabulary.md). For a mobile screen, read the guide of its stack: [mobile-react-native-expo.md](mobile-react-native-expo.md), [mobile-swift.md](mobile-swift.md) or [mobile-android.md](mobile-android.md). Put anything that blocks or slows a task before anything that is only visual.

## 6. Call it heavy, light or healthy

- **Heavy.** Generic signs across color, type, icons, copy and layout, or a core task that is blocked. Plan the full treatment.
- **Light.** A mostly designed screen with a few signs left. Fix only the findings and keep the palette, type and layout.
- **Healthy.** Say so plainly. Offer small refinements and apply them only if the person agrees. Never change a good screen to make it different.

## 7. Agree the change

For a heavy case, write a short direction from what the product does and who uses it. Show it with the diagnosis and wait for the answer before the first edit. For a light case, say which findings you will fix and go ahead. For a healthy case, stop unless the person agrees.

## 8. Record the wiring

Before the first edit, run `node scripts/record.js <paths>` on the files in scope. It saves every link, field and handler.

## 9. Fix shared tokens first

Fix tokens and shared components before single screens, then screens in the order of the findings. Limit the diff to the agreed screens and the shared code those screens need.

## 10. Verify

Rebuild and re-check the changed screens. Run the detector again on the changed files. Run `node scripts/record.js --check`: exit code 2 means something went missing. Restore it or ask first. Never drop a control silently. Run the page probe `scripts/dom-probe.js` when a browser is available. Without one, the report says "not checked" for what it would have measured.

## 11. Fresh eyes

Start one reviewer as [fresh-eyes.md](fresh-eyes.md) describes, and act on what it finds.

## 12. Report

Write the report as [report-format.md](report-format.md) describes. Say plainly what you could not check.
