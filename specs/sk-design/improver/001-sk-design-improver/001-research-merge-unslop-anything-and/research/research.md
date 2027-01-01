---
title: "Research: one sk-design-improver mode from unslop-anything and apple-design-skill"
description: "What to take from two external design skills, what the new mode owns, which scripts it needs and how to prove that it works."
trigger_phrases:
  - "sk-design-improver research"
  - "merge unslop-anything and apple-design-skill"
importance_tier: "important"
contextType: "research"
---
# Research: one sk-design-improver mode from unslop-anything and apple-design-skill

## 1. Verdict

Build `sk-design-improver` as a small workflow mode with no new script in its first version. It owns the way a screen is improved: read, diagnose, agree the change, fix, check and show before and after. The rules it judges by stay in `sk-code-frontend`, so no rule gets a second owner.

Two models researched this for five iterations each. They agree on the mode, on leaving out `detect.js` and `record.js` as they are and on never committing Apple's text. The lead checked the load-bearing claims against the files. Where this page differs from both models, it says so.

## 2. Method and sources

- Workers: `opencode/deepseek-v4.1-flash-free` at high and `mistral-5-flash` at max. Ten iterations in total, all stopped by the cap.
- Sources: offline copies of unslop-anything 4.1.0 (commit cb36b17) and apple-design-skill (commit 1a49b22), plus this repository. Paths under "unslop" and "apple" below are inside those copies, which git ignores.
- Lead checks: read the cited lines, reran `detect.js` offline on the four existing modes, compared two contrast functions and asked the skill advisor where three sample requests go.

## 3. Ownership (question a)

- `sk-code-frontend` owns the screen rules and a review pass over UI code. [SOURCE: .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md:512]
- The hub says that reviewing a screen belongs to `sk-code`. [SOURCE: .skilled/skills/sk-design/SKILL.md:29]
- An earlier packet removed `sk-design-fundamentals` because two design surfaces owned the same rules. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67]

**Settlement.** The improver owns the procedure and the evidence. `sk-code-frontend` owns every criterion. The hub line changes to say that improving an existing screen from diagnosis to checked fix is `sk-design-improver`, while deciding a value, a findings-only code review and building a component stay with `sk-code`.

Mistral drew the line between "screens as pictures" and code. That line does not hold, because the fixes are made in code. DeepSeek drew it between procedure and rules, which holds. But DeepSeek also planned a `tells.md` inside the new mode, which would be a second home for rules. New tells belong in `sk-code-frontend`, next to H39.

**Scope.** Real screens and pages only. Charts, diagrams and boards keep their own rules and checks.

## 4. What to take (question b)

| Source asset | Decision | Reason |
|---|---|---|
| unslop `SKILL.md` workflow and its unbending rules | Adapt | The strongest part. Keep controls, links and behaviour in place, never invent data, leave a healthy screen alone and never report a check that did not run |
| unslop `treatment.md`, `report.md` | Adapt | Heavy, light or healthy decides how much to change. The fix order starts at shared tokens. Before and after go in one report |
| unslop `tells.md`, `web.md` | Adapt into `sk-code-frontend` | Adds user friction, untrue content and the new tasteful default, which H39 covers only in part |
| unslop `chart.md` | Learn | A short list of accepted exceptions per project. Do not reuse the name `chart` |
| unslop `detect.js`, `record.js` | Do not copy | See section 6 |
| unslop `hook.js`, `cli`, `rust`, native guides, style presets, persona | Skip | Other platforms, installers or taste presets |
| apple `SKILL.md` review process | Adapt | Context first, then five lenses in a fixed order. Use the order, not the Apple rules |
| apple `contrast.mjs` | Skip | This repository already has the same arithmetic |
| apple `check-refs.mjs`, `tokens.md`, `web-build.md`, `apple-style.css`, `pt-br-copy.md`, `heritage.md` | Skip | They serve an Apple look, Portuguese copy or citations to Apple pages |
| apple `evals/` | Learn | Blind, shuffled grading and a pass mark set before the run |
| apple `references/hig/`, `hig-lookup.md` | Never commit | Apple's text, outside the MIT License |

