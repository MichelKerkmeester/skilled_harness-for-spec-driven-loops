---
title: "Skill Advisor: LIFECYCLE ROUTING"
description: "Feature catalog for the LIFECYCLE ROUTING category of the system-skilled-advisor skill."
version: 0.8.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "age haircut"
  - "derived age decay"
  - "age weighted derived"
  - "lifecycle age"
  - "archive handling"
  - "z_archive skills"
  - "z_future skills"
  - "indexed but not routed"
---

# Skill Advisor: LIFECYCLE ROUTING

| Feature | File |
| --- | --- |
| Derived-lane-only age haircut | [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut) |
| Archive and future skills indexed but not routed | [Archive and Future Skills Indexed But Not Routed](#archive-and-future-skills-indexed-but-not-routed) |

## Derived-Lane-Only Age Haircut

Age-based decay applied strictly to the derived lane so aging evidence does not dominate fresh explicit or lexical signals.

Keep routing sensitive to currency without discounting author-declared signals. Older skills should see their auto-generated (derived) evidence softened, but their explicit declarations (`intent_signals`, trigger phrases) remain authoritative.

### How It Works

`lib/lifecycle/age-haircut.ts` ages the derived lane by the author time in the skill's `graph-metadata.json`, `derived.generated_at`, with a half-life of 90 days and a floor of 0.1. A skill without that time is not aged. The `explicit_author`, `lexical` and `graph_causal` lanes are untouched. The haircut shows up as a gap between `rawScore` and `weightedScore` in lane attribution for the derived lane.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | derived-lane decay application |
| `Playbook scenario [LC-001](../manual-testing-playbook/lifecycle-routing/age-haircut.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](feature-catalog-scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](feature-catalog-scorer-fusion.md#lane-contribution-attribution).

## Archive and Future Skills Indexed But Not Routed

z_archive/ and z-future/ skills are visible to inspection tools but excluded from live routing.

Preserve historical and staged skills for inspection (audits, history, pre-activation preview) without letting them surface in live routing recommendations.

### How It Works

`lib/lifecycle/archive-handling.ts` classifies skills under `z_archive/` and `z-future/` as indexed-but-not-routed. They appear in inspection surfaces (graph status, catalog, playbook cross-references) but are excluded from:

1. `advisor_recommend` recommendations.
2. Lane fusion scoring inputs.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/archive-handling.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | archived-skill exclusion |
| `Playbook scenario [LC-003](../manual-testing-playbook/lifecycle-routing/archive-handling.md).` | Manual playbook | Source reference |

### Related

- [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut).
