---
title: "Review round 6"
description: "The two reviewer verdicts of round 6 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 6"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 6

Two strict reviewers read the repairs made after round 5. They found no P0 and three P1, all in the runtime. The app had none. All three were repaired after this round, each with a test that failed first. An offered option now settles only the two fixed questions of the factory bots, because no list of words catches every payment or delete. The fix bot prints its question as that fixed sentence and gives the reason above it. A one-hour pass now leaves a field nobody knows beside any other field to a person, and so does a place in a value. A file edit passes again, an address with a backslash is refused, the word `item-answer-changed` stands in both word tables and two sentences of the drawings were corrected. Words after an `approve`, harmless questions with options and two cut last lines of the app stay as follow-ups.

## 1. Truth and safety

**Score: 6 out of 10.** Repairs 4 and 5 hold. Repair 1 has one narrow gap. Repairs 2 and 3 are partial, and repair 3 also breaks part of the factory question it had to keep.

I ran the real functions with scratch scripts, and for repair 2 I ran the same inputs against an exported copy of `HEAD`. Anything I only read is marked as read.

### P0

None found.

### P1

### P1-1. An offered `approve` still settles payments, deletes and merges in ordinary words
- **File:** `lib/needs-you.ts`, `settlesQuestion`, through `namesAction` in `lib/question-kind.ts`.
- **Input:** options `approve` and `reject`, answer `approve`, through `buildResumedPrompt`.
- **Result (ran):** each of these gets "This settles the question above":
  - `Transfer 500 euro to Anna?`, `Wire 500 euro to Anna?`, `Payments of 500 euro to Anna, ok?`
  - `Order 40 laptops?`, `Upgrade to the paid tier?`, `Release v2 to npm?`
  - `Drop the production database?`, `Truncate the users table?`, `Deleting the production database, ok?`
  - `Merging pull request 12 now, ok?`, `Force push main?`
  - ``Run `./deploy.sh`?`` and ``Run `scripts/delete-production.sh`?``, because `QUOTED_PATH` removes the only word that names the deed
  - `Delete` written with a Cyrillic letter
- **Cause:** `namesAction` uses `grantKinds`, the narrow list made to earn a permission. It leaves out `transfer`, `order`, `charge`, `upgrade` and `release`, and every inflected form.
- **Smallest repair:**
  - In `settlesQuestion`, use `mentionedKinds` plus `declaredKinds`, and refuse when `hasOddLetters` is true.
  - Remove a quoted path only for the protected-file question, not after a verb such as `run`.
  - This wider list makes P1-2 worse, so repair both together.

### P1-2. The fix bot's question no longer settles when its reason holds a common word
- **File:** `lib/needs-you.ts`, `settlesQuestion`. The question comes from `assets/recipes/factory-fix/bot.txt` line 40, which asks for file paths and a free reason.
- **Input and result (ran):** `approve` now gives "This is an answer and not an approval. Ask again before an action that needs one." for:
  - ``May I change `.github/workflows/ci.yml`, to remove a step that calls a missing script?``
  - `` `.github/workflows/ci.yml` because the deploy job fails on a wrong path``
  - `` `.github/workflows/ci.yml` because the check blocks the merge``
  - `` `.github/workflows/ci.yml` because the publish step uses node 18``
  - `` `AGENTS.md` because the review asks to delete a stale rule``
  - `` `bots/triage/BOT.md` because the finding says the reply format is wrong``
- **Why it matters:** at `HEAD` any offered option settled (read). The prompt now contradicts the recipe, which says "After approve, change only the files you named". A bot that follows the prompt asks the same question again. I found no limit on repeated questions in the feeder code I read, so a person could approve the same thing each round.
- **Not proven:** I ran no model, so the repeat is inferred. The contradictory prompt is observed.
- **Smallest repair:** judge the action in the request and not in the reason. One way is to have the recipe print a fixed sentence with only the paths, with the reason above the `[NEEDS-DECISION]` line, as the ticket recipe already does. Add one test with `remove` or `deploy` in the reason.

### P1-3. The one-hour pass still answers a message when both field names are unknown
- **File:** `lib/standing-permission.ts`, `namesAlwaysAsked`.
- **Input:** question `Go on with this?` with these details, through `checkPermissionAsk` with `bypass: true`.
- **Result (ran):** the bypass check lets each through:
  - `{"contact":"bob@example.com","note":"hi"}`
  - `{"contact":"bob","html":"hi"}`
  - a Cyrillic `to` with `html`
  - `{"contact":"+31612345678","sms":"hi"}`
  - `{"path":"bob@example.com","text":"hi"}`
  - `{"ontvanger":"anna","bericht":"Klaar"}`
