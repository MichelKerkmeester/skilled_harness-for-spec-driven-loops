---
title: "Trust Lanes and Edge Provenance"
description: "The trust lane that decides which scores age, and the source_kind stamp that records who wrote a skill-graph edge."
trigger_phrases:
  - "edge provenance"
  - "trust lanes derived"
  - "lane source tagging"
  - "source_kind"
version: 0.8.3.0
---

# Trust Lanes and Edge Provenance

## 1. OVERVIEW

Weigh evidence by where it came from. A trust lane says whether a score came from the skill's author, and a `source_kind` stamp says whether a person or a tool wrote a graph edge.

---

## 2. HOW IT WORKS

`lib/derived/trust-lanes.ts` names the trust lanes. `explicit_author` and `frontmatter` are author lanes, and `applyAgeHaircutToLane()` in `lib/lifecycle/age-haircut.ts` returns their score unchanged. Every other lane loses score with age.

`lib/scorer/lanes/derived.ts` tags everything it scores as `derived_generated`, so the whole derived lane ages. That evidence is the trigger phrases, topics, entities and file paths in each skill's authored `derived` block, plus its doc triggers and affordances. A `derived.demotion` value between 0 and 1 lowers the lane's score for that skill.

Skill-graph edge propagation records write provenance. The guarded apply path derives `source_kind` server-side from write intent: automated `skill_graph_propagate_enhances` writes stamp `source_kind: "automated"`, while trusted-maintainer writes can stamp `source_kind: "trusted"`. Automated writes refuse to overwrite existing manual or trusted provenance, and legacy edges without `source_kind` remain valid for idempotent reads.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/derived/trust-lanes.ts` | Library | names the trust lanes and which are author lanes |
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Library | ages every lane except an author lane |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/apply-graph-metadata-patch.ts` | Library | derives `source_kind` and guards manual provenance |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/index.ts` | Library | passes write intent into guarded edge apply |
| `.skilled/skills/system-skilled-advisor/runtime/lib/cross-skill-edges/types.ts` | Library | defines edge source and write-intent types |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/skill-graph/propagate-enhances.ts` | Handler | forces automated server intent for propagation writes |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/lifecycle-derived-metadata.vitest.ts` | Automated test | author lanes keep their score, derived lanes age |
| `.skilled/skills/system-skilled-advisor/runtime/tests/cross-skill-edges.vitest.ts` | Automated test | `source_kind`, manual protection, trusted update and legacy tolerance |
| `Playbook scenario [AI-003](../../manual-testing-playbook/auto-indexing/provenance-and-trust-lanes.md).` | Manual playbook | Source reference |

---

## 4. SOURCE METADATA

- Group: Auto indexing
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `auto-indexing/provenance-and-trust-lanes.md`

Related references:

- [`lifecycle-routing/age-haircut.md`](../../feature-catalog/lifecycle-routing/age-haircut.md).
- [`scorer-fusion/lane-fusion.md`](../../feature-catalog/scorer-fusion/lane-fusion.md).
- [`scorer-fusion/attribution.md`](../scorer-fusion/attribution.md).
