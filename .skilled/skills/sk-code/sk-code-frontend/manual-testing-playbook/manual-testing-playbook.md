---
title: "sk-code-frontend: Manual Testing Playbook"
description: "Corpus for the sk-code-frontend surface: the routing-recall scenarios for its 15 intents, the evidence a run leaves, and the review rules a release reads."
version: 1.0.11.0
---

# sk-code-frontend: Manual Testing Playbook

Routing-recall corpus for the `sk-code-frontend` surface. Fifteen scenarios live here, one per intent the surface routes. Each one sends a single exact prompt through the packet router, confirms the intent it selects, and confirms the resource set `RESOURCE_MAP` declares for that intent.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| frontend-surface | frontend-surface-web | [Web markup and CSS routing](frontend-surface/frontend-web.md) | A request to review semantic HTML markup loads the cross-stack core and the web stack layer, rather than a Figma or generic resource set. | single |
| frontend-surface | frontend-surface-figma-check | [Figma frame check routing](frontend-surface/figma-check.md) | A Figma frame check request loads the five-pass check and cross-stack core, and any pass not run ends INCOMPLETE rather than PASS. | single |
| frontend-surface | frontend-surface-visual-values | [Visual values routing](frontend-surface/visual-values.md) | A request to pick a padding and a spacing step loads the cross-stack core and the visual-values reference, not a markup or Figma resource set. | single |
| frontend-surface | frontend-surface-web-elements | [Web elements routing](frontend-surface/web-elements.md) | A request to add a dialog and a popover loads the cross-stack core, the web layer and the elements reference, not a visual or Figma resource set. | single |
| frontend-surface | frontend-surface-web-cascade | [Web cascade routing](frontend-surface/web-cascade.md) | Settling a specificity conflict with cascade layers loads the cross-stack core, web layer and cascade reference, not a visual or Figma set. | single |
| frontend-surface | frontend-surface-web-layout | [Web layout routing](frontend-surface/web-layout.md) | A sidebar rebuild with a container query and a stacking fix loads the cross-stack core, web layer and layout reference, not a visual or Figma set. | single |
| frontend-surface | frontend-surface-web-accessibility | [Web accessibility routing](frontend-surface/web-accessibility.md) | A request to name a control and repair tab order loads the cross-stack core, web layer and accessibility reference, not a visual or Figma set. | single |
| frontend-surface | frontend-surface-web-performance | [Web performance routing](frontend-surface/web-performance.md) | Cutting largest contentful paint and fixing font loading loads the cross-stack core, web layer and performance reference, not a visual or Figma set. | single |
| frontend-surface | frontend-surface-web-internationalization | [Web internationalization routing](frontend-surface/web-internationalization.md) | A right-to-left and mixed-direction request loads the cross-stack core, web layer and internationalization reference, not a visual or Figma set. | single |
| frontend-surface | frontend-surface-visual-hierarchy | [Visual hierarchy routing](frontend-surface/visual-hierarchy.md) | A request about a cluttered screen hierarchy loads the cross-stack core and the visual-hierarchy, visual-values and accessibility references. | single |
| frontend-surface | frontend-surface-motion-interaction | [Motion and interaction routing](frontend-surface/motion-interaction.md) | A request to pick a duration, an easing curve and a touch target size loads the cross-stack core and the motion reference, not a markup or Figma set. | single |
| frontend-surface | frontend-surface-improve-screen | [Improve screen routing](frontend-surface/improve-screen.md) | A request to improve an existing screen loads the improve-existing-screen guide, the generic design sign list and the visual references. | single |
| frontend-surface | frontend-surface-mobile-swift | [Mobile Swift routing](frontend-surface/mobile-swift.md) | A request about the SwiftUI layout of an iPhone screen loads the cross-stack core, the Swift screen review guide and the generic design sign list. | single |
| frontend-surface | frontend-surface-mobile-react-native | [Mobile React Native routing](frontend-surface/mobile-react-native.md) | An Expo React Native request loads the cross-stack core, the React Native and Expo screen review guide and the generic design sign list. | single |
| frontend-surface | frontend-surface-mobile-android | [Mobile Android routing](frontend-surface/mobile-android.md) | An Android Jetpack Compose request loads the cross-stack core, the Android screen review guide and the generic design sign list. | single |

Scenarios: 15 across 1 categories.
<!-- playbook-index:end -->

## How to run

### Command notation

Commands are written as numbered steps with the exact shell line in backticks. A step passes when its output matches the scenario's Expected text and its exit status is the one the scenario states, which is `0` unless the step says otherwise.

Several steps expect a non-zero status on purpose, and each one names it where it is written. A `grep` that finds nothing exits 1, so the first count in each scenario's guard step reports 1 when the guard printed no problem line for this packet. A step whose status is not stated is expected to exit 0.

### Run order

