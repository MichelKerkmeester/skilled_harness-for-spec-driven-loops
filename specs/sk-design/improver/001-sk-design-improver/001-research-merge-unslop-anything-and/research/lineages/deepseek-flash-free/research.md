---
title: "Merging unslop-anything and apple-design-skill into sk-design-improver — detached research synthesis"
trigger_phrases: []
---
# Merging unslop-anything and apple-design-skill into sk-design-improver — detached research synthesis

**Lineage:** `deepseek-flash-free`
**Session:** `fanout-deepseek-flash-free-1798801325117-hrt8aq`
**Loop:** `research`, 5 iterations, `max-iterations` policy stopped at the iteration cap
**Artifact root:** `specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/research/lineages/deepseek-flash-free`

## 1. Executive Summary

The merge should not create a new owner of design rules. `sk-code-frontend` already owns screen value decisions (H37-H39) and the UI review pass: section 6 says every finding "names a file, a line, the criterion it violates and the fix". `sk-design/SKILL.md:29` also says deciding a value, reviewing a screen or building a component belongs to `sk-code`. The consistent settlement is a thin procedure mode, `sk-design-improver`, that owns the audit-then-fix workflow (scope, score, triage, report, verify) and loads criteria from existing owners. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510-512] [SOURCE: .skilled/skills/sk-design/SKILL.md:29]

That settlement follows the `021-deprecate-fundamentals` precedent: one owner holds each rule, and a new mode is compatible only when it adds a workflow rather than a fifth copy of the rules. It also requires updating the hub surfaces that still describe three modes and adding an explicit improve path to the design agent. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37-38] [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/002-retire-fundamentals/implementation-summary.md:57]

The recommended asset strategy is selective adaptation, not wholesale import:

- **Prose:** adapt the unslop tell catalog, severity/report format and treatment order, and apple-design-skill's five-lens review process and improvement-mode sequence, rewritten in our words with MIT attribution. Carry no Apple HIG text (`references/hig/` and `hig-lookup.md` are outside MIT). [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:30]
- **Tooling:** skip `detect.js` (17,074 lines, 975,628 bytes, 57 rules across native stacks) and `record.js` (2,411 lines, inseparable from `detect.js`) as-is; build small offline Node-built-ins-only equivalents. Adapt only the small MIT contrast core from `contrast.mjs`. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/scripts/record.js:5-6]
- **Connections:** `.skilled/skills/sk-design/shared` stays tooling-only; `md-generator`'s design-knowledge stays the reading-side vocabulary; chart, diagram and loop-artifact keep their own rules and `DESIGN.md` contracts. Resolve the tracked-capitals conflict by screen-UI path scoping plus waivers, not by editing the diagram style guide. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:15] [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30]
- **Proof:** neither repository shows a controlled real-screen improvement. The proposed test uses one defective screen plus one healthy control, deterministic gates, and a blind fresh-context reviewer, with pre-registered pass conditions that can fail.

## 2. Scope and Boundary

This detached lineage answered the six research prompts in `deep-research-config.json`: ownership (a), per-asset disposition and licences (b), shared layer and mode connections (c), tooling adopt-or-build (d), mode files/router signals/command/checks (e), and falsifiable evidence (f). It read repository files and the read-only offline copies of the two external repositories, and wrote only inside its lineage artifact directory. It did not implement the mode, modify any skill, run repository validators or git commands, or execute external scripts.

## 3. Research Questions

1. **(a) Ownership** — What should `sk-design-improver` own, and how does it settle the existing conflict with `sk-code-frontend` (H37-H39, section 6 review pass), the design agent, and the `021-deprecate-fundamentals` decision?
2. **(b) Per-asset disposition** — For each reference, script, hook and check in `unslop-anything` and `apple-design-skill`, what should be adapted, learned from, or skipped, with what licence treatment?
3. **(c) Shared layer and connections** — Which parts belong in `.skilled/skills/sk-design/shared`, and how do chart, diagram, md-generator and loop-artifact connect to the new mode? What about the anti-slop overlap and the known diagram/chart detector conflict?
4. **(d) Tooling** — Take `detect.js` (57 rules), `record.js` and `contrast.mjs` as-is, or write something smaller, weighing size, maintenance, offline use and false positives?
5. **(e) Mode and evidence** — What are the mode files, router signals, command and checks, and what small test could show the mode improves a real screen and fail if it does not?

