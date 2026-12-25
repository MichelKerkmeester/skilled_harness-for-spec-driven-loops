---
title: "Implementation Summary"
description: "The ticket, review and upkeep bots are built and their own tests passed. The whole gate is green and every live proof is open."
trigger_phrases:
  - "ticket review upkeep bots implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/005-ticket-review-upkeep-bots"
    last_updated_at: "2026-12-23T03:15:00Z"
    last_updated_by: "claude-code"
    recent_action: "Recorded the build of the three bots and what is still open"
    next_safe_action: "Ask the operator for the live runs"
    blockers:
      - "The locked Claude start of phase 003 has no paid proof run"
      - "The live runs wait for the operator"
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/factory/rules/review.ts"
      - ".skilled/skills/system-skilled-bots/runtime/factory/rules/upkeep.ts"
      - ".skilled/skills/system-skilled-bots/runtime/factory/feeder.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-ticket-review-upkeep-bots"
      parent_session_id: null
    completion_pct: 44
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-ticket-review-upkeep-bots |
| **Completed** | Not complete. Code built on 2026-12-22 and 2026-12-23 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The factory now has its own bots for a ticket, a pull request review and an upkeep chore, with the rules that start them and read their answers. No live run has happened, so none of this is proven with a real model or a real repository.

### Phase 5: ticket-review-upkeep-bots

You get three recipes. The ticket bot stops for your approval of its plan. The reviewer reads the diff with the review rules beside it, waits for the checks of the head and answers in a form that code parses strictly. Code works out `clear` or `changes-requested` and writes one comment per head. The factory never approves a pull request. The upkeep rule starts a chore once a day and pauses it for 7 days after two failures in a row.

The feeder asks the rules in the order fix, review, ticket and upkeep. The fix rule belongs to phase 006.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `assets/recipes/factory-ticket/`, `factory-review/`, `factory-upkeep/` | Created | The three bots |
| `scripts/recipe-instantiate.cjs` | Modified | Accepts a `factory.cjs` recipe command |
| `scripts/factory.cjs` | Modified | A failed read ends a cycle as a failure |
| `runtime/factory/rules/review.ts` | Created | Start rule, wait for checks, parser, verdict and comment text |
| `runtime/factory/rules/upkeep.ts` | Created | Due check, pause, shared packet and endings |
| `runtime/factory/rules/ticket.ts` | Kept | It already held every row of the ticket table |
| `runtime/factory/feeder.ts` | Modified | Adds the rules, the checks of each head and the comment on a given-up review |
| `runtime/factory/records.ts`, `factory-state.ts`, `outgoing-text.ts` | Modified | Review record, `reviewFile` and the shared text limit |
| `runtime/tests/factory-ticket-bot.vitest.ts`, `factory-review.vitest.ts`, `factory-upkeep.vitest.ts` | Created | Tests of the three rules |
| `runtime/tests/recipe-gate.vitest.ts`, `recipe-smoke.vitest.ts`, `factory-feeder.vitest.ts`, `factory-records.vitest.ts`, `factory-state.vitest.ts` | Modified | Recipe posture, rule order and records |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Separate builders wrote the units and a reviewer read each one. The reviews found these faults in this phase and they were repaired:

- A pull request head could be told twice that its review was given up.
- A commit time that is no date ended the wait for checks. A linked rules file was followed.
- A chore whose claim was cut short by a kill was lost for the rest of the day.
- The records accepted a report with a wrong field, an unsafe branch name and a date that is no date.
- The recipe gate did not pin the posture of three later factory recipes. The reviewer body did not call the pull request's own files data.
- A repair run by the lead made findings that differ only in their marks share one key, and made git answer in English so a missing `spec.md` is recognized.

The review of the ticket endings, the rule order and the checks found no P0 or P1.

Part of the work stands in checkpoint commits of the factory branch and the rest was uncommitted at the close. Nothing was released.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The reviewer runs with `isolation: worktree` and reads the reviewed commit | Contract section 9 moves it from `shared` to `worktree` with phase 006, and the rule sends `workCommit` |
| `checks` and four more reads stand in `ReviewContext`, not in `RuleContext` | The other rules need none of them and the compiler still names a missing field |
| Two more skip reasons, `diff-read-failed` and `fork-head` | A failed git read and a head in another repository need their own words |
| `upkeepPacket` is a new export | A proposal has no packet field, so the chore could not share its packet otherwise |
| A queued chore item of today is still due | The restart rule of the contract needs the same proposal again after a kill |
| A given-up review is also skipped when the history holds its word | A failed fix on the same head overwrites the last ending |
| The reviewer body names the earlier findings and calls the pull request files data | The shipped body says more than the body in `plan.md` |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `recipe-instantiate.cjs --check` | 14 `PASS:` lines, exit 0, run at the close |
| `recipe-smoke.vitest.ts` | 19 of 19 passed, the three bots named, run at the close |
| `recipe-gate.vitest.ts` | Passed in a builder run with `factory-records` and `factory-publisher`, 212 of 212 |
| `factory-review.vitest.ts` | Passed in a reviewer run with `factory-commit-build` and `factory-standards`, 195 of 195 |
| `factory-upkeep.vitest.ts` | 27 passed, exit 0 |
| `factory-ticket-bot.vitest.ts` | 11 of 11 passed, exit 0 |
| `factory-feeder.vitest.ts` | Passed with `factory-fix-rule`, 250 of 250, at 02:28. `feeder.ts` changed after that run |
| Text searches of T006, T007 and T008 | 4, 4 and 2, run at the close |
| `npm run typecheck` | Exit 0 in the last builder reports. Not run at the close |
| Whole suites of `npm test` | Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0 |
| Baseline | 3,559 passed at the start of the worktree. The numbers of both runs stand in `scratch/live-proof.md` |
| Live runs and paid proofs | Not run |

Most new cases were written after the code and were not seen red first, by the order to build first. No mutation run was made.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live proof.** REQ-003, REQ-004, REQ-008, REQ-010, REQ-011, REQ-018, the live halves of REQ-012 and REQ-017 and the four success criteria wait for the operator.
2. **No review run yet.** The locked Claude start of phase 003 has no paid proof run and `locked-launch.md` does not exist.
3. **Documents.** Written. The five searches of T018 to T022 hold.
4. **Predecessors.** Phases 003 and 004 still have status `Draft`.
5. **Pause of a chore.** A `red-base`, `blocked` or `no-change` ending between two failures breaks the pair. A pull request that a person closes does not count as a failure.
6. **A very large diff.** Git output over the feeder's buffer gives `diff-read-failed` each cycle and never `diff-too-large`, so only `status` shows it.
7. **A read that fails for good.** After a kill between claim and hand-over it stops each cycle, so tickets wait too. The cycle word names it.
8. **Small wording.** A review given back after a kill gets the history reason `ticket-moved`. A failure without a run id can count twice after a kill.
9. **Commit markers.** Ticked tasks record no commit, because the checks ran on uncommitted work. `validate.sh` says it cannot verify them.
<!-- /ANCHOR:limitations -->

---
