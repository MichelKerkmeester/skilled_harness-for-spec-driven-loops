---
title: "Implementation Summary"
description: "The operator sees what a yes would do, answers with a yes, a permission that ends or a no with the next instruction and reads what the bot thinks."
trigger_phrases:
  - "design perfection implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/008-design-perfection"
    last_updated_at: "2026-12-23T04:55:00Z"
    last_updated_by: "claude-code"
    recent_action: "Built, reviewed in nine rounds, repaired and green"
    next_safe_action: "Operator reviews the security of the permissions"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/answer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-design-perfection"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Do the operator terminals pass Ctrl+N and Ctrl+X through"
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
| **Spec Folder** | 008-design-perfection |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You see the whole action before you say yes. You can answer with a yes, a permission that ends or a no with the next instruction. The newest thought of a working bot stands in its chat.

The code is built, reviewed in nine rounds and repaired. The last gate was green on 2026-12-23 at commit 25c56fda56f: type check exit 0, 6,015 runtime tests passed, 10 skipped and 0 failed, and format, lints, tests and release build exit 0, 1,613 app tests passed, 2 ignored and 0 failed. Of the 25 acceptance rows 24 are met and AC-023 is waived by ADR-001.

### Phase 8: design-perfection

**The card.** A question that carries an action opens as `PERMISSION`. It shows the command, details, plan or changed files apart from the bot's own words. A yes stays locked until all of it was drawn. Nothing is chosen when the card opens and an answer takes two presses. A question for words opens as `QUESTION` and approves nothing.

**The answer.** A no with a reason reaches the bot for each kind of action, a send, merge, deploy or use of a secret included. An older yes approves nothing in a later run. `Ctrl+X` takes an answer back until the new run starts.

**The permission.** It covers one exact command or one named place. It ends after 24 hours at most, the pass for every question after one hour. Each ends after 20 answers, when it is taken back or when the bot changes. The page `permissions` lists them all.

**The chat channels.** An approval shows the whole action. When it cannot, it offers only a no.

**Thinking and steps.** The chat, the steps view and a finished run show a thought with its own mark, a bar and italic words.

**The rest of the app.** A letter on the page is text. `Ctrl+C` asks before it stops a run. A bot whose question was answered is not shown as done. Health takes its bots in the order of the list.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/runtime/` unless they start with a dot.

| File | Action | Purpose |
|------|--------|---------|
| `lib/command-kinds.ts`, `lib/question-kind.ts`, `lib/approval-text.ts`, `lib/run-changes.ts` | Created | What a command does, what a question asks for, the text of an approval in a chat and the measured change |
| `lib/question-facts.ts` | Created | What a card draws beside the words of a question. |
| `lib/standing-permission.ts`, `lib/state-root.ts`, `lib/action-kind.ts` | Modified | The permission store and its one check |
| `lib/needs-you.ts`, `lib/runner.ts`, `lib/dispatch.ts`, `lib/answer.ts`, `lib/request-queue.ts` | Modified | What a question stores, what the next run is told, answering and taking back |
| `lib/delivery.ts`, `lib/channel-approval.ts`, `lib/channel.ts`, `lib/request-drain.ts` | Modified | One text for every chat, NO alone and the wait for a held answer |
| `lib/skill-proposal.ts`, `lib/memory.ts`, `lib/fixture-candidate.ts` | Modified | A proposal is bound to its text and refuses hidden characters |
| `lib/spend-window.ts` | Modified | A spend stop names itself, so its own card opens |
| `.skilled/bin/bots.cjs` | Modified | Prints and takes the new fields and options |
| `bots-tui/src/state/card.rs`, `bots-tui/src/text/shown.rs`, `bots-tui/src/components/key_fit.rs`, `bots-tui/src/layout/overlay/card.rs` | Created | The card as a model, a bot's text drawn by name, the rule of the footer and the drawn card |
| `bots-tui/src/components/permissions_page.rs`, `bots-tui/src/components/elsewhere_page.rs`, `bots-tui/src/state/permissions.rs`, `bots-tui/src/update/permissions.rs`, `bots-tui/src/keys/permissions.rs` | Created | The page of permissions and the page of another repository |
| `bots-tui/src/layout/chat/talk.rs` | Created | The rows of the talk |
| `bots-tui/src/`, `bots-tui/tests/`, `tests/` | Modified | The wiring, the other screens, the tests and the recorded frames |
| `bots-tui/design/`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/ARCHITECTURE.md`, the contracts of packet 003 | Modified | The words that go with the code |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The runtime was built first in nine items, then the app in items with one owner for each file. Each builder ran the tests of its own files. An agent that wrote none of the runtime code then tried 20 attacks and repaired four P1 faults.

Nine review rounds followed, each with two strict reviewers who wrote none of the code. The scores were 7 and 7, 8 and 8, 8 and 8, 8 and 9, then 6 and 8 of 10. The fifth read only the last repairs and the places where the software factory was merged in. Rounds 6 to 8 gave 6 and 9, 6 and 4, then 9 and 6. The extra round 9 gave 9 and 5 and found two P1 and no P0. Both were repaired after it with a test, and no reviewer has read those repairs. The reports stand in `scratch/rounds/`.