**Licence.** Both repositories are MIT for their own text. `NOTICE.md` in the Apple skill says the licence does not cover Apple's guideline pages and leaves the question of publishing them to a lawyer. Write everything in our own words, credit both projects in the mode's README and keep the MIT notice with any passage or code that is copied. This is a reading of the licence files, not legal advice.

## 5. Shared folder and the other modes (question c)

- **Shared:** move nothing there now. It holds one renderer used by two modes. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:15]
- **md-generator:** the improver asks it to measure a live page when a project has no written tokens. Its anti-slop page stays the reading side. [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:30]
- **Chart and diagram:** the improver hands a weak chart or diagram on a screen to that mode and does not restyle it.
- **Loop artifact:** no connection beyond the same hand-off.
- **Contrast:** the improver calls `contrast` from the chart mode. [SOURCE: .skilled/skills/sk-design/sk-design-chart/scripts/color-gates.cjs:44] Moving that file to `shared` becomes worthwhile when the improver is built, as it then has a second user.

Running the unslop detector on our own modes shows why generic rules must not judge them:

| Mode | Hits | Largest groups |
|---|---|---|
| diagram | 86 | 46 tracked capitals, 24 template punctuation |
| md-generator | 34 | 20 emoji icons |
| loop-artifact | 25 | 20 tracked capitals |
| chart | 1 | A false positive |

The tracked capitals in diagrams are prescribed by our own guide. [SOURCE: .skilled/skills/sk-design/sk-design-diagram/references/foundations/style-guide.md:112] The chart hit, which both models left UNKNOWN, comes from the rule `welcome-back`. It reads the CSS class `.band-hi` as the greeting "hi".

## 6. Scripts (question d)

Both models proposed writing smaller versions of the detector and the wiring record. The lead recommends **neither in the first version**.

- **Detector:** 975,628 bytes and 57 rules, many for mobile stacks. A smaller copy still has to be written, tested and kept free of false alarms, and nothing measured shows that it finds what a careful read misses. Anyone who wants it can run the original tool separately.
- **Wiring record:** the 2,411 lines need `detect.js`. The idea is good: list the links, fields, handlers, test ids and routes before the edit and compare after it. In the first version this is a written step that reads the git diff.
- **Contrast:** already here. Our function and `contrast.mjs` both give 4.59 for white on `#0071ec`.

This is a judgment, not a measurement. The test in section 8 can overturn it: if the mode misses a tell or loses a control that a script would have caught, write that one check.

## 7. Files, routing and command (question e)

**New mode folder:** `SKILL.md`, `ROUTER.md`, `README.md`, `references/improve-workflow.md`, `references/report-format.md`, a changelog entry and a small manual playbook.

**Existing files to change:** the hub's `SKILL.md`, `ROUTER.md`, `README.md`, `mode-registry.json`, `hub-router.json`, `command-metadata.json`, `graph-metadata.json`, `description.json` and the generated `leaf-manifest.json`. Add the command `/design:improve` with its runtime mirrors, and an improve path in the design agent and its mirrors. [SOURCE: .skilled/agents/design.md:24]

**Routing is the risky part.** Both models warned that a registered mode is not yet a routed one, but neither checked where requests go now. Today the advisor sends "improve this screen so it looks less generic" and "make this landing page look less AI generated" to `sk-code`, with `sk-design` absent. `sk-code` also claims phrases such as "redesign the page". [SOURCE: .skilled/skills/sk-code/graph-metadata.json:403] Registering the mode is not enough. Some phrases must move, and "review the UI code of the login page" must still reach `sk-code`. The routing guide says the same: a green gate is not integration. [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:72]

## 8. Proof (question f)

Neither project shows an independent result. Unslop scores its own work, and the Apple skill publishes no eval results.

**The test:** one weak real screen and one healthy screen, each improved twice from the same commit and by the same model. One run uses the new mode and one uses only `sk-code`.

It passes only when all of these hold:

