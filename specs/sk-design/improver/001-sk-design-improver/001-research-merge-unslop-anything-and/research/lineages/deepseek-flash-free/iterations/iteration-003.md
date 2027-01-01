# Iteration 3: Shared layer and connections to the four sk-design modes

## Focus

Question 3: which parts belong in `.skilled/skills/sk-design/shared`, how chart, diagram, md-generator and loop-artifact connect to the new mode, and how to resolve the diagram tracked-capitals and chart CSS false-positive conflicts.

## Actions Taken

1. Inspected `.skilled/skills/sk-design/shared` (`render-screenshots.cjs`, `scripts/README.md`) and read its README purpose section.
2. Read `sk-design-md-generator/references/design-knowledge/` inventory and `anti-slop-principles.md` sections 1-4 with its H39 cross-reference.
3. Read `sk-design-chart/references/design-md-theming.md` and `sk-design-diagram/references/design-md-theming.md` overviews and searched both modes for DESIGN.md/shared usage.
4. Read `sk-design-loop-artifact/ROUTER.md` intents (`BOARD_DESIGN` loads `DESIGN.md`) and references README.
5. Searched `sk-design-diagram` for tracked-capital rules (SKILL.md line 89 plus type files) and `unslop` detect source/tests for the `tracked-caps-label` rule.
6. Recorded the known conflict: 85 minor hits, 46 prescribed diagram tracked capitals, 1 chart CSS class false positive (exact class name UNKNOWN from available files).

## Findings

- **F1 (what shared is for).** `.skilled/skills/sk-design/shared` today holds only `scripts/render-screenshots.cjs` and its `scripts/README.md`; its README frames it as cross-mode executable tooling ("The renderer behind the screenshot sets in sk-design-chart and sk-design-diagram"). It is not a knowledge base. Recommendation: keep shared for cross-mode tooling only. If the contrast checker is adopted (Q4), place it at `shared/scripts/check-contrast.mjs` only if more than one mode runs it; otherwise keep it in the improve mode. Do not move `anti-slop-principles.md` out of md-generator (churn and broken links); the improve mode links to it read-only. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:15]
- **F2 (md-generator connection).** `sk-design-md-generator/references/design-knowledge/` already owns the reading-side vocabulary: anti-slop-principles, register/register-card, numeric-design-laws, cognitive-laws, design-token-vocabulary, design-principles-digest. `anti-slop-principles.md` explicitly stays the reading side and defers "avoiding a generic look while designing a screen" to rule H39 in sk-code-frontend. Connection: sk-design-improver consumes these files read-only as criteria, calls md-generator to measure a screen into DESIGN.md when no measured reference exists, and never duplicates or rewrites the principles. [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30]
- **F3 (chart / diagram / loop-artifact connections).** Chart and diagram already accept a local v3 `DESIGN.md` through their own `design-md-theming.md` (palette/role gates with provenance) and own their corpora and validators; loop-artifact owns its own `DESIGN.md` + `assets/system` tokens and its `BOARD_DESIGN` intent loads its `DESIGN.md`. Connection rule: sk-design-improver treats each mode's own rules as authoritative for that mode's artifacts and only shares the DESIGN.md contract (measured reference in, tokens out). It must not impose generic screen-audit rules on chart, diagram or board deliverables; when a chart/diagram needs improvement it defers to that mode's references, and when a board changes look it goes through loop-artifact's BOARD_DESIGN path. [SOURCE: .skilled/skills/sk-design/sk-design-chart/references/design-md-theming.md:24] [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:32]
- **F4 (conflict resolution).** The unslop `tracked-caps-label` rule flags CSS rules that pair `text-transform: uppercase` with letter-spacing (its own test expects `.eyebrow { text-transform: uppercase; letter-spacing: 0.1em; }` to report line 1). The diagram mode prescribes exactly that style (`eyebrow/tag = Geist Mono 7–8px uppercase tracked`, arrow labels and zone labels uppercase/tracked), which explains the 46 prescribed-capital hits among 85. The chart hit is a false positive on a CSS class whose exact name is UNKNOWN here. Resolution for sk-design-improver: scope tracked-caps to screen UI only, exclude chart/diagram/md-generator asset, template and style-reference directories by path, and keep a per-project waivers list keyed by rule id + path (adapted from unslop's chart `Accepted` exceptions) instead of editing the diagram style guide. [SOURCE: .skilled/skills/sk-design/sk-design-diagram/SKILL.md:89] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/src/test/page-tells.test.ts:21]

## Questions Answered

- Q3 answered: shared stays tooling-only; improve mode consumes md-generator's design-knowledge read-only; chart/diagram/loop-artifact keep their own rules and DESIGN.md contract; conflicts resolved by path scoping + waivers.

## Questions Remaining

- Q4 tooling adopt vs build.
- Q5 mode shape, router signals, command, checks, falsifiable evidence.

## Recommended Next Focus

Question 4: decide whether to adopt detect.js / record.js / contrast.mjs or write smaller equivalents, weighing size, maintenance, offline use and false-positive evidence.
