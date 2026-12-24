P0: 0 P1: 1 P2: 12

Findings, worst first

1. P1 | mock-120-51-bots-b, mock-120-51b-bots-b-chat, mock-120-51c-bots-b-typing, mock-120-51d-bots-b-switched, mock-120-51e-bots-b-reopen | The sidebar cuts each bot's line after two 22-cell rows, rows 10-11 and 15-16: "Checks prices every / hour · checking the…" and "Fixed the double / discount · all 66…". The cut lands on the words that carry the meaning ("catalog now", "tests pass"), so "all 66…" reads as a fragment. Someone scanning the list cannot tell what a done bot achieved or what a working bot is doing without opening it. Smallest fix: drop the fixed "Checks prices every hour" prefix and show only the live state in the sidebar ("Checking the catalog now", "All 66 tests pass"), or allow a third line before clipping (ui.rs:432-439). This applies to variant b only. Variant a and the 80-column fallback show the full line.

2. P2 | mock-120-21-ask-note (every note and custom-answer editor) | The hint says "Shift+Enter for a new line". The mock's own comment (ui.rs:123-124) says most terminals send Shift+Enter as a plain Return, and a plain Return saves and closes the editor (form.rs:262). A person who follows the hint saves a half-written note. Fix: say "Ctrl+J for a new line" (form.rs:607-608), the key the chat help already names.

3. P2 | mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots | The panel is drawn over the bottom rows (ui.rs:336-337), so it hides the editor and any draft. The comment at main.rs:307-308 says the draft stays in view, and it does not. The panel also hides the "└ Done (11 lines)" row of the Bash block at row 24, which leaves a heading with no body. The draft comes back on Esc, so nothing is lost. Fix: keep the editor rows and put the panel above them, then scroll the transcript up by the panel's height.

4. P2 | mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots | Attention appears twice at once, as "? 1 needs you" in the panel heading and "? release-notes needs you · Option+N" in the footer. Fix: leave the footer hint out while the panel is open.

5. P2 | mock-120-50-bots-a, mock-80-bots | price-watch reads "checking the catalog now" next to an age of "4m", and "4m" does not say what it measures. Fix: show "now" for a working bot, or label the column ("4m ago").

6. P2 | mock-120-22-ask-multi, mock-120-23-ask-multi-checked, mock-80-ask-multi | The hint starts "Space to toggle" and leaves Enter out, yet Enter also toggles (form.rs:365). Someone who expects Enter to move on, as it does on single-choice questions, untoggles their pick instead. Pi's hint names both. Fix: "Enter or Space to toggle".

7. P2 | mock-120-27-ask-folded | A folded question shows an editor and "typing queues a follow-up · answers are kept". Pi folds to "Ctrl+] to expand · Esc to cancel" and shows no editor. On a folded approval (ui.rs:271-274), "answers are kept" is also the wrong word. Fix: keep the editor if it is wanted, but word the hint per kind: "decision is kept" for approvals.

8. P2 | mock-120-35-ask-one-note vs mock-120-25-ask-review | The same idea gets two labels: "Note:" (form.rs:544) and "Note for this answer:" (form.rs:525). Fix: use one label.

9. P2 | mock-120-51d-bots-b-switched, mock-120-53-other-asks-opened | After a switch, option 1 of the other bot's question already has focus. A doubled Enter on the bot list therefore lands on the send line, and only the guard on the second step stands in the way. Approvals start with nothing focused for this reason (form.rs:12-13). Two steps remain, so this is not P0. Fix: start a question with nothing focused when its bot is opened through the list or Option+N.

10. P2 | mock-80-ask-preview | At 24 rows the question sits directly under the tab row (row 9), and the hint sits directly on the footer (row 22). It is legible but cramped next to Pi, which keeps the blank rows and clips the preview instead. Fix: keep the blank row under the tabs and save the row from the "Notes: press n to add notes" line.

11. P2 | mock-80-approve, mock-80-approve-confirm | Option labels are never wrapped (form.rs:456). Option 2 is 72 cells wide, so it fits at 80, but below about 74 columns the window would cut off "until tomorrow 22:26", the limit on a standing permission. The program accepts widths down to 60. Fix: wrap option labels under their number the way descriptions are.

12. P2 | mock-120-51d-bots-b-switched | At 92 columns the hint falls back to the terse form ("Enter select · ↑↓ move"), although the full sentence for a single question fits. The switch point is a fixed 114 columns (form.rs:636), not the hint's real width. Fix: choose the long form whenever it fits.

13. P2 | mock-120-05-rest-thoughts-folded | Both folded thoughts read "Thought for 1s" (chat.rs:57), so the summary tells the two apart by nothing. Fix: show each thought's real duration or its first words.

Pictures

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
mock-120-51-bots-b | NOT APPROVED | sidebar bot lines cut mid-meaning ("hour · checking the…", "discount · all 66…")
mock-120-51b-bots-b-chat | NOT APPROVED | same cut sidebar lines
mock-120-51c-bots-b-typing | NOT APPROVED | same cut sidebar lines
mock-120-51d-bots-b-switched | NOT APPROVED | same cut sidebar lines
mock-120-51e-bots-b-reopen | NOT APPROVED | same cut sidebar lines
mock-120-52-other-asks | APPROVED
mock-120-53-other-asks-opened | APPROVED
mock-120-54-bots-key | APPROVED
mock-80-approve | APPROVED
mock-80-approve-confirm | APPROVED
mock-80-ask | APPROVED
mock-80-ask-multi | APPROVED
mock-80-ask-one | APPROVED
mock-80-ask-preview | APPROVED
mock-80-ask-review | APPROVED
mock-80-bots | APPROVED
mock-80-bots-b | APPROVED
mock-80-command | APPROVED
mock-80-command-tail | APPROVED
mock-80-edit | APPROVED
mock-80-empty | APPROVED
mock-80-failed | APPROVED
mock-80-multiline | APPROVED
mock-80-rest | APPROVED
mock-80-slash | APPROVED
mock-80-work | APPROVED

Variants

One-question confirmation: recommend a (mock-120-31), because a single send line keeps the required second step with the smallest departure from Pi's one-step question, where b (mock-120-32) puts a full review screen and a second menu in front of one answer.
Bots list (already chosen as a): recommend a (mock-120-50), because the full-width panel shows each bot's whole line and keeps the transcript at full width, where the sidebar takes 28 columns and cuts the lines.
Completed thoughts (already chosen as open): recommend open (mock-120-03), because it matches Pi's completed picture, where the folded form (mock-120-05) gives two identical "Thought for 1s" lines with no content.
Running command output (already chosen as folded): recommend folded (mock-120-07), because it matches Pi's running command line (pi-120-05), where the live tail (mock-120-07b) adds five changing rows to the transcript during every run.
