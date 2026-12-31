---
title: "Acceptance Criteria: Quiet hours and repeat window for delivery"
description: "The criteria this packet must satisfy before it may be closed. Each row maps to one requirement."
trigger_phrases:
  - "quiet hours acceptance criteria"
importance_tier: "important"
contextType: "implementation"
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
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Quiet hours and repeat window for delivery

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-quiet-hours
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a `BOT.md` with `delivery.quietHours` and `delivery.repeatWindow`, When the definition is checked, Then valid keys parse and bad keys fail with their named refusal. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/definition.vitest.ts` exits 0 and names `delivery.quietHours-invalid`, `delivery.timeZone-invalid` and `delivery.repeatWindow-invalid`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-002 | REQ-002 | Given a run whose request carries a reply target inside a quiet window and with recent same-news state, When delivery runs, Then the reply sends at once with no hold and no repeat suppression. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the reply-target pass case. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-003 | REQ-003 | Given a parked question, an approval and a failed run inside a quiet window, When delivery runs, Then each sends without waiting and outside the repeat check. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the pass-through cases. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-004 | REQ-004 | Given a completed-run notice to declared targets due inside the quiet window, When `deliverRecord` runs, Then it sends nothing, leaves entries `queued`, writes no claim and writes one hold file under the identity state root. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the hold case. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-005 | REQ-005 | Given a held run and the first delivery pass at or after the window end, When the release pass runs, Then the notice sends once through `deliverRecord`. A pass still inside a quiet window holds it again. No new periodic job is added. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the release and re-hold cases. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-006 | REQ-006 | Given two completed runs of one bot to declared targets with the same bot id, outcome word, exit reason and pull request inside the repeat window, When delivery runs, Then one sends and the second entry reads `not-attempted` with evidence `repeat-window`. The kept-worktree line does not make two notices different. Two completed runs with different answers count as the same news because the notice carries no text of the answer (`backend/lib/delivery.ts:272`). | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the repeat, kept-worktree and different-answer cases. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-007 | REQ-007 | Given a quiet window from `22:00` to `07:00` and an explicit `Europe/Amsterdam` zone, When the clock reads 23:30 in that zone, Then the notice is held. When the clock reads 07:00 it is released. Without `timeZone` the time zone of the host counts. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/delivery.vitest.ts` exits 0 with the midnight, explicit zone and host zone cases. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-008 | REQ-008 | Given a held notice and a machine that woke past the window end, When the next run delivery, listener tick or `bots drain` pass runs, Then the first delivery pass sends the held notice. | `rg -n "releaseHeldNotices" .skilled/skills/system-skilled-bots/backend/lib/runner.ts .skilled/bin/bots.cjs` prints the three call sites and the sleep test passes. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-009 | REQ-009 | Given the build is complete, When the docs and both test platforms are checked, Then the guide, feature catalog, playbook and changelog of the next version name the keys. The guide states the first-pass limit, host zone default, kept-worktree exclusion and no answer text. The tests pass on macOS and Linux. | `rg -n "quietHours\|repeatWindow" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/run-delivery.md .skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/bot-definition-contract.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` prints hits and the `bots-runtime` job passes on macOS and Linux. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is met.
<!-- /ANCHOR:closure -->
