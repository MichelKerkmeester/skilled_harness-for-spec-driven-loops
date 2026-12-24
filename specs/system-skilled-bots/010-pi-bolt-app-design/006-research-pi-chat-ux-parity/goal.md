---
title: "Goal: Phase 6: research-pi-chat-ux-parity"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi chat parity research goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity"
    last_updated_at: "2026-12-23T22:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "A fresh Opus review approved the Orca colours and the page shows them"
    next_safe_action: "Plan the build phases and show the operator their order"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 6: research-pi-chat-ux-parity

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show how the chat of the bots terminal app can look like Pi and work like it, with ten research iterations and mockups drawn by real terminal code.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Mistral workers do the research. GPT 6.3 Astra at medium led the analysis, the design and the first mockups. From 2026-12-24 Claude Opus at medium improves and reviews the mock instead, by order of the operator. |
| D2 | The shipped app does not change in this phase. |
| D3 | Stored secrets stay hidden and an answer takes two steps. A conflict with Pi goes to the operator. |
| D4 | A mock is never described as built. |
| D5 | Until the Codex limit ends at 02:14 on 2026-12-24, a swarm of `mistral-5-flash` workers through cli-mistral-vibe does all other open work. |
| D6 | Opus improves the mock first, then a fresh Opus run that did not draw it reviews it, in at most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept. |
| D7 | The operator sees one private page with only the screens the fresh review approved. What it did not approve is listed apart. |
| D8 | The design choices, the start of a build and how a branch lands stay the operator's. |
| D9 | Chosen by the operator on 2026-12-24: the bots list on demand, one question ends with a short send line, old thoughts stay open, and the output of a running command stays folded as in Pi. |
| D10 | The colours follow Claude Code in dark mode, by order of the operator on 2026-12-24: "the color scheme of app should mimic claude code in dark mode", with the values of their own Claude Code theme Orca. Layout, keys and behaviour stay like Pi. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `ls specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/*/iterations/*.md | wc -l` prints 10.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/pictures/compare` holds sheets with today, Pi and the mock.
- [x] A fresh Opus review of the recoloured pictures holds no open P0 or P1 on the chosen design. `research/review/round-4.md` names one P1, on the side panel that D9 leaves out.
- [x] A fresh Opus review of the final pictures holds no open P0 or P1. The one P1 of round 3 is on the side panel, which D9 leaves out of the design.
- [x] `ls specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/follow-up` lists `steering.md`, `old-run-links.md`, `short-secrets.md` and `older-gaps.md`.
- [x] `implementation-summary.md` of this phase holds the link of the private page with the approved screens.
- [x] `git status --short .skilled` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity --strict` prints `RESULT: PASSED`.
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
| Research and Astra's analysis | Done | `research/research.md`, `research/astra-analysis.md` |
| First round of the mock | Done | `pictures/index.md` |
| Swarm on the open questions, the source tags and the older gaps | Done | `research/follow-up`, folded into sections 10 and 12 of `research/research.md` |
| Improvement round and fresh review | Done, three rounds | Round 1: one P1. Round 2: one P0, one P1. Round 3, allowed by the operator: no P0, one P1 on the side panel that D9 drops. `research/review` holds all three |
| Recolour to Orca | Done | 18 tests passed. Round 4 by a fresh Opus run: no P0, one P1 on the side panel that D9 drops, 59 of 64 pictures approved |
| Private page | Done | 59 approved screens of 64 in the Orca colours, the other 5 listed apart |
| Session 2026-12-24, fourth review | Done | research/review/round-4.md, page version 1798094450-fa76, landing still open |

### Deviations and findings

| Item | Note |
|------|------|
| No follow-up phases created | The operator chooses the design first |
| Second Codex limit | The reset of D5 came at 02:14 as named, then a longer limit until 2026-12-27 00:25 stopped Astra before it changed a file. The operator answered "Use opus medium instead of sstra", which amends D1, D5, D6, D7 and the review criterion |
<!-- /ANCHOR:log -->
