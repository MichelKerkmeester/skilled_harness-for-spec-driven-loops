# Iteration 1: Ownership boundaries and the sk-code conflict

## Focus

Question 1: what should sk-design-improver own, and how does it settle the existing conflict with sk-code-frontend (web-visual-hierarchy.md H37-H39 and section 6 review pass), the design agent, and the completed 021-deprecate-fundamentals decision?

## Actions Taken

1. Read `.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md` around H37-H39 (lines 279-308) and section 6 THE REVIEW PASS (lines 510-654).
2. Read `.skilled/skills/sk-design/SKILL.md` (mode table line 22-27 and the "Not here" line 29) and `description.json`.
3. Read `.skilled/agents/design.md` path list (line 24, steps 2a/2b/2c at lines 98/112/128).
4. Read `specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md` (Q001/Q002 at lines 37-38) and `002-retire-fundamentals/implementation-summary.md` (lines 53-57, 63-74).
5. Read `.skilled/sk-design/ROUTER.md` and `skill-hub-routing.md` for how a mode must land on the hub surfaces.
6. Read the earlier Hallmark research implementation summary for the precedent "adapt, don't replace; no sixth mode" and its licensing approach.

## Findings

- **F1 (owner of criteria is sk-code-frontend).** `web-visual-hierarchy.md` already owns screen value rules (H37 concept screens, H38 register, H39 deliberate deviation) and the section 6 review pass, which "names a file, a line, the criterion it violates and the fix". `sk-design/SKILL.md:29` says "Not here: deciding a value, reviewing a screen or building a component is `sk-code`." So sk-design-improver must not restate design criteria; it must own the audit-and-fix **procedure** (scoping screens, scoring, triage, report format, verify loop) and load criteria from existing owners. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510] [SOURCE: .skilled/skills/sk-design/SKILL.md:29]
- **F2 (021 settled duplication precedent).** Q001 deleted `sk-design-fundamentals` once useful content moved to sk-code-frontend; Q002 folded non-screen guidance (slides/print/document, chart/diagram colour and type) inline into chart and diagram. The implementation summary says a design request now reaches "one of three modes" and "one owner holds each rule". A new improve mode is only consistent with 021 if it adds a workflow, not a fifth rule copy; adding it also requires updating the hub surfaces that still describe the mode set. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37] [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/002-retire-fundamentals/implementation-summary.md:57]
- **F3 (design agent four-path split).** `.skilled/agents/design.md:24` defines four paths: decide via sk-code-frontend references, measure via sk-design-md-generator, chart, diagram. An improve path does not exist; without an explicit wiring in the agent (and its `.claude` mirror), a design-agent screen-improvement request keeps landing on the decide path. [SOURCE: .skilled/agents/design.md:24]
- **F4 (settlement proposal).** Make sk-design-improver an orchestration mode with two entry lanes: `audit` (reads screen/code, loads sk-code-frontend criteria + measured tokens, emits prioritised findings with file, line, criterion, fix) and `fix` (applies and re-checks). Rewrite the SKILL.md "Not here" line to: deciding a value and the review criteria belong to sk-code-frontend; the screen-improvement workflow belongs to sk-design-improver. Leave H37-H39 and section 6 unchanged as the criteria source. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279] [SOURCE: .skilled/skills/sk-design/SKILL.md:29]
- **Prior art reuse.** The archived Hallmark study concluded "Adapt, don't replace ... No 6th mode, no new commands" for that skill, but Hallmark's verbs mapped onto existing modes; these two skills add an audit-then-fix workflow with tooling, so a thin new mode is the candidate (to be tested against the "does this fit an existing mode" question in later iterations). [SOURCE: specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research/implementation-summary.md:57]

## Questions Answered

- Q1 (partial-to-full): ownership split proposed — sk-design-improver owns the audit/fix procedure and report; sk-code-frontend owns values and review criteria; sk-design-md-generator owns measurement; design agent gains an improve path.

## Questions Remaining

- Q2 asset disposition and licence.
- Q3 shared layer and mode connections.
- Q4 tooling adopt vs build.
- Q5 mode shape, router signals, command, checks, falsifiable evidence.

## Recommended Next Focus

Question 2: inventory every unslop-anything and apple-design-skill reference, script, hook and check, and assign adapt/learn/skip plus licence treatment (especially Apple HIG text in references/hig/ not covered by MIT).
