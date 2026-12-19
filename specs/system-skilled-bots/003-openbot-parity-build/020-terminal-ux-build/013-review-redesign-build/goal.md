---
title: "Goal: Phase 13: review-redesign-build"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "review redesign build goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build"
    last_updated_at: "2026-12-19T09:25:15Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-review-redesign-goal"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 13: review-redesign-build

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the bots terminal screen show what needs attention, what holds the keys and what the next key does, with no card answer sent unreviewed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The Claude Code dark palette and glyphs stay. Only three new bands and the `×` failed glyph are added. |
| D2 | `scratch/mockup-frames.md` is the fidelity target, and the summary lists every remaining difference. |
| D3 | Mistral 5 Flash max builds logic and state, and Astra 6.3 medium builds visual layout. |
| D4 | The pinned card picks into review before Enter sends, while the docked answer panel keeps `y` and `n`. |
| D5 | The page is the panel's preview, with no width tiers and no separate preview view. |
| D6 | One Opus 5.5 medium review, a narrow re-review per fix, at most 3 rounds, and a no-progress round keeps its findings as follow-ups. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `bash /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/.state/openbot-build/suite-lock.sh "$PWD" cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` exits 0 with at least 1,199 passed.
- [ ] `cargo clippy --locked --all-targets --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml -- -D warnings` exits 0.
- [ ] `rg -c 'No messages yet. The last read failed' .skilled/skills/system-skilled-bots/runtime/bots-tui/src` prints nothing.
- [ ] `rg -c '^=== Mockup' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/` sums to `4`.
- [ ] `rg -c '\| Unmet \|' specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Goal authored | Done | Filled from this child's `spec.md` and `acceptance-criteria.md` |
| Build | Pending | Nothing is built at `a4677d532ee` |

### Deviations and findings

| Item | Note |
|------|------|
| Review runs through cli-claude-code | The operator bars Agent-tool workers, so the Opus 5.5 medium review runs as a CLI dispatch |
| Overnight autonomy, 2026-12-19 22:40 | Operator: "continue autonomously untill perfection of sll open work, review, verification. Monitor actively so mothing stalls. Maximize parallization of deepseek flash 1224 max opencode go and mistral 5 flash max cli vibe. Dont wait for me to answer questions. Continue with recommended at decision points." Every later session takes the recommended option at each decision and records it here, splits disjoint work between DeepSeek (`opencode-go/deepseek-v4.1-flash#max`) and Mistral (`mistral-5-flash`), and keeps a close monitor on each worker. The grant ends when this packet is complete or the operator next speaks. |
| Astra replaced for UI tasks | Astra hit its usage limit until 23:59, so Mistral built T012 to T022. That departs from D3 under the operator's executor answers for this session |
<!-- /ANCHOR:log -->
