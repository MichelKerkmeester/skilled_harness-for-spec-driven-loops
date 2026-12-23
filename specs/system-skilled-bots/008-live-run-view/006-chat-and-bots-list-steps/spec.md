---
title: "Feature Specification: Phase 6: chat-and-bots-list-steps"
description: "While a bot works, the bots list and the chat say only that it works. This phase shows its current step in the list and its last steps in the chat."
trigger_phrases:
  - "chat and bots list steps"
  - "phase 6 chat and bots list steps"
  - "progress step bots list"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: chat-and-bots-list-steps

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 7 |
| **Predecessor** | 005-live-view-screen |
| **Successor** | 007-step-search-and-depth |
| **Handoff Criteria** | The steps are visible in the chat, the bots list and the live view, and the crate gate passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the live view packet. The parent map is `../spec.md`, the shared shapes are `../shared-contract.md` section 4 and the reasons are `../scratch/live-view/plan-of-record.md` sections 7 and 8.

**Scope Boundary**: A `step` field on a live run's progress and the two places that draw steps outside the full view: the chat and the bots list. Also Alt+J and Alt+K inside the full view.

**Dependencies**:
- Phases 003 and 004 write `events.jsonl` for all five runtimes.
- Phase 005 made the follow reader, the live store, the step row and the full view. The plan of record names them `cli/follow.rs`, `state/live.rs`, `update/live.rs`, `keys/live.rs`, `components/step_row.rs` and `screens/live_run.rs`. These files did not exist when this spec was written.
- Phase 002 sets the second line of bots that do not work and the one-thing layout below 60 columns.

**Deliverables**:
- `progress.step` {`kind`, `title`, `since`} in the activity read.
- The current step on the second line of a working bot.
- The step block in the chat.
- Alt+J and Alt+K inside the full view.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots list leaves the second line of a working bot empty and the chat draws the fixed words `run working`. The operator must open each bot to learn what it does, even after the steps are recorded.

