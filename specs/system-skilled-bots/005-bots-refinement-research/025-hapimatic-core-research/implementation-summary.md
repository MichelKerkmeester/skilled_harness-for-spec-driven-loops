---
title: "Implementation Summary: Phase 25: hapimatic-core research"
description: "Seven cli-codex gpt-6.3-astra medium iterations, stopped by a codex usage limit, found five small hapimatic-derived fixes for Skilled bots, two of them correctness bugs, and confirmed every one must be taken as an idea because hapimatic's core is AGPL."
trigger_phrases:
  - "hapimatic core research implementation summary"
importance_tier: "normal"
contextType: "research"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research"
    last_updated_at: "2026-12-17T05:54:44Z"
    last_updated_by: "generate-context"
    recent_action: "Deep research finished after 7 iterations; stopped on codex usage limit"
    next_safe_action: "Plan R1 and R2 from research/research.md"
    packet_purpose: "Purpose: A short, cited list of hapimatic-derived changes for Skilled bots, each tied to a concrete bots gap and checked against the 021, 022 and 024 decision records, plus a clear answer on what the hapimatic license lets Skilled copy."
    blockers: []
    key_files:
      - "research/research.md"
    session_dedup:
      fingerprint: "sha256:b3ed578ed3e393a2e6b14c21a63bb69e3c3f10f68d8cfc844b85546304599e71"
      session_id: "scaffold-025-hapimatic-core-research"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 25: hapimatic-core research

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 025-hapimatic-core-research |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You now have five cited, small changes Skilled bots can take from hapimatic-core, and a clear reason to take nothing larger. Hapimatic is a many-session harness with a server, a web app and machine federation; most of what sets it apart either conflicts with the operator's decisions or has no bots failure behind it.

### hapimatic-core research

The two strongest findings are bugs. A workflow chain silently loses its next step when that step's inbox rename fails, and a later pass counts the lost step as started. A queued request whose provider stated a reset time retries every 10 to 15 minutes anyway, because dispatch drops the time. The other three are a failure fixture for the planned 024/010 spend window, terminal chat search across soft wraps, and recording which model priced a run's cost. Hapimatic's core is AGPL-3.0-only and Skilled is MIT, so all five are ideas to implement independently.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/` | Created | The seven-iteration run, its state and the synthesis `research.md` |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Created | This packet's documents |
| `../spec.md`, `../graph-metadata.json` | Modified | The parent phase map rows and child list for this child |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`/deep:research` ran in `:auto` mode on the `cli-codex` executor with `gpt-6.3-astra`, medium effort and the fast tier, one `codex exec` per iteration through `dispatch-iteration.cjs`. Each of the seven iterations passed `verify-iteration.cjs`. At iteration 8 codex refused with "You've hit your usage limit", the runtime recorded `executorUnavailable`, and the loop stopped without a redispatch. The orchestrator then re-opened the load-bearing lines in both repositories before writing the synthesis and running the closeout.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Model `gpt-6.3-astra` | The operator asked for "astra 6.3"; the live Codex model cache lists `gpt-6.3-astra` (GPT-6.3-Astra) with medium supported, though the cli-codex roster leaves astra off. |
| Iteration ceiling 50 and duration budget 720 minutes | The operator set no iteration count and asked to run until the codex limit; the defaults (10 iterations, 120 minutes) would have stopped the run first. |
| Check for the usage limit before the redispatch | The workflow redispatches a failed iteration once; the operator said not to retry around the limit. |
| No `git add` of the research folder | The workflow stages its artifacts, but this run's coordinator owns all git state. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `verify-iteration.cjs` for iterations 1 to 7 | PASS, each printed `OK iteration N complete` |
| Orchestrator re-open of the bots and hapimatic lines listed in tasks.md T004 | PASS, each line says what the synthesis claims; four hand-counted line numbers were corrected |
| `synthesis-closeout.cjs` | PASS, exit 0, gateway recorded `synthesis-complete` |
| `validate.sh <this folder> --strict` | See tasks.md T005 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The coverage graph did not run.** The deep-loop runtime's `node_modules` is empty on this checkout; `tsx` and `zod` resolved from the spec-kit root through `NODE_PATH`, but the graph's ESM import of `better-sqlite3` did not. Every convergence pass returned CONTINUE, so convergence could not have ended the run. Installing the runtime's dependencies is an operator step.
2. **Nothing was reproduced at runtime.** R1, R3 and R4 are static counterexamples, and their proposed tests have not run.
3. **R2 needs a structured reset time.** Codex states the reset in prose; the deep-loop runtime's failure row would need a reset field before bots can use it.
<!-- /ANCHOR:limitations -->

---
