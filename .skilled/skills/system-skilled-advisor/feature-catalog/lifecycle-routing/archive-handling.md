---
title: "Archive and Future Skills Indexed But Not Routed"
description: "z_archive/ and z-future/ skills are visible to inspection tools but excluded from live routing."
trigger_phrases:
  - "archive handling"
  - "z_archive skills"
  - "z_future skills"
  - "indexed but not routed"
version: 0.8.4.0
---

# Archive and Future Skills Indexed But Not Routed

## 1. OVERVIEW

Preserve historical and staged skills for inspection (audits, history, pre-activation preview) without letting them surface in live routing recommendations.

---

## 2. HOW IT WORKS

`lib/lifecycle/archive-handling.ts` classifies skills under `z_archive/` and `z-future/` as indexed-but-not-routed. They appear in inspection surfaces (graph status, catalog, playbook cross-references) but are excluded from:

1. `advisor_recommend` recommendations.
2. Lane fusion scoring inputs.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/archive-handling.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | archived-skill exclusion |
| `Playbook scenario [LC-003](../../manual-testing-playbook/lifecycle-routing/archive-handling.md).` | Manual playbook | Source reference |

---

## 4. SOURCE METADATA

- Group: Lifecycle routing
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `lifecycle-routing/archive-handling.md`

Related references:

- [`age-haircut.md`](../../feature-catalog/lifecycle-routing/age-haircut.md).
