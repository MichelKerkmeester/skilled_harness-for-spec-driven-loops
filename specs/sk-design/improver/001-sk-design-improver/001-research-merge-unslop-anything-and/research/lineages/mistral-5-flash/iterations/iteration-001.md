# Iteration 1: Ownership — what sk-design-improver should own (question a)

## Focus

Question (a) from the strategy key questions: what the new mode should own, and how that fits with sk-code-frontend (web-visual-hierarchy.md H37-H39 and the section 6 review pass), the design agent (.skilled/agents/design.md) and the completed 021-deprecate-fundamentals decision, given the sk-design SKILL.md still assigns deciding a value, reviewing a screen or building a component to sk-code. Selected interpretation: "ownership" means routing ownership of request classes, settled by deliverable and artifact class. Deferred alternative: ownership by skill folder location, which the 021 decision already rejected in substance.

## Actions Taken

1. Read the sk-design hub SKILL.md routing table and its exclusion line.
2. Read the design agent's four-path routing tree and DECIDE path definition.
3. Read web-visual-hierarchy.md H37-H39 and the section 6 review pass heading and tables.
4. Read the 021-deprecate-fundamentals spec rationale and decision record Q001/Q002.

## Findings

1. The sk-design hub today owns only design artifacts — a measured Style Reference, a chart, a diagram, a progress board — and states "Not here: deciding a value, reviewing a screen or building a component is `sk-code`." [SOURCE: .skilled/skills/sk-design/SKILL.md:29] [SOURCE: .skilled/skills/sk-design/SKILL.md:14]
2. The design agent already routes "Wants a value, a critique, or a change to an interface" to DECIDE -> sk-code-frontend visual references; its four paths are decide (sk-code-frontend), measure (sk-design-md-generator), chart and diagram. [SOURCE: .skilled/agents/design.md:66] [SOURCE: .skilled/agents/design.md:24]
3. sk-code-frontend's web-visual-hierarchy.md already carries the design-decision rules H37 (concept screens), H38 (decide the register) and H39 (name the default, then deviate on purpose); H39's pitfall list is effectively an anti-slop smell list (cream page with serif headline and terracotta accent, near-black page with one acid accent and a gradient, glass/blur/glow as decoration), and H38/H39 already cross-reference the sk-design-md-generator register notes and anti-slop notes. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279] [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:311]
4. The section 6 review pass is an audit over UI code, not over a rendered picture: accessibility tables plus visual and component checks, each finding naming a file, a line, the criterion and the fix. It is owned by sk-code-frontend. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:510]
5. The completed 021-deprecate-fundamentals decision removed sk-design-fundamentals because "Two design surfaces owned the same rules", and its operator decisions were Q001 delete sk-design-fundamentals and remove every route to it, and Q002 fold the slides, print and document guidance into chart and diagram instead of sk-code-frontend. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67] [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37]
6. [INFERENCE: based on findings 1-5] Proposal to settle the conflict by deliverable and artifact class: sk-design-improver owns design-quality improvement of design artifacts and of screens as pictures — a critique report, a revised artifact and before/after evidence, with detector-style checks scoped to rendered artifacts and mockups. sk-code keeps value decisions, the section 6 UI-code review pass and component builds. The sk-design SKILL.md line 29 exclusion should be amended to name the new lane so a screen-improvement request routes to the mode, while the mode's checks stay artifact-scoped and never UI-code-scoped, which is what keeps the duplicate ownership that 021 removed from being re-created.

## Ruled Out

- Ownership by folder location (put the mode under sk-code or under sk-design and let location decide): rejected because 021 already showed location-based ownership produced two surfaces owning the same rules (spec.md:67).
- Having the new mode run the section 6 UI-code review pass itself: rejected because that pass is an audit over UI code owned by sk-code-frontend (web-visual-hierarchy.md:510); duplicating it would recreate the conflict.

## Dead Ends

- None definitively eliminated this iteration; the H37-H39 and section 6 reads were productive, not dead ends.

## Edge Cases

- Ambiguous input: "ownership" could mean folder location or request routing; selected request routing by deliverable, deferred the folder reading.
- Contradictory evidence: the sk-design SKILL.md line 29 exclusion contradicts any plan for a mode that reviews screens; recorded as the conflict to settle, not smoothed over.
- Missing dependencies: none.
- Partial success: none; all four planned reads succeeded.

## Sources Consulted

- .skilled/skills/sk-design/SKILL.md:14,29
- .skilled/agents/design.md:24,66-67,92
- .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:279-313,510-516
- specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67
- specs/sk-design/hub-and-global/021-deprecate-fundamentals/decision-record.md:37-38

## Assessment

- New information ratio: 1.0 (6 of 6 findings new; first pass on this focus)
- Questions addressed: (a) Ownership
- Questions answered: (a) Ownership — evidence gathered and a settlement proposal made; the SKILL.md amendment itself is implementation work outside this research.

## Reflection

- What worked and why: reading the owning surfaces side by side (hub SKILL.md, design agent routing tree, H37-H39, section 6, 021 decision) showed the conflict is a routing-boundary conflict, not a missing-content conflict, because the anti-slop smells already exist inside sk-code-frontend (H39 pitfall list) and cross-reference md-generator.
- What did not work and why: nothing failed; the only limit is that the 021 "why" fields in the decision record say "Not stated", so the operator's reasoning is inferred from spec.md:67 rather than quoted.
- What I would do differently: none; next iteration moves to the per-asset inventory (question b).

## Recommended Next Focus

Iteration 2: question (b) — inventory every reference, script, hook and check in external/unslop-anything and external/apple-design-skill (rg --no-ignore, bounded windows, never the whole detect.js), classify each as adapt / learn from / skip with reason and licence treatment, starting from both repos' top-level listings and NOTICE.md files.
