---
title: "Implementation Summary: Phase 16: Skilled integration research"
description: "Ten Opus medium iterations produced 20 ranked recommendations for system-skilled-bots, led by a first wave of small fixes for silent failures: no signal handler on scheduled runs, budget-exhausted runs retried, a revoked-token listener shown as up, and grants that cover injection-flagged runs."
trigger_phrases:
  - "skilled integration research implementation summary"
importance_tier: "normal"
contextType: "research"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/016-skilled-integration-research"
    last_updated_at: "2026-12-12T16:38:15Z"
    last_updated_by: "generate-context"
    recent_action: "Deep research finished after 10 iterations, stop reason maxIterationsReached"
    next_safe_action: "Plan wave 1 (rows 1 to 8) of research/research.md section 11"
    packet_purpose: "Purpose: A ranked list of improvements, each backed by `file:line` evidence and sized for effort and risk, that the next planning packet can pick from."
    blockers: []
    key_files:
      - "research/research.md"
    session_dedup:
      fingerprint: "sha256:4e4d4bc62d9a77ef159e7e2f077547126a62e036eec658fa5cb6118afd06aef0"
      session_id: "deep-research-016-2026-12-12T16:00:03Z"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 16: Skilled integration research

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 016-skilled-integration-research |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You now have one ranked list of 20 improvements for the bots skill, grouped into three fix waves, each row carrying evidence, effort, risk and the test the fix needs. Wave 1 is eight small, low-risk fixes for failures that today happen silently.

### Phase 16: skilled-integration-research

The run covered every facet the topic named: the definition format and checker, the runtime, approvals and grants, memory and proposals, channels, the screen and CLI, and the seams with the advisor, hooks, spec-kit, goals and the sk-code, sk-git, deep-loop and CLI orchestration skills. Iteration 10 re-opened 18 claims: 15 confirmed, 2 weakened, 1 inferred, none refuted.

### Re-synthesis (2026-12-12)

On 2026-12-12, Opus at xhigh effort re-synthesized the same ten iterations from scratch. The first synthesis is kept verbatim as `research/research.v1.md`, and `research/research.md` now holds the replacement. The counts in the paragraphs above describe the first synthesis. The new one ranks 28 recommendations, each with an evidence status, effort, risk and dependency, and orders them into four waves; wave 1 is ranks 1, 2, 3, 5, 7, 8 and 11. Its top ten were checked against the code again. That check confirmed the memory-proposal room check that v1 had marked weakened, and found that the Slack listener has the same revoked-token loop as Telegram. It refuted two claims carried from the iterations: that needs-you items are never pruned, and that a stopped job leaves an orphan child on Linux. It also found that the checker already fails a bot with no runtime block, so only the refusal's wording is wrong. Section 19 of `research/research.md` lists every change from v1.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/` | Created | The ten-iteration run, its state, `research/research.md` and `research/resource-map.md` |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Created | Child scope, the research context note and the generated findings fence |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`/deep:research:auto` ran on the native executor, one `deep-research` agent on Opus at medium effort per iteration, with stop policy max-iterations. Each iteration took about three to four minutes and passed `verify-iteration.cjs`. The orchestrator then re-read the code behind the top recommendations and wrote the synthesis.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The orchestrator named each iteration's facet cluster | The topic lists about twenty facets against five coarse questions. Naming the cluster per iteration made ten iterations cover all of them; the reducer's own next focus agreed where compared |
| The parent's own docs were left unchanged | Two sibling research children were being added at the same time, and the coordinator updates the parent afterwards |
| `cli-external-orchestration` was read as `system-cli-orchestration` | No skill folder by the first name exists in this checkout |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `verify-iteration.cjs` for iterations 1 to 10 | PASS: `OK iteration N complete: narrative + route-proof + delta` for each |
| Final convergence decision | `STOP maxIterationsReached`, 5 of 5 questions answered |
| Orchestrator re-read of recommendations 1 to 5 and 8 | PASS, with recommendation 1 narrowed: the chat send path already handles SIGTERM, the run path does not. See `research/research.md` section 18 |
| `validate.sh <this folder> --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live runs.** Nothing ran against a bot, scheduler or channel. Only the advisor CLI was probed live.
2. **Three UNKNOWNs remain.** The Codex and Cursor sandbox read and network defaults, rebase behaviour of the post-commit hook, and the full memory-proposal path. `research/research.md` section 12 says how to settle each.
3. **Q1 ticked late.** Iteration 6 recorded Q1 without its prefix, so the reducer ticked it only after iteration 9.
<!-- /ANCHOR:limitations -->

---
