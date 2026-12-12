---
title: "Decision Record: One-screen redesign of the bots terminal screen"
description: "The operator's binding decisions for the one-screen redesign, recorded on 2026-12-12 and carried by the phase children."
trigger_phrases:
  - "one screen redesign operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the eight binding operator decisions"
    next_safe_action: "Build phase 001-runtime-reads"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: One-screen redesign of the bots terminal screen

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

All eight were decided on 2026-12-12, after the operator reviewed the one-screen hi-fi mockups, and reached this packet through the coordinator's planning brief.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | One screen, no Activity, Inbox, Routines or Chat tabs. Left: a grouped panel, each bot exactly once in its most urgent group, with Needs you, Failed and Working open and Scheduled, Done and Idle folded. Right: the selected bot's page. A slim header line `bots  ? N need you · ◐ N working · ✗ N failed` replaces the tab strip. Narrow widths stack vertically, list on top with at least 8 rows, page below. | The four tabs slice the same bots, so one question, run or bot showed up on several tabs. | The tabbed screen | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel/spec.md |
| D002 | The bot page is one timeline, newest at the bottom: schedule line on top, your messages, bot replies, run events and open questions as inline cards, with the composer at the bottom. No sub-tabs. | Option A of the mockups; sub-tabs (option B) would split one bot's story again. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/003-bot-page-timeline/spec.md |
| D003 | Answering in place: the first Enter arms the least-granting answer (`Approve once`, never a standing grant), the second Enter sends; a receipt line names the next waiting item; the selection follows the bot to its new group. Alt+N jumps to the next bot that needs you. Tab toggles focus between panel and page. | One stray Enter must never act on a bot, and the operator should not leave the bot's page to answer. | The docked answer panel reached through the Inbox tab | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer/spec.md |
| D004 | Selection is a soft `#2a2726` band plus a bold name, only in the focused zone. In the 16-colour and mono tiers the selected name draws in reverse video, replacing the `❯` marker. | Two equal bands hid which zone the keys act on, and those tiers cannot paint a band. | The `❯` selection mark | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel/spec.md |
| D005 | Ctrl+P is the only palette key; there is no Ctrl+K palette. Digits pick answers. | Ctrl+K deletes to the end of the line while typing, and digits for anything else would collide with digit answers. | `/` and a proposed Ctrl+K as palette keys | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/spec.md |
| D006 | CLI: add `bots list` (one read for the panel) and `bots show <bot>` (the timeline); a short help of about 10 verbs; old verbs kept as aliases with a stderr-only notice until the screen's payload contract bumps; answered questions can be read back. Keep the four /bots:* commands, re-pointed at the new verbs. Bare `bots` on a terminal opens the screen. Channel setup moves to `bots setup channel <name>`, the old form kept as an alias. | Four reads described one picture, and the 181-line help hid the daily verbs. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/001-runtime-reads/spec.md, specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands/spec.md |
| D007 | Colours: the Orca-style dark sheet as built in 013, with no purple and no light orange; dark theme only, and the light theme keeps its look. | The look was settled in 013's phase-1 build. | None | specs/system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme/implementation-summary.md |
| D008 | Things with no tab any more get the homes the mockup page's table gives them: multi-bot asks and the answered history through palette commands and an `is:answered` filter; health and settings as palette overlays. | Removing the tabs must not remove a feature. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/spec.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Decision Wording As Received

The operator gave these decisions in conversation with the coordinating session, which passed them to this packet in its planning brief. The wording below is the brief's, not a verbatim operator transcript, so it carries no source marker.

### D001

```text
One screen, no Activity/Inbox/Routines/Chat tabs. Left: a grouped panel, each bot exactly once in its most urgent group (Needs you, Failed, Working expanded; Scheduled, Done, Idle folded). Right: the selected bot's page. Slim header line `bots  ? N need you · ◐ N working · ✗ N failed` replaces the tab strip. Narrow widths stack vertically (list on top, at least 8 rows; page below).
```

### D002

```text
The bot page is ONE timeline (newest at the bottom): schedule line on top, your messages, bot replies, run events, and open questions as inline cards; composer at the bottom. No sub-tabs.
```

### D003

```text
Answering in place: first Enter arms the least-granting answer ("Approve once", never a standing grant), second Enter sends; a receipt line names the next waiting item; selection follows the bot to its new group. Alt+N jumps to the next bot that needs you. Tab toggles focus panel <-> page.
```

### D004

```text
Selection: soft #2a2726 band plus bold name, only in the focused zone; in 16-colour and mono tiers the selected name is reverse video (replacing the ❯ marker).
```

### D005

```text
Keys: Ctrl+P is the only palette key (no Ctrl+K); digits pick answers.
```

### D006

```text
CLI: add `bots list` (one read for the panel) and `bots show <bot>` (the timeline), short help of about 10 verbs, old verbs kept as aliases with a stderr-only notice until the screen's payload contract bumps; allow answered questions to be read back. Keep the four /bots:* commands, re-pointed at the new verbs. Bare `bots` on a terminal opens the screen. Channel setup moves to `bots setup channel <name>` (old form stays as an alias).
```

### D007

```text
Colours: Orca-style dark sheet as built in 013 (no purple, no light orange); dark theme only, the light theme keeps its look.
```

### D008

```text
Things with no tab any more get homes from the mockup page's table: multi-bot asks and answered history via palette commands and an `is:answered` filter; health and settings as palette overlays.
```
<!-- /ANCHOR:operator-answers-verbatim -->