All five consolidated key questions are answered. They cover the six prompts (e and f were consolidated into key question 5).

## 4. Method and Source Quality

Five iterations each had one focus, externalised to `iterations/iteration-NNN.md` and `deltas/iter-NNN.jsonl`, with one canonical record per iteration through the append gateway. Evidence is first-party static reading of repository files and the offline copies, cited as `path:line`; all citation quotes in finding deltas are verbatim excerpts bound by `evidence/iter-NNN.json`. The known detector-conflict counts (85 minor hits, 46 prescribed tracked capitals, one chart false positive) came with the task as recorded conflict data; this lineage confirmed the underlying rule and diagram prescription in source but did not rerun the detector. Items that could not be confirmed are marked `UNKNOWN`. No external scripts were executed, so all tooling recommendations are design proposals, not measured runtime results.

## 5. Source Inventory

- **Hub and mode wiring:** `.skilled/skills/sk-design/{SKILL.md,ROUTER.md,README.md,description.json,mode-registry.json,hub-router.json,graph-metadata.json,leaf-manifest.json,command-metadata.json}`, `command-metadata.json`, `.skilled/commands/design/board.md`, and per-mode `SKILL.md`/`ROUTER.md`/reference files.
- **Design criteria and rules:** `.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md` (H37-H39, section 6), `.skilled/agents/design.md` and its mirrors.
- **Precedent:** `specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md` and `002-retire-fundamentals/implementation-summary.md`; archived `.../012-sk-design-program/001-research/004-hallmark-design-skill-research/implementation-summary.md`.
- **External copies (MIT unless noted):** `.../external/unslop-anything/{LICENSE,skills/unslop-anything/SKILL.md,reference/*.md,scripts/*,docs/detector.md,src/test/page-tells.test.ts}`; `.../external/apple-design-skill/{LICENSE,NOTICE.md,SKILL.md,scripts/contrast.mjs,scripts/contrast.test.mjs,references/*,evals/*}`.
- **Collaboration rule:** `.skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md`; attribution precedent `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md`.

## 6. Ownership and the Rule Split (Question a)

`web-visual-hierarchy.md` owns screen value criteria at H37-H39 (concept screens, register, deliberate deviation) and the section 6 review pass. Section 6 is an audit over UI code, with each finding naming a file, a line, the criterion it violates and the fix. `sk-design/SKILL.md:29` states "Not here: deciding a value, reviewing a screen or building a component is `sk-code`. Prose, READMEs and changelogs are `sk-doc`." A new mode that restates those rules would recreate the duplication `021` removed. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279] [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510-512] [SOURCE: .skilled/sk-design/SKILL.md:29]

`021-deprecate-fundamentals` Q001 deleted `sk-design-fundamentals` once useful content moved to `sk-code-frontend`; Q002 folded non-screen slides/print/document and chart/diagram guidance inline. Its summary records that a design request reaches "one of three modes" and that one owner holds each rule. The archival Hallmark study had concluded "adapt, don't replace ... no 6th mode" for a skill whose verbs already mapped to existing modes; these two repositories add an audit-then-fix procedure with tooling, so a thin new mode is the candidate, not a rule owner. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37-38] [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/002-retire-fundamentals/implementation-summary.md:57] [SOURCE: specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/implementation-summary.md:57]

`.skilled/agents/design.md:24` defines four paths: decide (sk-code-frontend references), measure (sk-design-md-generator), chart, diagram. There is no improve path; without explicit wiring in the agent and its runtime mirrors, a screen-improvement request keeps landing on the decide path. [SOURCE: .skilled/agents/design.md:24]

**Settlement:** make `sk-design-improver` an orchestration/procedure mode with two lanes — `audit` loads the existing criteria and measured tokens, reads screen/code and emits prioritised findings with file, line, criterion and fix; `fix` applies the approved changes and re-checks. Own the workflow, scoring, triage, report format and verification loop only. Rewrite `sk-design/SKILL.md:29` so the screen-improvement workflow points to `sk-design-improver` while deciding a value and the review criteria stay with `sk-code-frontend` (H37-H39 and section 6 unchanged). Update hub mode tables, `description.json`, `leaf-manifest.json`, and add an `improve` path in `.skilled/agents/design.md` plus its `.claude`, `.codex`, `.pi`, `.vibe` mirrors. [SOURCE: .skilled/skills/sk-design/SKILL.md:29] [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279]

