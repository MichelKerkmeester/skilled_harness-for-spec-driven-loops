---
name: sk-design-improver
description: "Finds and fixes weak or generic design in existing web, React Native, Expo, Swift and Android screens, with a detector scan."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob, Task]
version: 1.0.0.0
---

# Design Improver

This mode diagnoses and fixes weak design in screens that already exist. It covers web screens and mobile screens in React Native, Expo, Swift and native Android. It runs a detector over the code, checks every hit by eye, agrees the change with the person, fixes shared tokens first and reports what changed and what was not checked.

Keyword triggers: `improve this screen`, `make it look less generic`, `design audit`, `unslop`, `polish the UI`, `audit the design`, `looks AI generated`.

---

## 1. WHEN TO USE

Use this skill when a person wants an existing web or mobile screen to look less generic or to work better. Use it for a design review of screens, for a fix pass after a review and for a detector scan of a folder.

---

## 2. WHEN NOT TO USE

Do not use this skill to decide a single value, to review code for findings only or to build a new component. Those belong to `sk-code`. Charts, diagrams and boards belong to their own `sk-design` modes, and the scan refuses their folders. Flutter, Ionic and other stacks get no guide here.

---

## 3. SMART ROUTING

Route here when the request names an existing screen and its look or design. Route away to `sk-code` for a code review or a single decision. Route away to the chart, diagram or board modes for those artifacts.

[`ROUTER.md`](./ROUTER.md) maps a deeper question to its one file. Load only that file.

---

## 4. HOW IT WORKS

The workflow has twelve steps and lives in [references/improve-workflow.md](references/improve-workflow.md). In short: read the project context and its accepted exceptions, set the scope, form your own view, scan, diagnose, call the case heavy, light or healthy, offer or agree the change, record the wiring, fix shared tokens first, verify, get a fresh look and report.

Run the detector through `node scripts/scan.cjs <paths> [--platform web|mobile|universal]`. A scan hit is a lead, not a finding. Read the code around each hit before you report it.

The `scripts/` paths start at the folder of this mode, and the scripts run from the root of the project. The wiring record lands in `.unslop-anything/wiring.json` of the project. Pass `--file <path>` to both `record.js` calls to keep it somewhere else, and do not commit it.

Before the first edit, `node scripts/record.js <paths>` saves every link, field and handler of the files in scope. After the last edit, `node scripts/record.js --check` lists what went missing. Exit code 2 means something went missing.

The page probe, `scripts/dom-probe.js`, needs a browser. Without one the report says "not checked" for what it would have measured.

One fresh-eyes reviewer looks at the result when a sub-agent can start. Its brief and its weight are in [references/fresh-eyes.md](references/fresh-eyes.md).

---

## 5. RULES

- ALWAYS run the detector through `scripts/scan.cjs`. Never review from the sign list alone.
- ALWAYS treat a scan hit as a lead. Verify it in context before it becomes a finding.
- ALWAYS read the accepted exceptions in the project's `.unslop-anything/config.json` (`ignoreRules` and `ignorePaths`). Do not re-flag what they accept.
- ALWAYS record the wiring with `node scripts/record.js <paths>` before the first edit and run `node scripts/record.js --check` after the last one. Restore what exit code 2 names or ask first. Never drop a control silently.
- ALWAYS fix shared tokens and shared components before single screens.
- ALWAYS agree the change before the first edit of a heavy case. A light or healthy case gets offers, not edits. Edit only what the person accepts. A yes given in advance for a redesign covers only a heavy case. Say when a screen is healthy and do not change it to make it different. General worker instructions accept nothing. Under `:auto` a light or healthy case ends with the report and no changed file.
- ALWAYS look at a picture of the screen before the first edit and name the one element that should lead it. Without a picture, say so in the report and make no claim about how the screen looks.
- ALWAYS make the biggest visible change first. Work in the order type size and weight, then spacing and grouping, then color, then motion.
- ALWAYS list each planned edit as one row of a table with Before, After and Why, in words about what a person sees or can do.
- NEVER invent or polish data, metrics, quotes or claims. Label a number as sample data on the screen only when you know it is one. When you cannot tell, leave it as it is and ask about it in the report.
- NEVER claim a pass for a check you did not run. Record what you could not verify in the report under Not checked.
- NEVER give scores. The report format has none.
- NEVER change the sign list in one place only. `references/generic-design-signs.md` is identical to the same file in `sk-code-frontend`. A test keeps both equal.
- ESCALATE when a fix would move a frequently used control, change the navigation or alter the visual identity. Ask first.

---

## 6. REFERENCES

- [references/improve-workflow.md](references/improve-workflow.md) - the twelve steps from context to report.
- [references/report-format.md](references/report-format.md) - severity, evidence and the shape of the report.
- [references/fresh-eyes.md](references/fresh-eyes.md) - the one reviewer and its brief.
- [references/accepted-exceptions.md](references/accepted-exceptions.md) - how a project accepts a style the scan reports.
- [references/generic-design-signs.md](references/generic-design-signs.md) - the sign list, kept equal to the copy in `sk-code-frontend`.
- [references/review-vocabulary.md](references/review-vocabulary.md) - how to check numbers, live indicators, keyboard use and zoom.
- [references/mobile-react-native-expo.md](references/mobile-react-native-expo.md) - the React Native and Expo guide.
- [references/mobile-swift.md](references/mobile-swift.md) - the Swift guide. For a Mac app in Swift it has its own macOS section.
- [references/mobile-android.md](references/mobile-android.md) - the native Android guide.
