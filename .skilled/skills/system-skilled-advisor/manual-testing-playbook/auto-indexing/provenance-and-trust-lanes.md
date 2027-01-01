---
title: "AI-003 Trust Lanes and Edge Provenance"
description: "Manual validation that author trust lanes keep their score with age, derived lanes lose score and skill-graph edges record who wrote them."
trigger_phrases:
  - "ai-003"
  - "edge provenance"
  - "trust lanes"
version: 0.8.6.0
id: AI-003
category: auto_indexing
stage: routing
expected_workflow_mode: system-skilled-advisor
expected_leaf_resources: []
---

# AI-003 Trust Lanes and Edge Provenance

Prompt: Manual validation that author trust lanes keep their score with age, derived lanes lose score and skill-graph edges record who wrote them.


---

## 1. OVERVIEW

Validate that `lib/derived/trust-lanes.ts` and `lib/lifecycle/age-haircut.ts` age every trust lane except the author lanes, and that `lib/cross-skill-edges/apply-graph-metadata-patch.ts` stamps `source_kind` on the edges it writes.

---

## 2. SCENARIO CONTRACT

- The advisor package is installed (`node_modules` present).

Both behaviors need a fixed clock or a throwaway skill tree, so their test suites are the way to run them.

---

## 3. TEST EXECUTION

### Commands

1. Run both suites from the repository root:

```bash
cd .skilled/skills/system-skilled-advisor/runtime
node_modules/.bin/vitest run tests/lifecycle-derived-metadata.vitest.ts tests/cross-skill-edges.vitest.ts --reporter=verbose
```

2. Confirm that no tracked file changed:

```bash
git status --short ..
```

### Expected

- The run exits 0.
- `trust lanes keep author intent non-decaying and decay derived scores` passes.
- `preserves manual provenance on automated reruns`, `allows trusted maintainer writes over protected edge fields` and `tolerates legacy edges without source provenance` pass.
- `git status` prints the same lines as before the run.

### Evidence

- Capture each command's output and exit status.
- Record the four passing test names and the `git status` output before and after.

### Pass / Fail

- **Pass**: Every expected signal holds.
- **Fail**: Any expected signal differs.

### Failure Triage

| Symptom | Detection | Action |
| --- | --- | --- |
| An author lane ages | The trust lane test fails on the author score | Inspect `isAuthorLane()` in `trust-lanes.ts`. |
| A derived lane does not age | The trust lane test fails on the derived score | Inspect `derivedAgeMultiplier()` in `age-haircut.ts`. |
| An automated write replaces a manual edge | The manual provenance test fails | Block release. Inspect the guard in `apply-graph-metadata-patch.ts`. |

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Scenario [LC-001](../../manual-testing-playbook/lifecycle-routing/age-haircut.md), the age haircut on live recommendations.
- Scenario [SC-004](../../manual-testing-playbook/scorer-fusion/lane-attribution.md), lane attribution on the read side.
- Feature [Trust Lanes and Edge Provenance](../../references/feature-catalog/features--indexing-and-daemon.md#trust-lanes-and-edge-provenance).
- Source: `.skilled/skills/system-skilled-advisor/runtime/lib/derived/trust-lanes.ts` and `lib/cross-skill-edges/apply-graph-metadata-patch.ts`.

---

## 5. SOURCE METADATA

- Group: Auto Indexing
- Playbook ID: AI-003
- Canonical root source: manual-testing-playbook.md
- Feature file path: auto-indexing/provenance-and-trust-lanes.md
