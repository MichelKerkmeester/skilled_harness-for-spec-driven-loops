---
title: "Feature Specification: Phase 1: runtime-reads"
description: "The bots CLI has no read for every bot once and no read for one bot's history, and answered items cannot be read back with the screen's combined read. This phase adds `bots list` and `bots show <bot>` and lets answered items be read."
trigger_phrases:
  - "runtime reads"
  - "phase 1 runtime reads"
  - "bots list verb"
  - "bots show timeline read"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: runtime-reads

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 8 |
| **Predecessor** | None |
| **Successor** | 002-grouped-panel |
| **Handoff Criteria** | `bots list --json` and `bots show <bot> --json` exit 0 on the fixture repo, old reads print the same bytes, and the cargo and vitest suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: Runtime and CLI reads plus the crate's payload types. Nothing the screen draws changes in this phase.

**Dependencies**:
- 013-claude-dark-theme committed (`7b5485c2759`), the base every child builds on

**Deliverables**:
- `bots list [--json]`, one row per bot in its most urgent group
- `bots show <bot> [--json] [--answered]`, one bot's timeline
- Answered items readable with `--with`, and the `answer` field parsed by the crate
- The payload contract bump plan in `plan.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The screen draws its picture from four reads (status, activity, routines and inbox) and still cannot show one bot's history: the CLI has no verb that lists each bot once and no verb that returns one bot's messages, runs and questions together. Activity rows are one per run, so a bot shows up several times, and a chat-origin question appears both as a transcript line and as an inbox item. Answered items can only be read with `--all`, which the screen's combined `--with` read refuses.

### Purpose
Two reads, `bots list` and `bots show <bot>`, give the screen and the operator every bot once and one bot's whole timeline, answered questions included.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/bots.cjs list 2>&1 | head -1
bots: unknown verb: list
$ node .skilled/bin/bots.cjs list >/dev/null 2>&1; echo $?
2
$ node .skilled/bin/bots.cjs inbox --json --all --with status 2>&1 | head -1
bots: --with takes no --all
$ grep -n 'export const PAYLOAD_CONTRACT' .skilled/skills/system-skilled-bots/runtime/lib/contract.ts
15:export const PAYLOAD_CONTRACT = 1;
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots list [--json] [--state <group>]`: every installed bot once, in its most urgent group (needs you, failed, working, scheduled, done, idle), with its schedule summary, next fire and open-question count.
- Add `bots show <bot> [--json] [--answered]`: the schedule line, the transcript messages, the run events and the bot's questions, oldest first, joined on item id so a chat-origin question appears once.
- Lift the `--with takes no --all` refusal and emit each answered item's `answer`, so answered questions can be read back.
- Add `answer` (serde default) and the list and show payload types to the crate's model, with argv builders for the two verbs.
- Write the payload contract bump plan: what moves from 1 to 2, in which phase, and what the old reads keep doing.

### Out of Scope
- Drawing anything new on the screen - phases 002 to 004 own the panel, the page and the card.
- Short help, alias notices and bare `bots` - phase 007 owns the CLI surface.
- Removing or renaming any existing verb - installed jobs, the git hook and the shipped screen call them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs` | Modify | `list` and `show` in `VERB_SPECS`, usage, `LIGHT_VERBS`; the `--with` and `--all` refusal lifted |
| `.skilled/skills/system-skilled-bots/runtime/lib/board.ts` | Create | The one-bot-once reduction over status, activity, routines and inbox |
| `.skilled/skills/system-skilled-bots/runtime/lib/timeline.ts` | Create | The per-bot join over transcript, activity rows, items and routine, keyed on item id |
| `.skilled/skills/system-skilled-bots/runtime/tests/board.vitest.ts`, `timeline.vitest.ts` | Create | Group precedence, one row per bot, the dedup and the answered read |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modify | `InboxItem.answer`, `BoardPayload`, `TimelinePayload` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs`, `tests/cli_client.rs` | Modify | Argv builders and client tests for the two verbs |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bots list --json` prints one row per installed bot, each in exactly one group chosen by the precedence needs you, failed, working, scheduled, done, idle. |
| REQ-002 | `bots show <bot> --json` prints the bot's timeline oldest first with entries of kind `schedule`, `message`, `run` and `item`, and a chat-origin question that is both a transcript line and an item appears once. |
| REQ-003 | Answered questions can be read back: `bots show <bot> --json --answered` lists answered items with their `answer`, and `inbox --json --all --with status` exits 0. |
| REQ-004 | Every existing read keeps its bytes: `status`, `activity`, `routines` and `inbox` with `--json` print the same output on the fixture repo before and after. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The crate parses `answer` with a serde default and parses fixture `list` and `show` documents into `BoardPayload` and `TimelinePayload`. |
| REQ-006 | The VERB_SPECS drift test and the child guard know the new verbs: a bot run that calls `bots list` is answered as a read, and no new verb is missing from usage. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node $B list --json` exits 0 and names each fixture bot id exactly once.
- **SC-002**: `cargo test --locked --no-fail-fast` and `npx vitest run --no-coverage` both report 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The activity snapshot depth per bot, set in `lib/status-index.ts` | A shallow snapshot shows few past runs on a schedule-only bot | T002 measures it. Under 20 runs per bot, `show` also reads run records for that bot. |
| Risk | A chat-origin question drawn twice, as a transcript line and as an item | Med | Join on the `(item <id>)` key and pin the case in `timeline.vitest.ts`. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `bots list --json` on the fixture repo takes at most 120% of today's `inbox --json --with status,activity,routines`, both timed in this phase and recorded in `goal.md`.

### Security
- **NFR-S01**: The two verbs only read: no file under the state root is added, removed or changes its size or mtime during `list` or `show`, on a state root with no index, after a run ends and on an index left behind, checked by a vitest case. A missing or stale index is answered from a copy in memory and never built or refreshed on disk.

### Reliability
- **NFR-R01**: An unreadable transcript still lets `show` print runs and items, with `transcript: "error"` in the JSON and exit 0.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No bots installed: `list --json` prints an empty `rows` array and exits 0.
- Maximum input: A bot with more runs than the snapshot keeps: `show` lists what the snapshot holds plus run records, newest 200 at most, and says `truncated: true`.
- Failure path: An unknown bot id: plain `show` prints `bots: no bot named <id>` on stderr and exits 2. Under `--json` it follows the CLI contract in `../../020-bots-logic-build/010-cli-contracts-and-status-reads/` instead: exit 2, the usage object `{"version":1,"ok":false,"refusal":"usage","detail":"no bot named <value>"}` on stdout with the typed id masked, and nothing on stderr. The coordinator decided this after the post-merge review (`review/review.md`), because this edge case was written before that contract defined the `--json` usage object.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 700 LOC over 8 files, two new runtime modules |
| Risk | 10/25 | Additive CLI verbs; old reads must keep their bytes |
| Research | 6/20 | Snapshot depth and the dedup key need a read |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How deep is the activity snapshot per bot? Answered: `lib/status-index.ts` keeps no per-bot cap, and retention keeps 1000 run rows per identity shared by its bots, so `show` shows up to its 200-run cap and the run-record fallback is not needed.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
