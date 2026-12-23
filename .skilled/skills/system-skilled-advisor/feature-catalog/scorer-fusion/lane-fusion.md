---
title: "Analytical Lane Fusion"
description: "Analytical fusion of the scorer's lanes (explicit_author 0.42, lexical 0.28, graph_causal 0.13, derived_generated 0.12) that produces the live routing score."
trigger_phrases:
  - "lane fusion"
  - "lane weights canonical"
  - "fusion scorer"
  - "advisor analytical fusion"
version: 0.8.10.0
---

# Analytical Lane Fusion

## 1. OVERVIEW

Combine evidence from four registered lanes into a single routing score with documented weights.

---

## 2. HOW IT WORKS

`lib/scorer/fusion.ts` fuses four lanes using the canonical weights below. Each lane runs independently and writes `{ lane, rawScore, weight, weightedScore, shadowOnly }` metadata that the attribution path consumes. A `deprecated` skill is also held out of default routing unless the prompt names it (`isDefaultRoutable` in `lib/scorer/fusion.ts`).

| Lane | Weight | Source |
| --- | --- | --- |
| `explicit_author` | 0.42 | Author-declared signals via `intent_signals`, trigger_phrases and explicit mentions. |
| `lexical` | 0.28 | Token overlap with the skill's name, description, domains, intent signals and keywords, plus fixed phrase hints. |
| `graph_causal` | 0.13 | Graph-edge evidence projected through skill_nodes and skill_edges. |
| `derived_generated` | 0.12 | Trigger phrases, topics and file paths from each skill's `derived` block, lowered by age. |

Weight configuration is exposed via `advisor_status.laneWeights`.

### Refused skills

A short, plain refusal of a skill is no evidence for it. `maskRefusedMentions()` in `lib/scorer/refused-mentions.ts` blanks the refused words before the lanes, the boosts and the doctor hand-off read the prompt, so "skip the deep review, just fix the typo" no longer returns the deep loop.

The reading is narrow. A refusal counts only when all of these hold:

- It uses one of the listed wordings: "skip", "avoid", "hold off on", "do not run", "never use", "I don't want", "no need for", "not asking for" and close variants.
- It opens its sentence or follows short plain orders in it, such as "fix the parser bug", of at most four words each. An earlier negation, condition or verb of speech is no such order, so "don't rush and skip the deep review" asks for the review. A line break does not end a sentence, so "please do not" on one line and "skip the deep review" on the next ask for the review.
- It names a skill by its id or by one of the few names in `SPOKEN_SKILL_NAMES`, such as "deep review". A trailing "command", "skill", "workflow" or "run" still names the skill.
- Its clause ends at that name, or after a short tail such as "here", "for now" or "on this branch", which is blanked with it.
- Every clause after it, to the end of the prompt, is a plain order or one of a few remarks such as "I only need the summary". "Scratch that", "sorry" and "later today we do it" are neither.
- No order beside it, before or after, holds a word that may still want the skill, such as "it", "that", "run", "first", "review", "how" or "if", and no question mark follows.

A prompt that misses one of these scores as before, so a prompt with more text after the refusal often passes unchanged. "Skip the deep review, I am out of time", "skip the deep review and run the tests" and "fix the null check in the parser file, skip the deep review" still lead with the deep loop. "Stop the deep review", "no deep review" and "without a deep review" are not read, because "no deep review has run yet" and "never merge without a deep review" ask for the skill. A refused code review is not read either, because it says nothing about the other work of `sk-code`. A missed refusal returns the answer the scorer gave before, while a wrong one would lose a skill the reader asked for.

One loss remains. An order or remark that concerns the refused skill without naming it reads as other work, so "do not run the deep review, update the config to five iterations" no longer returns the deep loop.

A second skill named in an order after the refusal still counts. A typed slash command stays in place. Refusing `/deep:review` withholds that command and does not refuse the skill behind it.

### Reciprocal Rank Fusion

The opt-in `SPECKIT_ADVISOR_RRF_FUSION` flag (default off) routes the same four lanes through Reciprocal Rank Fusion instead of the weighted blend, fusing each lane's ranked list with `ADVISOR_RRF_K = 8`. The conflict-rerank seam ships with the RRF core as its regression net: it repairs the one regression plain RRF introduces and corrects conflicting-recommendation cases. Phase 007 benchmarked the RRF spine and the seam on a 42-prompt set and verdicted GRADUATE the core paired with the seam, but the committed flag default stays off, so the weighted blend remains the live path until the flag is enabled. The launcher's `CHILD_ENV_ALLOWLIST` does not forward the flag to the daemon, so setting it in a shell or dotenv file does not reach a daemon-run scorer.

### Self-recommendation penalty

On read-only audit and explainer prompts the scorer applies `auditRecsAdvisorPenalty` (-0.25) to any recommendation whose skill is in the canonical self-recommendation id set. That set covers both `system-skilled-advisor` and the `skill-advisor` alias, so neither the canonical id nor the alias self-recommends to the top. The penalty is the SOLE defense: the separate opt-in self-recommendation guard that once sat behind it was removed as behaviorally redundant (a benchmark built to trigger it moved zero top-1 results, and the advisor never reaches the guard's confidence branch since it is never `readOnlyRouteAllowed`). The penalty therefore carries a durable rationale and a regression contract test.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Library | Weighted blend and the flag-gated RRF fusion path with its conflict-rerank seam, plus the self-recommendation penalty predicate over the canonical id set |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/refused-mentions.ts` | Library | Blanks a plain refusal of a skill before any lane reads the prompt |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/scoring-constants.ts` | Library | Holds `auditRecsAdvisorPenalty` (-0.25) and the read-only explainer floor |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/weights-config.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/explicit.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/lexical.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/graph-causal.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | fusion arithmetic and lane weights |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/refused-skill-mentions.vitest.ts` | Automated test | plain refusals, prompts that ask for the skill, refusals it does not read and long prompts |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Automated test | `laneWeights` exposure |
| `Playbook scenario [SC-001](../../manual-testing-playbook/scorer-fusion/lane-fusion.md).` | Manual playbook | Source reference |

---

## 4. SOURCE METADATA

- Group: Scorer fusion
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `scorer-fusion/lane-fusion.md`

Related references:

- [02-projection.md](./projection.md).
- [04-attribution.md](./attribution.md).
