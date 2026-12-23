---
title: "Review round 4"
description: "The two reviewer verdicts of round 4 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 4"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 4

Two strict reviewers read the state after the repairs of round 3. One heavy fault each was left and no P0. Both and the small faults were repaired after this round, each with a test. The lead ended the rounds here, because no heavy fault was left.

## 1. Truth and safety

**Score: 8/10. One P1, no P0. "good" needs that one repair.**

I read the runtime diff and the app's data path. I ran two small scratch scripts against the real library functions. No test suite, `cargo` command or typecheck was run, and I changed no file in the worktree.

**P1: "don't ask again" for one place also covers a message to a second place**
- **Where:** `runtime/lib/standing-permission.ts` line 220 `RECEIVER_FIELD`, lines 228-234 `shownPlace` and lines 186-196 `namesAlwaysAsked`.
- **What goes wrong:** the check knows only a fixed list of receiver names (`to`, `cc`, `channel`, `room` and so on). Any other field name passes without a check.
- **Ran, permission:** `Post the update to #releases?` with `{"channel":"#releases","destination":"C0999","text":"hi"}` gives `offer: true`, place `#releases`, 24 hours. `target`, `user`, `workspace`, `conversation` and `group` do the same. `channel_id` is refused correctly.
- **When it hurts:** `isCovered` (line 347) compares only the place. A permission given on a clean `#releases` card then answers a later question that also names `destination: C0999`. Nobody sees that card, up to 20 times. I read this last step in the code and did not run it. Drawings line 3367 says the details name "that place too and no other".
- **Ran, one-hour pass:** `Continue with the update?` with `{"user":"bob","text":"hi"}`, `{"destination":"C1",…}` or `{"phone":"+316…",…}` passes every bypass check. It stops only at `definition-unapproved`, because my scratch bot has no approval. The same call with `to` is refused as `ungated`. USER-GUIDE line 831 promises that a text beside a receiver always waits.
- **Repair, permission:** use a closed list in `shownPlace`, because a list of bad names always misses one. Before the `receivers` line add:
  ```ts
  const TEXT_FIELD = /^(?:messages?|text|body|subject|content|caption|title|file|path|document|attachment)$/i;
  if (Object.keys(fields).some((name) => !isReceiverField(name) && !TEXT_FIELD.test(fieldWords(name).trim()))) return null;
  ```
  The match must cover the whole name, or `message_destination` slips through. An unknown field then gives `no-place`, so the bot asks.
- **Repair, pass:** add these words to `RECEIVER_FIELD`: `destinations?|targets?|users?|usernames?|members?|people|person|groups?|teams?|workspaces?|servers?|conversations?|threads?|phones?|numbers?|handles?|audience|dm`.
- **Tests:**
  - Beside line 210 of `standing-permission.vitest.ts`, two `no-place` rows: `{"channel":"#releases","destination":"C0999"}` and `{"channel":"#releases","message_destination":"C0999"}`.
  - In the bypass test, `{"user":"bob","text":"hi"}` gives `null`.

**Check of the round 3 repairs (by reading)**
- **Half a surrogate pair:** closed in `clipAction`, `canonicalJsonValue`, `scanAnswer`, `changedKeyValues` and `payloadText`.
- **Inbox:** each row is parsed alone and the lost ones are counted. Both read paths use `parse_with_note`.
- **Label over the Yes:** the rule reads `Change` once the command has gone up. Choosing a yes by key, arrow, click or `Enter` brings the command back.
- **Missing folder:** the yes stays shut, the words are right and the line also stands in low windows.
- **Stop question, pass and footer:** an early `Enter` does nothing. A second footer press on the same row within the double-click time is ignored.
- **Old yes:** the approval is bound to its arguments and used once. The answering permission is checked again before the run starts.
- **No with a reason:** it is sent as `deny` and `isDeclined` reads the scope, so it never counts as a yes.
- **Chat:** YES is offered only when one message holds everything. The change is measured again when the yes comes back.

**For the merge (not a fault in the design)**

I merged each file that changed on both sides into scratch, against `main` as it is now. These stop on a conflict:
- **Runtime, import lines only:** `runner.ts` (1), `request-drain.ts` (2), `delivery.ts` (1), `dispatch.ts` (1) and `run-history.ts` (2).
- **Not looked into:** `ARCHITECTURE.md`, `USER-GUIDE.md` and `tests/delegate.vitest.ts`, one each.

Keep both sides of every import: `HANDED_OFF`, `HANDED_OFF_REPLY`, `vendorFacts` and `VendorFacts` from main, plus all new names of the branch. If the branch side alone is taken, main's hand-off code loses its imports. Run the typecheck after the merge.

**P2**
1. **`lib/approval-text.ts` line 308 and `bots-tui/src/state/overlay.rs` `card_ask`:** the warning about lookalike letters reads only the command. I ran a mail to `bоb@example.com` with a Cyrillic `о`. Telegram offers YES without a warning, and the app sets `odd_letters` to false for details. The drawing asks for it only on a command. Repair: check the values of receiver fields too and add that to drawings line 364.
2. **`.skilled/bin/bots.cjs` line 1672:** `grants list --json` still prints with plain `JSON.stringify`, and the app parses that list as one document. An old stored question with half a surrogate pair would hide all permissions. Repair: `payloadText({ version: 1, grants })`.
3. **`bots-tui/src/layout/overlay/card.rs`, `Painter::evidence`:** when the text starts exactly at the rule of the change (`start == parts.action.len()`), `Command` stands directly above `Change` with nothing between. Repair: use `>=` in the label match and leave that first row out of the window.

