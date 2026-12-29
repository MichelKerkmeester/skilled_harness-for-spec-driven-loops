---
title: "Feature Specification: Pi-Bolt design for the bots terminal app"
description: "Bring the thinking view, the tool calls and the clickable buttons of the bots terminal app as close as possible to Pi and Pi-Bolt."
trigger_phrases:
  - "pi bolt app design"
  - "bots terminal app like pi"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design"
    last_updated_at: "2026-12-27T15:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed phase 018, all eighteen phases are built"
    next_safe_action: "Review the Linux jobs after the next approved push"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "template-session"
      parent_session_id: null
    completion_pct: 98
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->
<!-- CONTENT DISCIPLINE: PHASE PARENT
  FORBIDDEN content (do NOT author at phase-parent level):
    - merge/migration/consolidation narratives (consolidate*, merged from, renamed from, collapsed, X→Y, reorganization history)
    - migrated from, ported from, originally in
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md — these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Pi-Bolt design for the bots terminal app

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | None, the track holds no spec |
| **Parent Packet** | system-skilled-bots/010-pi-bolt-app-design |
| **Predecessor** | `../008-live-run-view/` |
| **Successor** | None |
| **Handoff Criteria** | Every phase meets its criteria and the packet passes the recursive strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator reads what a bot does in the bots terminal app. Thinking appears there only in finished pieces, tool calls look unlike those of Pi, and the answers on an approve card are rows of text instead of buttons. The operator asked for a view as close as possible to Pi and Pi-Bolt, with full mouse support, and allowed reuse of their MIT licensed code.

### Purpose
The operator follows and answers a bot in the terminal the way Pi and Pi-Bolt show their own work, without a secret on the screen and without a yes that was not meant.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Research on Pi, Pi-Bolt and the question tool of Claude Code
- Buttons with full mouse support, the look of Pi, live thoughts and live command output, in the order the operator approved
- The chat page of the reviewed mock in the real app, in seven phases in the order the operator approved on 2026-12-24
- The place of the bots list and the six small findings of the last picture review, approved on 2026-12-25
- Linux as a full platform beside macOS, asked for on 2026-12-25
- A page per part and a design system folder like the one of the Skilled Transcriber, asked for on 2026-12-26 and 2026-12-27
- The split into `app`, `backend` and `scripts`, a better README, aligned commands and a picture per state, asked for on 2026-12-27
- One process for each refresh of an open screen and two small repairs, approved on 2026-12-28
- The seventeen proposed screens closer to Pi-Bolt, several questions in tabs among them, approved on 2026-12-30

