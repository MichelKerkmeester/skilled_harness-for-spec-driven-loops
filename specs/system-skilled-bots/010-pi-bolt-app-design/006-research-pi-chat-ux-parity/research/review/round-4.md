P0: 0 P1: 1 P2: 11

## Findings, worst first

1. P1 (side panel only) | mock-120-51-bots-b, mock-120-51b-bots-b-chat, mock-120-51c-bots-b-typing, mock-120-51d-bots-b-switched, mock-120-51e-bots-b-reopen | Rows 11 and 16 of each dump cut the bot status lines: "hour · checking the…" and "discount · all 66…". The source caps each status at two 22-cell lines and clips the rest (ui.rs:441-448). A person scanning the panel loses the end of the status ("all 66 tests pass", "checking the catalog now") and has to open the bot to learn it. Smallest fix: let the status wrap to as many lines as it needs in the panel (drop the `clip` on the second line), or widen the panel to about 32 columns. This only concerns variant b, which the operator did not choose.

2. P2 | mock-120-31-ask-one-confirm-a, mock-120-34-ask-one-burst, mock-120-35-ask-one-note, mock-120-41-approve-confirm, mock-120-43-approve-deny-typed, mock-120-45-approve-burst, mock-80-approve-confirm | On the short send or decide line, the key `2` returns to the list without picking option 2 (form.rs:335). In the list itself, a digit picks that option at once (form.rs:366-383). I reproduced it: ask-one, Enter, then `2` lands on the list with the arrow still on "1. Best code wins". A person who presses `2` to correct "Best code wins" and then Enter twice sends "Best code wins" again. The confirm line still shows the answer, so this is not a P0. Smallest fix: on the compact confirm line, make a digit go back with that option focused and chosen, or ignore digits there.

3. P2 | mock-80-approve (the deny path at 80 columns; no mock picture shows it) | When the deny editor opens at 80x24, the trimming at form.rs:743-749 drops the "Permission · shop-helper ... Expires in 23h" header. At 80x20 it also drops "Delete the old build folders?". I captured both through a copy of the capture script. The command line survives, so the person still sees what would run, but they lose who asks and when it expires. The editor's own two rules also stack onto the form's bottom rule, which makes a triple rule (form.rs:736-738 plus 585). Smallest fix: when trimming, drop the blank rows and the "Matching folders..." line first, and keep the header and the question. Leave out the editor's lower rule when the form's bottom rule follows directly.

4. P2 | mock-120-42-approve-deny | The hint says "Enter to review" while option 3 is focused, but Enter on option 3 opens a text editor labelled " Your answer:" (form.rs:376-377, 733). In that editor no row is marked as the one being answered, because focus is hidden during edit (form.rs:437). In a permission, "Your answer:" does not say that this text is a denial with instructions. The confirm step does show "No: ..." and "Nothing runs.", so nothing is lost. Smallest fix: on the deny row, make the hint read "Enter to deny and write instructions" and label the editor "Instructions for shop-helper (this denies):".

5. P2 | mock-120-27-ask-folded (text shared with a folded permission) | The folded hint "typing queues a follow-up · answers are kept" (ui.rs:264-267) is also used for a folded permission, which I confirmed with approve then Esc. There, "answers are kept" makes no sense and invites typing "yes" into the editor. Smallest fix: for an approval, say "Ctrl+] to expand · typing queues a message, it does not answer the permission".

6. P2 | mock-120-02-work, mock-120-06-edit, mock-120-07-command, mock-120-07b-command-tail, mock-120-08-command-open, mock-120-09-steer, mock-80-work, mock-80-edit, mock-80-command, mock-80-command-tail | A running step's dot uses the text colour (chat.rs:69, 106-107), which is the same glyph and colour as an assistant reply's bullet. In any still frame, "● Bash ./scripts/test.sh 3" and "● A code now counts once" read as the same kind of row. Only the 500 ms blink tells them apart. Smallest fix: draw the running dot in `muted` or `work`, so it differs from replies even in its bright half.

7. P2 | mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots, mock-120-24-ask-preview, mock-80-ask-preview | Two roles stray from their descriptions in theme.rs. `work` ("the working line: star and verb") also colours the bot list's "Working" heading and its ✻ glyph (ui.rs:357). `dialog` ("frame and title of a permission or a question") also frames the content preview box (form.rs:408-425), so the preview reads as a second dialog. States still read correctly. Smallest fix: use `muted` or `rule_subtle` for the preview border, and `strong` or `muted` for the list's group heading.