## 7. Per-Asset Dispositions and Licence Treatment (Question b)

### unslop-anything — MIT, Copyright (c) 2026 Erkam Yaman

`LICENSE:1-3` is MIT; reuse requires retaining the copyright and permission notice. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/LICENSE:1-3]

| Asset | Disposition | Reason |
| --- | --- | --- |
| `SKILL.md` | ADAPT | Take the review/treat/scan/chart/follow-up workflow as the mode procedure; drop the persona, native stacks and per-edit hook line. |
| `reference/tells.md`, `web.md`, `treatment.md`, `report.md`, `vocabulary.md`, `performance.md` | ADAPT | Core value: tell catalog, severity levels, scorecard, evidence rule ("cites file:line and says what the code does now"), fix order. Rewrite in our words for web/HTML/SVG. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/reference/tells.md:3] |
| `reference/chart.md` | LEARN | A per-project context file (stack, brand, accepted exceptions, off limits) maps to our project context/acceptance list. |
| `reference/profiles.md`, `styles.md`, `styles/*.md`, `rtl.md`, `stacks.md`, `ios.md`, `android.md` | LEARN / SKIP | Style presets contradict the non-generic principle and sk-design identity; native-only guides are out of scope. |
| `scripts/detect.js` | SKIP as-is | 17,074 lines / 975,628 bytes, 57 rule ids; recorded false positives on our diagram/chart assets. Rewrite a small web-only rule set. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5] |
| `scripts/record.js` | SKIP as-is | Requires `./detect.js` and destructures 11 detector internals; rebuild wiring check standalone. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/scripts/record.js:5-6] |
| `scripts/hook.js`, `cli/*`, `action.yml` | SKIP | Project/agent installers mutate user projects; keep only the re-check-on-edit idea as a verification instruction. |
| `scripts/dom-probe.js` | SKIP | Needs a running browser/DOM; sk-design checks are static and offline. |
| `rust/`, `src/`, `test/`, `website/`, `docs/`, `research/` | SKIP | Packaging/build/research artifacts, not portable skill assets. |

### apple-design-skill — MIT for fork code/text; Apple HIG text excluded

`NOTICE.md:8` says the fork's code and written text are MIT; `NOTICE.md:30` says MIT does not cover Apple guideline text in `references/hig/` reproduced from developer.apple.com. Those pages must not be committed to this public repository, nor `hig-lookup.md`. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:8] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:30]

| Asset | Disposition | Reason |
| --- | --- | --- |
| `references/hig/` (124 files, 1.3 MB), `references/hig-lookup.md` | SKIP | Excluded from MIT by `NOTICE.md:30`; never commit to this repository. |
| `SKILL.md` | ADAPT | Take the review process (context, five lenses, severity, evidence) and improvement-mode plan-then-critique sequence, rewritten for web without Apple-platform loading tables. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/SKILL.md:151] |
| `references/code-audit.md` | LEARN | Search-then-read discipline with `path:line` findings and "a match is a lead, not a finding"; concrete Apple rules are skipped. |
| `references/tokens.md` | LEARN (values only) | Source-class discipline (Apple text / computed / skill suggestion / not verifiable) is useful; do not copy Apple-derived tables. |
| `references/web-build.md`, `heritage.md`, `cross-platform.md`, `pt-br-copy.md` | SKIP / LEARN | Overlaps sk-code-frontend/md-generator; history and pt-BR copy out of scope. |
| `assets/apple-style.css`, `assets/exemplo.html` | SKIP | Apple-look tokens/components and sample page. |
| `scripts/contrast.mjs` + `contrast.test.mjs` | ADAPT candidate | 306 lines / 10,461 bytes, no dependencies, MIT; adapt the reusable colour/ratio core and retain the MIT notice. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:3] |
| `scripts/check-refs.mjs`, `pull-hig.mjs`, `sync-plugin.mjs`, `plugin/` | SKIP | Repo maintenance/packaging for Apple pages. |
| `evals/` | LEARN | Blind three-arm comparison and predeclared threshold shape informs the falsifiable screen test; the 16 Portuguese Apple prompts are skipped. |

