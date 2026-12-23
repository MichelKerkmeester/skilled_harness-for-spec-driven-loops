---
title: "Implementation Plan: Phase 6: chat-and-bots-list-steps"
description: "Adds progress.step to the activity read, draws it in the bots list and draws a step block in the chat from the live store of phase 5."
trigger_phrases:
  - "chat and bots list steps plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: chat-and-bots-list-steps

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript (runtime) and Rust (terminal app) |
| **Framework** | ratatui |
| **Storage** | `<run folder>/events.jsonl`, read only |
| **Testing** | Vitest and `cargo test` |

### Overview
The runtime reads the newest step from the tail of `events.jsonl` and adds it to the progress it already sends. The app draws that field in the bots list. The chat block draws from the live store of phase 005, which already holds the shown bot's steps. No new file, crate or npm package.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 003, 004 and 005 pass their tests
- [ ] The names of the live store, the step row and the follow reader are read from the code

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test` and `npm run typecheck` in `runtime/` exit 0
- [ ] `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test --locked` exit 0
- [ ] `tasks.md`, `spec.md` and `implementation-summary.md` agree
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One field, two drawings.

### Key Components
- **Step reader** (`readRunStep` in `lib/run-control.ts`): reads the last 131072 bytes of `events.jsonl`. If phase 003 already exports a tail reader, use that one.
- **Progress** (`readRunProgress`): takes `{ step: boolean }`, default false, so the chat send watcher in `bots.cjs` reads no more than today. It adds `step` in both returns, the empty `stdout.log` one included. Pi writes nothing to `stdout.log` until it ends.
- **Bot-run check** (`insideBotRun(env)` in `lib/run-control.ts`): the same two variables as `isBotChild` in `bots.cjs:672-676`. Use the helper of phase 003 if it made one.
- **Bots list** (`panel_detail` in `components/sidebar.rs`): the list on screen is `screens/bot_panel.rs`, which calls `panel_news_line`. `second_line` in the same file is drawn only by tests. Do not change it.
- **Chat block** (`layout/chat.rs` and `components/timeline_event.rs`): more `ChatLine::Event(at, row)` rows for a working run.

### What `progress.step` holds
The values are those of `../shared-contract.md` sections 2 and 6.8. Records with the same `type` and `id` are merged first. Then the newest running `tool` wins. If none runs, the newest `tool`, `thinking` or `say` record wins.

| Field | Value |
|-------|-------|
| `kind` | the tool's `kind`, or `thinking`, or `say` |
| `title` | the tool's `title`, or the first line of the thought or of the say text cut to 200 characters. A thought without words gives `Thinking` |
| `since` | the `at` of the first record with that id |
| `running` | true while a tool call is going, else false. Phase 008 added it |

The bots list prints it as `Run npm run build`, `Think <first line>`, `Thinking` or `Says <first line>`. `Last: ` stands before a step that has ended. After 5 quiet minutes the line reads `No new step for 6m`.

A record with `v` other than 1, a tool with no title in the tail and an `end` record give no step.

### Data Flow
`events.jsonl` to `readRunStep` to `progress.step` to `ActivityRow` to the bots list. The follow read of phase 005 to the live store to the chat block.

### Follow with the view closed
Phase 005 reads only for the open view, in its one function `wanted`. This phase lets `wanted` also answer the shown bot while it works. The open view goes first, so an older run in the view is never replaced. When nothing is wanted any more the read stops and the store keeps its steps, which the line above the reply needs.

### Chat rules
- Head line: the clock time, the mark and `working 12m · 38 steps` with `Ctrl+T Steps` on the right. A page under 46 columns shows `Ctrl+T` alone. Below 60 terminal columns, or in a page under 54 columns, the head has no step count.
- Step rows: 4, or 3 where the head has no step count. They use the row component of phase 005, one line each, indented 7 columns, or 2 where the head has no step count. A thought has the verb `Think` and speech the verb `Says`, each with its words. The newest thought always stands among them and takes a second line on a wide page of at least 24 rows.
- The block replaces the run's detail row (`last event ... bytes`). A working row with a `reason` (`leftover-child`) keeps today's rows.
- The block is used only when the store's run id equals the entry's run id.
- `state/timeline.rs:184` drops the working run while a send from this app is out. Keep that. Add the step rows under `ChatLine::Working` (`layout/chat.rs:645`) with no second head.
- After the run: `state/timeline.rs` and `layout/chat.rs` skip a run that has a reply. The newest run keeps its row above that reply, such as `done in 17m · 61 steps`. The count stands only while the store holds that run.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `lib/activity.ts` `progressLine`, `formatActivity`, `formatExplain` | Text output | unchanged behavior, `RunProgress` gets `step?` | T006 test |
| `lib/timeline.ts:167` | Copies `progress` whole | not changed, the type flows through | T007 test |
| `bots.cjs` `watchSend` | Reads `lastEvent` | not a consumer, `step` defaults to off | T004 |
| Channel code | Sends messages | not a consumer | `rg -n 'progress|formatActivity' lib/channel*.ts` prints no activity use |
| `components/welcome.rs:318` | Calls `panel_news_text` | shows the step too, wanted | T010 |

Invariant: no step title is in a text the CLI prints or a channel sends. `--json` output on this machine is the only carrier.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads the files of phases 003 to 005 and checks the field against the contract. Implementation changes the runtime first, then the bots list, then the chat and the keys. Verification runs both gates.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Step reader, list line, chat block | Vitest, `cargo test` |
| Integration | Activity read of a live run, keys inside the view | Vitest, `cargo test --test panes` |
| Manual | None. No real bot run is allowed for this phase | - |

One happy path and one edge case per surface, plus one test per risk in section 6 of `spec.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 003 and 004 recorder | Internal | Yellow | No step to read |
| Phase 005 live store, step row and follow | Internal | Yellow | No chat block and no view keys |
| Node and Rust 1.92 | External | Green | None. No new crate or npm package |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the chat page jumps or a step title shows in a text output.
- **Procedure**: revert the phase commit. Old apps ignore `progress.step` and new apps draw today's rows without it.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 004 and 005 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 007 |
<!-- /ANCHOR:phase-deps -->

---
