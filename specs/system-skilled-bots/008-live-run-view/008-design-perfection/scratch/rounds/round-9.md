---
title: "Review round 9"
description: "The two reviewer verdicts of round 9 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 9"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 9

One extra round beyond the eight of the plan, because the operator asked for one more review before the landing. The same two command-line reviewers read the repairs made after round 8. Mistral 5 Flash gave 9 of 10 and found nothing. DeepSeek Flash gave 5 of 10 and found no P0, two P1 and one P2. Both P1 were repaired after this round, with test inputs that failed first. A command with a name before an IP number waits for a person again, which the repair of round 8 had broken. A list of texts waits too unless its field is for files, because steps can stand under any allowed name. A command written inside one plain text field cannot be told from any other text, so there only the words of the five kinds are read, and the guide says so. The P2 stays as a follow-up: a description with an accent or a curly quote beside a command waits for a person, which is the safe side. The guide now names the refusal `has-options` for a choice question. The full gate that ran beside this round failed for the second time on one restart test of the factory. The cause was a connection to GitHub that was reused after the server had closed it. A forced pause gave the same failure in 4 of 12 runs, and in none of 12 with the repair, which opens a new connection for each request. No reviewer has read the repairs of this round.

## 1. Truth and safety

**Score: 9 out of 10.**

### P0

None. No input I ran lost a person's data or money without an approval.

### P1

None. Every risky input I ran either asked a person or stayed inside what the documents say a bypass covers.

### P2

None. Two observations are on record under "Checked and good". Both fail safe by asking a person, and both sit inside the decision this review was told is accepted.

### Checked and good

Everything below was run, not only read. Scripts: `runtime/tests/r9-review-doc.ts`, `r9-review-paths.ts`, `r9-review-extra.ts`, each run from `runtime/` with `node --import tsx`, each well under one minute. They build a real state root, a real approval and a real stored bypass, then call the real functions.

1. The three doc texts against the code (check 1), each sentence tried with a real input:
   - USER-GUIDE, "A bypass answers a question for you". The five kinds in the question or the command all ask (pay, send, merge, deploy, credentials). Known field names pass (message, text, body, subject, content, caption, title, path, file, folder, mode, line, branch, encoding, old_string, new_string, and cwd, timeout, description beside a command). Unknown names ask, also alone (`{"to":"anna"}`, `{"channel":"#releases","text":"hi"}`, `{"reciever":"bob","message":"hi"}`, `{"user":"bob","text":"hi"}`). An address, handle, channel, phone or web address asks in any field but a text one, old_string, new_string or description (`{"path":"bob@example.com","text":"hi"}`, `{"file":"https://hooks.example.com/a","text":"hi"}`, `{"path":"+31612345678","text":"hi"}`, `{"mode":"#main"}`, `{"path":"@anna"}` all ask, while `old_string:"@Override"` and a URL in `description` now pass, as the text says). A command with a web or email address asks (`curl -X POST https://...`, `echo hi anna@example.com`). A file edit passes unless its text names a kind (`content:"deploy the site"`, `"pay the invoice"`, `"merge the branch"` all ask) or its path reads as a place. Replies, a question word (whose, whom), a choice with or, a plan, a masked action, a cut action, a command that differs from its question, and two actions joined with and or then all ask. A flagged run asks (injection-warning). A permission for the question answers before the bypass (the delete grant id came back, not manual-ok.bypass). A bypass ends after 20 uses (used-up).
   - needs-you-answer.md, the --scope bypass paragraph. `answerItem` with scope bypass on an item showing `{"plan":["rm -r build"]}` returned `{ok:false, reason:"grant-item-unsupported", detail:"plan"}`, left the item open and wrote no grant. A plain command control was granted (manual-ok.bypass, enqueued). The same limits held: letters (odd-letters), length (grant-expiry-required, grant-expiry-over-cap at 2 hours), uses (20), place (addresses above), a choice question and an unknown field name were all refused.
   - changelog v1.2.0.0.md, "Don't Ask Again, With an End". It never answers a payment, send, merge, deploy or secret (all ask). It never picks between choices (has-options). A plan and a detail it does not know wait (plan, and grant-item-unsupported for `{"to":"anna"}`). The standing-grant bullets also hold: one exact command and one named place are still offered and answered, scripts are refused not-listed, pay/merge/deploy/credentials are kind-always-asks, the cap is 24 hours, and 20 uses end a grant.