### Out of Scope
- Running or shipping Pi or Pi-Bolt itself
- Checkboxes, notes, previews and short labels in a question, which need new runtime fields
- Sending a message into a running bot, which needs its own way for each program

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `001-research-pi-bolt-terminal-design/research/` | Create | 1 | Research, pictures and proposal |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/` | Modify | 2, 3, 4, 5, 7 to 16 | Pointer, buttons, step drawing, growing steps |
| `.skilled/skills/system-skilled-bots/runtime/lib/` | Modify | 4, 5, 7, 9, 11 | Hold-back rule, piece readers, run arguments, short secrets, steps of a finished run |
| `.skilled/bin/bots.cjs` | Modify | 9 | The steps of a finished run as JSON |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Modify | 3, 10, 12 | MIT texts of Pi and Pi-Bolt, notices of the two plugins |
| `specs/system-skilled-bots/008-live-run-view/shared-contract.md` | Modify | 4, 5 | Live field and hold-back rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research-pi-bolt-terminal-design/ | Research, pictures of our view beside Pi and a build proposal | Complete |
| 2 | 002-buttons-and-mouse/ | Answers, Send and Take back as real buttons, two clicks to send | Complete |
| 3 | 003-pi-look/ | Whole thoughts, coloured tool boxes, five output lines, marked words | Complete |
| 4 | 004-live-thoughts-and-text/ | Thoughts and answers that grow, with stored secrets held back | Complete |
| 5 | 005-live-command-output/ | The last output lines of a running command | Complete |
| 6 | 006-research-pi-chat-ux-parity/ | Research on the Pi chat and its question plugin, with mockups beside today and Pi | Complete |
| 7 | 007-safe-answers-and-small-fixes/ | A minimum wait before Enter sends an answer, a warning for stored secrets under 8 characters and one scroll fix in the steps view | Complete |
| 8 | 008-full-page-chat/ | The chat takes the whole terminal in the Orca colours, with a new footer and input and the bots list on demand | Complete |
| 9 | 009-one-transcript/ | The work of a run stays in the conversation after the run, in the order it happened, with whole thoughts and one wording for cut text | Complete |
| 10 | 010-quiet-tools/ | Tool calls fold into one quiet line, edits stay open and the coloured boxes go | Complete |
| 11 | 011-working-line-input-and-slash/ | A line above the input names the current work, the input grows and slash commands stand under it | Complete |
| 12 | 012-questions-and-approvals/ | A question or a permission takes the place of the input, keeps every safety check and still needs two steps to send | Complete |
| 13 | 013-whole-screen-check/ | Every state of the finished app at two sizes beside the Pi pictures, judged by a fresh reviewer | Complete |
| 14 | 014-bots-list-over-lower-part/ | The bots list opens over the lower part of the page, so the conversation stays in view | Complete |
| 15 | 015-six-picture-findings/ | The six small findings the last picture review left open, each with a test | Complete |
| 16 | 016-linux-servers/ | The app and the runtime on Linux servers: both suites on real Linux, CI jobs for them and ready-built binaries | Complete |
| 17 | 017-component-pages/ | A page, a picture and a link to the source for every part of the app, held to the code by a test | Complete |
| 18 | 018-design-system-folder/ | A design system folder with the layout, READMEs and scripts of the Skilled Transcriber, held to the code | Complete |
| 19 | 019-app-folder/ | The skill splits into `app` for the terminal app, `backend` for the engine and `scripts` for the skill itself | Complete |
| 20 | 020-readme-and-commands/ | The README of the skill shows features and pictures first, and the four bots commands follow the rules for commands | Complete |
| 21 | 021-state-pictures/ | A picture for each state of a part and a page, held to the code by a check | Complete |
| 22 | 022-one-call-refresh/ | One process for each refresh of an open screen, a slower refresh when nobody uses it and two small repairs | Complete |
| 23 | 023-closer-to-pi-screens/ | All seventeen approved screens drawn close to Pi-Bolt, in four phases of its own | In Progress |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research-pi-bolt-terminal-design | 002-buttons-and-mouse | The operator chose the parts and answered the open choices | `decision-record.md` holds the three answers |
| 002-buttons-and-mouse | 003-pi-look | The suite passes and two clicks send in the running app | `002-buttons-and-mouse/acceptance-criteria.md` |
| 003-pi-look | 004-live-thoughts-and-text | The pictures passed the independent review | `003-pi-look/acceptance-criteria.md` |
| 004-live-thoughts-and-text | 005-live-command-output | The hold-back test passes in the suite | `004-live-thoughts-and-text/acceptance-criteria.md` |
| 005-live-command-output | 006-research-pi-chat-ux-parity | The last output lines of a running command show in the app | `005-live-command-output/acceptance-criteria.md` |
| 006-research-pi-chat-ux-parity | 007-safe-answers-and-small-fixes | The operator chose the design and the order of the phases | `decision-record.md` holds Q008 to Q012 |
| 007-safe-answers-and-small-fixes | 008-full-page-chat | The wait, the warning and the scroll fix are tested | `007-safe-answers-and-small-fixes/acceptance-criteria.md` |
| 008-full-page-chat | 009-one-transcript | The approved frames of the full page match at both sizes | `008-full-page-chat/acceptance-criteria.md` |
| 009-one-transcript | 010-quiet-tools | A finished run keeps its work in the conversation | `009-one-transcript/acceptance-criteria.md` |
| 010-quiet-tools | 011-working-line-input-and-slash | No failure and no edit can hide in a fold | `010-quiet-tools/acceptance-criteria.md` |
| 011-working-line-input-and-slash | 012-questions-and-approvals | The working line names the right step | `011-working-line-input-and-slash/acceptance-criteria.md` |
| 012-questions-and-approvals | 013-whole-screen-check | Every check of a permission holds in the new look | `012-questions-and-approvals/acceptance-criteria.md` |
| 013-whole-screen-check | 014-bots-list-over-lower-part | The last picture review holds no open P0 or P1 | `013-whole-screen-check/review.md` |
| 014-bots-list-over-lower-part | 015-six-picture-findings | The list stands over the lower part of the page and both suites pass | `014-bots-list-over-lower-part/acceptance-criteria.md` |
| 015-six-picture-findings | 016-linux-servers | The six repairs are tested and on main | `015-six-picture-findings/acceptance-criteria.md` |
| 016-linux-servers | 017-component-pages | Both suites pass on Linux and the Linux jobs are green on main | `016-linux-servers/acceptance-criteria.md` |
| 017-component-pages | 018-design-system-folder | Every part has its page and picture, held to the code by a test | `017-component-pages/acceptance-criteria.md` |
| 018-design-system-folder | 019-app-folder | The folder is on main and its jobs are green on GitHub | `018-design-system-folder/acceptance-criteria.md` |
| 019-app-folder | 020-readme-and-commands | Both suites, the drill and the image check pass from the new places | `019-app-folder/acceptance-criteria.md` |
| 020-readme-and-commands | 021-state-pictures | The README and the commands pass their checks | `020-readme-and-commands/acceptance-criteria.md` |
| 021-state-pictures | 022-one-call-refresh | Each state has its picture and the check holds it | `021-state-pictures/acceptance-criteria.md` |
| 022-one-call-refresh | 023-closer-to-pi-screens | The operator approved the seventeen proposals on 2026-12-30 | `023-closer-to-pi-screens/decision-record.md` holds Q002 |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None. The operator approved phase 23 on 2026-12-30.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