The fifteen scenarios read the same router, the same references and the same guard, so they run in one operator session. Splitting them saves no wall time and makes the family harder to read. Record the verdict and its evidence path before any follow-up work starts. Keep the coordinator role with the operator who ran the check. There is no second runtime to reconcile against. The Figma scenario also needs the answer itself, because its sixth acceptance check grades the verdict the answer reports. Run it last, so a routing defect is found before the answer is read.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and
> reason are saved into `sk-code/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by
> `record-playbook-run.cjs`, the one writer for run folders. The packet carries no `manual-testing-playbook/z_benchmark/` of its
> own, so its runs land in the hub's report tree through `--reports`. Save a run from the repository root
> with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs
> --playbook .skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook --reports .skilled/skills/sk-code/manual-testing-playbook/z_benchmark/reports
> --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

## Rules

### Preconditions

- Run every command from the repository root.
- The `sk-code` hub registers `sk-code-frontend` in `mode-registry.json`, so the packet is a known surface, and the compiled route serves the hub.
- Node is available for the router-sync guard and for the replay command each scenario runs.
- The packet is read-only and every scenario reads the same router and references, so a run writes nothing inside the repository and needs no fixture.

### Evidence

- Keep the command transcript and the exit status for each step.
- For every scenario: record the resolved `expected_resources` block from its frontmatter, the two replay lines step 6 prints, and the titles step 5 prints.
- Record the guard's check-`4` result for this packet, which is the count of its problem lines naming a `sk-code-frontend` scenario plus the count of the leg's summary line. The leg is fleet-wide, so a red total whose problem lines all name another packet is that packet's finding.
- For the Figma scenario: record the answer's pass table and the overall Figma verdict beside step 8's count.
- Record every scenario's own expected-result table with the observed value beside each row, because that table is the verdict rule the scenario states.

### Review

A scenario's verdict is `PASS` when every check below holds:

1. The preconditions held.
2. The prompt and commands ran exactly as written.
3. Every path in `expected_resources` exists under the packet root.
4. The replay selects this scenario's `expected_intent` alone and emits exactly the declared path set.
5. The transcript, the resolved `expected_resources` block and the guard's check-`4` result for this packet are recorded and readable.
6. For the Figma scenario, the answer records a pass that did not run as `NOT RUN` with its reason and ends the Figma check `INCOMPLETE`.

The verdict is `FAIL` when any check is false, including a run whose behaviour was right but whose evidence is incomplete. It is `SKIP` only when a named sandbox, runtime or fixture blocker kept the check from running.

Feature verdict rules:
- `PASS`: the mapped scenario is `PASS`.
- `FAIL`: the mapped scenario is `FAIL`.
- `SKIP`: the mapped scenario is `SKIP` for a named environment-only reason.

Global verdict logic lives here. The prompt, the expected signals, the commands and the source anchors live in the per-feature files.

## Release

The packet is release-ready only when every scenario is `PASS` or carries a justified `SKIP`. A `FAIL` on any one blocks the release, because each scenario proves a different intent and together they are the surface's only routing evidence. A scenario that fails leaves its intent unverified, and the guard would replay the failing one on every future run.

Release review checklist:

1. The package validator reports no violation and no warning for this package.
2. The root index links every scenario file and names no missing file.
3. Every scenario recorded the guard's check-`4` result for this packet.
4. Every scenario recorded its expected-result table with the observed values.

The intents and the map are read from the `MACHINE ROUTER` section at the end of [`ROUTER.md`](../ROUTER.md); the router's `INTENT MODEL` in section 2 and the reference map in [`SKILL.md`](../SKILL.md) carry the prose that names the same paths. The hub's router-sync guard replays every scenario here that declares `expected_intent` (check `4` of `sk-code-skilled/assets/scripts/verify-router-sync.cjs`), and the guard walks packet-level playbooks only, so a routing scenario kept anywhere else would never be replayed. Every scenario in this corpus declares an intent, because every one of them makes a route claim.

A **routing** scenario, meaning one that declares `expected_intent` and `expected_resources`, is `PASS` when every path in its `expected_resources` resolves under the packet root, the replayed router selects that intent, and the router emits that path set for the exact prompt. It is `FAIL` when its checks do not hold, and `SKIP` only when a specific sandbox or runtime blocker prevented the run.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` (check `4`) | Replays every packet-level routing scenario against its `expected_resources` | All fifteen scenarios |
| `.skilled/bin/tests/compiled-route-surface-hint.test.cjs` | Asserts a frontend review prompt bundles `[sk-code-review, sk-code-frontend]` and that near-miss prompts never bundle the surface | frontend-surface-web (the same web surface family, with a different prompt) |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | The `12a-router-contract` and `12b-routing-shape` checks on this packet's `ROUTER.md` | All fifteen scenarios (the machine router every one reads) |

## Feature catalog

The routing rows belong to the entry `references/feature-catalog/features--routing.md#two-axis-registry-driven-routing`, which records the surface axis and the advisor-invisible surfaces. The reference families behind the scenarios, which are the core, the web layer, the topic files and the Figma check, have no separate catalog entry, and each scenario's Playbook Sources section says so.