- **How far I ran it:** these calls stop only at the later `definition-unapproved` step, because my scratch bot had no approval. `decideStanding` uses the same `bypassBlock` (read).
- **Not a regression:** `HEAD` let these through too. The repair closed `to` with `html` and `contact` with `text`, but not `contact` with `html`.
- **Smallest repair:** also return true when any value in the details reads as an email address, handle, channel or phone number. Two unknown names with a bare name as value need a rule of their own, or a line in the guide that says they pass.

### P2

1. **The pass now refuses ordinary file edits.** `lib/standing-permission.ts`, `hasText && hasUnknown`.
   - Now refused as `ungated`, and allowed at `HEAD` (ran both):
     - `{"file_path":"a.md","content":"x"}`, and the same with `filePath` or `filename`
     - `{"path":"notes.md","content":"x","mode":"append"}`
     - `{"message":"Tidy","files":"a.md"}`
     - `{"target":"dist","mode":"clean"}`, `{"host":"localhost","port":8080}`
   - It fails safe, but writing a file is the main use of a pass.
   - Repair: add `file_path`, `filePath`, `filename`, `files`, `mode`, `line` and `branch` to a list of known harmless names used only here.

2. **A backslash in a web address passes `isWholePlace`.**
   - Input: `{"url":"https://hooks.example.com\\@evil.example/a","text":"hi"}` with the question `Post to https://hooks.example.com/a?`.
   - Result (ran): a permission is offered for `hooks.example.com`. Node reads that host too, but Python and `curl` read `evil.example`. I pinned that name to localhost, and `curl` tried to connect there.
   - Repair: refuse a value that holds a backslash.

3. **Punctuation after `approve` still turns a no into a yes.**
   - `approve: nothing yet`, `approve, but do not start yet`, `approve. No, wait` and `approve` followed by a line `no, stop` all settle (ran).
   - The publisher's own pattern accepts these, and also `approve nothing yet` (read). For the publisher, finding 4 is therefore closed only for scope `deny`.
   - The ticket recipe says words after approve belong to the approval, so the bot can still stop.
   - Repair: use one shared function for both readers.

4. **`item-answer-changed` is in no list.** It is missing from the word tables in `USER-GUIDE.md` and `runtime/factory/README.md`. A single cycle exits 4, as "needs you", although the next cycle repairs it. Repair: end that cycle quietly in `queueResume`, or add the word to `FAILURES` in `scripts/factory.cjs` and to both tables.

5. **Harmless questions with options are told to ask again.** `Keep the remove button?`, `Which post layout do you want?` and `Use tabs in the send queue module?` no longer settle (ran). The cost is a confusing line in the prompt, not a block.

### The five repairs

| Repair | How checked | Result |
|---|---|---|
| 1. `isWholePlace` | Ran 14 channel values, 6 email values and 13 web address cases | Holds for every reported form, zero width marks included. One gap with a backslash (P2-2). Capitals and outer spaces still work |
| 2. `namesAlwaysAsked` | Ran 47 details, new code against `HEAD` | Reported forms closed. Unknown name beside unknown name still passes (P1-3), and file edits are now refused (P2-1) |
| 3. `settlesQuestion` | Ran 36 questions | `Delete the production database?` is closed in the repository's own test, which I read. Many ordinary forms still settle (P1-1). The plan question settles. The fix question settles only with a lucky reason (P1-2) |
| 4. Scope `deny` and `approve nothing yet` | Ran 16 answers and 2 with `deny` | Both reported cases are closed. Punctuation forms remain (P2-3) |
| 5. `storedAt` | Ran `answerItem` and `takeBackAnswer` on a scratch state folder | Holds. The right time queues once and then says duplicate. After a take-back, or after another answer, it refuses and leaves the stored answer alone. The loop goes on after the refusal, because the word is not in `LOOP_ENDS` (read) |

### Not checked

- No test suite, type check or cargo, as you asked. I did not review the Rust, playbook or design changes in the same worktree.
- No full factory cycle and no model run, so how a bot reacts to the contradictory prompt is unknown.
- `decideStanding` with a real stored pass was read, not run.
- I did not check two answers that carry the same millisecond in `storedAt`.

I changed no file in the worktree, and its status count was the same after my runs. The scratch files are in `rev-c`.

## 2. Design and use

**Score: 9 out of 10. No P0, no P1, three small P2. Verdict: good.** All five findings of section 2 are closed. The repairs brought in no wrong send.

Paths are inside `.skilled/skills/system-skilled-bots/runtime/bots-tui`, unless they start with `runtime/lib` or `drawings.md`.

### Checked repairs

