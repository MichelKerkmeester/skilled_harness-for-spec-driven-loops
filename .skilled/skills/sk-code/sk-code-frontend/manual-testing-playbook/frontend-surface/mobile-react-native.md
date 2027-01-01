---
id: frontend-surface-mobile-react-native
category: frontend_surface
stage: routing
title: 'Mobile React Native routing'
description: "This scenario validates MOBILE_REACT_NATIVE routing. It confirms a request about the React Native layout of an Expo screen loads the cross-stack core, the React Native and Expo screen review guide and the generic design sign list, rather than a markup or Figma resource set."
expected_intent: MOBILE_REACT_NATIVE
expected_resources:
  - references/frontend-practice.md
  - references/mobile-react-native-expo.md
  - references/generic-design-signs.md
version: 1.0.0.0
---

# Mobile React Native routing

This document captures the routing-recall contract, execution process, source anchors and metadata for the `sk-code-frontend` scenario.

---

## 1. OVERVIEW

This scenario validates `MOBILE_REACT_NATIVE` routing. It confirms that the exact prompt below classifies as `MOBILE_REACT_NATIVE` and loads the cross-stack core, the React Native and Expo screen review guide and the generic design sign list instead of a markup or Figma resource set. The intent signal and the resource map are read from the `MACHINE ROUTER` section at the end of [`ROUTER.md`](../../ROUTER.md). Section 2 of the same router and the reference map in [`SKILL.md`](../../SKILL.md) name the same paths in prose.

### Why This Matters

A request about a React Native screen reaches the hub with no native screen guide, so the answer applies web habits to a native surface. The React Native and Expo screen review guide carries the review for both frameworks. The generic design sign list loads beside it, so a finding can name the signs of a generic look on a native screen.

### What This Scenario Does Not Claim

This is an operator scenario. It declares the intent and the packet-relative resource paths, and it deliberately declares no typed routing-gold fields, because the compiled-routing shape belongs to the hub's own scenarios under the sk-code playbook's `compiled-routing/` category, which resolves typed leaf pairs against the hub's `leaf-manifest.json`. This packet has no leaf manifest of its own, so a typed pair here would be checked by no gate and would only move the file out of the operator contract. The route claim is therefore checked here by commands 6 and 7.

---

## 2. SCENARIO CONTRACT

Operators confirm the exact prompt classifies as `MOBILE_REACT_NATIVE` and resolves the declared resource set without contradictory evidence.

- Objective: confirm the exact prompt routes to intent `MOBILE_REACT_NATIVE` and every path in `expected_resources`, and that each routed file is the one the intent model names.
- Real user request: `Review the react native layout of this expo screen.`
- Prompt: `Review the react native layout of this expo screen.`

**Exact prompt**:
```text
Review the react native layout of this expo screen.
```

