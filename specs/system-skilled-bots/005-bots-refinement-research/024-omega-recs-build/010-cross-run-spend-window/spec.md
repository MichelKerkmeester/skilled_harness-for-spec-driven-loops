---
title: "Feature Specification: Phase 10: cross-run-spend-window"
description: "A bot's spend is read per run and capped per run at most, so a scheduled bot can spend without bound across many runs in a day. This phase adds a per-bot spend window over metered and gateway spend that pauses the bot through the existing paused switch, raises one inbox notice and lifts with bots resume."
trigger_phrases:
  - "cross run spend window"
  - "phase 10 cross run spend window"
  - "per bot spend window pause"
  - "maxWindowCostUsd windowHours"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: cross-run-spend-window

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 12 |
| **Predecessor** | 009-bot-readiness-report |
| **Successor** | 011-eval-labels-and-doc-markers |
| **Handoff Criteria** | With fixture run records and a fake gateway ledger, a bot whose metered and gateway spend in its window reaches `maxWindowCostUsd` is paused with one inbox notice, and `bots resume` lifts it without an instant re-pause |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the Omega recommendations build. It builds rank 14 of the verified Omega research (`023-omega-research/research/research.md` section 2.14, effort M, risk Medium, status INFERRED design). The research proposed a new 022 child after 022/010. The parent placed it here, behind gate-022-010.

**Scope Boundary**: A per-bot window over metered spend and gateway spend that sets the existing `paused` switch. It never counts a subscription equivalent, never keeps a second spend ledger and never stops a run in flight.

**Dependencies**:
- `022-cloud-hosting-build/010-credential-gateway` merged into this branch, with the coordinator's amendment (parent D003): a `cost-capped` run is never retried, the spend ledger is keyed by request id, and an unpriced model is refused under a cap.
- `022-cloud-hosting-build/003-run-cost-capture` (Complete): the per-run `costUsd` and `costSource` this window sums.

**Deliverables**:
- Two optional budget keys, `maxWindowCostUsd` and `windowHours`, in the definition parser.
- `lib/spend-window.ts`: the window sum, the pause, the notice and the resume floor.
- A post-run call beside the fatigue check in the runner, and a resume step in `bots resume`.
- `spend-paused` and `paused` bot row states in status.
- A USER-GUIDE section for the window.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots measures what each run cost, but nothing adds those figures up across runs. Every run record carries `costUsd` and `costSource` (`runtime/lib/runner.ts:2716-2730` writes them through `readRunCost`), and the declared budget holds only iterations, minutes and a timeout (`runtime/lib/definition.ts:62-66`, `:151-155`). 022/010 adds a per-run cap, so a bot that fires every 15 minutes on a metered key can still spend 96 caps a day with nothing to stop it.

