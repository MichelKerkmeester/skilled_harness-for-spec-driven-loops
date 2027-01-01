---
id: frontend-surface-improve-screen
category: frontend_surface
stage: routing
title: 'Improve screen routing'
description: "This scenario validates IMPROVE_SCREEN routing. It confirms a request to improve an existing screen and make it look less generic loads the cross-stack core, the improve-existing-screen guide, the generic design sign list, the visual-hierarchy reference and the visual-values reference, rather than a markup or Figma resource set."
expected_intent: IMPROVE_SCREEN
expected_resources:
  - references/frontend-practice.md
  - references/improve-existing-screen.md
  - references/generic-design-signs.md
  - references/web-visual-hierarchy.md
  - references/web-visual-values.md
version: 1.0.0.0
---

# Improve screen routing

This document captures the routing-recall contract, execution process, source anchors and metadata for the `sk-code-frontend` scenario.

---

## 1. OVERVIEW

This scenario validates `IMPROVE_SCREEN` routing. It confirms that the exact prompt below classifies as `IMPROVE_SCREEN` and loads the cross-stack core, the improve-existing-screen guide, the generic design sign list, the visual-hierarchy reference and the visual-values reference instead of a markup or Figma resource set. The intent signal and the resource map are read from the `MACHINE ROUTER` section at the end of [`ROUTER.md`](../../ROUTER.md). Section 2 of the same router and the reference map in [`SKILL.md`](../../SKILL.md) name the same paths in prose.

### Why This Matters

A request to improve a screen that already exists reaches the hub with no improvement guide, so the answer is a list of opinions. The improve-existing-screen guide carries the procedure for working an existing screen. The generic design sign list names the signs of a generic look. The visual-hierarchy and visual-values references load beside them, so a finding can name the symptom, the fix and the scale step behind it.

### What This Scenario Does Not Claim

This is an operator scenario. It declares the intent and the packet-relative resource paths, and it deliberately declares no typed routing-gold fields, because the compiled-routing shape belongs to the hub's own scenarios under the sk-code playbook's `compiled-routing/` category, which resolves typed leaf pairs against the hub's `leaf-manifest.json`. This packet has no leaf manifest of its own, so a typed pair here would be checked by no gate and would only move the file out of the operator contract. The route claim is therefore checked here by commands 6 and 7.

---

## 2. SCENARIO CONTRACT

Operators confirm the exact prompt classifies as `IMPROVE_SCREEN` and resolves the declared resource set without contradictory evidence.

- Objective: confirm the exact prompt routes to intent `IMPROVE_SCREEN` and every path in `expected_resources`, and that each routed file is the one the intent model names.
- Real user request: `Improve this screen and make it look less generic.`
- Prompt: `Improve this screen and make it look less generic.`

**Exact prompt**:
```text
Improve this screen and make it look less generic.
```