**Open:** the three guide lines and the three drawing additions that the repairers listed are not their files. I did not check whether anyone has made them.

## 2. Design and use

**Score: 9 out of 10. Verdict: one small repair, then good.** I found no P0, one P1 that only shows in windows of 8 to 12 rows, and five P2.


### P1

**1. A yes can be sent with no row of the command on the screen, on a card without a change.**
- **What a person sees:** a low window, a permission whose run changed nothing, read to the end, then `1` or `2`.
  - At 24x10 with `2`, the only evidence row left is `in  its own copy`. Under it stands `❯ 2  Yes, and don't ask again for this exact command`, with `Enter Yes for 24 h`.
  - At 24x8 with `1`, after one `↑`, only `build folders?`, the Command rule and `↓ 2 more lines` stand over `Enter Yes`.
- **Where it happens without scrolling first:** 46x8 with `2`. With a warning row such as `This is a delete…`: 24x8 with `1`, 24x12 and 32x10 with `2`, 32x8 and 46x8 with both.
- **Where it also happens after `↑`:** 24x10, 32x8 and 80x8. In each case `Enter` does send.
- **Limit:** everything was drawn once before the yes, so the read lock holds. No fault at 32x12, 32x14, 46x10, 46x12, 60x10, 80x10 or 80x12.
- **Why P1:** `drawings.md` line 258 now says that such a yes brings the command back. Last round's repair does that only when a change stands beside the command.
- **File:** `src/layout/overlay/card.rs`, `Painter::paint`, the `plan.area` branch, lines 1528 to 1541.
- **Repair:**
  1. Line 1541: `command_at = (parts.action_label.is_some() && hidden).then_some(command);`
  2. Lines 1528 to 1537: in the arm for `0`, give `command` in both cases in place of `usize::MAX`. `show_command` in `src/update/overlay.rs` then does the rest.
  3. Test: the permission with a `clash` and an empty change at 24x12, 32x10 and 46x8. Read to the end, press `2`, and the frame holds `rm -r dist`.
- I did not build or run this repair.

### P2

**2. `↑` jumps back down while an answer is chosen.** At 24x8 and 32x8, `↑` on a chosen yes goes to row 2, then row 1, then back to the end. The row `hello wants to delete` can never be reached.
- **File:** same arm, line 1528. Row 0 is read as "not scrolled".
- **Repair:** remove the arm and use `self.top`. Let `reveal_card` in `src/update/overlay.rs` set `top` to `command_at` after a resize with a chosen yes. This replaces step 2 of fault 1.

**3. A blank row stands between answers 1 and 2.** On a masked command at 32x24, row 1 reads `Yes is not possible: part / of the command is hidden`, then a hole, then row 2. Drawing 2.8 at 32 columns has none. It was the only hole in 15 labels at 5 widths.
- **File:** `src/state/card.rs`, `answer_rows`, lines 3103 and 3104. It counts with `wrap`, while the painter breaks with `wrap_words`.
- **Repair:** move `wrap_words` (`card.rs` line 610) to a shared place and count with `label.rows_by(width, marks, wrap_words)`. Correct the comment at line 1717.

**4. `Ctrl+O Open all` is missing on a command with a folded change.** At 80x24, 100x30 and 120x36 the footer reads `Enter Read on    3 No    Esc Later`. Drawing 2.6 has `Ctrl+O Open all` there. The key works and the hint appears after the first `Enter`, so I hold it at P2.
- **File:** `src/components/footer_keys.rs`, `card_place`, line 615.
- **Repair:** `open_all` in place of `open_all.filter(|_| scrolls)`. The fit rule drops it where it has no room.

**5. A typed `yes` on a masked command gives no reason at 32x12.** The footer has no `Enter`, the row above it is blank and nothing says why.
- **File:** `src/state/card.rs`, `with_last_line`, line 2975.
- **Repair:** add `|| matches!(self.habit(), Habit::Yes(None) | Habit::Standing(None)) && self.words_open()` to `blocked`.

**6. The wait line is cut at 32x12.** It reads `Wait for the folder it runs i…`, so `or say no` is lost.
- **File:** same function, where `plan.line = 1`.
- **Repair:** for `Lock::NoPlace` use the short form `No folder yet. Wait or say no.`, which fits 30 cells, and add it to drawing 2.6.

### Repairs of round 3

| Repair | How I checked it | Result |
|---|---|---|
| Rule over the yes with a change | drawn at 80x24, 46x24, 32x24, 32x12 | holds |
| First `Read on` goes to a file name | drawn at 32x12 | holds |
| Two quick keys on the stop question | run on the page: nothing sent, stops after a frame | holds on the page. Steps view by reading only |
| Menu pass at 32x12 | drawn | question and `for 1 h` stand whole over `Enter Yes` |
| Two blanks in the menu | drawn at four sizes | holds |
| Missing folder, words | drawn at four sizes | holds, except fault 6 |
| Inbox parsed row by row, footer double click | by reading | correct |
| Three new drawing texts (2.6 and 1.7) | searched | they stand in `drawings.md` |

**Thinking and steps:** I drew working, between tools, long thought, subagent, scrolled back, finished and asking, mostly at 120, 80, 46 and 32 columns. I found no fault against drawings 4.2 to 4.8.

**Not run:** cargo tests, clippy, the runtime suite and a real bot. I did not review the runtime repairs or the permissions page this round.