### Purpose
A bot that declares a spend window is paused, told once in the inbox and kept paused until the operator resumes it, once its metered and gateway spend inside the window reaches the declared amount.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c 'windowHours|maxWindowCostUsd|spend-window|spendWindow' .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs
exit 1
$ rg -n "'paused'" .skilled/skills/system-skilled-bots/runtime/lib/status.ts
exit 1
```
No window exists, and the status row never reads the `paused` switch, so a paused bot looks like any other.
<!-- /ANCHOR:measured-behavior -->

### Evidence at HEAD

Paths are under `.skilled/skills/system-skilled-bots/` unless they say otherwise.

| Fact | Where |
|------|-------|
| A figure names its billing basis, and a subscription figure is an equivalent, not a charge | `runtime/lib/run-cost.ts:13-15`, `:36-41`, `:45-49` |
| The basis is `metered` only when an API key variable is set for the kind | `runtime/lib/run-cost.ts:447-450` |
| A source reads `executor@<basis>` or `tokens@<date>@<basis>`, or names why the cost is null | `runtime/lib/run-cost.ts:381-400` |
| The `paused` switch kind exists and is read after the lease, refusing the run `paused` | `runtime/lib/switches.ts:26`, `runtime/lib/runner.ts:1872-1874` |
| A damaged switch file still reads as set | `runtime/lib/switches.ts:80-94` |
| `bots pause` and `bots resume` only set and clear the switch | `.skilled/bin/bots.cjs:4968-5012` |
| Fatigue is the precedent: a post-run check writes a notice, a state record and a switch, in that order | `runtime/lib/routine-state.ts:479-549`, called at `runtime/lib/runner.ts:2734-2748` |
| A `failure-notice` item holds no bot and needs no resume, and `dismiss` answers it | `runtime/lib/routine-state.ts:586-594`, `runtime/lib/answer.ts:251-263` |
| An open item of any kind marks the status row `held`, and no row state reads `paused` | `runtime/lib/status.ts:74-86`, `:386-399` |
| A queued request refused `paused` is quarantined under that cause | `runtime/lib/request-drain.ts:266-272` |
| Per-identity state folders are named in one place | `runtime/lib/state-root.ts:139-153` |

### Omega Reference

Omega's local spend budget is per run only (`packages/core/src/spend-budget.ts:157-160`). Cross-run windows appear only as hosted-gateway refusal codes (`packages/studio/src/keys/one-key.ts:322-325`, `:369`). The research rates the Omega evidence weak and REPORTED, and cites it only as precedent for the refusal wording. The design rests on the bots cost data and the existing switch.

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add two optional budget keys: `maxWindowCostUsd`, a positive finite dollar amount, and `windowHours`, an integer from 1 to 720 that defaults to 24 and is refused without `maxWindowCostUsd`.
- Sum a bot's spend inside a rolling window: metered executor-reported run records, plus the 022/010 gateway ledger once per request id. Never count a subscription or unknown basis, and never count a null cost.
- After a run record is written, pause a bot whose window sum reaches its cap: write one `failure-notice` inbox item, then a small spend-window state record, then the `paused` switch.
- Make `bots resume <bot>` dismiss that notice and set a floor, so only spend dispatched after the resume counts toward the window.
- Show `spend-paused` for a window pause and `paused` for a manual pause on the status row.

### Out of Scope
- Stopping a run in flight. That is the 022/010 per-run cap's job.
- A second spend ledger. The window reads run records and the 022/010 ledger and stores no dollar figure.
- Counting subscription-billed runs. Their figure is an equivalent, not spend (`runtime/lib/run-cost.ts:13-15`).
- Calendar days, time zones and month windows. The window is rolling hours.
- Changing how a queued request refused `paused` is routed. It stays quarantined as today.
- The terminal screen crate. It reads the state word as a string and needs no change.

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/` unless they say otherwise. Lines are as of this checkout's HEAD and will move when 022/010 merges.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `runtime/lib/spend-window.ts` | Create | Window sum, evaluate and pause, notice, state record, resume floor |
| `runtime/lib/definition.ts` | Modify | `maxWindowCostUsd` and `windowHours` in the budget parser (`:62-66`, `:151-155`, `:368-380`) |
| `runtime/lib/run-cost.ts` | Modify | One exported reader that names the basis of a `costSource` string, beside its producer (`:381-400`) |
| `runtime/lib/state-root.ts` | Modify | A `spendWindows` folder in the identity paths, made by its writer on first write (`:139-153`) |
| `runtime/lib/runner.ts` | Modify | Call the window check after the record is written, beside the fatigue check (`:2734-2748`) |
| `runtime/lib/status.ts` | Modify | `spend-paused` and `paused` row states (`:74-86`, `:397-399`) |
| `.skilled/bin/bots.cjs` | Modify | `bots resume` dismisses the window notice and sets the floor (`:4968-5012`) |
| `runtime/lib/gateway.ts` | Read, Modify only if needed | Read the 022/010 ledger. Add one exported read function only when 022/010 exposes none, with no change to how it writes |
| `runtime/tests/spend-window.vitest.ts` | Create | Sum, pause, idempotence, resume floor, fail-closed, timing and secret cases |
| `runtime/tests/definition.vitest.ts` | Modify | The two keys and their three refusals |
| `runtime/tests/run-cost.vitest.ts` | Modify | The basis reader on every `costSource` form |
| `runtime/tests/status.vitest.ts` | Modify | The two new row states |
| `runtime/tests/cli-run.vitest.ts` | Modify | `bots resume` on a window-paused bot |
| `USER-GUIDE.md` | Modify | The window keys, what counts, the notice and resume |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The definition parser accepts `budget.maxWindowCostUsd` as a positive finite number and `budget.windowHours` as an integer from 1 to 720, defaulting to 24. It refuses `budget.maxWindowCostUsd-invalid` for zero, a negative, a non-number or infinity, `budget.windowHours-invalid` outside 1 to 720, and `budget.windowHours-without-window` when `windowHours` comes alone. A bot with neither key parses as it does today. |
| REQ-002 | The window sum counts a run record whose `costSource` basis is `metered` and whose `dispatchedAt` falls inside the window. It counts each 022/010 gateway ledger request of the bot once, by request id, and skips run records whose source is `gateway` so no request counts twice. It never counts a `subscription` or `unknown` basis or a null cost. A fixture with $3 of subscription records, $1 of metered records and one gateway request of $2 spread over two attempt records sums to exactly $3. |
| REQ-003 | After a run's record is written, a bot whose window sum is at or above `maxWindowCostUsd` gets, in this order, one `failure-notice` item naming the bot, the counted sum, the cap, the window hours and the command `bots resume <bot>`, then a spend-window state record holding `pausedAt` and the item id, then the `paused` switch. The bot's next run is refused `paused`. |
| REQ-004 | Evaluating a paused bot again writes no second notice and keeps the first item id, so a stop between the three writes is repaired by the next evaluation. |
| REQ-005 | `bots resume <bot>` on a window-paused bot dismisses the open notice, records `floorAt` as now, clears `pausedAt` and clears the switch. The window then counts only spend dispatched after `floorAt`, so the next run under the cap is not paused again by spend from before the resume. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | `bots status --json` shows the row state `spend-paused` for a bot paused by its window and `paused` for a bot paused by `bots pause`, and both words appear in the row's `flags`. |
| REQ-007 | A bot with no `maxWindowCostUsd` is never evaluated: no ledger read, no state file and no notice. A bot under its cap is not paused. |
| REQ-008 | When the gateway ledger or a spend-window state record cannot be read, the evaluation fails closed: the bot is paused and the notice says the spend could not be read, never treating the unreadable part as zero. |
| REQ-009 | No notice, state record or log line the window writes holds a prompt, a model key, a run token or a request body. A test writes a fake key into the run environment and the fake ledger and greps every file the window wrote for it. |
| REQ-010 | `USER-GUIDE.md` documents both keys, that subscription runs never count, that the window can be passed by at most one run, the `spend-paused` state and `bots resume`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/spend-window.vitest.ts)` prints 0 failed, its pause case included.
- **SC-002**: A subscription-billed bot with any amount of equivalent spend is never paused by its window, pinned by a passing case.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 022/010 merged with its amendment, exposing a ledger read with bot id, request id, dollars and a time per entry | Without it the gateway half has nothing to read | The build starts only after gate-022-010. If the merged ledger lacks a field, the builder halts with a LOGIC-SYNC note in `goal.md` and does not invent one |
| Dependency | 022/003 `costSource` format stays `executor@<basis>` and `tokens@<date>@<basis>` | A new format would read as unknown and never count | The basis reader lives in `run-cost.ts` beside the producer, and a test pins every producer form |
| Risk | A wrong window pauses a working schedule | Med | Only metered and gateway spend counts, subscription is pinned out by a test, and the notice names the sum and the cap |
| Risk | The window is passed by the run that crosses it | Low | The check runs after each run. The guide says the cap is approximate by one run, like the per-run cap |
| Risk | Status row states change the JSON a reader sees | Low | Two new words only, the screen crate reads the word as a string |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One evaluation over 5,000 fixture run records and 1,000 ledger entries finishes under 200 ms on the laptop, measured in a test.
- **NFR-P02**: A bot with no window adds no file read to a run, pinned by REQ-007's case.

### Security
- **NFR-S01**: Secrets are never logged or stored. The notice and the state record hold only the bot id, dollar figures, hour counts, instants and an item id.
- **NFR-S02**: The state record and its folder are owner-only, the same mode as the routine state files.

### Reliability
- **NFR-R01**: Every write is temp file and rename, and each of the three writes is safe to repeat, so an interrupted pause converges on the next evaluation.
- **NFR-R02**: A damaged state record or an unreadable ledger fails closed to paused, never open.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with a window and no run records and no ledger entries sums to 0 and is not paused.
- Maximum input: 5,000 records and 1,000 ledger entries inside a 720-hour window are summed under the NFR-P01 bound.
- Failure path: an unreadable ledger pauses the bot with a notice that says the spend could not be read.
- A metered run whose cost is null (`unpriced:<model>` or `unreported`) is not counted and does not pause.
- A run dispatched before `floorAt` and finished after it does not count, because the window keys on `dispatchedAt`.
- The notice expires before the operator acts: the bot stays paused, status still reads `spend-paused`, and `bots resume` still clears it.
- The operator runs `bots pause` and the window then passes: status reads `spend-paused`, and one `bots resume` lifts both.
- A retried gateway request whose attempts each wrote a record counts once, from the ledger.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | Files: 12, LOC: about 450, Systems: definition, runner post-run, status, CLI |
| Risk | 12/25 | Auth: N, API: status JSON gains two words, Breaking: N |
| Research | 8/20 | The merged 022/010 ledger shape is not known yet |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should answering the notice with `dismiss` also resume the bot? Decision: no. It follows the fatigue precedent, where only the verb lifts the stop. Resume is `bots resume <bot>`, and the notice says so.
- Does the merged 022/010 ledger carry a bot id and a time per request? UNKNOWN until it merges. The builder reads it first and halts if either is missing.
- Should the window also be checked before dispatch? Decision: no. Runs of one bot are serialized by the lease, so the post-run check pauses before the next run starts.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