**Licence treatment:** retain the MIT copyright/permission notice for any copied code (notably adapted `contrast.mjs`); rewrite prose in our words, credit the source skill, and add an entry to a third-party notices file (`THIRD-PARTY-NOTICES.md` precedent). The other unslop credits (Impeccable Apache-2.0, Hallmark MIT, Unslop CC BY 4.0, idnd MIT) are ideas only per its credits section; record attribution but no copied code/text. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/LICENSE:1-3] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:8]

## 8. Shared Layer and Four Mode Connections (Question c)

`.skilled/skills/sk-design/shared` holds only `scripts/render-screenshots.cjs` and `scripts/README.md`; the README frames the renderer as the screenshot tool behind `sk-design-chart` and `sk-design-diagram`. Keep `shared` for cross-mode executable tooling, not prose knowledge. Put a contrast checker there only if two or more modes run it; otherwise keep it inside `sk-design-improver`. Do not move `anti-slop-principles.md` out of md-generator. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:15]

`sk-design-md-generator/references/design-knowledge/` already owns the reading-side vocabulary (`anti-slop-principles.md`, `register.md`/`register-card.md`, `cognitive-laws.md`, `numeric-design-laws.md`, `design-token-vocabulary.md`, `design-principles-digest.md`). `anti-slop-principles.md:30` explicitly defers designing a generic-free screen to sk-code-frontend H39 and stays the reading side. Connection: `sk-design-improver` consumes these files read-only as criteria, calls `sk-design-md-generator` to measure a screen into `DESIGN.md` when no measured reference exists, and never duplicates the principles. [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30]

Chart and diagram already consume a local v3 `DESIGN.md` through their own `design-md-theming.md` (palette gates plus provenance), and loop-artifact owns its `DESIGN.md`/tokens with `BOARD_DESIGN` loading `DESIGN.md`. Connection rule: each mode's rules and validators remain authoritative for its artifacts; `sk-design-improver` shares only the `DESIGN.md` contract (measured reference in, tokens out) and defers chart/diagram/board visual changes to those modes rather than applying generic screen-audit rules to their corpora. [SOURCE: .skilled/skills/sk-design/sk-design-chart/references/design-md-theming.md:24] [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:32]

**Known conflict resolution:** the unslop `tracked-caps-label` rule pairs `text-transform: uppercase` with letter-spacing; its own test expects `.eyebrow { text-transform: uppercase; letter-spacing: 0.1em; }` to report. The diagram style guide prescribes exactly that (`eyebrow/tag = Geist Mono 7–8px uppercase tracked`), explaining the 46 prescribed-capital hits among the known 85. The chart hit is a false positive on a CSS class whose exact class name is `UNKNOWN` here. Resolve by scoping tracked-caps to screen UI, excluding chart/diagram/md-generator asset, template and style-reference directories by path, and supporting a per-project waivers list keyed by rule id + path instead of editing the diagram style guide. [SOURCE: .skilled/skills/sk-design/sk-design-diagram/SKILL.md:89] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/src/test/page-tells.test.ts:21]

## 9. Tooling: Adopt or Build Smaller (Question d)

| Script | Size / dependency | Decision |
| --- | --- | --- |
| `detect.js` | 17,074 lines, 975,628 bytes, 57 rules; Node built-ins only, offline, no model/network; covers SwiftUI/UIKit/Compose/Android RN/Flutter plus web/HTML/CSS/Tailwind; exit 2 on findings, ignore comments, `--fail-on`, SARIF, config ignores | **Do not adopt.** Carrying ~1 MB and tracking upstream rules across stacks sk-design does not use is high maintenance, and the recorded diagram/chart run produced 85 minor hits (46 prescribed capitals, one chart false positive). Write a smaller web-only checker with high-signal deterministic rules and learn its exit-code/ignore-list conventions. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:22] |
| `record.js` | 2,411 lines, 141,292 bytes; requires `./detect.js` internals | **Cannot adopt as-is; rebuild standalone.** Snapshot seven wiring kinds (link, field, handler, testid, id, route, file) and `--check` reports kind/value/before/after/was with exit 2. A single-file seven-extractor script replaces it. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/skills/unslop-anything/scripts/record.js:5-6] |
| `contrast.mjs` | 306 lines, 10,461 bytes; no dependencies; node tests (118 lines); exports parseColor, composite, luminance, contrastRatio, themeVars, textPairs, checkTokenTable; parses only hex/rgb/rgba; Apple variable names and Portuguese CLI labels | **Adapt the small core, not as-is.** Keep/adapt WCAG math and CSS custom-property block reading; drop Apple pairs/variables/Portuguese labels. Retain MIT attribution and node tests. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:3] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:25] |

