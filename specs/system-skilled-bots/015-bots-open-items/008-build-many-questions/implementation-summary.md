---
title: "Implementation Summary: Build several questions in one bot run"
description: "The state of the phase build many questions: complete."
trigger_phrases:
  - "build many questions implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/008-build-many-questions"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-build-many-questions"
      parent_session_id: null
    completion_pct: 100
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
| **Spec Folder** | 008-build-many-questions |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot now prints one decision block per question and stops. The runner parks all blocks as one item. The item holds q1 to q8 in print order. A malformed block refuses the whole output with nothing parked. Stage one refuses a batch with an approval verdict. Stage one also refuses a batch with a fixed factory question.

The operator answers a batch in the app on a tab screen. The screen shows one question per tab. It shows descriptions under options. It shows a Submit review tab and a keys footer. One send stores the whole answer set in one write. The send queues one resume request. The CLI form sends --answers with no positional text. The factory verb takes the same list form. Chat and terminal print every question and refuse a single reply.

`batchSecretTexts` lists every question text and option label and description and sub answer and note. Five places read that list. The places are delivery and resume and answer and factory comment and parked chat text. A secret in a later part refuses the whole part. A secret split over two parts also refuses. Legacy items read through `questionsOf` and `answersOf` with no rewrite. A single question keeps its screen and its prompt form.

### Files Changed

| File | Change |
|------|--------|
| `runtime/lib/needs-you.ts` | Stored questions and answers and derived views and batchSecretTexts |
| `runtime/lib/dispatch.ts` and `runtime/lib/runner.ts` | Plural parser and whole batch parking and stage one refusals |
| `runtime/lib/answer.ts` and `runtime/lib/standing-permission.ts` | Batch answer with one write and one resume |
| `runtime/lib/question-facts.ts` and `runtime/lib/timeline.ts` and `.skilled/bin/bots.cjs` | Per question payload facts and the --answers CLI form |
| `runtime/bots-tui/src/model.rs` and `runtime/bots-tui/src/state/card.rs` and `runtime/bots-tui/src/state/overlay.rs` | Payload questions and per tab picks and drafts |
| `runtime/bots-tui/src/layout/overlay/question_screen.rs` and keys files and update files | Tab screen and review tab and clicks and footer |
| `runtime/lib/delivery.ts` and `runtime/lib/request-drain.ts` and channel files | Batch rendering and secret withholding |
| `runtime/factory/feeder.ts` and `runtime/factory/person-verbs.ts` and `runtime/factory/publisher.ts` and `scripts/factory.cjs` | Tracker comment and factory verb and publisher guard |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers built packages P1 to P9 in copies on the frozen shape from phase 005. The lead merged the copies. A second model reviewed the result. The work landed on main in commit 38e579d8ded. That commit also carries browser work and message work. This copy stands at commit 359c7b07da2. GitHub ran the shared bots code at commit dd2a3cf713b. Its six vitest shards passed. Its app crate tests passed with no failed test.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Stage one only | Approvals in a batch need the separate stage two packet of the plan |
| Tests once at the end | The operator word of 2026-12-26 asks for one batch run on the merged tree |
| Cap of 8 with tabs and a footer and descriptions | The operator choices stand in decision-record.md Q001 and Q002 |
| batchSecretTexts in needs-you.ts | One list stops a secret hiding in a later part |
| Legacy reads derive in memory | No rewrite of the state folder is needed |
| One write and one resume for a set | The top level answer stays the one submit record |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| rg package checks | T003 and T004 and T005 and T006 and T007 and T008 and T010 print as tasks.md asks |
| Typecheck | Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325 runs the typecheck with no error line before the next step at 333 |
| Vitest batch | Six shard logs pass with no failed test. Batch cases sit in passed files at runner.vitest.ts:849 and answer.vitest.ts:2023 and delivery.vitest.ts:871 |
| Cargo tests | Bots-terminal-screen-crate.log:2472 shows the batch screen test passed. Its result lines show 0 failed |
| Secret places | Cases at answer.vitest.ts:2102 and runner.vitest.ts:962 and delivery.vitest.ts:871 and factory-feeder.vitest.ts:1618 and drain-hold.vitest.ts:159 refuse in passed files |
| Docs check | The marker blocks stand in `runtime/lib/README.md:17` and in `USER-GUIDE.md:789` |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
| Final batch | Commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The order of the work packages has no record.** The landing holds all parts in one commit.
2. **Two test gaps stand.** No test parks eight blocks at the runner. No test puts a valid ARGS approval block inside a batch.
3. **Stage two stays out.** Approvals inside a batch need the separate packet.
4. **No bot asked several questions in a live run.** The proof comes from tests with stand-in programs.
<!-- /ANCHOR:limitations -->

---
