---
title: "sk-design-improver"
description: "Finds and fixes weak and generic design in existing web and mobile screens: a detector, a page probe, a wiring record and one fresh-eyes review."
trigger_phrases:
  - "design improver mode"
  - "what does sk-design-improver do"
  - "improve this screen"
  - "make it look less generic"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# sk-design-improver

> Diagnose and fix weak design in screens that already exist, on web and on mobile.

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | An existing web or mobile screen that looks generic or AI-made |
| **Invoke with** | A plain-language request routed from the `sk-design` hub |
| **Works on** | Web screens and mobile screens in React Native, Expo, Swift and native Android |
| **Produces** | Agreed fixes, before and after captures and a report with no scores |

### What It Does

The mode reads the project context and its accepted exceptions, sets the scope and forms its own view of the screens before any tool runs. It runs the detector through `scripts/scan.cjs` and checks every hit in context, because a hit is a lead and not a finding. It calls the case heavy, light or healthy and agrees the change before the first edit.

Before editing, `scripts/record.js` saves the wiring of the files in scope: every link, field and handler. Fixes start at shared tokens and shared components and move to single screens. After the last edit, `node scripts/record.js --check` names anything that went missing. One fresh-eyes reviewer looks at the result when a sub-agent can start.

### What Stays Out of This Mode

Deciding a single value, a findings-only code review and building a new component belong to `sk-code`. Charts, diagrams and boards belong to their own `sk-design` modes. Flutter, Ionic and other stacks get no guide.

## 2. QUICK START

```bash
# Scan code for generic-design signs
node scripts/scan.cjs <paths> [--platform web|mobile|universal]

# Save the wiring of the files in scope before an edit
node scripts/record.js <paths>

# List what went missing after the edits. Exit code 2 means something went missing
node scripts/record.js --check
```

The full workflow is in [references/improve-workflow.md](references/improve-workflow.md). The report shape is in [references/report-format.md](references/report-format.md).

## 3. HOW IT WORKS

`scripts/scan.cjs` runs the detector in `scripts/detect.js` over the paths you name. `scripts/dom-probe.js` probes a running page in a browser for what code cannot show. Without a browser the report says "not checked" for those measures. `scripts/record.js` saves the wiring before an edit and checks it after.

The sign list lives in [references/generic-design-signs.md](references/generic-design-signs.md). The same list lives in `sk-code-frontend` as `references/generic-design-signs.md`. A test keeps both files equal. Accepted exceptions live in the project's `.unslop-anything/config.json` as `ignoreRules` and `ignorePaths`.

## 4. CREDITS

This mode adapts ideas from two skills. The scripts `scripts/detect.js`, `scripts/record.js` and `scripts/dom-probe.js` come from unslop-anything version 4.1.0 at commit cb36b17. Only issue numbers in comments were removed. Their license is in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The guides are written in our own words.

- **unslop-anything** by Erkam Yaman (MIT): the detector and its scan command, the diagnose and agree workflow, the wiring record and the fresh-eyes review.
- **apple-design-skill** by Peilin Wu (MIT): the review lenses and an improvement mode that plans tokens before layout.

## 5. RELATED DOCUMENTS

| Document | Purpose |
|---|---|
| [`SKILL.md`](./SKILL.md) | The mode contract an AI reads |
| [`ROUTER.md`](./ROUTER.md) | The mode-local router |
| [`references/improve-workflow.md`](references/improve-workflow.md) | The steps from context to report |
| [`references/report-format.md`](references/report-format.md) | Severity, evidence and report shape |
| [`references/fresh-eyes.md`](references/fresh-eyes.md) | The one reviewer and its brief |
| [`references/accepted-exceptions.md`](references/accepted-exceptions.md) | How a project accepts a style the scan reports |
| [`references/generic-design-signs.md`](references/generic-design-signs.md) | The sign list |
| [`references/review-vocabulary.md`](references/review-vocabulary.md) | Numbers, live indicators, keyboard use and zoom |
| [`references/mobile-react-native-expo.md`](references/mobile-react-native-expo.md) | React Native and Expo |
| [`references/mobile-swift.md`](references/mobile-swift.md) | Swift |
| [`references/mobile-android.md`](references/mobile-android.md) | Native Android |
