# Iteration 4: Tooling — adopt or build smaller

## Focus

Question 4: should the detector (detect.js, 57 rules), the wiring record (record.js) and the contrast script (contrast.mjs) be taken as they are or replaced by something smaller, weighing size, maintenance, offline use and false positives?

## Actions Taken

1. Measured and inspected `detect.js`: 17,074 lines / 975,628 bytes, 57 rule ids, family counts (23 looks-generated, 8 motion, 8 copy, 7 accessibility, 6 native-fit, 3 truthfulness, 1 performance, 1 interaction), only Node built-ins (`fs`, `path`, `url`), no network/model/deps.
2. Read unslop `docs/detector.md` on behavior: 57 rules, exit code 2 on findings, `--fail-on` threshold, ignore comments, `ignoreRules`/`ignorePaths` config, SARIF, default folder/file exclusions, and "It reads code, not screens."
3. Inspected `record.js`: 2,411 lines / 141,292 bytes; line 5 requires `./detect.js` and destructures 11 internals; records 7 kinds (link, field, handler, testid, id, route, file); `--check` exit 2 on missing.
4. Inspected apple `scripts/contrast.mjs`: 306 lines / 10,461 bytes, documented "No dependencies"; core exports parseColor, composite, luminance, contrastRatio, themeVars, textPairs, checkTokenTable; imports only node:fs/promises/path/url; prefers #rgb/#hex/rgb()/rgba(); theme pairs and CLI labels hardcoded to Apple tokens and Portuguese ("CLARO/ESCURO", "branco / botão prominente"); tests 118 lines using node:test.
5. Used the recorded false-positive data: 85 minor detector hits on our diagram skill, 46 prescribed tracked capitals, 1 chart CSS class false positive.

## Findings

- **F1 (detect.js: do not adopt).** Size and scope are the problem: 17,074 lines and 57 rules cover SwiftUI/UIKit/Compose/Android XML/RN/Dart/Flutter plus web, while sk-design is web/HTML/SVG; the recorded run on our own diagram skill gave 85 hits, 46 of them our own style guide's prescribed tracked capitals and one chart CSS false positive. It runs offline with no deps and has good ignore machinery, but carrying ~1 MB of third-party source and tracking upstream fixes is high maintenance for rules our modes do not need. Recommendation: write a smaller web-only static checker with a handful of high-signal deterministic rules (accessible names/alts, div/span click without keyboard, focus outline removed, text-transform/letter-spacing tracked caps scoped to screen UI with path excludes, color-contrast hook), plus the prose tells as manual checklist items. Keep its exit-code and ignore-list conventions (learn from them). [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5]
- **F2 (record.js: cannot adopt as-is; rebuild small).** record.js requires detect.js internals (`walk`, `loadConfig`, `ignoredPath`, `stackForFile`, blanking and literal scanners), so it is not separable from the 975 KB detector. Its useful behavior is small and worth reimplementing standalone: snapshot seven kinds (link, field, handler, testid, id, route, file) and `--check` reports what went missing with kind/value/before/after/was and exit 2. A single-file script around those 7 regex extractors is enough; no detector dependency. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/scripts/record.js:5]
- **F3 (contrast.mjs: adapt the small core, not as-is).** At 306 lines / 10.5 KB with no dependencies, built-in node tests and working WCAG math (parseColor, composite, luminance, contrastRatio), it is a reasonable code candidate, but the reusable part is only the colour/luminance/contrast math and the CSS custom-property block reader; the pair list, CSS variable names, markdown token-table parser and CLI text are Apple/Portuguese-specific, and its parser handles only hex/rgb/rgba (no hsl/oklch/named colours). Recommendation: adapt the small core into a generic contrast checker (accept `--fg`/`--bg`, scan a CSS file or HTML inline styles, or read declared token pairs), keep an MIT attribution notice, and keep node:test coverage of the math. Rewriting the ~20-line luminance formula directly is also acceptable; the MVP is far smaller than 306 lines once Apple-specific parts are dropped. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:3]
- **F4 (smallest build that works).** Proposed v1 checker set: (1) `audit.cjs` declaring its own ~8 rules + waiver file (`rule-id` + `path`), exit 2 on findings, path exclusions for chart/diagram/md-generator assets; (2) `wiring-check.cjs` for seven wiring kinds; (3) `check-contrast.cjs` adaptive MIT core. All three are Node built-ins only, offline, each under ~200 lines. If a check needs a browser or live screen, mark it "not checked" in the report instead of adding Playwright/Chrome. The 57-rule detector and record.js stay out of the repo. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:22]

## Questions Answered

- Q4 answered: skip detect.js and record.js as-is; build smaller offline scripts (audit, wiring, contrast); adapt only contrast.mjs core with MIT notice.

## Questions Remaining

- Q5 mode shape, router signals, command, checks, falsifiable evidence.

## Recommended Next Focus

Question 5: mode file layout, router signals (mode-registry.json, hub-router.json, graph-metadata.json, leaf-manifest.json, SKILL.md, README, command file and mirrors), checks, and a falsifiable before/after screen test.