**Smallest build that works:** three dependency-free offline scripts, roughly under 200 lines each — `audit.cjs` (about eight high-signal web rules plus a `rule-id + path` waivers file and path exclusions for chart/diagram/md-generator assets), `wiring-check.cjs` (seven wiring kinds), and `check-contrast.cjs` (adapted MIT core with generic input/token-pair flags). Mark anything needing a browser/live screen as "not checked" rather than adding Playwright/Chrome.

## 10. Mode Files, Router Signals, Command and Checks (Question e)

**Mode packet:** create `.skilled/skills/sk-design/sk-design-improver/`:

- `SKILL.md` with frontmatter (`name`, `description`, `allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]`, version `1.0.0.0`, `metadata.packetKind: workflow`), body covering when to use, routing, audit/fix workflow, severity/report format and rules. [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:2-7]
- `ROUTER.md` (intent signals and resource map), `README.md` (overview, quick start, checks).
- `references/`: `tells.md`, `report.md`, `treatment.md`, `review-lenses.md`, `code-audit.md` (web-adapted MIT-attributed prose).
- `scripts/`: `audit.cjs`, `wiring-check.cjs`, `check-contrast.cjs`, `tests/`, `README.md`.
- `changelog/v1.0.0.0.md`, `manual-testing-playbook/`.
- No `assets/` or `DESIGN.md`: the mode emits reports and edits, not its own visual artifact. Hub mode tables (`SKILL.md`, `README.md`), `description.json` and regenerated `leaf-manifest.json` name the new mode.

**Registration surfaces:** add a `mode-registry.json` entry shaped like existing ones (`workflowMode: "sk-design-improver"`, `packetKind: "workflow"`, existing workflow `backendKind` value such as `template-scaffold`, standard `toolSurface` with `Task` forbidden and `mutatesWorkspace: true`, `packet`/`packetSkillName: "sk-design-improver"`, command `"/design:improve"`, narrow aliases, `advisorRouting.routingClass: "metadata"`). `hub-router.json` adds `routerSignals["sk-design-improver"]` with a vocabulary class and resource `["sk-design-improver/SKILL.md"]`, its keywords under `vocabularyClasses`, and appends it to `routerPolicy.tieBreak`. Hub `ROUTER.md` adds an IMPROVE intent signal and resource map. `graph-metadata.json` adds only specific `intent_signals` phrases (never the bare word `design`), proved with `ci-router-vocabulary-reach.cjs`. [SOURCE: .skilled/skills/sk-design/mode-registry.json:167] [SOURCE: .skilled/skills/sk-design/hub-router.json:20] [SOURCE: .skilled/skills/sk-design/SKILL.md:45]

**Command and mirrors:** add `.skilled/commands/design/improve.md` in the same five-part shape as `board.md` (purpose, owned assets, execution targets, presentation boundary, instructions) and a `command-metadata.json` entry (`command: "/design:improve"`, `ownerMode: "sk-design-improver"`, description, argumentHint, mutating, gate3 location, userIntent job/ownedSignals, choreography pointing at `improve.md` and skill `sk-design-improver`). Mirror to `.claude/commands/design/improve.md`, `.codex/prompts/design-improve.md`, `.pi/prompts/design-improve.md`, `.vibe/prompts/design-improve.md`; `.opencode/commands/design` is already a symlink to `.skilled/commands/design`. Update `.skilled/agents/design.md` and its mirrors with the improve path, plus version/changelog. [SOURCE: .skilled/skills/sk-design/command-metadata.json:129]

**Checks:** mode-local `node --test` over `scripts/tests/*.test.mjs`, audit fixtures including one proving tracked-caps skips chart/diagram asset paths, contrast math tests, and a wiring snapshot round-trip. Hub checks: run the parent-skill gate with the explicit `sk-design` hub path, replay both routing stages with `node .skilled/bin/compiled-route.cjs --hub sk-design` for one improve request and one out-of-domain phrase per new alias, run `ci-router-vocabulary-reach.cjs` on new phrases, and update hub README verification commands. Registered is not routed: check both stages against the changed hub. [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md]