1. A reviewer who sees shuffled screenshots without labels prefers the improver's weak-screen result and gives a reason tied to a criterion.
2. No link, field, handler, test id or route is lost.
3. Every changed text pair meets its contrast minimum.
4. The healthy screen gets no edit beyond small refinements the mode offers first.

One screen pair can refute the mode but cannot prove a general gain. If the mode does not beat plain `sk-code`, do not ship it. Put the useful tells in `sk-code-frontend` and stop there.

Screenshots need a browser. On this operator's Mac that means a Linux container.

## 9. Recommendations

1. Add the missing tells to `sk-code-frontend`, in our words. This is useful even if the mode is never built.
2. Build the mode as workflow text only, with the hub, command, agent and routing changes.
3. Run the two-screen test before release and decide on that result.
4. Write a script only for a miss the test shows.

**Changed by the operator on 2027-01-01.** The detector, the page probe, a fresh-eyes reviewer and mobile coverage go into the first version, and the sign list lives in both skills. The phase 2 spec in `002-build-improver-mode/` holds the current scope. The sections above keep the original advice.

## Eliminated Alternatives

| Alternative | Why not |
|---|---|
| Copy `detect.js` or `record.js` | Large, coupled to each other and noisy on our own modes |
| Write small detector and wiring scripts first | No measured need yet |
| Take `contrast.mjs` | Duplicates code we have |
| Commit Apple's guideline pages | Outside the MIT License |
| Put the tell list in the new mode | Recreates the double ownership packet 021 removed |
| Use the improver on charts and diagrams | Their own guides prescribe what generic rules flag |
| No mode, only better rules | Kept as the fallback if the test fails |

## Divergence Map

No divergent pivots ran. The workers differed on three points, settled above: the ownership line (section 3), contrast code (section 6) and the home of shared checks (section 5).

## Supported Claims

All worker findings are graded "weak" because they rest on citations. The claims below were also checked by the lead.

1. `sk-code` owns screen review today. [SOURCE: .skilled/skills/sk-design/SKILL.md:29] (both workers, iteration 1)
2. Packet 021 removed a mode over double ownership. [SOURCE: specs/sk-design/hub-and-global/021-deprecate-fundamentals/spec.md:67] (both workers, iteration 1)
3. Apple's guideline text is outside the MIT License. Apple skill `NOTICE.md`, section "Apple's text" (both workers, iteration 2)
4. `record.js` needs `detect.js`. Unslop `record.js` line 5 (DeepSeek, iterations 2 and 4)
5. Working contrast code exists here. [SOURCE: .skilled/skills/sk-design/sk-design-chart/scripts/color-gates.cjs:44] (lead)
6. Improve requests reach `sk-code` today. Advisor output on three prompts (lead)

Corrected worker claims: DeepSeek said the hub still describes three modes, but it lists four. Mistral cited the diagram style guide at a path that does not exist, and the right one is in section 5.

## Non-Claims

- Nothing here shows that the mode improves a screen. No mode was built and no screen was tested.
- Stopping at the cap proves no convergence. The last new-information ratios were 0.74 and 0.88, against a threshold of 0.05.
- The reducer flags nine Mistral citations as unverified because the quotes did not match: f-iter003-001, f-iter003-003, f-iter003-006, f-iter003-007, f-iter003-008, f-iter005-003, f-iter005-005 and two in f-iter005-001. No claim above rests on them alone.
- Not every reference page of either project was read.

## 12. Open Questions

- Which real screens should the test use? The operator has to name them or approve a choice.
- Which phrases should move from `sk-code` to the new mode? This needs a routing replay during the build.

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10, five per worker
- Questions answered: all six prompts, tracked as 11 worker questions
- Last three ratios: DeepSeek 0.80, 0.76 and 0.74. Mistral 0.94, 0.94 and 0.88
- Convergence threshold: 0.05, recorded but not used to stop
- Divergence summary: no divergent pivots recorded

## References

- Worker reports: `lineages/deepseek-flash-free/research.md` and `lineages/mistral-5-flash/research.md`
- Merged registry: `findings-registry.json`
- Projects: https://github.com/erkamyaman/unslop-anything and https://github.com/dickwu/apple-design-skill