- Expected execution process: the packet router matches `improve this screen` and `look less generic` in `INTENT_SIGNALS`, selects `IMPROVE_SCREEN` and assembles the five paths this scenario lists under `expected_resources`.
- Expected signals: the replay prints `IMPROVE_SCREEN` as the only intent and all five paths in its resource list. Every path exists under the packet root and prints the title its filename claims. `ROUTER.md` carries the same five paths under `IMPROVE_SCREEN`.
- Desired user-visible outcome: the answer cites the improve-existing-screen guide, names the signs of generic design it found and gives the fix for each.
- Pass/fail: PASS if every listed path exists, prints its own title, the replay selects `IMPROVE_SCREEN` alone and emits exactly these five paths. FAIL if a path is missing, a title disagrees with its file, the frontmatter intent disagrees with `IMPROVE_SCREEN`, or the replay emits a path outside the set.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Improve this screen and make it look less generic.`

### Commands

1. `awk 'NR==1 && /^---$/{print; next} /^---$/{print; exit} {print}' .skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/improve-screen.md`
2. `sed -n '/^INTENT_SIGNALS = {/,/^}/p' .skilled/skills/sk-code/sk-code-frontend/ROUTER.md | grep -F '"IMPROVE_SCREEN"'`
3. `sed -n '/^RESOURCE_MAP = {/,/^}/p' .skilled/skills/sk-code/sk-code-frontend/ROUTER.md | sed -n '/"IMPROVE_SCREEN": \[/,/\]/p'`
4. `for p in references/frontend-practice.md references/improve-existing-screen.md references/generic-design-signs.md references/web-visual-hierarchy.md references/web-visual-values.md; do test -e ".skilled/skills/sk-code/sk-code-frontend/$p" && echo "OK $p" || echo "MISS $p"; done`
5. `for p in references/frontend-practice.md references/improve-existing-screen.md references/generic-design-signs.md references/web-visual-hierarchy.md references/web-visual-values.md; do grep -m1 '^title:' ".skilled/skills/sk-code/sk-code-frontend/$p"; done`
6. `node -e 'const lib=require("./.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs"); const r=lib.routeSkillResources({skillRoot:".skilled/skills/sk-code/sk-code-frontend", taskText:"Improve this screen and make it look less generic."}); console.log("intents " + r.intents.join(",")); console.log("resources " + r.resources.join(","));'`
7. `node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs --checks 4 | grep -c 'sk-code-frontend/'; echo "exit $?"; node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs --checks 4 | grep -c 'router-sync:'; echo "exit $?"`

### Expected

Step 1 prints the frontmatter block alone, from the opening fence to the closing fence, with `expected_intent: IMPROVE_SCREEN` and the five `expected_resources`. Step 2 prints the keyword list this prompt matches. Step 3 prints the `RESOURCE_MAP` entry this scenario's list mirrors. Step 4 prints `OK` for every path. Step 5 prints:

```text
title: Frontend Practice
title: Improve an Existing Screen
title: Generic Design Signs
title: Web Visual Hierarchy
title: Web Visual Values
```

Step 6 prints the selected intent and the assembled resources, with no other intent and no extra path:

```text
intents IMPROVE_SCREEN
resources references/frontend-practice.md,references/improve-existing-screen.md,references/generic-design-signs.md,references/web-visual-hierarchy.md,references/web-visual-values.md
```

Step 7 runs the guard's check 4 twice and counts what it printed. The leg is fleet-wide: it walks every packet-level playbook under the hub, so the count that matters here is the one for this packet's own lines, `0`, together with the `1` that proves the leg ran and printed its summary. A non-zero first count names the `sk-code-frontend` scenario the guard rejects, and a red fleet total with a zero first count belongs to another packet and is recorded in triage rather than failing this scenario:

```text
0
exit 1
1
exit 0
```

| Signal | Expected value |
| --- | --- |
| frontmatter intent | `IMPROVE_SCREEN` |
| expected resource paths present | 5 of 5 print `OK` |
| reference titles | `Frontend Practice`, then `Improve an Existing Screen`, then `Generic Design Signs`, then `Web Visual Hierarchy`, then `Web Visual Values` |
| replayed intent set | `IMPROVE_SCREEN`, alone |
| replayed resource list | the same five paths, in map order |
| router-sync check 4, lines for this packet | `0`, so the guard rejected no `sk-code-frontend` scenario |
| router-sync check 4, summary line | `1`, so the leg ran |
| `INTENT_SIGNALS` row | `"IMPROVE_SCREEN"` with `"improve this screen"` |
| `RESOURCE_MAP` entry | the same five paths, in the order step 3 prints |

### Evidence

Command transcript from steps 1 to 7, the resolved frontmatter block, the five printed titles, the replay lines and the guard's two counts.

### Pass / Fail

- **Pass**: every `expected_resources` path exists, prints the title its filename claims, the replay selects `IMPROVE_SCREEN` alone and the emitted resources are exactly the declared five.
- **Fail**: any listed path is missing, a title disagrees with its file, the replay selects another intent or a second intent or emits a path outside the set.

### Failure Triage

1. Re-run step 4 for the path that failed and confirm whether it was renamed or removed under `references/`.
2. Diff this scenario's `expected_resources` against the step 3 map to see whether the drift is a stale scenario or a stale `ROUTER.md` map.
3. If step 5 prints a title that does not match its file, the rules moved between references. Re-read the reference and correct this scenario's expectation rather than the file.
4. If step 6 selects a second intent, read the step 2 keyword list for the extra intent. A prompt that carries two families of keywords is a scenario defect, because the surface scores every intent that matches.
5. If step 7's first count is not `0`, the guard printed a problem for a `sk-code-frontend` scenario. Read that line: it names the scenario and the resource the router does not emit. A `router-sync:` total below `5/5` whose problem lines all name another packet is that packet's finding, not this scenario's.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| [Two-Axis Registry-Driven Routing](../../../references/feature-catalog/features--routing.md#two-axis-registry-driven-routing) | Feature-catalog entry that records the surface axis and the advisor-invisible `sk-code-frontend` surface this scenario routes |

### Implementation And Test Anchors

| File | Role |
|---|---|
| [ROUTER.md](../../ROUTER.md) `MACHINE ROUTER` section | `INTENT_SIGNALS` and `RESOURCE_MAP` this scenario exercises |
| [SKILL.md](../../SKILL.md) section 2 | The prose reference map that names the same five paths |
| [references/frontend-practice.md](../../references/frontend-practice.md) | The cross-stack core the visual references extend |
| [references/improve-existing-screen.md](../../references/improve-existing-screen.md) | The improve-existing-screen guide this intent adds |
| [references/generic-design-signs.md](../../references/generic-design-signs.md) | The signs of generic design a finding cites |
| [references/web-visual-hierarchy.md](../../references/web-visual-hierarchy.md) | The visual-hierarchy reference this intent adds |
| [references/web-visual-values.md](../../references/web-visual-values.md) | The value scales a finding cites |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` | The guard's check 4 behind step 7: every routing scenario's expected resource is emitted |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs` | The router replay behind step 6 |

---

## 5. SOURCE METADATA

- Group: Frontend Surface
- Playbook ID: frontend-surface-improve-screen
- Canonical root source: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature file path: `frontend-surface/improve-screen.md`