## 11. Recommendations

1. **Adopt the ownership settlement first.** Rewrite the `sk-design/SKILL.md:29` "Not here" line to name `sk-design-improver` for the screen-improvement workflow while leaving H37-H39 and section 6 with `sk-code-frontend`; align hub prose with the one-owner rule from `021`.
2. **Create the mode packet and adapted references.** Keep prose in our words, credit both sources, and add MIT notices plus `THIRD-PARTY-NOTICES` entries for copied code; never copy Apple HIG text.
3. **Ship the three small tooling scripts and their tests.** Skip `detect.js` and `record.js` as-is; adapt only the reusable `contrast.mjs` core with its MIT notice.
4. **Wire the registration surfaces, command and mirrors.** Update `mode-registry.json`, `hub-router.json`, `ROUTER.md`, `graph-metadata.json`, `description.json`, `leaf-manifest.json`, `command-metadata.json`, the command file and runtime mirrors, hub tables, and the design agent's improve path with a version/changelog bump.
5. **Prove the mode with the falsifiable test below** before claiming it improves screens; attach the artifacts so another operator can reproduce the verdict.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
| --- | --- | --- | --- |
| Adopt `detect.js` as-is | 17,074 lines / 975,628 bytes, 57 rules across unused native stacks; recorded 85 minor hits (46 prescribed diagram capitals, one chart false positive); high maintenance | `external/unslop-anything/docs/detector.md:5,22`; recorded conflict data | 2, 4 |
| Adopt `record.js` as-is | Requires `./detect.js` and 11 detector internals; not separable from the 975 KB detector | `external/unslop-anything/skills/unslop-anything/scripts/record.js:5-6` | 2, 4 |
| Copy Apple HIG pages (`references/hig/`, `hig-lookup.md`) | NOTICE says MIT does not cover Apple's guideline text; must not commit to public repo | `external/apple-design-skill/NOTICE.md:30` | 2 |
| Copy the unslop style presets / native stacks | Contradict "never trade one generic look for another" and sk-design's product-specific identity; native-only out of web scope | `external/unslop-anything/skills/unslop-anything/reference/` inventory | 2 |
| Ship unslop hook/CLI installers or `dom-probe.js` | Installers mutate user projects/agent settings; DOM probe needs a browser while sk-design checks are static and offline | iteration 2 inventory | 2, 4 |
| Move `anti-slop-principles.md` into `shared` or copy rules into the new mode | `md-generator` already owns the reading layer and `021` settled one owner per rule; moving creates churn and duplicated ownership | `anti-slop-principles.md:30`; `021` decision record:37-38 | 1, 3 |
| Edit the diagram style guide to satisfy noted caps detector | The guide deliberately prescribes tracked uppercase eyebrows; path scoping and waivers avoid changing valid artifacts | `sk-design-diagram/SKILL.md:89`; unslop `page-tells.test.ts:21` | 3 |
| Reuse apple's 16 Portuguese eval prompts as-is | Measures prompt answers, not real screens; does not measure triggering; prompt language/domain is Apple-specific | `external/apple-design-skill/evals/README.md:23,27,38` | 5 |
| Treat published repo scores/examples as proof | Self-reported author runs, code-only examples ("Nothing was rendered"), no control or blind review | `external/unslop-anything/docs/examples/opus-5.5/bakery/run1/report.md:10`; evals README | 5 |

## Divergence Map

No unresolved divergence across the five consolidated key questions. Registry metrics report 5/5 questions resolved, convergence score 0.74, no open questions and no blocked stops. The open evidence gap is execution: no proposed script, mode or screen test was run here; the detector conflict counts are recorded inputs and the exact chart CSS class name remains `UNKNOWN`.

## Supported Claims

