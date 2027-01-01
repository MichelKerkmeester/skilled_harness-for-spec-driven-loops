# Iteration 4: (d) detector size vs smallest build, (e) mode files, router signals, command, checks

## Focus

Two questions in one iteration, both near the end of the budget. (d): whether detect.js (57 rules), record.js and contrast.mjs are taken as they are or written smaller, weighing size, maintenance, offline use and false positives. (e): the mode's files, router signals, command and checks, following the existing sk-design modes, mode-registry.json, hub-router.json and skill-hub-routing.md. Selected interpretation: "smallest build that works" is measured against this repository's own script-size norms, not against the external repositories' norms.

## Findings

1. **Size against repository norms decides most of question (d).** detect.js is 975,628 bytes and 17,074 lines, about 5x the largest script anywhere in the sk-design packet (sk-design-chart/scripts/check-corpus.cjs, 3,698 lines) and about 73x the shared-script norm (shared/scripts/render-screenshots.cjs, 238 lines). record.js is 141,292 bytes and 2,411 lines, inside the packet's range but at its top. contrast.mjs is 10,461 bytes and 306 lines, matching the shared-script norm. [SOURCE: wc -c and wc -l over external/unslop-anything/skills/unslop-anything/scripts/detect.js, record.js, external/apple-design-skill/scripts/contrast.mjs, .skilled/skills/sk-design/shared/scripts/render-screenshots.cjs, .skilled/skills/sk-design/sk-design-chart/scripts/check-corpus.cjs]
2. **Most of detect.js's rule stacks are dead weight for this packet.** Rules carry a `stacks` array (for example tracked-caps-label: `["js", "web", "css", "swift", "kotlin", "xml", "dart"]`), and the 57 rules cover SwiftUI, UIKit, Compose, Flutter, React Native and server templates. The sk-design packet's artifacts are HTML templates, CSS and markdown (chart and diagram templates, DESIGN.md, progress boards), so the mobile and server-template stacks cannot fire on anything this packet produces. [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js:9984] [SOURCE: external/unslop-anything/docs/detector.md:5]
3. **Taking detect.js as-is imports a dual-maintained codebase.** unslop-anything maintains a Rust port of the detector (rust/ with Cargo.toml, DECISIONS.md, compat/) beside the JavaScript one, and the sk-design packet has no Rust toolchain convention. [SOURCE: directory listing of external/unslop-anything/rust/] [SOURCE: external/unslop-anything/README.md:48]
4. **The false-positive cost is concrete, not hypothetical.** The tracked-caps-label rule fires on the diagram style guide's prescribed eyebrow (46 of the 85 minor hits, iteration 3 finding 4), which shows a general-purpose rule set collides with this packet's own prescribed styles; a smaller rule set chosen for this packet's artifact classes, plus an accepted-exceptions record, controls that cost. [SOURCE: .skilled/skills/sk-design/sk-design-diagram/references/foundations/style-guide.md:112] [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/detect.js:9981-9985]
5. **Verdict for (d): contrast.mjs adapt as-is, record.js rewrite smaller, detect.js write smaller.** contrast.mjs (306 lines, no dependencies, exit 1 on failure for CI, Node 18+) matches repository norms and its WCAG checks apply to any HTML artifact, so it transfers nearly whole. record.js's wiring concept (record links, fields, handlers, ids before a treatment; --check that nothing recorded went missing) is valuable for improving a screen without breaking it, but its 2,411 lines cover mobile stacks this packet does not produce; a rewrite scoped to HTML forms (links, buttons, form actions, ids) is a few hundred lines. detect.js should be written smaller: a no-dependency offline script in shared/scripts/ carrying the web/CSS subset of rules that match this packet's artifact classes (candidates: slop-gradient, default-accent, default-font, tracked-caps-label with its contextual exceptions, emoji-icon, decorative-numbering, edge-stripe, off-grid-spacing, em-dash, oops-error, buzzword-copy, img-no-alt, focus-removed, clickable-div), keeping the exit-code contract (2 = findings, 1 = error or unchecked, 0 = clean) and the triage rule "a hit is evidence, not a finding". Smallest build that works wins. [SOURCE: external/apple-design-skill/scripts/contrast.mjs:1-16] [SOURCE: external/unslop-anything/skills/unslop-anything/scripts/record.js:11-22] [SOURCE: external/unslop-anything/skills/unslop-anything/SKILL.md:44] [INFERENCE: based on findings 1-4]
6. **The mode file shape is fixed by the existing modes.** sk-design-loop-artifact, the smallest mode, carries SKILL.md (frontmatter with name, description, allowed-tools, version, metadata.packetKind; body with a one-line command, keyword triggers, WHEN TO USE, SMART ROUTING), ROUTER.md holding the machine router under `## MACHINE ROUTER`, plus README.md, references/, scripts/, assets/, changelog/, manual-testing-playbook/ and DESIGN.md. skill-hub-routing.md:55 states the split: "A packet's `SKILL.md` keeps only short routing prose and a link to it, so a router edit belongs in the `ROUTER.md`, never in `SKILL.md`." [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:1-30] [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:36] [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:55]
7. **Registration is multi-surface, and registered is not routed.** A new mode must land on: mode-registry.json (workflowMode, command, packetKind, backendKind, aliases, advisorRouting.routingClass), hub-router.json (routerSignals with weight, classes, resources; routerPolicy tieBreak; vocabularyClasses), command-metadata.json (command, ownerMode, description, argumentHint, mutating, gate3_location, ask_first, userIntent with job, ownedSignals, notOwned, choreography), the hub's graph-metadata.json vocabulary, the hub SKILL.md mode table, and the runtime command mirrors. skill-hub-routing.md:72: "A green gate is not integration. The per-hub gate covers some surfaces and asserts only presence, never reachability." [SOURCE: .skilled/skills/sk-design/mode-registry.json] [SOURCE: .skilled/skills/sk-design/command-metadata.json:1-30] [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:62-72]
8. **Routing runs in two stages, and the checks replay both.** Stage 1: the advisor scores the hub from its graph-metadata.json (skill-hub-routing.md:46). Stage 2: the hub's hub-router.json and root ROUTER.md pick the mode, then its leaves. A `metadata` mode's vocabulary reaches the advisor only through the hub's graph-metadata.json. The checks are: pass the hub path explicitly to the per-hub gate and read the subject line, replay a real request through both stages, and replay each new alias against a plausible out-of-domain phrase (skill-hub-routing.md:93). [SOURCE: .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:46-55, 76-93]
9. **Concrete proposal for (e).** sk-design-improver as a fifth mode: command `/design:improve`; backendKind `surface-router` (it reads and mutates existing artifacts, like md-generator, not a template scaffold); advisorRouting routingClass `metadata`; aliases scoped to critique and improve intents (review this screen, critique this design, unslop, improve this page, design review), each replayed against out-of-domain phrases; userIntent.notOwned carries "deciding what a value should be, which belongs to sk-code", mirroring the /design:extract entry at command-metadata.json:19-20 and the iteration-1 ownership settlement; files follow finding 6 with references/ holding the tell vocabulary, report format and accepted-exceptions record, and the detector subset, contrast check and citation check living in shared/scripts/ per iteration 3; gate3_location = a critique report with before/after evidence in the directory the user names; checks per finding 8 plus the artifact checks (contrast, citations, detector subset). [INFERENCE: based on findings 6-8 and iteration 1] [SOURCE: .skilled/skills/sk-design/command-metadata.json:19-20]

