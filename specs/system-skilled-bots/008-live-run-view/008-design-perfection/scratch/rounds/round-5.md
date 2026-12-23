---
title: "Review round 5"
description: "The two reviewer verdicts of round 5 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 5"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 5

Two strict reviewers read the repairs made after round 4 and the places where the software factory was merged in. They found no P0 and five P1, three in the runtime and two in the app. All five were repaired after this round, each with a test that failed first. The P2 of the runtime about a refusal given by scope, words after an option and an answer taken back in the feeder were repaired too, and so were the cut last lines of the app and the two drawings. The letter warning for other places and the thin frame tests stay as follow-ups.

## 1. Truth and safety

**Score: 6/10. No P0, three P1. Not yet "good".** The examples of round 4 are fixed. The same kind of fault still gets through in other forms, and the `approve` repair brings in a new one.

I ran two scratch scripts against the real library functions, with a real permission, bypass and approval in a scratch state folder. I ran no test suite, `cargo` or typecheck, and changed no file in the worktree. The Rust, the feeder and `bin/bots.cjs` I only read.

**Scope note:** `8c73ac10747` is a checkpoint from before most of the build, so that diff shows the whole feature. I reviewed the repaired places as they stand at HEAD, and diffed the merge repairs against main at `e22adbe7d2a`.

### P1

**1. A permission for one place answers for a message that also names a second place in the same value**
- **Where:** `runtime/lib/standing-permission.ts:239`, `shownPlace`. The check is "one word that contains the place", not "the value is the place".
- **Ran:** I gave a permission for `#releases`, then called `decideStanding` with `Post the update to #releases?`. These `channel` values were all answered by the permission, with nobody asked:
  - `#releases|C0999`
  - `#releases:C0999`
  - `[#releases]C0999`
  - `#releases?also=C0999`
  - `#releases` with U+200B, U+2060 or U+202E before or after it
- **Refused correctly:** the same with `,`, `;`, `/`, `+`, `&` or `@` between the two.
- **When it hurts:** the operator gives the permission on a clean card. Up to 20 later posts with such a value go out unseen.
- **Repair:** the whole value must be the place. For a channel or recipient, replace the one-word test with `value.replace(/^ +| +$/g, '').toLowerCase() === target.value`. For a domain, allow only that host or a URL on it. Do not use `trim()`, because it also removes U+FEFF. Add `#releases|C0999` and `\u200b#releases` as `no-place` rows.

**2. The one-hour pass still sends a text to a receiver**
- **Where:** `standing-permission.ts:179` `SENT_TEXT_FIELD`, line 194 and line 220 `RECEIVER_FIELD`. Both are lists of known names, and the text list was not widened.
- **Ran:** with a live bypass and `Continue with the update?`, these were `ANSWERED BY bypass`:
  - Known receiver, other text name: `{"to":"bob@example.com","html":"hi"}`, and the same with `msg` or `note`.
  - Unknown receiver: `contact`, `inbox`, the misspelt `reciever`, and `to` with a Cyrillic `о`, each beside `text` or `message`.
- **Now refused:** `{"to":"bob","text":"hi"}` and `{"user":"bob","text":"hi"}`.
- **Why P1:** USER-GUIDE line 861 says a text beside a receiver "always waits for you". `to` with `html` is an ordinary mail shape.
- **Repair:**
  1. Line 194: ask when a receiver stands beside any field that is not itself a receiver. This closes `html`, `msg` and `note`.
  2. Also ask when a text field stands beside a name that is in neither list. This closes `contact`, `reciever` and the Cyrillic `to`.
  3. The cost is a few more questions during the hour.

**3. An offered `approve` is now a go-ahead for a delete, a payment or a merge, without any approval check (new)**
- **Where:** `runtime/lib/needs-you.ts:1010` and `:1064`. The cause meets it in `question-kind.ts` `asksOf`: replies without `[ARGS]` always make the question an "answer".
- **Ran:** `Delete the production database?` with the options `approve` and `reject` and no `[ARGS]`, answered `approve`. The next run reads: "This settles the question above and nothing else. Ask again before any action the question does not name." The question names the delete, so the run may do it. Before this repair it read "This is an answer and not an approval."
- **What is skipped:**
  - **Ran:** the item has kind `other` and no nonce. `Merge the pull request?` without options is an approval with a nonce. With options it has neither. `Pay the invoice?` also drops from `pay` to `other`.
  - **Read:** `yesRefusal` in `answer.ts` returns early for an answer, so a chat never checks whether the action was shown or files changed. The roster check uses kind `other`, so a person who may not approve deletes can say this yes. The run record carries no grant.