1. `sk-code-frontend` owns screen value criteria (H37-H39) and the section 6 review pass; `sk-design/SKILL.md:29` says value decisions/review belong to `sk-code`. Evidence: iterations 1, 6. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279] [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510-512] [SOURCE: .skilled/skills/sk-design/SKILL.md:29]
2. `021-deprecate-fundamentals` established one owner per rule and deleted a duplicated mode; hub surfaces still describe three modes and must be updated for a new mode. Evidence: iteration 1. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37-38] [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/002-retire-fundamentals/implementation-summary.md:57]
3. The design agent currently has four paths and no improve path. Evidence: iteration 1. [SOURCE: .skilled/agents/design.md:24]
4. `unslop-anything` is MIT (Copyright (c) 2026 Erkam Yaman); its usable value is its prose tell/treatment/report workflow and its detector/record scripts are too large and coupled for adoption as-is. Evidence: iterations 2, 4. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/LICENSE:1-3] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/detector.md:5]
5. `apple-design-skill`'s fork code/text is MIT, but Apple HIG guideline text in `references/hig/` is excluded and must not be committed. Evidence: iteration 2. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:8] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/NOTICE.md:30]
6. `.skilled/skills/sk-design/shared` holds only the screenshot renderer tooling; md-generator owns design-knowledge and defers screen design avoidance to H39. Evidence: iteration 3. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:15] [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30]
7. Chart, diagram and loop-artifact each consume a `DESIGN.md` through their own mode rules and remain authoritative for their artifacts. Evidence: iteration 3. [SOURCE: .skilled/skills/sk-design/sk-design-chart/references/design-md-theming.md:24] [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:32]
8. The unslop `tracked-caps-label` rule collides with the diagram style guide's prescribed tracked uppercase eyebrows; path scoping plus waivers resolves it. Evidence: iteration 3. [SOURCE: .skilled/skills/sk-design/sk-design-diagram/SKILL.md:89] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/src/test/page-tells.test.ts:21]
9. `contrast.mjs` is a 306-line dependency-free MIT contrast script whose reusable core is colour/ratio math and CSS custom-property reading. Evidence: iteration 4. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:3] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/scripts/contrast.mjs:25]
10. The mode must register through `mode-registry.json`, `hub-router.json`, `ROUTER.md`, `graph-metadata.json` (never bare `design`), command metadata/command/mirrors, hub tables, and the design agent path, with mode and routing checks. Evidence: iteration 5. [SOURCE: .skilled/skills/sk-design/mode-registry.json:167] [SOURCE: .skilled/skills/sk-design/hub-router.json:20] [SOURCE: .skilled/skills/sk-design/command-metadata.json:129] [SOURCE: .skilled/skills/sk-design/SKILL.md:45]
11. Published evidence from both repositories does not establish controlled real-screen improvement; apple's evals measure prompt answers, not screens or triggering, and unslop examples are author-run code-only reports. Evidence: iteration 5. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:23] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:27] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/examples/opus-5.5/bakery/run1/report.md:10]

## Non-Claims

- This report does not show that `sk-design-improver` improves a real screen: no mode, script or screen test was implemented or run. The two-screen test is a proposal with pre-registered failure conditions.
- The `maxIterationsReached` stop reason proves only that the lineage reached its 5-iteration cap. It does not prove convergence, correctness of the recommendations, or that every source in either external repository was read.
- The recorded detector-conflict counts (85 minor hits, 46 prescribed tracked capitals, one chart false positive) are task-supplied conflict data, not independently reproduced here; the exact chart CSS class name is `UNKNOWN`.
- No external script (`detect.js`, `record.js`, `contrast.mjs`, evals runner) was executed; size/line counts and exported names are static readings of the offline copies. No claim is made about upstream `cb36b17` / `1a49b22` beyond those copies.
- This is not legal advice; licence statements reflect the repository licence/notice text as read, including that Apple HIG text is excluded from MIT.
- No claims are made about runtime performance, visual scores, or triggering behavior of the proposed mode.

## 12. Open Questions

No consolidated key question remains unanswered. Open implementation questions for the follow-up build are: choose the final `backendKind` value and exact narrow alias list when adding the registry entry; confirm whether the contrast checker is shared (if more than one mode runs it) or mode-local; and obtain a real defective screen plus healthy control for the falsifiable test. The chart false-positive CSS class name remains `UNKNOWN` until the detector is rerun or the hit is reproduced.

## 13. Falsifiable Evidence Test (Question f)

One defective real screen plus one healthy control, snapshots frozen before the run. Run the mode's audit+fix path and a baseline without the mode. Pass requires all of:

