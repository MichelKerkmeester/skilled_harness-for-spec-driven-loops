---
title: "Implementation Summary: Phase 18: Cloud hosting research"
description: "Ten Opus medium iterations found the bots can run in the cloud on one always-on host with few changes, and ranked the four gaps to close: push and PR, bound approvals, cost capture and executor login."
trigger_phrases:
  - "cloud hosting research implementation summary"
importance_tier: "normal"
contextType: "research"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research"
    last_updated_at: "2026-12-12T16:43:55Z"
    last_updated_by: "generate-context"
    recent_action: "Synthesized 10 iterations into research.md"
    next_safe_action: "Plan Phase 1 host choice from research.md"
    packet_purpose: "Purpose: A ranked, cited set of options for running the bots in the cloud, with an architecture sketch, phased rollout, effort and risk, that a later implementation packet can plan from."
    blockers: []
    key_files:
      - "research/research.md"
    session_dedup:
      fingerprint: "sha256:f8d09227c5806e5c5342d2b3bbbab0f115437822de5360aa93550a7960f4a68a"
      session_id: "scaffold-018-cloud-hosting-research"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 18: Cloud hosting research

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 018-cloud-hosting-research |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can run the bots in the cloud without rebuilding them. Move them onto one always-on host and close four gaps in order: a push and PR leg, approvals bound to their arguments, cost capture, and executor login that does not need the macOS Keychain.

### Cloud hosting research

The run checked what hosted agents do, including what "Claude duet" is. It also mapped which bots parts assume a local Mac and compared five cloud reference repositories. It closed with twelve ranked recommendations, an architecture sketch, a rollout in Phases 0 to 4, and effort and risk figures. `research/research.md` holds the result.

### Re-synthesis (2026-12-12)

An independent re-synthesis by Opus at xhigh effort rewrote `research/research.md` from the same ten iterations and kept the first version as `research/research.v1.md`. It re-opened every top-10 claim at its file and line or re-fetched its URL, and marked each one CONFIRMED, INFERRED or UNKNOWN. The order changed: headless executor logins come first, then one always-on Linux VM (now the recommended default over a Mac mini), then a push-and-PR step on GitHub App tokens and cost capture. A new spike tests handing PR bots to vendor cloud sandboxes (`claude --cloud`, `codex cloud exec`). Approval hardening dropped to rank 9 and was narrowed, because chat answers turned out to be once-only already. The run confirmed that Claude Duet is a real, non-coding Anthropic app, so the design is modelled on Claude Code cloud sessions and scheduled tasks, Codex cloud, Copilot, Cursor and Devin.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/` | Created | The ten-iteration run, its state and the synthesis `research.md` |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`, `goal.md` | Created | This packet's documents |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`/deep:research` ran in `:auto` mode with ten iterations and the max-iterations stop policy. Each iteration ran on a native `deep-research` subagent (Opus, medium effort) and passed `verify-iteration.cjs`. The reducer, graph upsert and synthesis closeout ran after each one. The orchestrator then re-opened the load-bearing runtime lines before the packet was validated.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One always-on host before any per-run sandbox | The bots state root and pid leases live on one host. Hosted-style per-task VMs would need a control-plane service first, three to six weeks of work. |
| Mac mini or Linux VM left to the operator | The Mac mini needs no code. The VM costs about EUR 17 a month and is more reliable. The choice is a preference, not a research fact. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `verify-iteration.cjs` for iterations 1 to 10 | PASS, each printed `OK iteration N complete` |
| Orchestrator re-open of `answer.ts:28`, `skills.ts:161`, `runner.ts:476`, `state-root.ts:117` | PASS, each line says what the synthesis claims |
| `validate.sh <this folder> --strict` | See tasks.md T005 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Effort and run cost are inferred.** Effort comes from runtime file sizes, and run cost is estimated because bots records `costUsd: null`. Measure real cost in Phase 2 before you set gateway caps.
<!-- /ANCHOR:limitations -->

---
