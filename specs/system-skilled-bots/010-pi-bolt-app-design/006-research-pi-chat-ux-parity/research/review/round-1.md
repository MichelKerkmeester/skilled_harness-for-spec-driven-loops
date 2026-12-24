P0: 0 P1: 1 P2: 10

## Findings, worst first

1. **P1 | mock-120-51-bots-b | Two focus marks; the sidebar disappears after one use.** The sidebar shows a selected row (`❯ ? release-notes` on a blue band, rows 3-4). The editor at row 37 also shows a live block cursor. The keys go to the sidebar: main.rs:300-311 drops typed characters and turns Enter into a bot switch. Someone who starts typing sees nothing happen, and their Enter moves them to release-notes. The variant also does not match its description. design-direction.md F.1 describes "a reversible sidebar that remains visible on wide screens". Here the sidebar exists only while the picker is open (`side = self.b && self.picker.is_some()`, ui.rs:255) and is gone after Enter or Esc. The operator would judge a sidebar that does not behave the way the variant says. Smallest fix: hide or dim the editor cursor while the sidebar has focus. Then either keep the sidebar drawn while it is closed (unfocused, no band) or rename the variant "switcher as sidebar".

2. **P2 | mock-120-02-work, mock-80-work | The two clocks disagree.** The running call shows `2s` (row 7) and the status line shows `3s` for the same call. Cause: chat.rs:120 vs chat.rs:381. Fix: use one start time.

3. **P2 | mock-120-44-approve-sent | Fixed receipt text.** The conversation has one prompt but reads `Turn took 9s (Total time 26s · 2 turns)`. The string is hard-coded at chat.rs:335. `Permission Yes` also repeats the header word. Fix: count real turns, and write the outcome as `└ Allowed once`.

4. **P2 | mock-120-27-ask-folded | The folded question leaves a live editor.** Pi's folded state (pi-80-05-ask-collapsed) shows only `Ctrl+] to expand · Esc to cancel`, with no editor. Here an answer typed into the editor becomes a queued follow-up (main.rs:237-241) and the question stays open. The `Queued follow-up` line does show what happened, so the risk is low. Fix: either drop the editor while a question is folded, or confirm that this is deliberate and add "type to send a follow-up" to the hint.

5. **P2 | mock-120-22-ask-multi, mock-120-23-ask-multi-checked | The hint changes vocabulary and leaves out Esc.** The other question tabs use long Pi-style hints. This tab drops to `↑↓ move · Space toggle ...` and leaves out `Esc for later`, which still works (form.rs:557). Fix: use the long form with Space and Esc at 120 columns.

6. **P2 | mock-120-50-bots-a, mock-120-54-bots-key, mock-80-bots | The switcher departs from the agreed direction.** design-direction.md:412 says `Ctrl+B` and a full-height switcher. The mock uses `Alt+S` and a bottom panel. The reason is recorded only in a code comment (main.rs:278-279). Fix: put the deviation in front of the operator, or follow the direction.

7. **P2 | mock-120-53-other-asks-opened | The switch to another bot is nearly silent.** After Alt+N the whole transcript changes. The only cue is the grey footer name `release-notes`. Fix: add a one-line notice such as `Switched to release-notes · Alt+S to go back`.

8. **P2 | mock-120-13-failed-open | No diagnostic in the expanded failure.** It shows `exit 1` and `file not found`, but no output line. design-direction.md:519 says errors should show their useful diagnostic right away. Fix: add the first stderr line under the failed call.

9. **P2 | mock-80-ask, mock-80-ask-preview, mock-80-ask-review | Tight vertical rhythm at 80x24.** There is no blank row between the tab row and the prompt, and the hint row sits directly on the footer. Pi (pi-80-03-ask) keeps those blank rows and scrolls instead. It is readable but cramped. Fix: keep one blank row under the tab row when the content fits with it.

10. **P2 | mock-120-09-steer | The key label does not follow the platform.** The mock says `Alt+Up to edit queued follow-up`, while Pi says `Option+Up` on macOS. Fix: name the key the way the platform does.

11. **P2 | mock-120-32-ask-one-confirm-b | Plural wording for one answer.** `Review your answers` and `Submit answers` appear for a single question. Fix: use the singular when there is one question.

Checked and found sound (not findings):
- With nothing focused, a stray Enter on the approval does nothing (40b).
- Up lands on Deny first (42).
- A held Enter cannot confirm, because the guard at form.rs:205-210 and 292-299 refreshes on every repeat.
- switch() disarms an armed approval (main.rs:263-273).
- No secret appears in any capture.

## Every picture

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
mock-120-40-approve | APPROVED
mock-120-40b-approve-two-enters | APPROVED
mock-120-41-approve-confirm | APPROVED
mock-120-42-approve-deny | APPROVED
mock-120-43-approve-deny-typed | APPROVED
mock-120-44-approve-sent | APPROVED
mock-120-50-bots-a | APPROVED
mock-120-51-bots-b | NOT APPROVED | the sidebar and the editor both look focused while the keys go to the sidebar, and the sidebar vanishes after use, so it does not show the variant as described
mock-120-52-other-asks | APPROVED
mock-120-53-other-asks-opened | APPROVED
mock-120-54-bots-key | APPROVED
mock-80-approve-confirm | APPROVED
mock-80-approve | APPROVED
mock-80-ask-one | APPROVED
mock-80-ask-preview | APPROVED
mock-80-ask-review | APPROVED
mock-80-ask | APPROVED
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

## Variant choices

- **Completed thoughts (mock-120-03-rest a / mock-120-05-rest-thoughts-folded b):** recommend a. It matches the expanded Pi reference the operator supplied (pi-120-03-done) cell for cell, and Ctrl+T still folds.
- **Running command output (mock-120-07-command a / mock-120-07b-command-tail b):** recommend a. The plugin's running preview defaults to zero lines (design-direction.md:21-25), and a growing tail adds the constant transcript motion the direction warns against.
- **One-question confirmation (mock-120-31-ask-one-confirm-a / mock-120-32-ask-one-confirm-b):** recommend a. It keeps the two steps with a single short line, the smallest departure from Pi's one-step question.
- **Other bots (mock-120-50-bots-a / mock-120-51-bots-b):** recommend a. It keeps the full-width Pi page and has one unambiguous focus. As drawn, b is not yet a fair version of the persistent sidebar.