8. P2 | mock-80-ask-preview, mock-80-approve | At 80x24 the questionnaire loses all breathing room. In ask-preview, the tab row touches the question (rows 8-9) and the hint touches the footer (rows 22-23). Pi's 80-column capture keeps a blank row above the hint (pi-80-04 rows 20-22). In approve, "shop-helper starts nothing until you answer." touches option 3 (rows 18-19). Everything stays readable. Smallest fix: when trimming at small heights, give up preview rows before the blank above the hint, and keep one blank between the options and the closing sentence.

9. P2 | mock-120-52-other-asks, mock-120-50-bots-a, mock-80-bots | The only advertised ways to reach another bot are Option+N and Option+S (ui.rs:24-31, main.rs:315, 323). On macOS, terminals with default settings turn Option+letter into a character (Option+N is the tilde dead key, Option+S types ß) unless Option is set to act as Meta. If so, the footer's only cue does nothing or types into the draft. I did not verify the operator's terminal. Smallest fix: add "/bots" to the footer cue, for example "? release-notes needs you · Option+N or /bots", as the list hint already does.

10. P2 | mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots | The comment at main.rs:313-314 says the on-demand list "keeps the transcript and the draft in view". The panel is spliced over the editor rows (ui.rs:325-330), so a typed draft is hidden while the list is open. The draft is kept and comes back on close, so nothing is lost. Smallest fix: correct the comment, or leave the editor row visible below the panel.

11. P2 (side panel only) | mock-120-51d-bots-b-switched | In the side panel, the question form starts right against the divider: "│❯ 1. Customers", with no left padding (ui.rs:317-321 joins the chat rows straight after "│"). The focus arrow merges with the divider line. Smallest fix: indent the chat pane one cell after the divider.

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
mock-120-22-ask-multi | APPROVED
mock-120-23-ask-multi-checked | APPROVED
mock-120-24-ask-preview | APPROVED
mock-120-25-ask-review | APPROVED
mock-120-26-ask-sent | APPROVED
mock-120-27-ask-folded | APPROVED
mock-120-30-ask-one | APPROVED
mock-120-31-ask-one-confirm-a | APPROVED
mock-120-32-ask-one-confirm-b | APPROVED
mock-120-33-ask-one-sent | APPROVED
mock-120-34-ask-one-burst | APPROVED
mock-120-35-ask-one-note | APPROVED
mock-120-40-approve | APPROVED
mock-120-40b-approve-two-enters | APPROVED
mock-120-41-approve-confirm | APPROVED
mock-120-42-approve-deny | APPROVED
mock-120-43-approve-deny-typed | APPROVED
mock-120-44-approve-sent | APPROVED
mock-120-45-approve-burst | APPROVED
mock-120-50-bots-a | APPROVED
mock-120-51-bots-b | NOT APPROVED | bot status lines cut with an ellipsis (rows 11, 16); side panel only
mock-120-51b-bots-b-chat | NOT APPROVED | bot status lines cut with an ellipsis (rows 11, 16); side panel only
mock-120-51c-bots-b-typing | NOT APPROVED | bot status lines cut with an ellipsis (rows 11, 16); side panel only
mock-120-51d-bots-b-switched | NOT APPROVED | bot status lines cut with an ellipsis (rows 11, 16); side panel only
mock-120-51e-bots-b-reopen | NOT APPROVED | bot status lines cut with an ellipsis (rows 11, 16); side panel only
mock-120-52-other-asks | APPROVED
mock-120-53-other-asks-opened | APPROVED
mock-120-54-bots-key | APPROVED
mock-80-approve-confirm | APPROVED
mock-80-approve | APPROVED
mock-80-ask-multi | APPROVED
mock-80-ask-one | APPROVED
mock-80-ask-preview | APPROVED
mock-80-ask-review | APPROVED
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

## Variant recommendations

- Bots list: variant a (on demand). It keeps the full width for the conversation at both sizes, as Pi does, and avoids the cut status lines and cramped chat pane of the side panel.
- Thoughts: open (mock-120-03-rest over mock-120-05-rest-thoughts-folded). Pi's reference capture shows full thoughts, and the folded line "Thought for 1s" hides the reasoning the person needs to judge the edit.
- Running command output: folded (mock-120-07-command over mock-120-07b-command-tail). It matches the Pi plugin's default of zero running preview lines and keeps the working line and editor from being pushed around while output streams.
- Single question send line: the short line, variant a (mock-120-31). It shows the one answer and the one deciding key, and still keeps the operator's required second step, while variant b adds a review heading, a bullet and a two-row menu for a single choice.
