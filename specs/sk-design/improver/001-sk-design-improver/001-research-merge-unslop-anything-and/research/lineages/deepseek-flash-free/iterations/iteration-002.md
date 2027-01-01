# Iteration 2: Per-asset disposition and licence treatment

## Focus

Question 2: for each reference, script, hook and check in unslop-anything and apple-design-skill, adapt, learn from or skip it, with the licence treatment (including Apple guideline text not covered by MIT).

## Actions Taken

1. Inventoried both repositories (`find`, `ls -la`, `du`) and read the license and notice files.
2. Read unslop-anything SKILL.md, reference/tells.md, report.md, chart.md, vocabulary.md, scripts/hook.js and scripts/record.js heads.
3. Read apple-design-skill SKILL.md modes, review process and improvement mode, NOTICE.md, `.github/workflows/checks.yml`, references/tokens.md, web-build.md, code-audit.md head, scripts/contrast.mjs head.
4. Counted unslop detector rule ids (57 matches) and Apple HIG pages (124 files, 1.3 MB).
5. Checked existing attribution precedent: `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` exists.

## Findings

### unslop-anything (MIT, (c) 2026 Erkam Yaman)

| Asset | Disposition | Reason |
| --- | --- | --- |
| `SKILL.md` (81 lines) | ADAPT | Take the review/treat/scan/chart/follow-up workflow as the mode's procedure; drop the "Dr. Unslopovich" persona, mobile-native stacks and the per-edit hook line. |
| `reference/tells.md` (11.9 KB), `web.md` (8.5 KB), `treatment.md` (10.3 KB), `report.md` (6.7 KB), `vocabulary.md` (3.0 KB), `performance.md` (4.2 KB) | ADAPT | The core value: the tell catalog, four-level severity, 24-point scorecard, high-on-sight rules, "evidence cites file:line and says what the code does now", fix pass order. Rewrite in our words (MIT allows copy with notice; clean-room keeps us from importing native-app and style-system assumptions). |
| `reference/chart.md` | LEARN | A one-page per-project context file (stack, brand, accepted exceptions, off limits) maps to the mode's own project context/acceptance list; no need to copy the filename. |
| `reference/profiles.md`, `styles.md`, `styles/*.md` (material-you, ios-native, monochrome, editorial), `rtl.md`, `stacks.md`, `ios.md`, `android.md` | LEARN / SKIP | Style presets contradict the "never trade one generic look for another" rule and sk-design's product-specific identity; native-only guides and stack catalogs are out of scope for web/HTML/SVG sk-design modes. |
| `scripts/detect.js` (975,628 B, 57 rule ids) | SKIP as-is | Too large to carry and proved noisy (85 minor hits on the diagram skill, 46 prescribed tracked capitals, 1 CSS class false positive). Rewrite a small web-only rule set (Q4). |
| `scripts/record.js` (141,292 B) | SKIP as-is | It requires detect.js internals (`require("./detect.js")`), so it cannot be adopted without the detector; rebuild a small independent wiring snapshot (Q4). |
| `scripts/hook.js` (6,156 B), `cli/hook.js`, `cli/install.js`, `action.yml` | SKIP | Installer edits user projects and agent settings (`.unslop-anything/`, hooks); sk-design modes are read/author artifacts, not project installers. Keep the "re-check on edit" idea only as a verification instruction. |
| `scripts/dom-probe.js` (20,807 B) | SKIP | Needs a running browser/DOM; sk-design's checks are static and offline. |
| `rust/`, `src/`, `test/`, `website/`, `docs/`, `research/` | SKIP | Packaging, build and research artifacts, not portable skill assets. |

### apple-design-skill (MIT for the fork's code/text; Apple HIG text excluded)

| Asset | Disposition | Reason |
| --- | --- | --- |
| `references/hig/` (124 files, 1.3 MB) and `references/hig-lookup.md` | SKIP | NOTICE.md line 30 says the MIT License does not cover Apple's guideline text reproduced from developer.apple.com; these pages must not be committed here. The plugin build already omits them and works by naming and paraphrasing pages (NOTICE lines 34-36). |
| `SKILL.md` (464 lines) | ADAPT | Take the review process (context establishment, five lenses: accessibility, platform conventions, typography, colour, layout/recognition; severity; evidence rules) and the "Design improvement mode" plan-then-critique sequence, rewritten for web and without Apple-platform-specific loading tables. |
| `references/code-audit.md` | LEARN | Search-then-read discipline with `path:line` findings and "a match is a lead, not a finding"; the concrete rules are Apple Pay / Liquid Glass / iPhone Duo specific and out of scope. |
| `references/tokens.md` | LEARN (values only) | Source-class discipline (Apple text / computed / skill suggestion / not verifiable) is useful; the concrete scale values overlap sk-code-frontend's web scales (021 precedent says do not duplicate rule values). Do not copy Apple-derived tables into this repo. |
| `references/web-build.md`, `references/heritage.md`, `references/cross-platform.md`, `references/pt-br-copy.md` | SKIP / LEARN | Web build track overlaps sk-code-frontend and md-generator; heritage explains history only; cross-platform translation and pt-BR copy are outside the improve workflow. |
| `assets/apple-style.css`, `assets/exemplo.html` | SKIP | Apple-look tokens/components and a sample page; not needed for auditing or fixing arbitrary screens and risks copying Apple styling. |
| `scripts/contrast.mjs` (10,461 B, no dependencies) + `contrast.test.mjs` | ADAPT (candidate adopt) | Small dependency-free WCAG contrast checker with CSS custom-property parsing, light/dark support and a token-table mode; MIT-covered, so keep the copyright/permission notice if adopted. |
| `scripts/check-refs.mjs`, `pull-hig.mjs`, `sync-plugin.mjs` + tests, `plugin/` | SKIP | Repo maintenance tooling for Apple pages and plugin packaging. |
| `evals/` (16 Portuguese prompts, `run_evals.py`, `cases.json`) | LEARN | Its with/without-skill comparison shape is a model for the falsifiable screen test (Q5); the Portuguese/Apple prompts themselves are skipped. |

### Licence treatment

- **unslop-anything**, MIT (Copyright (c) 2026 Erkam Yaman): MIT permits reuse with the copyright and permission notice retained. Any copied code (none planned beyond ideas) or substantial verbatim text must carry the licence text; for prose adaptations, rewrite in our words and record the source in a third-party notices file (precedent: `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md`).
- **apple-design-skill**, MIT (LICENSE; NOTICE.md line 8 says the fork's code and written text are MIT): retain the MIT notice for any adapted code such as `contrast.mjs`. Apple's guideline text in `references/hig/` is excluded from MIT and must never be copied into this repository; paraphrase only if needed, and do not ship `hig-lookup.md` either.
- **Other unslop credits** (Impeccable Apache-2.0, Hallmark MIT, Unslop CC BY 4.0, idnd MIT) are ideas only per SKILL.md Credits ("No text or code was copied"); no additional licence obligation beyond crediting the source skill.

## Questions Answered

- Q2 answered: per-asset adapt/learn/skip matrix and licence rules above.

## Questions Remaining

- Q3 shared layer and mode connections.
- Q4 tooling adopt vs build.
- Q5 mode shape, router signals, command, checks, falsifiable evidence.

## Recommended Next Focus

Question 3: which assets belong in `.skilled/skills/sk-design/shared`, how chart/diagram/md-generator/loop-artifact connect, and how to resolve the diagram tracked-capitals and chart CSS false-positive conflicts.
