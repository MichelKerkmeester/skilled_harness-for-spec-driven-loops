---
title: "Implementation Summary: Phase 4: feeder-and-ticket-trackers"
description: "The feeder turns an allowed ticket into one run at a time and writes an ending to the ticket. The phase is built and not closed: the paid lock row and the live proof are open."
trigger_phrases:
  - "feeder and ticket trackers implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/004-feeder-and-ticket-trackers"
    last_updated_at: "2026-12-23T02:30:00Z"
    last_updated_by: "phase-close"
    recent_action: "Wrote the records of the built phase"
    next_safe_action: "The operator starts the live proof"
    blockers:
      - "The lock-config row of phase 003 needs a paid run"
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/factory/feeder.ts"
      - ".skilled/skills/system-skilled-bots/runtime/factory/person-verbs.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "close-004-feeder-and-ticket-trackers"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-feeder-and-ticket-trackers |
| **Completed** | Not closed. Built and recorded on 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A feeder now takes one allowed ticket from ClickUp or GitHub, starts one bot run for it without a model and writes an ending back to the ticket. A person approves a bot, answers a question, reads the status and opens the terminal app with verbs of `factory.cjs`.

### Phase 4: feeder-and-ticket-trackers

The feeder holds the clone while a question, a request or an unpublished job is open. It saves unpublished work under `refs/factory/kept/` before a reset, checks the host before a start and recovers after a kill at each checkpoint with one run and one job. Later phases added more rules to the same files. This record covers the phase 004 part.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/factory/feeder.ts` | Created | The cycle, the outcome of a run, the endings and the recovery |
| `runtime/factory/rules/ticket.ts` | Created | Shared rule types and the ticket rule |
| `runtime/factory/tracker.ts`, `tracker-clickup.ts`, `tracker-github.ts` | Created | One tracker interface and two adapters |
| `runtime/factory/clone-prep.ts` | Created | Clone reset, kept work, setup and the parked digest |
| `runtime/factory/host-check.ts` | Created | Refusals for an unsafe host before a start |
| `runtime/factory/person-verbs.ts` | Created | `run`, `approve`, `answer`, `status` and `ui` |
| `scripts/factory.cjs` | Modified | The six verbs, their usage and exit codes |
| `runtime/factory/github-client.ts`, `outgoing-text.ts` | Modified | Issue, label, permission and check reads, the ticket comment and a wider secret scan |
| `runtime/tests/factory-feeder.vitest.ts`, `factory-feeder-restart.vitest.ts`, `factory-tracker.vitest.ts`, `factory-clone-prep.vitest.ts`, `factory-host-check.vitest.ts`, `factory-verbs.vitest.ts` | Created | Cases for the parts above |
| `runtime/tests/support/fake-clickup.ts`, `factory-feeder-driver.cjs` | Created | ClickUp fake and process driver |
| `runtime/tests/support/fake-github.ts`, `factory-support.ts`, `runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modified | New routes, test world options and two stub directives |
| `runtime/factory/README.md`, `runtime/tests/README.md` | Modified | Verbs, words, setup, limits and suite names |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each unit was built with its cases and then read by a reviewer who repaired the serious findings. A last review read the whole phase and found no P0 and no P1. Many cases were written after the code by the order to build first, so they were never seen to fail. Nothing was rolled out: no real profile, tracker, pull request or CLI run was used.

What the reviews found and fixed:

| Part | Fixed findings |
|------|----------------|
| Trackers | A second ClickUp comment after a kill when newer comments pushed the first one away |
| GitHub client and comment | A closed pull request with no merge date was read as not merged. A stored secret split over lines went out |
| Clone preparation | A `.git` folder, hooks or submodule files a bot left could survive the reset. A folder at `.git/index` or a read-only folder stopped every cycle |
| Host check | A parked `bots/config.json` was not judged, later flags could undo a lock and an unreadable hub job counted as safe |
| Rule types | One `ReviewRecord` type, the run id of a failed run and the work folder of an answer |
| Feeder | A bad config on the base locked the factory, two ways to lose an approval or an answer after a kill and a bot paused after the claim cost the ticket |
| Full pass | A day file entry without a request id threw |
| Verbs | `approve` did not show some invisible characters |
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A bad definition or config on the base gets one reset to the newest base and a second check | Without it a repair on the base never reaches the clone. `plan.md` now says so |
| A lost resume is queued again and is not claimed anew | A new claim would reset files a person approved |
| A second tracker of one kind is refused as `field-invalid` | A work item stores only the kind of its tracker |
| The runtime tree is the tree the code lies in | The configured value comes from a file a bot can write |
| The server part of `connector-configured` is built | The `lock-config` row is not recorded, so the safe side holds |
| A resume that edited files and then lost its executor ends as `parked-changed` | Nobody approved the files as they stand |
| The open pull requests are read again after a recovery ends an item | One read per cycle let the cap be passed by one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `factory-feeder`, `factory-feeder-restart`, `factory-tracker`, `factory-host-check` in one run at close | PASS, exit 0, 4 files, 321 of 321. `feeder.ts` was written again by another unit after this run, so the run does not cover that edit |
| `npm run typecheck` at close, after that edit | PASS, exit 0 |
| `factory-verbs` | PASS in `lead-last-look-review.md`, 40 of 40. Not run at close |
| `factory-clone-prep` | PASS in `clone-prep-review.md` and `lead-person-verbs.md`. Not run at close |
| `rg` over `runtime/factory` for packet references | PASS, exit 1 |
| Whole suite, `npx vitest run tests/factory-` as one gate and the baseline count | PASS. Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0, against 3,559 at the start |
| Live ClickUp or GitHub, a real profile, a paid bot run | Not run. Waits for the operator |
| Mutation runs | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The lock of a locked start is checked in the command only.** That a CLI honors it waits for the paid runs of phase 003. Until the `lock-config` row says `not-reached`, a clone whose `.codex/config.toml` names a server is refused, this repository among them.
2. **Not proven against the real services.** The ClickUp older comment pages, the form of its comment text and the GitHub answers follow documented behavior and fakes. One post on a scratch list settles the ClickUp points.
3. **A question of an ended item holds the clone** until it is answered or expires. The README names this.
4. **Exit codes are not tested word by word.** They follow from `FAILURES` and the default of 4 in `factory.cjs`.
5. **A damaged job file leaves its item `working`** and every cycle then reports `unpublished-work`. Only a hand edit or disk damage makes one.
6. **With `recovery: true` a run that ended well can end `failed`.** No factory recipe sets it.
7. **Smaller review findings stay open** in `recovery-review.md`, `end-review.md`, `verbs-review.md`, `clone-prep-review.md` and `host-review.md`. All are P2.
8. **Open records.** T003 waits for the operator. T033 waits for the lead: its diff over `runtime/lib` is not empty from the start commit. `plan.md` still names `profile-invalid`, which the code replaces by the named profile refusals.
<!-- /ANCHOR:limitations -->

---
