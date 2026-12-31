---
title: "Implementation Plan: Quiet hours and repeat window for delivery"
description: "Adds two optional delivery keys, one gate in deliverRecord and one release pass over existing triggers. State lives in hold and recent files under the identity state root."
trigger_phrases:
  - "quiet hours plan"
  - "repeat window plan"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours"
    last_updated_at: "2026-12-30T09:35:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-003-quiet-hours"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Quiet hours and repeat window for delivery

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 |
| **Framework** | Bots backend runtime with the `bots` CLI front door |
| **Storage** | Owner-only JSON files under the identity state root. No database. |
| **Testing** | Vitest in `.skilled/skills/system-skilled-bots/backend/tests` on macOS and Linux |

### Overview
Add `quietHours` and `repeatWindow` to the `delivery` object of `BOT.md` and carry them on the parsed `Delivery` type. Gate `deliverRecord` before any claim or enqueue for notices to declared targets. A run whose request carries a reply target passes both windows and is never counted as a repeat. Hold a completed-run notice as a queued entry with a hold marker and release it on the first existing delivery pass after the window ends. No new periodic job is added. Fold the repeat check into the same gate, keep the kept-worktree line out of the same-news check and note that the notice carries no text of the answer (`backend/lib/delivery.ts:272`). Prove the behavior with delivery, definition and CLI tests plus one manual playbook scenario with the next free BOT number.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts tests/definition.vitest.ts` exits 0 on macOS and Linux
- [x] `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0
- [x] Docs updated in the user guide, both feature catalog files, the manual playbook and the changelog
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
File-backed gate before send.

