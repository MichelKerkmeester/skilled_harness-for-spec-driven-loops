---
title: "Implementation Summary"
description: "Deep-loop setup no longer defaults the iteration cap: research, review and loop runs start only with a cap the operator gave or chose."
trigger_phrases:
  - "always ask max iterations implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/008-always-ask-max-iterations"
    last_updated_at: "2026-12-19T02:24:59Z"
    last_updated_by: "generate-context"
    recent_action: "Implemented and verified the always-ask cap rule, committed 35d7ef7f7e8 on main"
    next_safe_action: "Commit packet docs, then plan the review remediation packet"
    packet_purpose: "Purpose: Every new deep-loop run starts only with an iteration cap the operator gave or chose, and a run with none refuses to start."
    blockers: []
    key_files:
      - ".skilled/commands/deep/assets/deep-research-presentation.txt"
      - ".skilled/commands/deep/assets/deep-review-presentation.txt"
      - ".skilled/commands/deep/assets/deep-loop-presentation.txt"
    session_dedup:
      fingerprint: "sha256:6780811056070138655b787362f86ec85748496790ba978364890d8c1a55f2a7"
      session_id: "scaffold-008-always-ask-max-iterations"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "0a2af77e-ced9-4807-a941-df8b4f56981e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-19T02:24:59Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-always-ask-max-iterations |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A deep-loop run no longer starts on a cap nobody chose. `/deep:research`, `/deep:review` and `/deep:loop` now get the iteration or round cap from a flag, a marker, a matrix value or the operator's answer, `:auto` included, and a dispatched run that cannot ask stops with the fail-fast display naming the cap.

### Deep-loop setup always asks for a max iteration limit

Research and review drop the setup default of 10 and 7. Q3 is asked whenever nothing else sets the cap, the advisor offer always shows a cap in option A, and the parse step never falls back to a number. `--extend=N` and an explicit `--lineage-mode=resume` keep the cap of the run they continue. Under `--depth-mode=expansive` you can still let the seed size the budget, but only by choosing it: `--max-iterations=seed`, the marker value `seed` or the Q3 seed answer, each binding `max_iterations_source = default` so the existing seed-sizing gate fires unchanged.

`/deep:loop` gains `--max-iterations=N` and a round-cap setup question. The draft step writes the answer into the Loop row as `Round cap: at most <N> rounds` instead of picking a cap itself.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/deep/assets/deep-research-presentation.txt`, `deep-review-presentation.txt` | Modified | Offer row, resolution table, Tier 2 and Tier 3 rules, parse branch, defaults line, Q3 and parse-response line |
| `.skilled/commands/deep/research.md`, `review.md` | Modified | `--max-iterations` flag row and the `:auto` targeted-ask rule |
| `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml` | Modified | `max_iterations` and `max_iterations_source` input descriptions |
| `.skilled/commands/deep/loop.md`, `assets/deep-loop-presentation.txt`, `assets/deep-loop.yaml` | Modified | Round-cap flag, setup row, question and the draft requirement |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerated | Recompiled from the edited sources |
| 14 docs under `.skilled/skills/system-deep-loop/deep-research/` and `deep-review/` | Modified | Reworded the "left at its default" seed sentences and the quick-reference default column |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision-yaml-contract.vitest.ts` | Modified | The review marker sample now pins the required-cap comment instead of a bare default |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A baseline of the 45 runtime vitest files that read the deep command assets and of `node --test loop.test.cjs` ran before the first edit. After the edits the same set ran again: four new failures appeared, all caused by this change (the drift checker wants a routing step that names any flag to name every flag, and one test pinned the old defaults line and marker sample). The routers were reworded without flag tokens, the defaults line kept its `+-- Defaults:` prefix, and the one marker pin was updated. The rerun then matched the baseline. The change landed on main as `35d7ef7f7e8`, not pushed.

/speckit:complete step 6 asks for parallel Task agents to explore the codebase. That exploration ran inline instead, because the operator's standing rule is no Agent-tool workers unless asked.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The seed option binds `max_iterations_source = default` | `frontier-admit.cjs` and the fan-out runner size an expansive budget only for that literal source, so no script had to change |
| An explicit resume keeps the stored cap, other runs with a stored config ask with it as the recommended answer | `convergence.cjs` stops on the stored `config.maxIterations`, so resume needs no new number, while a fresh run should still confirm one |
| Changelog entries keep their "left at its default" wording | They record what shipped in v1.13 and v1.16; the AC-006 grep excludes `changelog/` |
| The loop cap is written as a `Round cap:` key | `loop.cjs` reads the first `Round cap:` key as the cap whatever else the row says |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime vitest, 45 asset-reading files | PASS: 1142/1142 before and after |
| `node --test loop.test.cjs` | 205/206 before and after; the one failure (a non-git packet through a symlinked directory) predates this change |
| `parseGoal` on `Loop: <shape>. Round cap: at most 5 rounds. ...` | cap 5, no errors, for rotation, list and graph |
| YAML parse of the three workflow assets | PASS |
| Acceptance greps | All six rows Met, see `acceptance-criteria.md` |
| `compile-command-contracts.cjs --write` for deep/research and deep/review | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **List and graph loops ignore the round cap.** `loop.cjs` stops a list or graph loop on item completion or the failure cap and reads the cap only for rotations, so the operator's round cap binds rotation loops alone. Changing the runner is a separate decision.
2. **Orchestrators that dispatch `:auto` with no cap now stop.** Pass `--max-iterations=N` or the `maxIterations` marker in the dispatched prompt.
<!-- /ANCHOR:limitations -->

---
