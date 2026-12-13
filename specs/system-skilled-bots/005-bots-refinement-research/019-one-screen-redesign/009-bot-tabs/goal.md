---
title: "Goal: Phase 9: bot-tabs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bot tabs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs"
    last_updated_at: "2026-12-13T11:11:11Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned the bot tabs phase"
    next_safe_action: "Build after 007 lands, starting with T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: bot-tabs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show each fact about a bot once by opening bots as tabs above a right column that holds only the active bot's conversation.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Picking a bot opens it as a tab or focuses its open tab; a tab shows only a state glyph, the name and a close mark, and the active one is reverse video. |
| D2 | Ctrl+Left and Ctrl+Right switch tabs and wrap; Ctrl+W closes the active tab outside text entry and deletes a word while typing. Tab still moves focus between the bots panel and the page. |
| D3 | The top-bar counts, page status header, separate ask line, Alt+N answer line and composer bot label are removed; the question shows once as a numbered card at the bottom of the conversation. |
| D4 | Only the open bot's panel row drops its subtitle. |
| D5 | No tab limit; overflow windows whole tabs around the active one. A successful board read that omits a bot closes its tab. Tabs do not survive a restart. |
| D6 | The `b` picker goes; conversations move to Ctrl+P, a first visit with no startup bot asks, and the palette has no per-bot open entry. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `cargo test --locked --test panes -- tabs` prints 0 failed.
- [ ] `cargo test --locked --test render_keys -- tabs` prints 0 failed.
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [ ] Every name in the removed-line assertion inventory below is rewritten or its removal is justified.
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
| Phase planned | Done | Spec docs written 2026-12-13 from the operator decisions and `scratch/mockups/` |
| Baseline | Pending | Record the integration head's `cargo test --locked --no-fail-fast` counts here before T002 |
| Built | Pending | - |

### Removed-line assertion inventory

Pending: T001 saves here, before any edit, the output of `rg -n 'need you|asks: |Alt+N|Message [A-Za-z]|top edge names the bot|page_title_line' $C/src $C/tests --glob '*.rs'` and the test names it hits, then marks each name rewritten or justified at close.

### Deviations and findings

| Item | Note |
|------|------|
| Execution order | The phase is numbered 9 but runs after 007 and before 008, so 008 retakes pictures of the finished layout |
| `b`-key reading | The operator's three labels are read as written in plan section 8, item 11; "First visit asks" is read against today's picker, which asks on a first visit with several bots and no remembered one |
<!-- /ANCHOR:log -->