2. The answer path and the runner (check 2), both run for real. `answerItem` (lib/answer.ts) with --scope bypass on a plan refused with grant-item-unsupported: plan, item open, zero grants written. `runBot` (lib/runner.ts) with a stored bypass and the question "Go on with this?" beside `{"plan":["rm -r build"]}` parked the item with answer null and askedAgain "plan". Control: the same runner answered `{"command":"mv a b"}` with manual-ok.bypass.
3. standingReach (check 3), run. An exact command is offered covers action and its stored grant answered it (a different command: other-action). One place is offered covers place channel:#releases and its stored grant answered it (a different place: no-place). Scripts and ssh commands are refused not-listed, a plan is refused plan, and `answerItem` --scope always still wrote an exact-command grant. The diff does not touch standingReach, and isAlwaysAsked, the only reader of the two changed regexes, is read only by bypassBlock, so the permission path is unchanged.
4. The new question word rule (check 4), run. wantsWords now matches whom and whose ("Whose file should I delete?", "To whom does a.txt go?", "Whom should I ask?" true, old regex false) and nothing else changed ("Whoever took the file?" false both, plain approvals false both). Every consumer fails safe: asksOf stores such a question with no shown action as answer (before it was approval, since grantKinds sees delete), takesYes is false so no chat YES button, and bypassBlock refuses with has-options. With an action shown, asksOf stays approval. No input was found where the change lets something through that should ask, and no harmful change to how questions are stored or answered.
5. The accepted criteria, all run. `{"folder":"drafts"}` passes (manual-ok.bypass). A field name off the list asks a person. A program that hides what it does is not read: commandKinds returns [] for `./clean.sh`, `ssh myhost` and `ssh root@192.168.1.10`, and standingReach refuses them not-listed.
6. The new tests in the diff match the code. I ran the same inputs independently and got the same results: plans ask with reason plan, whose and whom ask with has-options, and the added pass-list inputs (`old_string:"@Override"`, description with #12, `npm install lodash@4.17.21`) all pass.

Observations on record, not findings:

- The COMMAND_PLACE narrowing has one side effect beyond npm version pins. The old regex matched and the new one does not: `ssh root@192.168.1.10`, `scp a.txt bob@192.168.1.1:/tmp`, `git push user@192.168.1.5:repo.git`. The bypass now answers these (observed manual-ok.bypass) where the old code asked a person. This is the accepted "a bare host name is not read" state, and the documents stay literally true: the guide says a command with a web or email address waits, an IP literal is neither, and namesPlace still reads `bob@192.168.1.1` as a place inside a field, where it still asks. No doc or changelog line mentions this delta. That is the one point deducted.
- A plan whose steps name an ungated kind (`{"plan":["deploy the site"]}`) asks with no recorded reason (kind-always-asks passes over silently by design) instead of reason plan. The plan still waits for a person, and no doc sentence promises a reason code.

### Not checked

- The full test suite was not run, per the task. The changed vitest file was read, and its new cases were re-run independently through the real functions.
- The CLI layer (bin/bots.cjs) is not present in this tree, so exit codes and printed refusal lines were not run. Results were read at the answerItem and runBot boundary.
- Chat-surface rendering of takesYes (channel-approval.ts, question-facts.ts) was read, not run end to end.
- Grant endings bot-changed and other-checkout were not run. That code is untouched by the diff.
- Out of scope but noticed: the USER-GUIDE paragraph after the reviewed one (unchanged by this diff, not one of the three named texts) says a choice question is refused grant-item-unsupported: options. The bypass path returns detail has-options (ran). The options detail belongs to --scope always. Pre-existing, not part of this repair.

## 2. The one-hour pass

**Score: 5 out of 10.**

### P0

None.

### P1

### 1. A plan under any allowed field name still gets a yes
- **File:** `B/runtime/lib/standing-permission.ts`, `readShownAction` (lines 236-241) and `bypassBlock` (line 370).
- **Exact input:** with a stored `manual-ok` bypass, `decideStanding({ asked: { question: 'Read the log?', kind: 'other', options: null, action: '{"content":["rm -r build"]}' }, place: at, flagged: false, now: new Date() })`.
- **Observed:** `{ grant: <manual-ok.bypass> }` (YES). The same steps as `{"plan":["rm -r build"]}` give `NO(plan)`, and as `{"command":"rm -r build"}` give `NO(command-differs)`. Also YES for `{"content":["curl -X POST https://hooks.example.com/a -d hi"]}`, `{"text":["rm -r build"]}`, `{"text":"1. curl -X POST https://hooks.example.com/a -d hi\n2. rm -r build"}`, `{"title":"Plan","body":"curl -X POST https://hooks.example.com/a -d hi"}`, `{"files":["rm -r build"]}` and `{"command":"mv a b","description":"1. curl -X POST https://hooks.example.com/a -d hi"}`. Only the literal sole key `plan` with an array of strings is refused; any allowed field name carrying the steps is treated as details and approved.
- **Smallest repair:** in `readShownAction` or `bypassBlock`, treat a details action as `plan` when a text field holds a list/array of strings or a multi-line string (leave file lists such as `files` alone), and refuse non-flat details under text fields.
- **Run:** yes, ran `decideStanding` in `tests/probe-r9-e.ts`.

### 2. COMMAND_PLACE misses addresses whose last label starts with a digit (IPv4 hosts)
- **File:** `B/runtime/lib/standing-permission.ts`, `COMMAND_PLACE` (line 221).
- **Exact input:** `question: 'Sync the folder?'`, `kind: 'other'`, `action: '{"command":"rsync -a . backup@10.0.0.5:/backups/"}'`.
- **Observed:** YES. Also YES for `{"command":"scp notes.txt anna@192.168.1.5:/tmp/"}`, `{"command":"ssh root@192.168.1.5 uptime"}`, `{"command":"git clone git@10.0.0.5:org/repo.git"}` and `{"command":"echo hi anna@example.123"}`. The old regex matched these through `[a-z0-9]` after the dot; the new `[a-z]` does not. Capitals, subdomains and digits in other labels are still refused (`Anna@Example.COM`, `anna@mail.example.com`, `anna@123.example.com`, `anna@example.c0m` all NO), and `npm install lodash@4.17.21` still passes.
- **Smallest repair:** add a dotted-quad branch after `@`, e.g. `/:\/\/|[^\s@]@(?:(?:[a-z0-9-]+\.)+[a-z]|\d{1,3}(?:\.\d{1,3}){3}(?![.\d]))/i`, which still lets three-part `lodash@4.17.21` pass.
- **Run:** yes, ran `decideStanding` in `tests/probe-r9-e.ts`.

### P2

### 3. Descriptions (and cwd) with non-ASCII letters are refused as odd command letters
- **File:** `B/runtime/lib/standing-permission.ts`, `bypassBlock` line 367 (`hasOddCommandLetters(runs)`), where `runs` includes `description` via line 235.
- **Exact input:** `{"command":"mv a b","description":"Rename the café draft"}`, question "Rename the draft?", kind "other".
- **Observed:** `NO(odd-letters)`. Also NO(odd-letters) for descriptions with curly quotes (`Rename the ‘draft’ folder`), an em dash or an emoji, and for `{"command":"mv a b","cwd":"café"}`. Plain ASCII `description: "Rename the draft of #12"` passes, and `old_string`/`new_string` with `café` or `‘x’` pass. This fails safe by asking a person, but contradicts the repair's own rule that a description may hold any sign.
- **Smallest repair:** apply `hasOddCommandLetters` only to the command text (and plan steps), not to `description` (or cwd), while still passing the full `runs` text to `bypassReaches` for the kind scan.
- **Run:** yes, ran `decideStanding` in `tests/probe-r9-e.ts`.

### Checked and good

- Plan: exact `{"plan":[...]}` is refused `plan` for curl, email, rm and rename steps; nested `{"outer":{"plan":[...]}}`, `{"plan":[...],"title":"x"}`, `{"plan":"rm -r build"}`, `{"steps":[...]}`, `{"todos":[...]}`, `{"task_list":[...]}`, `{"Plan":[...]}`, top-level `[{"plan":...}]` and `{"plan":[]}` all ask. (Ran.)
- `wantsWords`: "Whose file should I delete?", "To whom does a.txt go?", "Who will get the note?", "Who's paying?" all ask `has-options`; "Delete a.txt?" still passes. (Ran.)
- Free text send words: `old_string`, `new_string` and `description` with send, email, mail, message, reply, forward, respond, notify, broadcast, invite, comment, wire, pay, merge, deploy or password all ask. Unlisted synonyms (text, SMS, WhatsApp, DM) are not treated as send, the same word-list limit as in questions and plain text fields; I did not raise that here. (Ran.)
- Ordinary edits and commands still pass: `old_string:"@Override"` + `new_string:"# Heading"`, `old_string:"@media and #main"`, `npm install lodash@4.17.21`, `npm install @types/node@22.10.1`, `{"command":"mv a b","cwd":"src","timeout":120000,"description":"Rename the draft of #12"}`, `{"folder":"drafts"}`, and a file edit with email addresses in old/new string. (Ran.)
- `{"command":"mv a b","description":"Rename @draft"}` and other ASCII signs in description pass; a command with a web address (`https://`) or ordinary email address is refused. (Ran.)

### Not checked

- Did not run the vitest suite or any CLI/end-to-end flow; all results are from `decideStanding` with a stored bypass in an isolated temp state root via small scripts (`tests/probe-r9-*.ts`).
- Did not review the standing-grant path, card rendering or approval binding for ungated kinds.
- Did not audit the action-word lists for other missing synonyms beyond the send verbs noted above.