### Purpose
The operator sees every working bot's current step in the list and the last steps of the shown bot in the chat.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run from the worktree root before this phase. The first line draws the chat row. The second leaves a working bot's line empty.
```text
$ rg -n 'News::Working\(_\) \| News::Ended\(_\) => None|format!\("run \{\}", printable\(state\)\)' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs:98:        (state, _, _) => format!("run {}", printable(state)),
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs:508:        News::Working(_) | News::Ended(_) => None,
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the current step from the tail of `events.jsonl` and add it to a live run's progress.
- Show that step on the second line of a working bot.
- Replace the `run working` row in the chat with a bounded step block and keep one summary line above the reply.
- Bind Alt+J and Alt+K inside the full view.

### Out of Scope
- A step inside a bot run. A bot must not read another bot's steps.
- A step in channel messages, notices, prompts or any text output of the CLI. Steps never leave the machine.
- A step count for runs whose steps the app no longer holds. That needs one more read per old run.
- A new read, verb or process for the bots list. The step travels in the poll that already runs.
- Search, copy and file changes. They belong to phase 007.

### Files to Change

Paths start at `.skilled/skills/system-skilled-bots/runtime/` unless they start with `specs/` or `.skilled/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `lib/run-control.ts` | Modify | Read the current step and the bot-run check |
| `lib/activity.ts` | Modify | `step?` on `RunProgress` |
| `lib/status.ts` | Modify | Ask for the step only outside a bot run |
| `lib/README.md` | Modify | The row of `run-control.ts` |
| `tests/run-control.vitest.ts`, `tests/activity.vitest.ts`, `tests/timeline.vitest.ts` | Modify | Tests of the field |
| `bots-tui/src/model.rs`, `bots-tui/src/state/attention.rs` | Modify | The Rust field and its one struct literal |
| `bots-tui/src/components/sidebar.rs` | Modify | Second line of a working bot |
| `bots-tui/src/components/timeline_event.rs`, `bots-tui/src/layout/chat.rs`, `bots-tui/src/screens/bot_page.rs` | Modify | The chat block |
| `bots-tui/src/update/live.rs`, `bots-tui/src/keys/live.rs` | Modify | Follow while the chat shows a working bot, hold a scrolled window, Alt+J and Alt+K (phase 005 files) |
| `bots-tui/src/keys/tests.rs`, `bots-tui/tests/golden/keys.txt`, `bots-tui/tests/panes/budget.rs`, `bots-tui/tests/panes/timeline.rs` | Modify | Tests of the app |
| `bots-tui/src/components/footer_keys.rs`, `bots-tui/tests/golden/panels.txt` | Modify | The hint `Alt+J Next bot` in the live view and its frames |
| `bots-tui/tests/live.rs` | Modify | The child tests of phase 005 follow the wider rule of REQ-007 |
| `bots-tui/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modify | The new behavior and keys |
| `specs/system-skilled-bots/008-live-run-view/shared-contract.md` | Modify only if needed | It already says what `progress.step` holds |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md` | Modify | The new field |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts
.skilled/skills/system-skilled-bots/runtime/lib/activity.ts
.skilled/skills/system-skilled-bots/runtime/lib/status.ts
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The activity read gives a working row `progress.step` {`kind`, `title`, `since`} read from `events.jsonl`, also while `stdout.log` is still empty. A missing, unreadable or newer-version file gives no `step` and leaves the rest of the row as today. Phase 008 added `running`: see `../shared-contract.md` section 6.8. |
| REQ-002 | Inside a bot run (`SKILLED_BOT_RUN_ID` set or `AI_SESSION_CHILD=1`) the activity read carries no `step`. |
| REQ-003 | A step title appears in no text output. `detail`, `formatActivity`, `formatExplain` and `formatTimeline` print the same text with and without a `step`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The second line of a working bot in the bots list opens with the age, as phase 002 leaves it, and then shows the step as verb and title, for example `12m  Run npm run build`. After 5 minutes with no new output (`QUIET_MS`) it shows `No new step for <span>`. With no step the line holds what phase 002 puts there. |
| REQ-005 | While the shown bot works and the app holds its steps, the chat draws a head line (clock time, working mark, elapsed time, step count, `Ctrl+T Live`) and the last 4 steps, or 3 below 60 columns. The step count drops first when the line is narrow. Step text is plain text. With no steps the chat draws today's rows. The words are now `Ctrl+T Steps`: see ADR-001 in `decision-record.md`. |
| REQ-006 | While a chat send from this app is in flight, the working line with `Esc to stop` stays and the last step rows stand under it. The words `Esc to stop` are gone: see ADR-001 in `decision-record.md`. |
| REQ-007 | The app follows the shown bot's run while that bot works, also with the full view closed. It holds at most one follow read. A follow that ends without steps for any reason leaves today's rows. This widens the rule of phase 005 that closing the view ends the read: it now ends only when the shown bot does not work. A bot change, the end of the run and quitting still end it. |
| REQ-008 | Inside the full view Alt+J and Alt+K show the next and the previous bot. The view stays open and the follow moves to that bot. |
| REQ-009 | After the run ends, while the app still holds its steps, one line with the state mark, step count and run length stands above the reply. |
| REQ-010 | A chat window that the operator scrolled up does not move when a new step arrives. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With three bots at work, each list row names its own current step without any key press.
- **SC-002**: The runtime suite, `cargo fmt --check`, `cargo clippy -D warnings` and `cargo test` all pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003 to 005 | No steps and no live store to draw from | Start only after their tests pass. Task T001 checks the names |
| Risk | A step title reaches a text output or a bot | High | REQ-002 and REQ-003 each have a test |
| Risk | A tool record is larger than the tail that is read | Med | Read 128 KB. A record with no title is skipped and never guessed |
| Risk | The chat line builder rewraps the whole chat each frame | Med | The block is at most 5 lines and takes steps from the end of the store |
| Risk | The test shell has `AI_SESSION_CHILD=1` and hides the step | Med | Step tests pass their own `env` to `activityReport` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One poll reads at most 131072 bytes of `events.jsonl` per working run and starts no extra process.

### Security
- **NFR-S01**: The runtime reads only the cleaned `events.jsonl`, never `stdout.log` text. It refuses a symbolic link and a non-file.

### Reliability
- **NFR-R01**: A broken steps file never fails the activity read.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a file with only `task` and `run` records gives no step.
- Maximum input: a file of 8 MB is read from its last 131072 bytes only. The first cut line is skipped.
- Failure path: a half written last line is skipped and the step before it stands. An `end` record gives no step.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | Runtime, app and two contracts |
| Risk | 12/25 | Secrets boundary and chat layout |
| Research | 4/20 | The files of phase 005 must be read first |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- The mockup `w120` shows `No new step for 2m`. This spec uses the existing 5 minute `QUIET_MS`, because the field carried no running state when this was written. A shorter limit is the operator's choice.
<!-- /ANCHOR:questions -->

---
