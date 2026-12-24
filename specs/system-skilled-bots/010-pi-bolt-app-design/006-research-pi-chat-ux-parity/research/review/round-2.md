P0: 1 P1: 1 P2: 6

## Findings

**P0 · mock-120-40, mock-120-41, mock-80-approve, mock-80-approve-confirm (and the single-question and last-question screens listed below).** A digit followed straight away by Enter completes an approval or an answer as if it were one press. The 350 ms guard against a second Enter only starts when the step was reached with Enter: `examples/pi_chat/form.rs:229` sets `self.guard = (k.code == K::Enter).then(Instant::now)`. Lines 337-354 let a digit select and advance at once, so the guard stays `None`, and lines 312-316 then send on the very next Enter. I ran it through my own copy of the capture helpers on a private socket. On `approve --still`, one `send-keys 1 Enter` burst ended at `└ Allowed once` and `Decision recorded in the preview`. The confirm line ("rm -r dist/2025-* runs once in storefront") never appeared long enough to read. The same burst as `Down Enter Enter` was held at "Enter to confirm decision", as it should be. On `ask-one --still`, `1 Enter` sent "Best code wins". The 40 hint itself invites the digit path ("1-3 or ↑/↓ to choose"). Someone with Pi habits, where a digit picks an option, who types "1⏎" approves `rm -r` without the second deliberate step the operator fixed. That breaks design-direction lines 696 and 903 (rapid double presses). By reading, the same branch also sends a multi-question form when a digit answers the last open question and Enter follows (form.rs:337-354, then 305-316). **Smallest fix:** arm the guard on every advance, not only on Enter: `self.guard = Some(Instant::now())` in `advance`. For approvals, also require the confirm line to have been on screen for the guard period before Enter counts.

**P1 · mock-120-22-ask-multi, mock-120-23-ask-multi-checked, row 35.** The multiple-choice hint is cut to "… Esc for later ·…", so "Ctrl+] to collapse" is lost on the one question type where the hint is longest. The cause is a wrong width threshold, not a Pi rule: `form.rs:576` picks the long multi hint at `w >= 114`, but that string is 132 cells and is clipped at `w - 1`, so it can never fit at 120. A short form that fits already exists at form.rs:579. Pi cuts its own line too (pi-120-25), but the mock's other 120 hints fit, so this one reads as broken, not as chosen. **Smallest fix:** change the threshold at form.rs:576 to `w >= 134`, so 120 columns get the short multi hint.

**P2 · mock-120-30-ask-one, mock-120-51d-bots-b-switched, mock-120-53-other-asks-opened, mock-80-ask-review.** Hint wording is inconsistent. At 120, single-question cards use the clipped form "Enter select · ↑↓ move · n note · Esc later · Ctrl+] fold" (form.rs:584-585). Pi's single-question hint and the mock's own three-question hint use full sentences ("Enter to select · ↑/↓ to navigate · …"). At 80 it is the other way round: the review screen keeps the long sentence (form.rs:645-648) while every other 80 hint is abbreviated. **Fix:** at 114 columns or more, use the full Pi wording for single questions. Below that, abbreviate the review hint the same way as the others.

**P2 · mock-120-51-bots-b, 51b, 51c, 51d, 51e, sidebar rows 5, 9, 13.** Each bot's summary is clipped to 22 cells ("Asks who should see…", "Fixed the double…"). The Needs-you row cannot say what is needed. Nobody would misread the state, but the variant gives up most of its value over the footer alert. **Fix:** wrap the summary onto a second line inside the 27-cell column (ui.rs:429), up to two lines, before falling back to an ellipsis.

**P2 · mock-120-51d-bots-b-switched, mock-120-53-other-asks-opened.** The status says "Waiting for your answer… (↓ 36 tokens · 2s)", but the bot list said release-notes asked 2m ago. The release-notes footer also repeats shop-helper's `↑74k ↓214 9.2%/200k`. Both come from shared fixture values (chat.rs:405-406, ui.rs:229). **Fix:** give the `release` scene its own start time and footer stats in the fixture.

**P2 · mock-80-ask-preview.** At 80 columns the "Notes: press n to add notes" line is dropped (form.rs:452-458 draw it only at 100 or more). The hint row also sits directly on the footer, while mock-80-ask and mock-80-ask-multi keep a blank row there (form.rs:678-680 add it only when it fits). **Fix:** at 80, show the notes line under the stacked preview, and take the row it needs from the blank row above the preview.

**P2 · mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots.** The switcher is a panel of about 14 rows that covers the editor (ui.rs:329-335). Design-direction line 412 asks for a full-height switcher. The key change from Ctrl+B to Option+S is explained in a comment at main.rs:350-351. The panel shape is not explained anywhere. It is drawn cleanly and the draft is kept. **Fix:** either note the deviation next to the key comment or make the panel full height.