- **Repair:** give `OPTION_INSTRUCTION` only when the words name no action:
  ```ts
  const namesAction = asksOf({ question, options: null, action: null }) === 'approval';
  lines.push(!namesAction && isOfferedAnswer(...) ? OPTION_INSTRUCTION : ANSWER_INSTRUCTION, ...)
  ```
- **Watch out:** the ticket question `Plan 001 is ready. Do you approve it?` names no kind and keeps working. The fix bot names file paths, and `.github/workflows/deploy.yml` reads as `deploy`, so that question would be asked again. Leave out paths in backticks for this test, or give the factory its own marker.

### P2

1. **A no given by scope can read as a yes.** `needs-you.ts:1022` and `:1064`.
   - Ran at prompt level: an option question stored with text `approve` and scope `deny` gives "This settles the question above". The scope is not mentioned.
   - By reading, `bots answer <id> approve --scope deny` stores exactly that, while the help says deny counts "whatever the text says". The app sends no such pair.
   - Repair: with scope `deny`, write the declined instruction on an answer too.
2. **Words after an option can turn it around.** `needs-you.ts:1010`. Ran: `approve nothing yet, wait` counts as the offered `approve`. The run still sees the words. Repair: after the option allow only the end, `:`, `,`, `.` or a line break, not a plain blank.
3. **The letter warning still misses some receivers.** `approval-text.ts:192` and `:325`, with the same rule in `shown.rs:439`. Ran, Telegram offers YES without a warning for:
   - a Cyrillic letter in the field name `to`
   - `bоb@example.com` under `reciever`
   - that address in a plan step
   - that address in the question itself

   Repair: also check field names, and every address or channel found in the question, the plan and the details.
4. **A tiny window in the feeder can restore a taken-back yes.** `factory/feeder.ts`, `resumeItem`. By reading: the answer is checked, then `queueResume` writes the older copy of it. If the operator takes it back between those two steps, `answerItem` finds an open question and stores `approve` again. This is a matter of milliseconds. Repair: let `queueResume` queue only when the stored `answeredAt` is still the same, checked under the item lock.

### Checked repairs

| Repair | Where | How checked | Result |
|---|---|---|---|
| P1, permission: other field names | `standing-permission.ts:223`, `:238-239` | ran 12 field names, all `no-place` | **partly closed**, see P1 1 |
| P1, one-hour pass: more receiver words | `standing-permission.ts:220` | ran | **partly closed**, see P1 2 |
| P1, tests asked for | `standing-permission.vitest.ts:212-213`, `:285` | read, not run | present |
| P2 1, lookalike letters in a receiver | `approval-text.ts:192`, `:325`, `overlay.rs:260-265`, `shown.rs:439` | chat ran, app read. Both use the same 47 words | **closed** for known fields, rest in P2 3 |
| P2 2, `grants list --json` | `bin/bots.cjs:1684`, `payloadText` at `:1376` | read. Ran a copy of its replacer: half a pair becomes U+FFFD, a whole emoji stays | **closed** |
| P2 3, `Command` directly above `Change` | `layout/overlay/card.rs:1583-1607` | read | **closed** |
| Merge advice, imports and typecheck | not looked at | none | **not checked** |
| Offered answer settles a question | `needs-you.ts:1010`, `:1064` | ran | works for the factory, brings in P1 3 |
| Answer taken back, factory | `feeder.ts`, `waitAgain`, `resumeItem`, `isStillParked`, `recoverRequest` | read | **closed**, except P2 4 |
| Factory recipe texts | `factory-fix/bot.txt:40`, `factory-ticket/bot.txt:37`, `:40` | read against the prompt builder | correct |

**The feeder, by reading:**
- An open question neither ends its item nor starts a run.
- The item goes back to `waiting` before an old run record is read.
- The 10 seconds for taking back are respected.
- An answer changed meanwhile is refused as `item-answered-differently`, so an old `approve` cannot replace a stored `reject`.

**Wrong question:** the request id comes from the item id, and older questions go into the prompt as "approves nothing now". I found no answer that settles another question.

### Not checked

- The Rust tests, a drawn card, a real bot run, a real chat and a real factory cycle.
- The rest of `card.rs`. I read the reply mapping, the warning rows and the evidence label.
- The roster and command-line parts of P1 3 and P2 1 end to end.
- Whether `drawings.md` names the wider letter warning.

