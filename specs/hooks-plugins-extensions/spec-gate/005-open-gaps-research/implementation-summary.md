---
title: "Implementation Summary"
description: "A two-lineage deep-research run produced a ranked, code-verified fix plan for eight open spec-gate gaps. Gap 8 turned out to be already closed."
trigger_phrases:
  - "open gaps research implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/005-open-gaps-research"
    last_updated_at: "2026-12-13T13:30:42Z"
    last_updated_by: "generate-context"
    recent_action: "Deep research synthesized and verified"
    next_safe_action: "Open implementation packet for gaps 3 and 1"
    packet_purpose: "Purpose: Produce one ranked, code-verified fix plan for the eight gaps, so a later implementation packet can pick them up in order without re-deriving the root causes."
    blockers: []
    key_files:
      - "research/research.md"
      - "spec.md"
    session_dedup:
      fingerprint: "sha256:c313d812d63cf995887228beef2d39fef38fd4c62122da4888717d2897d67177"
      session_id: "scaffold-005-open-gaps-research"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-open-gaps-research |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You now have one ranked fix plan for the eight open spec-gate gaps, and every rank rests on code that was read or a test that was run. Two gaps can bind a session to the wrong packet without warning, and they lead the plan with the lost-answer gap between them. Gap 8 needs no code at all: both of its tests pass on main.

### Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018

Two lineages researched the gaps independently, GPT-6 Luna at max effort on the fast tier through cli-codex and DeepSeek Flash at max through cli-mistral-vibe, five iterations each. They agreed on every root cause and disagreed on three fixes. Each disagreement was settled by reading the code, which rejected two DeepSeek proposals. One would have broken the existing self-bind test, and one would have run up to about 2.5 seconds of git on every write.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/research.md` | Created | Ranked, verified fix plan with eliminated alternatives |
| `research/resource-map.md` | Created | Files the lineages touched |
| `research/lineages/luna/`, `research/lineages/vibe-deepseek/` | Created | Iterations, deltas and state for each lineage |
| `spec.md`, `plan.md`, `tasks.md` | Modified | Packet docs filled from the scaffold |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A read-only `fanout-run.cjs --preview` came first and built both lineage commands. The real fan-out ran next, and both lineages exited 0 after 5 of 5 iterations: Luna in 47.5 minutes, DeepSeek in 14.8. `fanout-merge.cjs` merged the registries. The orchestrator then read the cited lines in `spec-gate-core.mjs` and the adapters, ran the two gap 8 tests, and wrote `research/research.md`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| For gap 2, add a one-time detection attempt instead of deleting the `undelivered` conjunct | The conjunct is the only thing that bounds detection's git cost, so deleting it runs detection on every write while the gate is open |
| For gap 3, use a placement cue bound to the path instead of the typed-rebind shape | The typed-rebind shape rejects `fix the login bug, use <folder>`, the case the self-bind exists for |
| For gap 1, move the decision-capture writer together with the Stop hook | The writer is env-first like Stop today, so moving Stop alone would split the queue from its reader |
| Rank gap 8 as a record correction | Both tests ran green on main |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Fan-out | PASS, 2 of 2 lineages succeeded, 5 of 5 iterations each |
| `hook-registration-sync.vitest.ts` | PASS, 12 of 12 |
| `settings-driven-invocation-parity.vitest.ts` | PASS, 41 of 41 |
| Cited lines for gaps 1, 2, 3, 6 and 7 | PASS, each read by the orchestrator |
| `validate.sh --strict` | See the final run in the session close-out |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No Cursor probe and no Windows host.** Gap 5 waits on one captured Cursor question-tool event, and gap 7's realpath behavior needs a native Windows run.
2. **Proving tests are designs.** No implementation was asked for, so none of the proposed tests exist yet.
3. **Packet 002's stale limitation entry is not corrected here.** That edit belongs to the implementation work, because it changes another packet.
<!-- /ANCHOR:limitations -->

---
