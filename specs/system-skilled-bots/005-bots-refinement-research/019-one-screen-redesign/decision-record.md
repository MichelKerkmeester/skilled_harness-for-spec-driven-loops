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
    last_updated_at: "2026-12-13T16:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded D013 to D015 for the bot tabs phase and D016 for the b key removal"
    next_safe_action: "Build 009-bot-tabs after 007, then 008"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: One-screen redesign of the bots terminal screen

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D001 to D008 were decided on 2026-12-12, after the operator reviewed the one-screen hi-fi mockups, and reached this packet through the coordinator's planning brief. D009 and D010 are two later answers from the same day that amend D007 and D005, and D011 is a third that amends D006. D012 is a coordinator sequencing decision from the same day that moves one 004 criterion to 005. D013, D014 and D015 were decided on 2026-12-13, after the operator reviewed the bot tabs mockups; D013 supersedes parts of D001. D016 is an operator answer from 2026-12-13 that removes the `b` key and the bot picker 005 had kept. It was recorded as D013 on the integration branch while the bot tabs rows were recorded on their own branch, and took the next free number when the two met, so the 005 implementation summary and its review still call it D013. D017 is an operator answer from 2026-12-17 that widens 008's scope to the feature catalog and ARCHITECTURE.md. The amended rows keep their first wording and carry an amendment note, so the history stays readable.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | One screen, no Activity, Inbox, Routines or Chat tabs. Left: a grouped panel, each bot exactly once in its most urgent group, with Needs you, Failed and Working open and Scheduled, Done and Idle folded. Right: the selected bot's page. A slim header line `bots  ? N need you · ◐ N working · ✗ N failed` replaces the tab strip. Narrow widths stack vertically, list on top with at least 8 rows, page below. **Amended 2026-12-13 by D013:** the header's counts line is removed, the right column shows the open bot's tab, and the panel stays beside the page from 60 columns up, stacking only below that. | The four tabs slice the same bots, so one question, run or bot showed up on several tabs. | The tabbed screen | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel/spec.md |
| D002 | The bot page is one timeline, newest at the bottom: schedule line on top, your messages, bot replies, run events and open questions as inline cards, with the composer at the bottom. No sub-tabs. | Option A of the mockups; sub-tabs (option B) would split one bot's story again. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/003-bot-page-timeline/spec.md |
| D003 | Answering in place: the first Enter arms the least-granting answer (`Approve once`, never a standing grant), the second Enter sends; a receipt line names the next waiting item; the selection follows the bot to its new group. Alt+N jumps to the next bot that needs you. Tab toggles focus between panel and page. | One stray Enter must never act on a bot, and the operator should not leave the bot's page to answer. | The docked answer panel reached through the Inbox tab | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer/spec.md |
| D004 | Selection is a soft `#2a2726` band plus a bold name, only in the focused zone. In the 16-colour and mono tiers the selected name draws in reverse video, replacing the `❯` marker. | Two equal bands hid which zone the keys act on, and those tiers cannot paint a band. | The `❯` selection mark | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel/spec.md |
| D005 | Ctrl+P is the only palette key; there is no Ctrl+K palette. Digits pick answers. **Amended 2026-12-12 by D010:** `/` opens the palette too, from the panel and the page. | Ctrl+K deletes to the end of the line while typing, and digits for anything else would collide with digit answers. | `/` and a proposed Ctrl+K as palette keys | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/spec.md |
| D006 | CLI: add `bots list` (one read for the panel) and `bots show <bot>` (the timeline); a short help of about 10 verbs; old verbs kept as aliases with a stderr-only notice until the screen's payload contract bumps; answered questions can be read back. Keep the four /bots:* commands, re-pointed at the new verbs. Bare `bots` on a terminal opens the screen. Channel setup moves to `bots setup channel <name>`, the old form kept as an alias. **Amended 2026-12-12 by D011:** an alias keeps its own output; it does not print the new verb's. | Four reads described one picture, and the 181-line help hid the daily verbs. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/001-runtime-reads/spec.md, specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands/spec.md |
| D007 | Colours: the Orca-style dark sheet as built in 013, with no purple and no light orange; dark theme only, and the light theme keeps its look. **Amended 2026-12-12 by D009:** the light theme is removed, not kept. | The look was settled in 013's phase-1 build. | None | specs/system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme/implementation-summary.md |
| D008 | Things with no tab any more get the homes the mockup page's table gives them: multi-bot asks and the answered history through palette commands and an `is:answered` filter; health and settings as palette overlays. | Removing the tabs must not remove a feature. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/spec.md |
| D009 | Dark only: the light theme is removed from the bots terminal screen. The light sheet and every light override in `src/style`, the theme list and its Alt+T key, the terminal background query and colour-scheme reports that only picked light, the light frames, tests and pictures, and every light passage in the design files, READMEs, user guide, feature catalog, playbook, bots skill docs and /bots command docs all go, first in 002 before any new screen work. A request for light from an old launch line is ignored with a one-line notice: `--theme light`, on `bots-ui` or `bots ui`, draws dark and prints `the light theme was removed; drawing dark` once on stderr. `--theme system` draws dark with no notice, `dark` and `mono` work as before, and mono stays reachable through `--mono`, `--theme mono` and `NO_COLOR`. `BOTS_NO_BG_QUERY` is accepted and ignored with no notice, since it never asked for light. Nothing else stores a theme. | The operator answered "Drop the light theme" and then "Remove all light mode stuff". A notice rather than an error keeps old launch lines and shell aliases working. | D007's "the light theme keeps its look"; 019's open question on whether the layout applies to the light theme | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel/spec.md |
| D010 | The palette opens with Ctrl+P everywhere, the message box included, and with `/` while the panel or the page has focus. Inside the message box and any other field that takes text, `/` types a slash. There is no Ctrl+K palette; Ctrl+K cuts to the end of the line while typing. Digits pick answers. | The operator answered "/ opens commands too". `/` is the key many operators reach for first, and keeping it a character where text is typed means no slash is ever lost. | D005's "Ctrl+P is the only palette key" and its supersession of `/` | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/spec.md |
| D011 | An old verb name keeps its own output: `status`, `activity`, `routines`, `inbox`, `activity --explain` and `runs show` print what they printed before, plus one stderr line, after that output, naming the new verb. Its stdout and exit status equal the same call's without the notice. `channel setup` and `setup channel` are one command, so their output is the same. | The operator answered "Keep own output". The screen calls the old reads with `--json`, and the text views carry rows `bots list` does not, such as listener lines, quarantine lines and failure streaks, so printing the board instead would remove a view. | D006's "old verbs kept as aliases", where an alias could be read as running the new form | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands/spec.md |
| D012 | AC-001 of 004 deferred to 005: the 46 answer_flow tests move to the card when the docked panel is removed, so they are rewritten once. Decided 2026-12-12. 004 keeps the 46 passing unchanged on the docked panel and pins the card path with its own tests; 005 migrates the 46 onto the question card when it deletes the panel. | The 46 assert the docked panel's own frames and rows, so moving them in 004 and again in 005 would rewrite them twice. | 004's AC-001 as written (the 46 run with the card as the open path in 004) | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer/acceptance-criteria.md, specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/acceptance-criteria.md |
| D013 | Bot tabs. The left column stays the grouped bot list with counts on the group headings. Picking a bot opens it as a tab in a strip above the right column, or focuses its tab when it is already open; the active tab is reverse video and each tab shows only a state glyph, the name and a close mark. Ctrl+Left and Ctrl+Right switch tabs and Ctrl+W closes one. The right column shows only that bot's conversation under one schedule line with its `e edit` and `p pause` keys, and a bot's question shows once, as a numbered card at the bottom of its conversation. Removed: the counts in the top bar, the page header's status text, the separate ask line, the Alt+N answer line and the bot-name label above the input. Decided 2026-12-13. | The operator saw the open bot's name, state, question and the counts drawn in several places on the one screen and chose tabs from the mockups. | D001's header line `bots  ? N need you · ◐ N working · ✗ N failed`, D001's "Right: the selected bot's page" as a single page, and the 100-column stacking point of D001's "Narrow widths stack vertically" | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/spec.md |
| D014 | The open bot's row in the left list drops its subtitle; other rows, including bots with open background tabs, keep theirs. Decided 2026-12-13. | The open bot's question and state already show in its tab and conversation, so its subtitle repeats them. | None | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/spec.md |
| D015 | The `b` key's bot picker is removed, and three of its behaviours are kept: a bot's named conversations are reached through Ctrl+P, a first visit with several bots and no startup bot asks which to open, and the palette gets no per-bot open entry. Decided 2026-12-13. | The panel and the tabs now open bots, so a second bot list would repeat them; the conversations, the first-visit ask and a short palette are what the operator chose to keep. | The `b bot` picker on the page | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/spec.md |
| D016 | The `b` key and the old bot picker are removed, with every footer, help row, menu entry, doc line and test that named them. The bots list behind Tab and the Ctrl+P command menu are the only ways to pick a bot, and `b` on the bot page does nothing. Decided 2026-12-13. The picker was the one home of named conversations, so under D008 that home moves into the command menu: opening the menu reads the shown bot's conversation list, and each named conversation is a `conversation` entry reading `<name>: <title>`, with the bot's own conversation first while a named one is shown. A first visit with several bots chooses none and says to press Tab and pick one in the bots list. | The operator answered "Yes both" when asked whether to remove `b bot` and the old bot picker. Two ways to choose a bot, one of them an overlay that took the page over, was one way too many once the bots list held every bot. | 005's recorded deviation that kept the picker and its `b` key | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap/implementation-summary.md |
| D017 | 008 also rewrites the feature catalog's terminal-screen page, its feature-catalog.md entry and ARCHITECTURE.md's terminal-screen lines, which still described the four tabs, though 008's Files to Change did not list them. Decided 2026-12-17. | The operator answered "Widen 008 (Recommended)". The retaken pictures show the one screen, so docs that still name the tabs would send a reader looking for a screen that is gone. | 008's Files to Change as first written | specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/spec.md |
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