- Expected execution process: the packet router matches `react native layout` and `expo screen` in `INTENT_SIGNALS`, selects `MOBILE_REACT_NATIVE` and assembles the three paths this scenario lists under `expected_resources`.
- Expected signals: the replay prints `MOBILE_REACT_NATIVE` as the only intent and all three paths in its resource list. Every path exists under the packet root and prints the title its filename claims. `ROUTER.md` carries the same three paths under `MOBILE_REACT_NATIVE`.
- Desired user-visible outcome: the answer cites the React Native and Expo screen review guide and reviews the screen against it.
- Pass/fail: PASS if every listed path exists, prints its own title, the replay selects `MOBILE_REACT_NATIVE` alone and emits exactly these three paths. FAIL if a path is missing, a title disagrees with its file, the frontmatter intent disagrees with `MOBILE_REACT_NATIVE`, or the replay emits a path outside the set.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Review the react native layout of this expo screen.`

### Commands

1. `awk 'NR==1 && /^---$/{print; next} /^---$/{print; exit} {print}' .skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/mobile-react-native.md`
2. `sed -n '/^INTENT_SIGNALS = {/,/^}/p' .skilled/skills/sk-code/sk-code-frontend/ROUTER.md | grep -F '"MOBILE_REACT_NATIVE"'`
3. `sed -n '/^RESOURCE_MAP = {/,/^}/p' .skilled/skills/sk-code/sk-code-frontend/ROUTER.md | sed -n '/"MOBILE_REACT_NATIVE": \[/,/\]/p'`
4. `for p in references/frontend-practice.md references/mobile-react-native-expo.md references/generic-design-signs.md; do test -e ".skilled/skills/sk-code/sk-code-frontend/$p" && echo "OK $p" || echo "MISS $p"; done`
5. `for p in references/frontend-practice.md references/mobile-react-native-expo.md references/generic-design-signs.md; do grep -m1 '^title:' ".skilled/skills/sk-code/sk-code-frontend/$p"; done`
6. `node -e 'const lib=require("./.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs"); const r=lib.routeSkillResources({skillRoot:".skilled/skills/sk-code/sk-code-frontend", taskText:"Review the react native layout of this expo screen."}); console.log("intents " + r.intents.join(",")); console.log("resources " + r.resources.join(","));'`
7. `node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs --checks 4 | grep -c 'sk-code-frontend/'; echo "exit $?"; node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs --checks 4 | grep -c 'router-sync:'; echo "exit $?"`

### Expected

Step 1 prints the frontmatter block alone, from the opening fence to the closing fence, with `expected_intent: MOBILE_REACT_NATIVE` and the three `expected_resources`. Step 2 prints the keyword list this prompt matches. Step 3 prints the `RESOURCE_MAP` entry this scenario's list mirrors. Step 4 prints `OK` for every path. Step 5 prints:

```text
title: Frontend Practice
title: React Native and Expo Screen Review
title: Generic Design Signs
```

Step 6 prints the selected intent and the assembled resources, with no other intent and no extra path:

```text
intents MOBILE_REACT_NATIVE
resources references/frontend-practice.md,references/mobile-react-native-expo.md,references/generic-design-signs.md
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
| frontmatter intent | `MOBILE_REACT_NATIVE` |
| expected resource paths present | 3 of 3 print `OK` |
| reference titles | `Frontend Practice`, then `React Native and Expo Screen Review`, then `Generic Design Signs` |
| replayed intent set | `MOBILE_REACT_NATIVE`, alone |
| replayed resource list | the same three paths, in map order |
| router-sync check 4, lines for this packet | `0`, so the guard rejected no `sk-code-frontend` scenario |
| router-sync check 4, summary line | `1`, so the leg ran |
| `INTENT_SIGNALS` row | `"MOBILE_REACT_NATIVE"` with `"react native layout"` |
| `RESOURCE_MAP` entry | the same three paths, in the order step 3 prints |

### Evidence

Command transcript from steps 1 to 7, the resolved frontmatter block, the three printed titles, the replay lines and the guard's two counts.

### Pass / Fail

- **Pass**: every `expected_resources` path exists, prints the title its filename claims, the replay selects `MOBILE_REACT_NATIVE` alone and the emitted resources are exactly the declared three.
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
| [SKILL.md](../../SKILL.md) section 2 | The prose reference map that names the same three paths |
| [references/frontend-practice.md](../../references/frontend-practice.md) | The cross-stack core the screen review guides extend |
| [references/mobile-react-native-expo.md](../../references/mobile-react-native-expo.md) | The React Native and Expo screen review guide this intent adds |
| [references/generic-design-signs.md](../../references/generic-design-signs.md) | The signs of generic design a finding cites |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` | The guard's check 4 behind step 7: every routing scenario's expected resource is emitted |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs` | The router replay behind step 6 |

---

## 5. SOURCE METADATA

- Group: Frontend Surface
- Playbook ID: frontend-surface-mobile-react-native
- Canonical root source: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature file path: `frontend-surface/mobile-react-native.md`
