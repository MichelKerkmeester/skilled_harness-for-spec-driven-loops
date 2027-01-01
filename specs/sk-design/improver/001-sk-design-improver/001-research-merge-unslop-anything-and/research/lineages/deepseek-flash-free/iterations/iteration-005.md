# Iteration 5: Mode shape, router signals, command, checks and falsifiable evidence

## Focus

Question 5: what are the mode's files, router signals, command and checks (following existing sk-design modes, mode-registry.json, hub-router.json and skill-hub-routing.md), and what small test could show the mode improves a real screen and fail if it does not?

## Actions Taken

1. Inspected a mode packet tree (`sk-design-loop-artifact`: SKILL.md, ROUTER.md, README.md, DESIGN.md, references/, scripts/, changelog/, manual-testing-playbook/) and its frontmatter.
2. Read `mode-registry.json` entry shape and `hub-router.json` routerSignals/vocabularyClasses/tieBreak structure; read hub SKILL.md/README mode tables and the compiled-route and vocabulary-reach references.
3. Read `command-metadata.json` `/design:board` entry and `.skilled/commands/design/board.md`; listed command mirrors in `.claude/commands/design`, `.codex/prompts`, `.pi/prompts`, `.vibe/prompts`, and `.opencode/commands/design` (symlink to `.skilled/commands/design`).
4. Read `skill-hub-routing.md` (two stages, registered is not routed, check the hub you changed, keep aliases narrow).
5. Read apple `evals/README.md`, `evals/cases.json` head, `run_evals.py` head, and the unslop bakery example report for evidence quality.

## Findings

### Mode files and surface changes

- **F1 (mode packet).** Create `.skilled/skills/sk-design/sk-design-improver/` with:
  - `SKILL.md` (frontmatter: name, description, `allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]`, version `1.0.0.0`, `metadata.packetKind: workflow`; body: when to use, routing, audit/fix workflow, severity/report format, rules)
  - `ROUTER.md` (stage-two machine router + intent signals/resource map)
  - `README.md` (overview, quick start, checks)
  - `references/`: `tells.md`, `report.md`, `treatment.md`, `review-lenses.md`, `code-audit.md` (web-adapted, MIT-attributed prose)
  - `scripts/`: `audit.cjs`, `wiring-check.cjs`, `check-contrast.cjs`, `tests/`, `README.md`
  - `changelog/v1.0.0.0.md`, `manual-testing-playbook/`
  - No `assets/` or `DESIGN.md` needed: the mode emits reports and edits, not its own visual artifact.
  - Hub mode tables (`SKILL.md`, `README.md` "The Four Modes"), `description.json`, and `leaf-manifest.json` (regenerated) must name the new mode. [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:2]

- **F2 (registration surfaces).** `mode-registry.json` adds an entry shaped like the others: `workflowMode: "sk-design-improver"`, `packetKind: "workflow"`, `backendKind` (existing workflow value, e.g. `template-scaffold`, or the registry-approved backend for scripted modes), `toolSurface` (Read/Write/Edit/Bash/Grep/Glob; Task forbidden; mutatesWorkspace true), `packet`/`packetSkillName: "sk-design-improver"`, `command: "/design:improve"`, narrow `aliases` ("improve this screen", "audit this page", "design audit", "screen critique", "unslop"), `advisorRouting.routingClass: "metadata"`. `hub-router.json` adds `routerSignals["sk-design-improver"]` with a vocabulary class and resources `["sk-design-improver/SKILL.md"]`, adds its keywords under `vocabularyClasses`, and appends it to `routerPolicy.tieBreak`; `ROUTER.md` adds an IMPROVE intent signal and resource map; `graph-metadata.json` adds only the new intent phrases (never bare `design`) and proof runs through `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs`. [SOURCE: .skilled/skills/sk-design/mode-registry.json:167] [SOURCE: .skilled/skills/sk-design/hub-router.json:20]

- **F3 (command and mirrors).** Add `.skilled/commands/design/improve.md` (same five-part shape as `board.md`: purpose, owned assets, execution targets, presentation boundary, instructions) and an entry in `command-metadata.json` (`command: "/design:improve"`, `ownerMode: "sk-design-improver"`, description, argumentHint, mutating, gate3_location, userIntent job/ownedSignals, choreography pointing at improve.md and skill `sk-design-improver`). Mirror the command to `.claude/commands/design/improve.md`, `.codex/prompts/design-improve.md`, `.pi/prompts/design-improve.md`, `.vibe/prompts/design-improve.md`; `.opencode/commands/design` is already a symlink to `.skilled/commands/design`, so no separate copy. Update the design agent path list (`.skilled/agents/design.md` and its mirrors) and version/changelog. [SOURCE: .skilled/skills/sk-design/command-metadata.json:129]

- **F4 (checks).** Mode-local checks: `node --test .skilled/skills/sk-design/sk-design-improver/scripts/tests/*.test.mjs`, audit fixture checks (including a fixture proving tracked-caps skips chart/diagram asset paths), contrast math tests, and wiring snapshot round-trip. Hub checks: parent-skill gate run with the explicit hub path, replay of both routing stages with `node .skilled/bin/compiled-route.cjs --hub sk-design` for one improve request and one out-of-domain phrase per new alias, `ci-router-vocabulary-reach.cjs` on the new phrases, and hub README verification commands. [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:1]

### Falsifiable evidence

- **F5 (current evidence is weak).** apple-design-skill's own eval runner has 16 Portuguese prompt cases, three arms (none/upstream/merged), blind grading and a predeclared decision rule (merged must beat upstream and none on at least 11 of 16), but its README explicitly says it measures answers to prompts rather than real screens and does not measure triggering, and some grading (ranking, citations) is human-read. unslop-anything publishes author-run before/after examples (e.g. nine-loaves report starting at 14/24) that are code-only and state "Nothing was rendered". Neither shows a controlled improvement on a real screen. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:23] [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/unslop-anything/docs/examples/opus-5.5/bakery/run1/report.md:10]

- **F6 (proposed small test that can fail).** One defective real screen plus one healthy control screen, snapshots frozen before the run. Run sk-design-improver's audit+fix path and a baseline without the mode. Pass requires all of:
  1. deterministic checks: audit findings on the defective screen drop to zero Critical + zero new findings introduced; `check-contrast` passes every text pair; `wiring-check` reports zero missing links/fields/handlers/testids/ids/routes/files; diff touches only the screen's own files and keeps brand tokens unless an Ask-first change is listed;
  2. blind judgment: a fresh-context reviewer who did not write the edits sees before/after screenshots plus a one-line product description, identifies which came after, and names at least two improvements tied to criteria (tie, wrong pick, or no named criteria = fail);
  3. control: the healthy screen is reported healthy with zero invented findings and receives no changes (any edit or invented finding = fail).
  Store the pre-registered thresholds, audit/contrast/wiring outputs and reviewer verdict as artifacts so the result is reproducible. The test can fail on the objective gates, the blind review, or the healthy control, and it does not rely on the repository's own score claims. [SOURCE: specs/sk-design/improver/001-sk-design-improver/001-research-merge-unslop-anything-and/external/apple-design-skill/evals/README.md:27]

## Questions Answered

- Q5 answered: mode packet shape, hub registration surfaces, command/mirrors, checks, and a falsifiable two-screen test.

## Questions Remaining

- None of the five key questions remains open; all are answered with citations.

## Recommended Next Focus

Synthesis: compile `research.md` from iterations 1-5, consolidate the findings, and close out with `stopReason: maxIterationsReached`.
