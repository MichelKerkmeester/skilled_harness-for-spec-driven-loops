# Iteration 3: (c) shared/ placement, mode connections, anti-slop overlap, detector conflict

## Focus

Question (c): which parts belong in `.skilled/skills/sk-design/shared`, how the chart, diagram, md-generator and loop-artifact modes connect to the new mode, the overlap with `sk-design-md-generator/references/design-knowledge/anti-slop-principles.md`, and the known detector conflict (85 minor hits on the diagram skill, 46 of them tracked capitals the diagram style guide prescribes, one false positive on a chart CSS class). Selected interpretation: "connect" means artifact flow and shared-script placement; router configuration detail is deferred to question (e). Deferred alternative: a full router-signal design, which iteration 4 covers.

## Findings

1. **`shared/` already exists with a defined role: packet-wide jobs.** `.skilled/skills/sk-design/shared/scripts/` holds one script, `render-screenshots.cjs`, plus a README stating "This folder owns one job for the whole `sk-design` packet: turn each HTML form under an assets root into a PNG at the same relative path under a screenshot root." The chart mode calls it at a fixed window, the diagram mode with `--full-page`. Verdict: any script more than one mode needs (detector, contrast check, citation check) belongs in `shared/scripts/`; mode-specific references stay inside the mode. [SOURCE: .skilled/skills/sk-design/shared/scripts/README.md:14-20]
2. **The mode registry and hub router have a fixed shape a fifth mode must match.** `mode-registry.json` lists four modes, each with `workflowMode`, `command` (`/design:extract`, `/design:diagram`, `/design:chart`, `/design:board`), `packetKind: "workflow"`, `backendKind` (`surface-router` for md-generator, `template-scaffold` for the other three) and `aliases`. `hub-router.json` adds `routerPolicy` (`defaultMode: null`, `ambiguityDelta: 1`, an ordered `tieBreak`, outcomes `single`/`orderedBundle`/`defer`) and `routerSignals` per mode (weight 4 for md-generator, 3 for the others, plus `classes` and `resources`). Verdict: sk-design-improver joins as a fifth entry in both files with its own command, aliases, weight and vocabulary class; detail deferred to question (e). [SOURCE: .skilled/skills/sk-design/mode-registry.json] [SOURCE: .skilled/skills/sk-design/hub-router.json]
3. **The anti-slop overlap is a three-way split by side, not a duplication.** md-generator's `anti-slop-principles.md` (59 lines) declares itself the reading side: "For avoiding a generic look while designing a screen, see rule H39 in `sk-code-frontend`'s `references/web-visual-hierarchy.md`. This file stays the reading side." H39 is the designing side (owned by sk-code-frontend per iteration 1). unslop's `tells.md` is the critique side. The vocabularies already overlap in substance: anti-slop principle 5 "Ornamental numbering is a smell. `01 / 02 / 03`" matches unslop rule `decorative-numbering`, and "Spend the free axis deliberately" matches the `slop-gradient`/`default-accent` family. Verdict: the improver takes the critique side; the shared vocabulary (tell names, rule ids) should live in one shared design-knowledge file that extraction, critique and design all reference, so the same smell is named the same way on all three sides. [SOURCE: .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:24-40] [SOURCE: external/unslop-anything/skills/unslop-anything/reference/tells.md:1-5] [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js rule id list, 57 ids]
4. **The tracked-capitals conflict is verified at both ends.** detect.js rule `tracked-caps-label` (line 9981, family `looks-generated`, severity `minor`) carries the message "Small label in tracked capitals, the eyebrow above every section." and fires on `uppercase` plus `tracking-*` class combinations. The diagram style guide prescribes exactly that pattern at `style-guide.md:112`: "| `eyebrow` | Geist Mono | 7–8px | 500, tracked 0.18em, uppercase | Type tags, axis labels |". This collision explains the 46 tracked-capital hits among the 85 minor hits on the diagram skill. The rule already carries contextual exceptions (table column headers per issue #500, large text at text-xl and up), which shows exceptions belong in rule context or project config, not in rule deletion. [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js:9981-9986] [SOURCE: .skilled/skills/sk-design/sk-design-diagram/references/foundations/style-guide.md:112-113]
5. **The exception mechanism already exists upstream and resolves the conflict without weakening the rule.** unslop SKILL.md step 1: the project chart records "accepted exceptions, off limits, brand decisions. Do not re-flag anything it accepts", and config.json files merge their `ignoreRules` and `ignorePaths` lists. Step 7: "Verify every hit in context before reporting it: a hit is evidence, not a finding", with exit code 2 meaning findings and exit code 1 meaning the scan checked nothing or not everything. Verdict: the improver adopts a project-level accepted-exceptions record so a prescribed style (the diagram eyebrow) is recorded once and never re-flagged, while the rule keeps firing on genuine generated eyebrows elsewhere. [SOURCE: external/unslop-anything/skills/unslop-anything/SKILL.md:38] [SOURCE: external/unslop-anything/skills/unslop-anything/SKILL.md:44]
6. **Name collision warning: unslop's `chart` is not sk-design-chart.** unslop's `chart` command writes `.unslop-anything/chart.md`, the project's standing context (platforms, stack, top tasks, brand decisions, accepted exceptions). sk-design-chart is the data-chart mode behind `/design:chart` with aliases like "create a chart" and "chart this data". Verdict: the improver's project-context or exceptions file must not be named `chart.md` inside the sk-design packet; a distinct name (for example `design-context.md` or `accepted-exceptions.md`) avoids router confusion with the chart mode's aliases. [SOURCE: external/unslop-anything/skills/unslop-anything/SKILL.md:24-30] [SOURCE: .skilled/skills/sk-design/mode-registry.json, sk-design-chart aliases]
7. **The chart CSS class false positive could not be pinned exactly: UNKNOWN.** Candidates examined and eliminated with evidence: `off-grid-spacing` requires Tailwind bracket syntax like `mt-[13px]` (detect.js:15941-15956) and chart templates use plain CSS; `token-sprawl` fires at 9 or more corner radii or 7 or more font weights in one file, while `bar-list.html` defines 5 radius custom properties and 2 font weights; `status-dot` matches component patterns (MUI `Badge variant="dot"` and equivalents, detect.js:8103 onward), not plain CSS classes; `tracked-caps-label` finds no `text-transform: uppercase` or `letter-spacing` anywhere in the chart templates; `default-font` exempts pairings ("none when a second family is loaded too: a display face plus Inter for UI is a pairing", detect.js:7795-7800) and all 29 chart templates set `font-family: CursorGothic, Inter, system-ui, ...` (for example bar-list.html:82). The exact class remains UNKNOWN pending an actual detector run, which this iteration did not perform. [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js:7795-7800, 8103-8110, 15941-15956] [SOURCE: .skilled/skills/sk-design/sk-design-chart/assets/templates/bar-list.html:21, 82, 118]
8. **Connection proposal (inference): the improver consumes the other modes' artifacts and shares their checks.** md-generator extracts a Style Reference (reading side), chart and diagram produce HTML forms plus screenshots rendered by the shared `render-screenshots.cjs`, loop-artifact produces progress boards. The improver reviews those artifacts against the shared tell vocabulary and the shared scripts, and records accepted exceptions where a mode's own style guide prescribes what the detector flags. Placing the detector and the exceptions record in `shared/` lets every mode's output be checked with the same rules instead of each mode growing its own copy. [INFERENCE: based on findings 1, 2, 3 and 5]

## Ruled Out

- Deleting or weakening `tracked-caps-label` to silence the diagram hits: the rule is correct for generated web eyebrows; the diagram prescription is a deliberate style exception that the upstream accepted-exceptions mechanism already handles.
- Putting the detector inside one mode's scripts folder: the conflict spans chart and diagram, so the script belongs in `shared/scripts/` beside `render-screenshots.cjs`.
- Running detect.js against the repository skills to pin the exact chart CSS class: not performed; the dispatch supplied the hit counts as known facts and executing the external 976 KB script was not needed for the classification.
- Treating anti-slop-principles.md as redundant with unslop's tells.md: they serve different sides (reading vs critique) and the overlap is vocabulary, not function.

## Dead Ends

- Pinning the exact chart CSS class false positive by static reading: five candidate rules eliminated with evidence; the remaining possibility needs an actual detector run. Recorded as UNKNOWN rather than guessed.

## Edge Cases

- Ambiguous input: "how should the modes connect" has two readings (artifact flow vs router configuration); selected artifact flow and shared placement, deferred router detail to question (e).
- Contradictory evidence: the detector flags tracked capitals as a generated tell while the diagram style guide prescribes them; both preserved with citations, resolution proposed through accepted exceptions rather than declaring either side wrong.
- Missing dependencies: the exact chart CSS class behind the one false positive; fallback was eliminating five candidate rules with file evidence and marking the item UNKNOWN.
- Partial success: none; all planned reads succeeded.

## Sources Consulted

- .skilled/skills/sk-design/shared/scripts/README.md:1-30
- .skilled/skills/sk-design/mode-registry.json (full parse)
- .skilled/skills/sk-design/hub-router.json (full parse)
- .skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/anti-slop-principles.md:1-40
- .skilled/skills/sk-design/sk-design-diagram/references/foundations/style-guide.md:1-12, 112-113
- .skilled/skills/sk-design/sk-design-chart/assets/templates/ (class and token surveys over bar-list.html, daily-range.html, box-plot.html and others)
- external/unslop-anything/skills/unslop-anything/scripts/detect.js:7795-7860, 8103-8125, 9981-10040, 15941-15975 (bounded windows)
- external/unslop-anything/skills/unslop-anything/SKILL.md:24-44
- external/unslop-anything/skills/unslop-anything/reference/tells.md:1-20
- rg rule-id list over detect.js (57 ids)

## Assessment

- New information ratio: 0.94 (7 of 8 findings fully new; finding 4 partially new because the conflict itself was dispatch-stated, its root cause and both-side citations are new)
- Questions addressed: (c)
- Questions answered: (c), with one sub-item (exact chart CSS class) marked UNKNOWN

## Reflection

- What worked and why: verifying the conflict at both ends (rule text at detect.js:9981 and prescription at style-guide.md:112) turned a dispatch-reported conflict into a cited, mechanistic explanation; reading the upstream exception mechanism (SKILL.md:38, 44) supplied the resolution pattern instead of inventing one.
- What did not work and why: hunting the exact chart CSS class by static reading eliminated five candidates but could not converge; root cause is that the hit depends on the detector's full pattern set interacting with one specific template, which needs an execution, not more reading.
- What I would do differently: budget the false-positive hunt earlier and cap it at three candidate rules, then mark UNKNOWN immediately.

## Recommended Next Focus

Questions (d) and (e): whether detect.js (57 rules, 17,074 lines), record.js (2,411 lines) and contrast.mjs (306 lines) are taken as they are or written smaller, weighing size, maintenance, offline use and false positives; and the mode's files, router signals, command and checks following mode-registry.json, hub-router.json and skill-hub-routing.md.