1. **Deterministic gates:** audit Critical findings on the defective screen drop to zero with zero new findings introduced; `check-contrast` passes every text pair; `wiring-check` reports zero missing links/fields/handlers/testids/ids/routes/files; the diff touches only the screen's files and preserves brand tokens unless an Ask-first change is listed.
2. **Blind judgment:** a fresh-context reviewer who did not write the edits sees before/after screenshots plus a one-line product description, identifies which came after, and names at least two improvements tied to criteria. A tie, wrong pick, or no criterion-tied reason is a fail.
3. **Healthy control:** the healthy screen is reported healthy with zero invented findings and receives no edits. Any edit or invented finding is a fail.

Store pre-registered thresholds, audit/contrast/wiring outputs and the reviewer verdict as artifacts so the result is reproducible. Any objective gate failure, blind-review failure or control failure fails the test. This avoids relying on self-reported repository scores. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:38]

## 14. Risks, Conflicts and Unknowns

- **Rule-ownership regression:** adding rules to the new mode would repeat the duplication `021` removed. Mitigation: criteria remain in sk-code-frontend; the mode owns procedure only.
- **False positives:** tracked-caps and chart asset rules need path scoping and waivers; a per-project waiver list is required so exceptions do not silently mutate style guides.
- **Licence risk:** never vendor `references/hig/` or `hig-lookup.md`; retain MIT notices for copied code and rewrite prose with attribution.
- **Maintenance risk:** carrying the 975 KB detector and its coupled record script would add large third-party surface for rules sk-design does not need; the small scripts avoid that.
- **Evidence gap:** no real-screen test has been run; the mode cannot be claimed to improve screens until the two-screen test passes. Unknown items: exact chart false-positive CSS class, final backendKind/alias choices, runtime behavior of proposed scripts.

## 15. Implementation Phases

1. **Phase 1 — Boundary and docs:** settle `sk-design/SKILL.md:29` wording, update hub mode tables/description to the four-mode set, and record the ownership rule against `021`.
2. **Phase 2 — Mode packet:** create `SKILL.md`, `ROUTER.md`, `README.md`, adapted references and changelog/manual playbook.
3. **Phase 3 — Tooling:** implement `audit.cjs`, `wiring-check.cjs`, `check-contrast.cjs` with node tests and MIT/third-party notices.
4. **Phase 4 — Registration and command:** update `mode-registry.json`, `hub-router.json`, `ROUTER.md`, `graph-metadata.json`, `description.json`/`leaf-manifest.json`, add `/design:improve` command/metadata, mirrors, and design-agent path.
5. **Phase 5 — Verification:** run hub/mode checks and the two-screen falsifiable test; publish artifacts and verdict.

## 16. References

- `.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md`
- `.skilled/skills/sk-design/SKILL.md`
- `specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md` and `002-retire-fundamentals/implementation-summary.md`
- `.skilled/agents/design.md`
- `.skilled/skills/sk-design/shared/scripts/README.md`
- `.skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md`
- `.skilled/skills/sk-design/sk-design-chart/references/design-md-theming.md`
- `.skilled/skills/sk-design/sk-design-diagram/SKILL.md`
- `.skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md`
- `.skilled/skills/sk-design/{mode-registry.json,hub-router.json,command-metadata.json,graph-metadata.json,ROUTER.md}`
- `.skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md`
- `specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/{LICENSE,docs/detector.md,skills/unslop-anything/SKILL.md,reference/*.md,scripts/*,src/test/page-tells.test.ts,docs/examples/opus-5.5/bakery/run1/report.md}`
- `specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/{LICENSE,NOTICE.md,SKILL.md,scripts/contrast.mjs,evals/README.md}`
- `specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/implementation-summary.md`

## 17. Evidence Artifact Index

- `deep-research-config.json` — run configuration and scope.
- `deep-research-strategy.md` — strategy and answered-question state.
- `deep-research-state.jsonl` — gateway projection of iteration records.
- `iterations/iteration-001.md` … `iteration-005.md` — per-iteration narratives.
- `deltas/iter-001.jsonl` … `iter-005.jsonl` — per-iteration structured findings/citations.
- `evidence/iter-001.json` … `iter-005.json` — citation/evidence seals.
- `findings-registry.json` — reducer-built registry (33 key findings, 0 open questions).
- `deep-research-dashboard.md` — reducer-built dashboard.
- `research.md` — this synthesis.