## 2. Design and use

**Score: 8 out of 10. Verdict: two small repairs, then good.**
- I found no P0, two P1 and four P2.
- All six findings of round 4 were repaired: four are closed, two partly.
- One P1 is a rest of finding 3, the other a rest of finding 1.

**What I ran and what I read**
- I ran one thing: a Python copy of the two line-breaking functions, in my scratchpad, for P1-1.
- Everything else is read from code, drawings and test expectations. I drew no frame and ran no cargo.
- Test results named below come from `proofs008.md`. I did not repeat them.
- Paths are inside `.skilled/skills/system-skilled-bots/runtime/bots-tui`.

### Findings of round 4

| Finding | State | Where, and how I checked it |
|---|---|---|
| 1. A yes with no command row | **partly closed** | `src/layout/overlay/card.rs:1514-1538`, `src/update/overlay.rs:464`. By reading, the named case is repaired. `a_yes_to_a_command_alone_shows_it` in `tests/card_opens.rs` covers 24, 32, 46 and 80 columns at 8 to 24 rows, also after a resize. Open: P1-2 and P2-3 |
| 2. `↑` jumps back down | **closed** | `card.rs` uses `self.top` and the special case for row 0 is gone. `a_chosen_yes_lets_the_text_go_up` presses `↑` 12 times at 24x8 and 32x8 |
| 3. Blank row between answers | **partly closed** | `src/state/card.rs:469` and `3091`. Yes, No and row 2 now count and draw with the same function. Offered replies still do not, see P1-1 |
| 4. `Ctrl+O Open all` missing | **closed** | `src/components/footer_keys.rs:615`. `a_folded_change_names_the_key_that_opens_it` covers 80x24, 100x30 and 120x36 |
| 5. Typed `yes` on a masked command | **closed** | `src/state/card.rs:2976-2978`. A reason now stands at 32x12, but it is cut, see P2-4 |
| 6. Wait line cut at 32x12 | **closed** | `src/state/card.rs:1308`, `src/layout/overlay/card.rs:1767`, `drawings.md` line 1679. The short line fits 30 cells. It is still cut at 24 columns, see P2-4 |

### P0

None.

### P1

**1. An offered reply with a long address or file name can never be sent in a narrow window.**
- **What a person sees:**
  - At 32 columns the bot offers `Use https://github.com/acme/shop/blob/main/docs/v4.2_release_checklist_for_operators.md`.
  - They press its number. The answer ends in `…` and the footer reads `Enter Send 1`. `Enter` does nothing, however often it is pressed.
- **Why:**
  - `answer_rows` counts a reply with `wrap` (`src/state/card.rs`, the `Answer::Reply` branch). The painter breaks it with `shown::rows` (`src/layout/overlay/card.rs:1680`), which also breaks after a `.`.
  - When the painter needs more rows, the chosen reply counts as not whole. `frame.choice` is then false, `seen` is never set and `press_enter` returns `Nothing`.
- **What I ran:**

| Reply | Columns | Counted | Drawn |
|---|---|---|---|
| the address above | 32, 33, 34 | 4 | 5 |
| `Write to reports/2026.quarterly_results_overview.csv` | 25 to 28 | 3 | 4 |
| the same file name | 40 | 3 | 2, so the hole of finding 3 is back |

- **Limit:** it needs one word wider than the row. My four samples gave no failure from 35 columns up. The result for `Enter` is read, not run.
- **Repair:** in the `Answer::Reply` branch return `shown::rows(text, Role::Prose, width).len()`, and correct the comment above it. Test: this reply at 32x24, press `1`, draw, `Enter` sends.

**2. A yes can still be sent with no row of the command on the screen, when the command has other fields beside it.**
- **What a person sees:**
  - At 80x8, a permission with `{"command": "mail send", "to": "ops@example.com", "text": "Done"}` is read to its end. Then `1`.
  - Over the answers stand only the rows `text`, `to` and `in  …`. The row `mail send` and the rule `Command` are gone. The footer has `Enter Send Yes`, and `Enter` sends.