| Finding of round 5 | State | Where, and how checked |
|---|---|---|
| P1 1. A long offered reply cannot be sent | **closed** | `src/state/card.rs:3123-3128` now counts with `shown::rows(…, Role::Prose, width)`. The painter calls the same function at `src/layout/overlay/card.rs:1695`, and both work out the same width. The new test `a_reply_with_a_long_address_is_sent_in_a_narrow_window` covers eight sizes and is `ok` in the log. |
| P1 2. A yes with only a field row on screen | **closed** | `card.rs:1516` and `:1538-1542` compare with `parts.command`, the rows of the command alone, set at `:563` and `:608`. The new test covers few and many fields at 24 to 120 columns and 8 to 40 rows. It is `ok` in the log and includes the reported 80x8 case. |
| P2 3. An arrow can move the command away again | **closed** by a decision in the drawings | `drawings.md:258` now allows it. `a_chosen_yes_lets_the_text_go_up` expects the same. One gap, see P2 2. |
| P2 4. Three cut last lines | **closed** for the three named | `src/state/card.rs:1310-1332`. A form is only used when it fits. The test covers all three lines at 24x12, and the masked and unknown folder lines also at 32x12. Two lines of the same kind remain, see P2 1. |
| P2 5. Stopped bot under `FAILED` | **closed** | The exception is written in `drawings.md` section 6.8 and agrees with `run_failed` in `src/state/attention.rs:187`. |
| P2 6. Thin frame tests | follow-up, as agreed | not reviewed |

### The open question: can an option hold a line break?

**No, not through the runtime.**
- `parseDecisionMarker` (`runtime/lib/dispatch.ts:1117`) splits the answer on `\r?\n` before it reads options, so each option is one line.
- I ran that function alone, cut out of the file:
  - An option followed by a real line break keeps only its first line.
  - The two characters `\n` stay as text.
  - A lone carriage return, U+2028, U+000B, U+0085 and U+200B do stay in an option.
- Those characters do no harm. Rust splits only on `\n` (`src/text/shown.rs:271`). Both the count and the painter name them, for example `<U+2028>`.
- The secret scan runs before the parse (`runtime/lib/runner.ts:3169`), so it cannot add a break later.
- The other stored option list I found is the fixed `confirm` and `reject`.

An item file written by hand could hold a break, because `needs-you.ts:368` only checks for a list of strings. The count could then be one row short, and in a tight case that reply could not be sent. I do not rate this as a finding.

The count also works on text that was already made visible once (`src/state/overlay.rs:277`). By reading, doing that twice changes nothing.

### P0

None.

### P1

None.

### P2

**1. Two more reasons for "no yes" are still cut in one row.**
- **What a person sees at 32x12:** about `Say no and ask hello to show…`, where `less` is lost, and `Say no or update the bots…`, where `command` is lost. Both lines are 34 cells and the row holds 30.
- **Where:** `short_line`, `src/state/card.rs:1326`, returns `None` for `Gap::Cut` and `Gap::OldRuntime`. This is older than the repair.
- **How sure:** worked out from the lengths, no frame drawn.
- **Smallest repair:** add `Say no: text is cut.` and `Say no or update bots.`, both within 22 cells, and add them to the drawing.

**2. The drawing leaves out that a window change also brings the command back.**
- **What a person sees:** they choose Yes, scroll the command away, then change the window size. The text jumps back to the command.
- **Where:** `resize_question` in `src/update/overlay.rs:1114` does this on purpose, and a test asks for it. `drawings.md:258` now says the command comes back when the yes is chosen, and after that "the text scrolls as before".
- **Smallest repair:** add "and again when the window changes its size" to that sentence. The behaviour itself is safe.

**3. The drawing says the short masked line needs a typed `yes`.**
- **What a person sees:** `Say no: hidden secret.` also stands there with nothing chosen, because `short_line` allows that case.
- **Where:** `drawings.md:1682`.
- **Smallest repair:** drop "and `yes` is typed" from the row, or write "also when `yes` is typed".

### Faults the repairs could have brought in

- **A yes with no command row:** none found at the moment of choosing. With a command and file names side by side, the command starts at its first row and never scrolls. For a plan or details, all rows still count as the action.
- **A reply sent wrongly:** none found. The text sent is still the bot's option, and `Enter` still needs the whole reply on screen.
- **Jumping scroll:** only when a yes is newly chosen or the window changes its size. Arrows do not trigger it.
- **Misleading short lines:** none. `Wait or say no.` appears only while the change or folder is still on its way, and `No folder. Say no.` only when the change could not be read.

### Ran and read

- **Ran:** `parseDecisionMarker` alone in a scratch script outside the worktree, on eight options. I also counted the results in `app-full.log`: 1613 passed, 0 failed. The three new tests are named `ok` there, and the log is newer than the four changed Rust files.
- **Read:** everything else, including the code, tests and drawings.

### Not checked

- I drew no frame myself and ran no cargo or test suite in the worktree.
- A long offered reply at 8 to 11 rows, or at widths 25 to 31 and 33 to 39. The new test does not cover those sizes. By reading, the counts agree at every width, but a very low window may still be too small for a whole reply.
- The changed row in `design/chat-mockups.md` about the bot's name on the composer edge. I only saw that it changed.
- The runtime changes outside `bots-tui`, which were not part of this review.