### Key Components
- **Delivery parser** in `.skilled/skills/system-skilled-bots/backend/lib/definition.ts`: owns the two new optional keys, their refusals and the shared duration grammar. Without it an unknown key is refused today at line 505 and the settings cannot be named.
- **Delivery gate** in `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`: owns quiet hold, release, the same-news fingerprint and the repeat check inside `deliverRecord`. A run whose request carries a reply target passes both windows and is never counted as a repeat. Only notices to declared targets are gated. The fingerprint leaves out the kept-worktree line and the notice carries no text of the answer (`backend/lib/delivery.ts:272`). It reuses `deliverRecord`, `noticeKey`, `writeStateAtomic` and `readRunRecord` instead of adding a sender.
- **State paths** in `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts`: adds `deliveryHoldFolder` beside `deliveryClaimFolder` and one recent file path per bot. Without it delivery code would join state paths by hand, which the state root module forbids.
- **Release triggers** in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` and `.skilled/bin/bots.cjs`: call the release pass before a new run delivers, on each channel listener tick and on each `bots drain` pass. Without them a held desktop notice has no later pass. No new periodic job is added. A held notice goes out with the first delivery pass after the window.
- **Clock input**: `DeliverInput` gains an optional `now` date, so tests set midnight, a time zone, the host zone default and a wake time without waiting.

### Data Flow
`parseDelivery` reads `quietHours` and `repeatWindow` from `BOT.md`. `deliverTerminal` passes the parsed settings to `deliverRecord`. `deliverRecord` resolves the entries as today. A run whose request carries a reply target continues on the existing claim and queue path at once, with no hold and no repeat check. The gate reads the record for a failed or parked run. A passing notice continues on the existing claim and queue path. A completed notice to declared targets reads the quiet window at `now`. Inside the window it writes one hold file under `deliveries/held/` and returns with the entries still `queued`. Outside the window it builds the same-news fingerprint from bot id, outcome word, exit reason and pull request, without the kept-worktree line, checks the recent file under `deliveries/recent/`, records the fingerprint and sends. A later trigger calls `releaseHeldNotices`, which reads due hold files, calls `deliverRecord` for each run and removes the hold file after the pass.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section because the change touches persistence, shared delivery policy and a public CLI path.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/definition.ts` `parseDelivery` | Refuses unknown `delivery` keys and parses `escalateAfter` | Update | `rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/backend/lib/definition.ts` |
| `backend/lib/delivery.ts` `deliverRecord` | Claims and sends or queues every entry | Update | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` |
| `backend/lib/state-root.ts` | Owns every identity state path | Update | `rg -n "deliveryHoldFolder|deliveryRecentFile" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` |
| `backend/lib/runner.ts` `deliverTerminal` | Calls `deliverRecord` after a run | Update | `rg -n "releaseHeldNotices" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` |
| `.skilled/bin/bots.cjs` drain and listener tick | Starts drain passes and channel ticks | Update | `rg -n "releaseHeldNotices" .skilled/bin/bots.cjs` |
| `backend/lib/run-record.ts` | Validates `DELIVERY_STATES` | Unchanged. The gate uses existing `queued` and `not-attempted` states and evidence strings. | `rg -n "DELIVERY_STATES" .skilled/skills/system-skilled-bots/backend/lib/run-record.ts` |
| `backend/lib/channel-queue.ts` | Queues chat notices by run and channel | Unchanged. Held chat notices are not enqueued until release. | `rg -n "noticeKey" .skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` |
| `app/src/state/attention.rs` | Reads delivery state for the preview | Not a consumer of the new keys. It reads `queued` as unconfirmed and the added evidence stays in the record. | `rg -n "last_run_delivery" .skilled/skills/system-skilled-bots/app/src/state/attention.rs` |
| `USER-GUIDE.md`, feature catalog, playbook, changelog | Describe delivery behavior and the definition contract | Update | `rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/USER-GUIDE.md` |

Required inventories:
- Same-class producers: `rg -n "escalateAfter|delivery-invalid|unknown-key" .skilled/skills/system-skilled-bots/backend/lib/definition.ts` finds the one `parseDelivery` and the one duration parser `parseEscalateAfter`.
- Consumers of changed symbols: `rg -n "deliverRecord|deliverTerminal\\(|Delivery\\b" .skilled/skills/system-skilled-bots/backend --glob '*.ts'` finds the runner call, the CLI callers and the tests.
- Matrix axes: channel (desktop and chat), outcome (completed, failed, parked question and reply to a person), keys (neither, quiet only, repeat only and both), clock (inside, after end, before start, across midnight, explicit zone and host zone) and wake state (awake and asleep past the end). Each axis row gets a delivery test or a definition test. The reply axis proves a run whose request carries a reply target passes both windows and is never counted as a repeat.
- Algorithm invariant: the quiet decision is a pure comparison of the zone-local minute of `now` against `from` and `to`, with `from > to` wrapping midnight and `from == to` refused. When `timeZone` is absent the time zone of the host counts. Adversarial cases are `from` equal to `to`, midnight wrap, an explicit zone across UTC midnight, a daylight-saving jump and a wake after the end. The same-news check leaves out the kept-worktree line and the notice carries no text of the answer (`backend/lib/delivery.ts:272`), so two completed runs with different answers count as the same news.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `parseDelivery` keys and refusals, quiet minute math across midnight, explicit zone and host zone, fingerprint fields without the kept-worktree line, reply target pass, hold and release, repeat suppression | Vitest in `backend/tests/definition.vitest.ts` and `backend/tests/delivery.vitest.ts` |
| Integration | `deliverRecord` with stub desktop senders and a stub chat enqueue through the run record, plus the three existing release triggers. No new periodic job is tested | Vitest with the existing world helpers and stub senders |
| Manual | One scenario with the next free BOT number in the worktree-and-delivery playbook: hold at night, release on the first delivery pass after the window, pass a failed run, pass a reply target and collapse a duplicate | Bots CLI with the shipped stub executor |

The one command is `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts tests/definition.vitest.ts` and it must exit 0 with every test passed on macOS and Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 `Intl.DateTimeFormat` with IANA zone data | External | Green | An explicit zone would be refused with `delivery.timeZone-invalid` |
| Existing `parseEscalateAfter` duration grammar in `backend/lib/definition.ts` | Internal | Green | A second grammar could drift from `escalateAfter` |
| Existing `deliverRecord` and run record delivery states | Internal | Green | The gate would need a new state in `run-record.ts` |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any completed-run notice is lost or held past its window, any passing notice is held, or the delivery and definition tests fail after the change.
- **Procedure**: Revert the one commit on `main`. Remove the `deliveries/held/` and `deliveries/recent/` folders under the identity state root to clear the new files. A bot with no keys returns to today's delivery.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