### D005 (amended by D010)

```text
Keys: Ctrl+P is the only palette key (no Ctrl+K); digits pick answers.
```

### D006

```text
CLI: add `bots list` (one read for the panel) and `bots show <bot>` (the timeline), short help of about 10 verbs, old verbs kept as aliases with a stderr-only notice until the screen's payload contract bumps; allow answered questions to be read back. Keep the four /bots:* commands, re-pointed at the new verbs. Bare `bots` on a terminal opens the screen. Channel setup moves to `bots setup channel <name>` (old form stays as an alias).
```

### D007 (amended by D009)

```text
Colours: Orca-style dark sheet as built in 013 (no purple, no light orange); dark theme only, the light theme keeps its look.
```

### D008

```text
Things with no tab any more get homes from the mockup page's table: multi-bot asks and answered history via palette commands and an `is:answered` filter; health and settings as palette overlays.
```
### D009

```text
Drop the light theme. Remove all light mode stuff.
```

### D010

```text
/ opens commands too.
```

### D011

```text
Keep own output
```

### D012

```text
AC-001 of 004 deferred to 005: the 46 answer_flow tests move to the card when the docked panel is removed, so they are rewritten once.
```

D013 to D015 are quoted verbatim from the operator's answers on 2026-12-13, unlike the brief wording above.

### D013

```text
even with single page design i see duplication of info why dont we use tabs so you select bot from left which opens a tab and shows chat in (right column)
```

```text
Q: Which layout should the bots terminal screen be built to?
A: A) Bot tabs (Recommended)
```

### D014

```text
Q: Drop that subtitle for the open bot only?
A: Drop for open bot (Recommended)
```

### D015

```text
Q: Which behaviours of the b-key removal to keep?
A: Conversations in Ctrl+P, First visit asks, No per-bot menu entry
```

All three were kept.

### D016

The question, from the coordinating session on 2026-12-13, was whether to remove `b bot` and the old bot picker. The operator's answer, as the coordinator quoted it:

```text
Yes both
```
### D017

<!-- source: claude:132eecf4-d814-4c3c-85cc-410751704f35:toolu_01RsWuDXgq3xkcFV88qUScQw:0 -->

The question, asked in this session on 2026-12-17, was whether 770 should also fix the feature catalog's terminal-screen page and ARCHITECTURE.md line 774, which still described the old tabs and were not in 008's Files to Change. The operator's answer, verbatim:

```text
Widen 008 (Recommended)
```
<!-- /ANCHOR:operator-answers-verbatim -->
