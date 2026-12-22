---
title: "Implementation Summary: Software factory loop bots research"
description: "Ten research iterations, ten cross-checks and a synthesis that gives the build phases a design for four factory bots, a repo profile, an extension path, 28 runtime gaps and a build order."
trigger_phrases:
  - "research software factory loop bots implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots"
    last_updated_at: "2026-12-22T06:15:46Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the research and scaffolded phases 002 to 007"
    next_safe_action: "Plan phases 002 to 007 from the research synthesis"
    packet_purpose: "Purpose: A cited design basis that the build phases of this packet can be planned from without another research pass."
    blockers: []
    key_files:
      - "001-research-software-factory-loop-bots/research/research.md"
      - "002-factory-live-probe/scratch/explore-architecture.md"
    session_dedup:
      fingerprint: "sha256:021b1300b6b8b85277717275b411fb136e996335412e5d7cf7bd6871918aa09e"
      session_id: "scaffold-001-research-software-factory-loop-bots"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "d4a7ef0c-d9cd-497a-ae48-03937cd5b740"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-22T05:35:59Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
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
| **Spec Folder** | 001-research-software-factory-loop-bots |
| **Completed** | 2026-12-22 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The build phases of the software factory can now be planned from one document. `research/research.md` holds a design for each of the four bots, one repo profile, one path for making more bots, 28 runtime gaps with file and line, a build order of 15 steps and eleven decisions for the operator.

### Phase 1: research-software-factory-loop-bots

The design splits the work. Bots edit and test but never commit. A feeder without a model picks the work and counts attempts. A publisher without a model checks the diff, commits, pushes and opens the pull request. A person approves the plan and merges. No bots code changed and nothing was run live.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/research.md` | Created | The design basis |
| `research/` (iterations, deltas, ledgers, registry, resource map) | Created | The record of the run |
| `scratch/` (ten cross-checks, three scouts, one number check, one commit study) | Created | The evidence that corrected the iterations |
| `spec.md` | Modified | Generated findings block |
| `../002-factory-live-probe/` to `../007-recipes-and-repository-fit/` | Created | Scaffolds for the follow-up phases, not planned yet |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

1. Ran ten iterations through `/deep:research` on Sonnet 5.6 at medium effort. `verify-iteration.cjs` accepted each one.
2. Had Opus 5.6 try to refute every iteration. Most findings needed a correction.
3. Had a fresh Opus agent at high effort write the synthesis, as the operator asked, with the cross-checks ranked above the iterations.
4. Opened the load-bearing lines again in the live code, then validated the packet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Rank the cross-checks above the iterations | Most iteration findings needed a correction |
| Run iterations 5 to 9 side by side | The operator asked for parallel iterations. The records were appended in order |
| Treat "no workflow as carrier" as a cautious first choice | Two shipped recipes already point a Codex bot at a deep workflow and no run shows it fails |
| Move cross-check 010's build order into the design | Iteration 10 had three refuted parts and a phase order that did not hold |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `ls research/iterations/iteration-*.md` piped to `wc -l` | 10 |
| File and line citations in `research/research.md`, checked by script by the synthesis agent | 169 checked, every file exists and every line is in range |
| Load-bearing lines opened again by the orchestrator | About 40 ranges in the runtime, launcher, commands and Codex source. Each says what the synthesis claims |
| `synthesis-closeout.cjs` | Exit 0, `synthesis_complete` recorded with 9 of 10 questions answered |
| `validate.sh <this folder> --strict` | `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nothing was run live.** Whether the design works rests on the probe in `../002-factory-live-probe/`.
2. **One key question is open.** It is not known whether a full Skilled workflow runs headless inside a bot.
3. **All 121 registry findings carry the lowest trust tier.** The synthesis sorts claims by how directly each was checked.
4. **The run stopped at its cap of ten iterations.** That proves nothing about convergence.
<!-- /ANCHOR:limitations -->

---