## Ruled Out

- Taking detect.js as-is: 975,628 bytes is 5x the packet's largest script, most rule stacks cannot fire on this packet's artifacts, and the upstream author dual-maintains it in Rust.
- Taking record.js as-is: its 2,411 lines cover mobile wiring kinds this packet does not produce; the concept transfers, the implementation does not.
- Writing a new detector with network or model dependencies: both source repositories' scripts are no-dependency and offline, and the repository's own scripts follow that norm; offline use is a requirement, not a preference.
- Putting router prose in the mode's SKILL.md: skill-hub-routing.md:55 assigns router edits to ROUTER.md.
- Declaring the mode integrated after registry edits alone: skill-hub-routing.md:72 warns a green gate asserts presence, never reachability.

## Dead Ends

- None definitive. The exact rule subset for the smaller detector is a proposal, not a verified list; it needs a trial run against the packet's own templates (question f's test can carry that).

## Edge Cases

- Ambiguous input: "smallest build that works" could mean smallest code or smallest capability; selected smallest code that still catches the tells this packet's artifacts actually exhibit, and recorded the alternative here.
- Contradictory evidence: none new; the tracked-caps conflict from iteration 3 is carried as the false-positive cost evidence.
- Missing dependencies: none.
- Partial success: none; both questions (d) and (e) are answered in this iteration, with the rule subset marked as proposal-grade.

## Sources Consulted

- wc -c / wc -l over external scripts and .skilled/skills/sk-design scripts
- external/unslop-anything/skills/unslop-anything/scripts/detect.js:9981-9986
- external/unslop-anything/docs/detector.md:5
- external/unslop-anything/skills/unslop-anything/scripts/record.js:11-22
- external/unslop-anything/skills/unslop-anything/SKILL.md:44
- external/unslop-anything/rust/ (directory listing)
- external/unslop-anything/README.md:48
- external/apple-design-skill/scripts/contrast.mjs:1-16
- .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:1-30
- .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md:36
- .skilled/skills/sk-design/mode-registry.json
- .skilled/skills/sk-design/hub-router.json
- .skilled/skills/sk-design/command-metadata.json:1-30
- .skilled/skills/sk-design/graph-metadata.json (head)
- .skilled/skills/sk-doc/sk-create-skill/references/parent-skill/skill-hub-routing.md:46-119
- .skilled/skills/sk-design/sk-design-diagram/references/foundations/style-guide.md:112

## Assessment

- New information ratio: 0.94 (8 of 9 findings fully new; finding 4 partially new because it reuses iteration 3's conflict evidence as cost input)
- Questions addressed: (d), (e)
- Questions answered: (d), (e)

## Reflection

- What worked and why: measuring the external scripts against the repository's own size distribution (wc over every script in the packet) turned an abstract size question into a concrete 5x-and-73x comparison; reading skill-hub-routing.md end to end (119 lines, under the 300-line cap) supplied the multi-surface registration list and the two-stage check replay.
- What did not work and why: nothing blocked; the rule-subset proposal remains unverified against real templates because running the external detector was out of scope.
- What I would do differently: pin the exact line numbers for command-metadata.json quotes before drafting, not after, to avoid a second rg pass.

## Recommended Next Focus

Question (f): what evidence would show that the mode improves a real screen, given both repositories' scores and examples are self-reported or absent; propose a small test that could fail, and read the earlier related research in specs/sk-design/hub-and-global/z_archive/012-sk-design-program/001-research/004-hallmark-design-skill-research.