The work is committed on its branch, and the last gate ran at 25c56fda56f with main merged in.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A permission covers one exact command or one place and not a whole kind (L001) | A whole kind would allow a command nobody saw. The operator can choose the wider reach later |
| Any `$` takes a command off the safe list. `git clean`, `printf` and `for` left it too | The value of a variable is not in the text that was approved. The other three could start a program from the bot's own folder |
| The runtime decides what a question asks for | The app would have to guess it from the bot's words |
| Every resume is built from the first prompt | An approved action would else be read again in a later run |
| A chat takes words for a question that needs them (L003) | Such an answer approves nothing |
| Measuring a change may take 30 seconds (L004) | With 5 seconds it failed on this repository both times it was tried |
| Four keys and rows of the earlier phases were replaced (L005) | One key would else have two meanings |
| A yes to a proposed test is bound to its text | The runtime takes `--shown` for a test now, as it does for a skill |
| The field `yesNo` was added beside the contract | A plain question gets its rows `Yes` and `No` from it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

All times are of 2026-12-23. The rows with a clock time are older than the review repairs and prove nothing about the final state. `tasks.md` has the command of each item.

| Check | Result |
|-------|--------|
| **Last gate, on the final state** | green on 2026-12-23 at commit 25c56fda56f: type check exit 0, 6,015 runtime tests passed, 10 skipped and 0 failed, and format, lints, tests and release build exit 0, 1,613 app tests passed, 2 ignored and 0 failed |
| Runtime: `npm run typecheck` and `npm test` | Type check exit 0, 6,015 runtime tests passed, 10 skipped and 0 failed |
| App: `cargo fmt --check`, `cargo clippy` and `cargo test --locked` | Format, lints, tests and release build exit 0, 1,613 app tests passed, 2 ignored and 0 failed |
| Comment check over 248 changed code files at 974819a754f | Exit 0, no finding |
| One question answered in a real terminal at 80 by 24 and 46 by 24, 03:26 | Done against the fake command. It named twelve faults, which went to a repair |
| Design rounds | 8 of at most 8 and one extra round the operator asked for. Rounds 6 to 8 gave 6 and 9, 6 and 4, then 9 and 6. The extra round 9 gave 9 and 5 and found two P1 and no P0. Both were repaired after it with a test, and no reviewer has read those repairs. |
| Security tests of four runtime files, 01:33 | 310 passed, 0 failed |
| Whole runtime suite, 01:41 to 01:52 | 4,006 passed, 27 failed, 10 skipped. The 27 stood in 12 files |
| The files of these 27 after the repair | Reports of runs file by file: all green, with a longer deadline in `delegate`. The whole suite has not run again |
| `card_frames`, `answer_flow`, `permissions` | 24, 59 and 17 passed, 0 failed. Not run again after the wiring of T028 |
| `live` | 36 passed, 0 failed, 1 ignored. Not run again after the wiring of T028 |
| Library, `card_opens`, `render_keys`, 02:20 | 827, 17 and 118 passed, 0 failed |
| `golden` and `chat`, 02:34 | 11 passed with 1 ignored and 228 passed, 0 failed |
| `gallery`, 02:35 | 4 passed, 1 failed |
| `panes` and `architecture`, 02:50 | 109 and 6 passed, 0 failed |
| `end_to_end` and `pty_smoke`, 02:53 | 19 passed with 2 failed and 34 passed with 2 failed |
| A live chat channel | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The letter warning misses some places.** It reads the command and the fields that name a receiver. A look-alike letter in a field name, in a plan step or in the question itself gets no warning in a chat.
2. **Three pages have a thin frame proof.** The first screen and the help are held against their drawing at 80 columns alone, and Settings has no whole frame of its own.
3. **The corrected screen tests were not run on a screen.** They were held against the code by reading.
4. **No person has reviewed the security of the permissions.** An agent that wrote none of the code did.
5. **Open review findings, P2 or accepted.** O1: a bot whose sandbox also opens `/tmp` could write in a state folder there. Nobody gets one there without choosing it. O3 to O5 are accepted: nobody checks the text that goes to an allowed place, a pattern can match other files later and a yes from the app is not bound to the changed files on the card.
6. **Nobody checks that the bot does what was approved.** Only its sandbox limits it. The card says so.
7. **An ended permission can stay listed longer than a day.** No field says when it ended, so the page counts from its planned end.
8. **No person has read the security of the permissions.** The reviewers were agents.
9. **Nobody has tried `Ctrl+N` and `Ctrl+X` in the operator's own terminals.**
10. **The pass asks more often than it must.** A description with an accent or a curly quote beside a command waits for a person. Two actions joined by a comma alone are not seen as two.
11. **Two more callers can meet a closed connection.** The ClickUp part of the factory and the request for a GitHub token still reuse connections. Only the GitHub client opens a new one for each request.
<!-- /ANCHOR:limitations -->
