---
title: "Implementation Summary: Phase 17: messaging channels research"
description: "Ten Opus medium deep-research iterations on messaging channels for system-skilled-bots, synthesized into ranked recommendations."
trigger_phrases:
  - "messaging channels research implementation summary"
importance_tier: "normal"
contextType: "research"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research"
    last_updated_at: "2026-12-12T16:40:27Z"
    last_updated_by: "generate-context"
    recent_action: "Deep research finished after 10 iterations, stop reason maxIterationsReached"
    next_safe_action: "Plan a build packet from research/research.md section 11, starting with the D1 and D5 fix"
    packet_purpose: "Purpose: A ranked, evidence-backed list of channel recommendations, each with an architecture sketch, effort and risk, that a later build packet can plan from."
    blockers: []
    key_files:
      - "research/research.md"
      - "research/resource-map.md"
    session_dedup:
      fingerprint: "sha256:a6f15c40360090d1df66384882421dee4fdd251b1288797c74224bb23153553c"
      session_id: "scaffold-017-messaging-channels-research"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 17: messaging channels research

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 017-messaging-channels-research |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots runtime now has a ranked plan for messaging channels, and it starts with fixing the queue rather than adding reach. Offline sends on Telegram, Slack and WhatsApp become `unknown` and are never retried, and a long message can land in part with no resume; those two fixes lead the list.

### Phase 17: messaging channels research

You get a ten-item roadmap in `research/research.md` section 11, each row with an architecture sketch, effort, risk, dependencies and evidence: the pre-connect error class and send timeout, a per-part cursor, the role split with opt-in approval escalation, a pacer and retry classifier, retention, a versioned channel declaration, then ntfy, Discord, rich-message degradation and files, and email. Matrix, iMessage and web push follow; Teams and SMS come last. The relay decision is local-first: keep the named tunnel, and build a self-hosted outbound relay only when a second webhook-only channel lands.

### Re-synthesis (2026-12-12)

On 2026-12-12 an independent pass on Opus at xhigh effort re-synthesized the same evidence. It re-checked every top-ten claim against the code, the reference repositories, the re-fetched web pages and a local Node fetch probe. The ten-item list above is the loop's first synthesis, kept unchanged in `research/research.v1.md`. The new `research/research.md` keeps the offline-safe send fix at #1 and shows it is a port of code the Signal transport already has. It moves pacing ahead of the per-part cursor, makes a per-channel answer, start and chat policy the precondition for weak-sender channels, and ranks Discord ahead of ntfy. It also corrects seven points in v1, among them the timeout error name, the reset error code, a reused defect id and a not-approver counter v1 said had no reader.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research/` | Created | The ten-iteration run, its state, `research/research.md` and `research/resource-map.md` |
| `research/research.md`, `research/research.v1.md` | Updated, Created | The re-synthesis, and a byte-identical copy of the loop's first synthesis |
| `spec.md`, `plan.md`, `tasks.md`, `goal.md` | Created | Child scope, the research context note and the generated findings fence |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`/deep:research` ran ten iterations on native Opus `deep-research` subagents at medium effort, stop policy max-iterations. Each iteration took about three to four minutes and passed `verify-iteration.cjs`. The orchestrator re-opened six cited runtime lines behind the top recommendations, wrote the synthesis and ran the closeout.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Raise maxDurationMinutes to 240 | Ten Opus iterations could pass the template's 120 minutes, and the run had to reach ten iterations |
| Render the prompt pack by token substitution in the orchestrator | The workflow's renderer is a TypeScript function with no CLI; the template's tokens were filled one for one |
| Rank queue fixes above new channels | D1 and D2 lose or split notices on the channels that exist today, and the new channels would inherit them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `verify-iteration.cjs` for iterations 1 to 10 | PASS: `OK iteration N complete: narrative + route-proof + delta` for each |
| Orchestrator re-read of six cited lines | PASS: all confirmed, see `research/research.md` section 18 |
| `validate.sh <this folder> --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live channel runs.** Nothing was sent through a channel; the buffering windows, WhatsApp error statuses and iOS web push actions stay UNKNOWN until tested (section 12).
2. **Web facts drift.** Prices, limits and terms were read on 2026-12-12; recheck them when a build packet starts.
<!-- /ANCHOR:limitations -->

---