- **Why:** the check at `src/layout/overlay/card.rs:1521` asks if any row of `parts.action` is in view. `action_rows` puts the other fields in that same list, so a field row counts as the command.
- **How far I got:** worked out from the row counts. Seven rows share an area of three, so rows 5 to 7 show. The command is row 4.
- **Limit:** everything was drawn once before the yes, so the read lock holds. It needs a low window. More or longer fields make it reach taller ones.
- **Why P1:** `drawings.md` line 258 promises the command comes back when no row of it is on the screen. Round 4 rated the same outcome P1.
- **Repair:** keep the number of rows of the command itself in `Parts`. Use it in place of `parts.action.len()` for `hidden`, and in the check for `Mode::Flow` at line 1541. Test: these fields at 80x8, and the frame holds `mail send`.

### P2

**3. After the command came back, an arrow can take it away again and `Enter` still sends.**
- **What a person sees:** at 24x8, `1`, then `↑` to the top. The screen shows `hello wants to…` over the chosen yes. `a_chosen_yes_lets_the_text_go_up` expects this position.
- **Why only P2:** the command stood beside the yes before, and the person moved it. Drawing line 258 only speaks of the moment of choosing.
- **Repair:** decide it in the drawings. Either say this is allowed, or let the first `Enter` bring the command back and the second one send.

**4. Three last lines are still cut where one row is left.** File: `src/state/card.rs`, `short_line`, line 1308. It has a short form for one case only.

| Window | What a person sees | What is lost |
|---|---|---|
| 32x12, masked command, typed `yes` | `Say no and ask hello to name…` | that the secret needs its variable. The test only looks for `Say no and ask hello` |
| 32x12, change not readable and folder unknown | `The folder it runs in is not…` | `known. Say no.` |
| 24 columns, folder not known yet | `No folder yet. Wait o…` | `or say no.` |

- **Repair:** add short forms that fit 22 cells, such as `Say no: hidden secret.`, `No folder. Say no.` and `Wait or say no.`, and add them to drawing 2.6.

**5. A run you stopped is `stopped` in one place and `failed` in another.**
- **What a person sees:** the list has `⊘` and `stopped after 9m`, and Health says `Stopped 4m ago`. The same bot stands under the heading `FAILED  1`.
- **Where:** `src/state/attention.rs`, `run_failed` and `bot_mark`. The comment there says this is on purpose. `drawings.md` sections 1.1 and 6.8 give stopped its own mark and word, and do not say that it counts as failed.
- **Repair:** write the exception into section 6.8, or leave `stopped-by-operator` out of the group. The first is smaller.

**6. The drawn proof for Settings, the first screen and the help is thin.**
- `tests/panes/drawn.rs` compares the first screen and the help at 80 columns only. Health has 80, 60, 46 and 32.
- I found no whole-screen comparison for Settings. Only its footer is tested.
- I found no fault there by reading. This is a gap in proof, not a seen fault.
- **Repair:** add the first screen and the help at 46 and 32, and Settings at 80 and 32.

### Checked repairs

| Repair | How I checked it | Result |
|---|---|---|
| One mark per stopped run | read `bot_mark`, `mark_sign` and `standing_mark` | list, Health and steps view ask the same function. The mark holds; the heading differs, P2-5 |
| Same marks in Health and the list | read both tests in `src/update/attention_tests.rs` | same bots, order and marks, in Unicode and ASCII |
| One set of words for a run | read `run_standing` and `one_run_has_one_set_of_words_on_every_surface` | list, talk, steps and run detail agree for four endings. That test runs at 160x36 only |
| Place of Health and Settings | compared the test drawings with `drawings.md` 5.3, read `sheet_rect` | Health is the same at 80, 60, 46 and 32. Both stand under the tabs. `i Show ids` is left out on Settings, as drawn |
| Wrapping of the app's own lines | read `wrap_words` and its callers | plan and painter agree for the app's own answers. Replies do not, P1-1 |
| First screen | compared with `drawings.md` 6.9 | same at 80 |
| Help | compared with `drawings.md` 6.10 | same at 80. Below 46 columns the keys stand above their words, by reading |
| Footer keys | read `card_place` and `health_place` against 2.6 and 5.4 | the order matches. One key that does nothing, P1-1 |

### What I did not check

- No cargo test, clippy, runtime suite or real bot. No frame was drawn at any size.
- `panels.txt` and `tiers.txt` were recorded again. I did not read their changed rows or style lines.
- I did not review the permissions page, the page of another repository, the menu or the runtime.
- Of 24 to 120 columns, I worked out only the sizes named above.
- `card.rs` is not in `8c73ac10747`, so the diff shows it as one new file. I judged its state now and could not separate the later repairs line by line.