**P2 · mock-120-31-ask-one-confirm-a.** On the confirm line, `n` still opens an overall note (form.rs:291-297), but the line says only "Enter to send answer · Esc to change". mock-120-32 does name "n to add a note". **Fix:** append "· n to add a note" to the compact confirm line (form.rs:599-611).

## Pictures

mock-120-01-empty | APPROVED
mock-120-02-work | APPROVED
mock-120-03-rest | APPROVED
mock-120-04-rest-open | APPROVED
mock-120-05-rest-thoughts-folded | APPROVED
mock-120-06-edit | APPROVED
mock-120-07-command | APPROVED
mock-120-07b-command-tail | APPROVED
mock-120-08-command-open | APPROVED
mock-120-09-steer | APPROVED
mock-120-10-failed | APPROVED
mock-120-11-slash | APPROVED
mock-120-12-slash-filter | APPROVED
mock-120-13-failed-open | APPROVED
mock-120-14-multiline | APPROVED
mock-120-15-multiline-typed | APPROVED
mock-120-20-ask-single | APPROVED
mock-120-21-ask-note | APPROVED
mock-120-22-ask-multi | NOT APPROVED | P1: hint cut at row 35, collapse key lost
mock-120-23-ask-multi-checked | NOT APPROVED | P1: hint cut at row 35, collapse key lost
mock-120-24-ask-preview | NOT APPROVED | P0: a digit on the last question followed by Enter sends the whole form unguarded
mock-120-25-ask-review | NOT APPROVED | P0: Enter here sends without the guard when the review was reached by a digit
mock-120-26-ask-sent | APPROVED
mock-120-27-ask-folded | APPROVED
mock-120-30-ask-one | NOT APPROVED | P0: "1" then Enter sends the answer in one burst (reproduced)
mock-120-31-ask-one-confirm-a | NOT APPROVED | P0: confirm accepts an unguarded Enter after a digit selection
mock-120-32-ask-one-confirm-b | NOT APPROVED | P0: same unguarded Enter on the review variant
mock-120-33-ask-one-sent | APPROVED
mock-120-40-approve | NOT APPROVED | P0: "1" then Enter approves rm -r in one burst (reproduced)
mock-120-40b-approve-two-enters | NOT APPROVED | P0: same screen as 40; Enter is held back but digits are not
mock-120-41-approve-confirm | NOT APPROVED | P0: confirm accepts an unguarded Enter after a digit selection
mock-120-42-approve-deny | NOT APPROVED | P0: from this screen "1" then Enter still approves in one burst
mock-120-43-approve-deny-typed | APPROVED
mock-120-44-approve-sent | APPROVED
mock-120-50-bots-a | APPROVED
mock-120-51-bots-b | APPROVED
mock-120-51b-bots-b-chat | APPROVED
mock-120-51c-bots-b-typing | APPROVED
mock-120-51d-bots-b-switched | NOT APPROVED | P0: the focused single question sends on "1" then Enter
mock-120-51e-bots-b-reopen | APPROVED
mock-120-52-other-asks | APPROVED
mock-120-53-other-asks-opened | NOT APPROVED | P0: the focused single question sends on "1" then Enter
mock-120-54-bots-key | APPROVED
mock-80-approve-confirm | NOT APPROVED | P0: confirm accepts an unguarded Enter after a digit selection
mock-80-approve | NOT APPROVED | P0: "1" then Enter approves in one burst
mock-80-ask-multi | APPROVED
mock-80-ask-one | NOT APPROVED | P0: "1" then Enter sends the answer in one burst
mock-80-ask-preview | NOT APPROVED | P0: a digit on the last question followed by Enter sends the whole form unguarded
mock-80-ask-review | NOT APPROVED | P0: Enter here sends without the guard when the review was reached by a digit
mock-80-ask | APPROVED
mock-80-bots-b | APPROVED
mock-80-bots | APPROVED
mock-80-command-tail | APPROVED
mock-80-command | APPROVED
mock-80-edit | APPROVED
mock-80-empty | APPROVED
mock-80-failed | APPROVED
mock-80-multiline | APPROVED
mock-80-rest | APPROVED
mock-80-slash | APPROVED
mock-80-work | APPROVED

## Variants

- **Other bots (50 switcher vs 51 sidebar):** I recommend variant a, because it keeps the full Pi-width transcript. The sidebar narrows the conversation to 92 columns, clips every summary, and at 80 columns falls back to the same switcher anyway (mock-80-bots-b equals mock-80-bots).
- **Completed thoughts (03 expanded vs 05 folded):** I recommend variant a, because it matches the completed Pi capture the operator supplied, and Ctrl+T still folds on demand.
- **Running command (07 header only vs 07b live tail):** I recommend variant a, because the installed Pi plugin shows no running preview by default (design-direction correction 1). The tail is drawn cleanly but adds rows Pi does not.
- **One-question confirm (31 compact vs 32 review):** I recommend variant a, because it keeps the two-step rule with the smallest departure from Pi's one-question flow. This holds only once the P0 guard is fixed, which neither variant has.
