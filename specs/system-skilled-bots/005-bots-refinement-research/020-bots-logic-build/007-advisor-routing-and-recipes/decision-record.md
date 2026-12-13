---
title: "Decision Record: Phase 7: advisor-routing-and-recipes"
description: "The nightly deep review probe stays a top 3 bots route, not top 1: no command vocabulary can outscore the phrase deep review, and the scorer rule that could is outside this phase's frozen scope."
trigger_phrases:
  - "nightly deep review probe waiver"
  - "bots command top3 decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes"
    last_updated_at: "2026-12-13T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the coordinator's waiver of top 1 for the nightly probe"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 7: advisor-routing-and-recipes

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: The nightly deep review prompt stays at top 3, not top 1

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The build coordinator, on the phase builder's measurement |

---

<!-- ANCHOR:adr-001-context -->
### Context

REQ-001 asks the three research probe prompts to rank system-skilled-bots first. After the bots bridges moved to metadata and gained the probe vocabulary, two of them do: "make my bot post to slack when the commit lands" leads with `/bots:create` and "grant the bot standing approval to send" leads with `/bots:run`. The third, "schedule a nightly bot to run the deep review", leads with system-deep-loop and puts `/bots:schedule` second. The research assumed missing vocabulary was the cause, and for this prompt the measurement shows otherwise.

### Constraints

- system-deep-loop scores 0.728 on this prompt. The phrase deep review fills its whole explicit lane (raw sum near 2.8, clamped to 1, weight 0.42) and its whole lexical lane (weight 0.28).
- A command row has no graph or derived lane, so the most it can score is 0.42 + 0.28 = 0.70, and the ranking takes 0.08 off a command row when no slash command is typed, which leaves 0.62. `/bots:schedule` scores 0.56 today.
- A `PHRASE_BOOSTS` amount must lie between -1.0 and 2.0, so one demotion of -1.0 leaves system-deep-loop's explicit sum near 1.8, still clamped to 1.
- The spec puts scorer changes out of scope, and the coordinator ruled that this phase does not change the scorer.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: to waive top 1 for the nightly deep review prompt and pin it in the golden fixture at top 3, with `command-bots-schedule` expected in the first three.

**How it works**: the golden case `golden-bots-nightly-deep-review` carries `tier: top3` and a note that names the ceiling. AC-001 and AC-002 are split, so the two prompts that lead are `Met` and the nightly prompt's part is `Waived` under this record. The other two golden cases stay at top 1.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Waive top 1 and pin at top 3** | Stays in scope. The gap stays visible in the fixture, and a regression below third place still fails | The prompt still opens with `/deep:review` | 7/10 |
| Hub vocabulary: give the system-skilled-bots hub row (its `graph-metadata.json`) the scheduled-bot phrasing, since a hub row also has the graph and derived lanes a command row lacks (rejected) | Stays in vocabulary | Measured on the nearest phrasing the hub already holds: "schedule a bot to run the deep review" gives the hub 0.6915 and system-deep-loop 0.7296, so even a hub phrase match stays under the loop hub on a deep review prompt, and editing `graph-metadata.json` changes a routing CI input | 3/10 |
| A scorer rule in `lib/scorer/fusion.ts` or `lib/scorer/lanes/explicit.ts` (deferred) | Would put `/bots:schedule` first | Changes the shared scorer every skill routes through, outside this phase's frozen scope | Proposed follow-up |
| Leave the case at top 1 and failing | Honest about the gap | Fails the advisor gate on every merge | 2/10 |
| Drop the case | Green suite | Hides the gap | 1/10 |

**Why this one**: it keeps the phase in scope and keeps the gap in a test, where a scorer change can tighten it back to top 1.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The advisor gate stays green, and the case still fails if `/bots:schedule` drops out of the first three.

**What it costs**:
- "schedule a nightly bot to run the deep review" still opens with `/deep:review`. Mitigation: `/bots:schedule` is offered second, and the deep-review README points to the `scheduled-deep-review` recipe.

**Proposed follow-up for the operator**: a scorer rule in `lib/scorer/fusion.ts` (beside `primaryIntentBonus`) or in `lib/scorer/lanes/explicit.ts` that reads a scheduled bot's job as the bot's work. When a prompt names a scheduled bot, such as "nightly bot" or "schedule a bot", the loop or task it runs should give way to the bots schedule command. Once it lands, set the golden case back to `tier: top1`.
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | AC-001 and AC-002 cannot be met for this prompt within scope |
| 2 | **Beyond Local Maxima?** | PASS | Command vocabulary, hub vocabulary and phrase boosts were measured, and a scorer rule was weighed |
| 3 | **Sufficient?** | PASS | One fixture tier and one waiver, with no code change |
| 4 | **Fits Goal?** | PASS | Bots requests reach bots for two of three probes, and the third offers bots second |
| 5 | **Open Horizons?** | PASS | The proposed scorer rule can restore top 1 without undoing anything here |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/gate2-golden-prompts.jsonl`: the nightly case at `tier: top3` with its note

**How to roll back**: set the case back to `tier: top1` once a scorer rule makes it pass.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->
