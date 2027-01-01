# Iteration 2: (b) Per-asset adapt / learn-from / skip with licence treatment

## Focus

Question (b): inventory every reference, script, hook and check in both external repositories and classify each as adapt, learn-from or skip, with the reason and the licence treatment. The dispatch states apple-design-skill NOTICE.md excludes Apple's guideline text from the MIT License; this iteration verifies that claim at file level and maps the full asset split. Selected interpretation: "adapt" means the asset (or a rewritten equivalent) can be committed to this public repository under its licence; "learn-from" means only the pattern transfers, not the text or code; "skip" means nothing transfers. Deferred alternative: a line-level legal review of every Apple-derived page, which is out of scope for a research iteration.

## Findings

1. **Licence asymmetry is the decisive fact.** unslop-anything is MIT, Copyright (c) 2026 Erkam Yaman, and its reference text is original writing, so the MIT License covers everything in that repository. apple-design-skill is MIT, Copyright (c) 2026 Peilin Wu, but NOTICE.md states that `references/hig/` contains Apple's guideline text reproduced from developer.apple.com and that "The MIT License does not cover that text." Verdict: unslop assets are adapt-eligible with attribution; apple `references/hig/` pages are skip, they must not be committed to this public repository. [SOURCE: external/unslop-anything/LICENSE:1-3] [SOURCE: external/unslop-anything/README.md:323-325] [SOURCE: external/apple-design-skill/LICENSE:1-3] [SOURCE: external/apple-design-skill/NOTICE.md, "Apple's text" section]
2. **The exclusion is verified at file level, not taken on trust.** `references/hig/layout.md` lines 1-12 are verbatim Apple wording ("A consistent layout that adapts across display sizes, orientations, and multitasking configurations helps people understand and enjoy your app or game on all their devices.") with a source URL and Apple's last-change date in the header; `references/hig/` holds 124 files. [SOURCE: external/apple-design-skill/references/hig/layout.md:1-12] [SOURCE: directory listing of external/apple-design-skill/references/hig/, 124 entries]
3. **The unslop detector is verified at exactly 57 rules**, matching the dispatch and docs/detector.md ("Fifty-seven rules ... No model, no network, no dependencies"). Family distribution counted from the rules array at detect.js:7265: looks-generated 23, motion 8, copy 8, accessibility 7, native-fit 6, truthfulness 3, performance 1, interaction 1; severities 39 minor and 18 noticeable. The first rule, `slop-gradient`, carries a brand-asset exception (`isBrandAsset`), showing the rule format supports exceptions. Verdict: learn-from for the rule taxonomy and severity model; the take-as-is vs rewrite decision is deferred to iteration 4 (question d). [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js:7265-7269] [SOURCE: external/unslop-anything/docs/detector.md:3-5] [SOURCE: rg counts over detect.js: 57 `id:` fields, family and severity histograms]
4. **unslop script inventory with sizes.** detect.js 17,074 lines; record.js 2,411 lines, a wiring record that captures links, fields, handlers, test ids, ids, routes and files before a treatment and whose `--check` mode verifies nothing recorded went missing (default `.unslop-anything/wiring.json`); dom-probe.js 339 lines; hook.js 154 lines, a session hook that finds the project root via `.unslop-anything` directories. TypeScript sources live in `src/skills/unslop-anything/scripts/*.ts`; the `skills/` copies are built JavaScript. Verdict: record.js learn-from (the wiring-record concept transfers, the 2,411-line implementation does not); hook.js skip (this repository has its own hook system); dom-probe.js learn-from. [SOURCE: wc -l over external/unslop-anything/skills/unslop-anything/scripts/*.js] [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/record.js:11-22] [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/hook.js:1-20]
5. **unslop reference set is original text and adapt-eligible.** 17 markdown files totalling about 1,248 lines plus an 81-line SKILL.md. `tells.md` maps each tell to detector rule ids in brackets ("Where the detector can see it in code, its rule id is in brackets"); the four style files (material-you, ios-native, monochrome, editorial) are original application guidance whose token tables name platform roles rather than quoting guideline text. Verdict: adapt tells.md structure and vocabulary.md; learn-from the style files; skip the "Dr. Unslopovich" persona, which conflicts with this repository's communication rules. [SOURCE: wc -l over external/unslop-anything/skills/unslop-anything/reference/] [SOURCE: external/unslop-anything/skills/unslop-anything/reference/tells.md:3] [SOURCE: external/unslop-anything/skills/unslop-anything/reference/styles/material-you.md:1-25] [SOURCE: external/unslop-anything/skills/unslop-anything/reference/styles/ios-native.md:1-25] [SOURCE: external/unslop-anything/skills/unslop-anything/SKILL.md:1-45]
6. **apple-design-skill splits cleanly into fork-added MIT-clean assets and upstream Apple-derived assets**, per NOTICE.md's own table. Fork-added and MIT-clean: references/tokens.md, references/web-build.md, references/pt-br-copy.md, assets/apple-style.css, assets/exemplo.html, scripts/contrast.mjs, scripts/check-refs.mjs, evals/. Upstream or Apple-derived: references/hig/ (124 files), references/hig-lookup.md, references/code-audit.md, references/heritage.md, references/cross-platform.md. Verdict: adapt the fork-added set; skip hig/ and hig-lookup.md outright; heritage.md and code-audit.md are derivative of Apple text and need a paraphrase review before any adapt. [SOURCE: external/apple-design-skill/NOTICE.md, "What this fork adds" table and "Apple's text" section]
7. **apple scripts are small, dependency-free and CI-ready.** contrast.mjs is 306 lines: WCAG 2.x contrast checks for text pairs in light and dark mode plus a token-table check, no dependencies, exit code 1 on failure so it can run in CI, Node 18+. check-refs.mjs is 137 lines: verifies referenced paths exist and that each `file.md › Heading` citation points at a real heading. pull-hig.mjs is 798 lines and regenerates the references from Apple's site over the network. Verdict: adapt the contrast.mjs and check-refs.mjs patterns as smallest-build candidates for question (d); skip pull-hig.mjs, which is network-dependent and regenerates excluded text. [SOURCE: wc -l over external/apple-design-skill/scripts/*.mjs] [SOURCE: external/apple-design-skill/scripts/contrast.mjs:1-16]
8. **apple evals/ is a ready-made falsification harness.** cases.json holds 16 prompts in Brazilian Portuguese, each with expected and forbidden behaviors; run_evals.py runs three arms (none, upstream, merged) in fresh conversations and grades answers blind, shuffled and unlabelled. Verdict: learn-from for question (f)'s evidence test; the three-arm blind-grading pattern transfers even though the Portuguese prompts do not. [SOURCE: external/apple-design-skill/evals/README.md:1-15]
9. **The compliant pattern already exists inside apple-design-skill.** Its plugin/ directory ships without Apple's guideline pages and without hig-lookup.md: "The plugin does without that text: its reviews name Apple's pages and paraphrase them." NOTICE.md also states "Whether publishing the full text is permitted is a question for a lawyer, not for this file." Verdict: sk-design-improver adopts the same pattern, cite Apple page names and paraphrase, never commit the text; the legal question is recorded as UNKNOWN and treated as no. [SOURCE: external/apple-design-skill/NOTICE.md, "Apple's text" section]
10. **Maintenance signal from unslop-anything's own repository.** It maintains a Rust port of the detector (rust/ with Cargo.toml, DECISIONS.md, compat/) beside the JavaScript one, and its README markets a paid "Deep Clean" add-on beside the free MIT skill. Verdict: taking detect.js as-is imports a 17,074-line codebase that its own author maintains twice; this weighs toward a smaller build in question (d). [SOURCE: directory listing of external/unslop-anything/rust/] [SOURCE: external/unslop-anything/README.md:48]

## Ruled Out

- Reading detect.js whole: banned by dispatch (976 KB); rule count and structure obtained with rg and an 80-line window at the rules array instead.
- Treating the apple-design-skill MIT LICENSE file as covering references/hig/: contradicted by NOTICE.md and by the verbatim Apple wording verified in hig/layout.md.
- Classifying assets by repository rather than by licence class: NOTICE.md's own table shows one repository mixes MIT-clean and Apple-derived files, so the classification must be per asset.

## Dead Ends

- None definitive. The heritage.md paraphrase-safety question is open, not eliminated.

## Edge Cases

- Ambiguous input: "adapt" could mean commit-verbatim or commit-rewritten; selected the narrower reading (commit-verbatim only when the licence covers the text) and recorded the broader reading here.
- Contradictory evidence: none between sources; the dispatch's claim about NOTICE.md was confirmed, not contradicted.
- Missing dependencies: two transient "No such file or directory" errors on files that exist (unslop README.md, apple evals/README.md, rust/); retried successfully, no content impact. Recorded because the filesystem under MEGA showed transient misses.
- Partial success: none; all planned reads succeeded on retry.
- UNKNOWN items: (1) whether heritage.md paraphrases Apple's archived guidelines enough to be licence-safe, needs line-level review; (2) whether publishing Apple's full text is permitted at all, NOTICE.md itself defers to a lawyer; (3) NOTICE.md's "Not verified here" list (semantic color hex values, visionOS/tvOS/watchOS control sizes, Apple Pay and iPhone Duo page content, framework API names in cross-platform.md, pt-BR label strings) means any adapted token values inherit unverified status.

## Sources Consulted

- external/unslop-anything/LICENSE:1-8
- external/unslop-anything/README.md:17, 48, 323-325
- external/unslop-anything/package.json:2-3, 40
- external/unslop-anything/docs/detector.md:1-18
- external/unslop-anything/skills/unslop-anything/SKILL.md:1-45
- external/unslop-anything/skills/unslop-anything/scripts/detect.js:7265-7300 (window; file not read whole)
- external/unslop-anything/skills/unslop-anything/scripts/record.js:1-30
- external/unslop-anything/skills/unslop-anything/scripts/hook.js:1-20
- external/unslop-anything/skills/unslop-anything/reference/tells.md:1-20
- external/unslop-anything/skills/unslop-anything/reference/styles/material-you.md:1-25
- external/unslop-anything/skills/unslop-anything/reference/styles/ios-native.md:1-25
- external/unslop-anything/rust/ (directory listing)
- external/apple-design-skill/LICENSE:1-25
- external/apple-design-skill/NOTICE.md (whole file, 60 lines)
- external/apple-design-skill/SKILL.md:1-60
- external/apple-design-skill/references/hig/layout.md:1-12
- external/apple-design-skill/references/hig/ (directory listing, 124 files)
- external/apple-design-skill/scripts/contrast.mjs:1-30
- external/apple-design-skill/evals/README.md:1-15
- wc -l inventories over both repositories' reference and script files
- rg rule/family/severity counts over detect.js

## Assessment

- New information ratio: 0.95 (9 of 10 findings fully new; finding 3's rule count of 57 partially confirms a number the dispatch already stated)
- Questions addressed: (b)
- Questions answered: (b)

## Reflection

- What worked and why: classifying per asset rather than per repository, because NOTICE.md's own fork-added table gave the licence boundary inside one repository; verifying the Apple-text exclusion at file level (hig/layout.md) turned a dispatch claim into cited evidence.
- What did not work and why: two transient file-not-found errors on existing files cost two retries; root cause is the MEGA-backed filesystem, mitigated by retrying with `;` separators so one miss cannot abort a batch.
- What I would do differently: capture the NOTICE.md fork-added table verbatim into the delta citations earlier, since it is the single highest-value licence document in both repositories.

## Recommended Next Focus

Question (c): which parts belong in .skilled/skills/sk-design/shared, how the chart, diagram, md-generator and loop-artifact modes connect to the new mode, the overlap with sk-design-md-generator/references/design-knowledge/anti-slop-principles.md, and the known detector conflict (85 minor hits on the diagram skill, 46 of them tracked capitals the diagram style guide prescribes, one false positive on a chart CSS class).
