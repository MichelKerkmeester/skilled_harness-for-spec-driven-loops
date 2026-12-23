---
title: "Review round 7"
description: "The two reviewer verdicts of round 7 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 7"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 7

Two command-line reviewers with other models, Mistral 5 Flash and DeepSeek Flash, read the repairs made after round 6. One read how an answer settles a question and gave 6 of 10. The other read when a one-hour pass answers without a person and gave 4 of 10. They found no P0 and five P1, all in the runtime. All five were repaired after this round, and tests now hold the inputs that the reviewers saw pass. The check before a push now reads an approve with the same function as the bot. A one-hour pass now takes details only when every field name is on a closed list of text and edit names, because a list of known receivers missed misspelt and foreign ones. The fields beside a command are held to the same list, and a command with a web or email address waits. A question that opens with a question word or offers a choice waits, also with a shown action. The guide says so in the same words. These stay as follow-ups: a path with a space does not settle its question, bots made from an older recipe ask in words the runtime does not settle, words after an `approve,` count as a remark, a protected file can be named like a word of the question, a `reject` is stored with the scope `once`, and two last lines of the app are cut.

## 1. Truth and safety

**Score: 6 out of 10.**

Scope: `settlesQuestion` and `SETTLED_BY_OPTION` in runtime/lib/needs-you.ts, the fixed questions in assets/recipes/factory-ticket/bot.txt line 37 and assets/recipes/factory-fix/bot.txt line 40, and how runtime/factory/publisher.ts and diff-guard.ts read the approved paths. Every probe ran the real functions from runtime/ with `node --import tsx`: tests/review-probe-settle.ts (parseDecisionMarker, prepareApprovalItem, grantScopeFor, buildResumedPrompt) and tests/review-probe-publish.ts (checkDiff on a real git repo). Per finding I say whether I ran it or only read it.

### P0

None. No input I ran lets a payment, delete, deploy or command through without a person. Every dangerous question fails safe, and the publisher refuses protected paths the person did not name.

### P1

**1. The publisher still honors answers the runtime now calls "not an approval".**
File: runtime/factory/publisher.ts, `approvedQuestion` (lines 213-221), against runtime/lib/needs-you.ts `isOfferedAnswer` (line 1027).
Exact input: item with question `May I change \`.github/dependabot.yml\`?`, options `['approve','reject']`, asks `answer`, answer text `approve nothing yet, wait`, scope `once`, given by a person.
Observed result: the runtime side was run (review-probe-settle.ts, row edge/approve-nothing) and prints "This is an answer and not an approval. Ask again before an action that needs one." The diff's own test asserts the same. But the publisher gate was only read, not run (it is not exported): its test `/^approve(?:[\s:,.!]|$)/` matches that text because a space follows `approve`, so `approvedQuestion` returns the question. The guard behind it was run (review-probe-publish.ts, scenarios A and J): the protected change at `.github/dependabot.yml` passes. Before this diff both sides accepted that text; the diff tightened only needs-you.ts, so the enforcement point now disagrees with the rule. A person who writes "approve nothing yet, wait" can still get the named protected file published if the bot edits it, and the fix recipe says "After approve, change only the files you named" while the answer starts with `approve`.
Smallest repair: make `approvedQuestion` use the same test as needs-you.ts, for example export `isOfferedAnswer` (or `settlesQuestion`) and require it, or change the regex to `/^approve(?:\s*[\n:,.!]|$)/`.

### P2

**1. Bots created before this diff can never settle their protected-path question.**
Files: assets/recipes/factory-fix/bot.txt line 2 (copy header) and line 40, runtime/factory/setup.ts `writeBot`/`missingBots`, runtime/lib/first-run-setup.ts line 868, runtime/lib/needs-you.ts `SETTLED_BY_OPTION`.
Exact input: an existing factory-fix bot prints the old free-form line `[NEEDS-DECISION] The check is too slow, so I need to change \`.github/dependabot.yml\`.` with `[OPTION] approve` and `[OPTION] reject`; the person answers `approve`.
Observed result: ran (review-probe-settle.ts, rows old-recipe-shape, both old word orders): ANSWER-ONLY every time, for any answer text, because the question matches neither fixed pattern. The resumed prompt says "Ask again before an action that needs one", so a bot that obeys the prompt re-asks forever and ends gave-up. Read: recipe copies are write-once (the header says so, and both setup paths refuse `bot-exists`), so the new sentence never reaches existing bots. Mitigation, ran (review-probe-publish.ts scenario I): the guard still honors the old question's backtick path, so a bot that follows its recipe instead of the prompt still publishes. This repo has no bots/ folder, so no instance exists here.
Smallest repair: add a third `SETTLED_BY_OPTION` pattern for the old free-form shape, or re-fill bot.txt from the recipe when the recipe version changes.

**2. A path with a space does not settle, and the recipe gives no warning.**
Files: runtime/lib/needs-you.ts `FILE_IN_QUESTION` (line 1013), assets/recipes/factory-fix/bot.txt line 40.
Exact input: `[NEEDS-DECISION] May I change \`.github/My Workflow.yml\`?` with options approve/reject, answer `approve`.
Observed result: ran (review-probe-settle.ts, row fix/odd-space): ANSWER-ONLY, so the bot is told to ask again and loops. The guard honors the same spaced path (ran, review-probe-publish.ts scenario D: OK), so the two gates disagree. Fails safe, no unapproved action.
Smallest repair: allow spaces inside the backticks in `FILE_IN_QUESTION` (keep backtick, colon and backslash excluded), or state in the recipe that a path with a space cannot be approved this way.

**3. The guard approves a protected file named like an ordinary word of the sentence.**
File: runtime/factory/diff-guard.ts `namesIn` (line 263).
Exact input: profile `protectedPaths: ['change']`, tree changes the root file `change`, approvedQuestion `May I change \`.github/dependabot.yml\`?`.
Observed result: ran (review-probe-publish.ts scenario E): OK, fileCount 1. The word `change` from the sentence approved the protected file although the person named only `.github/dependabot.yml`. Control with approvedQuestion null (scenario E-control): REFUSED protected-path "change". `namesIn` also collects every word outside backticks (May, I, change, and, Plan, is, ready, and so on). Contrived, because it needs a protected file named exactly one of those words.
Smallest repair: when the question is one of the fixed sentences, take only the backtick spans in `namesIn`, or drop the sentence's own words.

**4. A `reject` stored with scope `once` reads as "settles".**
File: runtime/lib/needs-you.ts `buildResumedPrompt` (line 1084).
Exact input: fixed question `May I change \`.github/dependabot.yml\`?`, options `['approve','reject']`, answer text `reject` stored with scope `once` (the person passed `--scope once`).
Observed result: ran (review-probe-settle.ts, row edge/reject-forced-once): the prompt says "This settles the question above and nothing else" for a refusal. The publisher still refuses (the answer does not start with `approve`, read). With the default scope the answer records `deny` and declines correctly (ran, row edge/reject-default-scope: DECLINED).
Smallest repair: in `buildResumedPrompt` treat `isNoAnswer(item.answer.text)` as declined whatever the stored scope.

### Checked and good

All ran unless marked read.

- Check 1: 14 payment, delete, deploy, command and merge questions, plus near-misses of both fixed shapes, all with an offered `approve`: none settle (review-probe-settle.ts). This includes `[ACTION:pay]`, a URL in backticks, `or` choices, extra words after the fixed sentence, and `May I run \`deploy.sh\`?`.
- Check 2: both fixed questions settle for new bots. `Plan 014 is ready. Do you approve it?` and `Plan specs/014-login is ready. Do you approve it?` settle. `May I change \`...\`?` settles with one path, two paths (both `and` and `,`), three paths (plain and Oxford comma), and file names with unicode, dots and `?`. Colon and backslash never settle, by design per the code comment, and fail safe.
- Answer edges: `approve nothing yet, wait` and `approved` are not offered answers; `approve\nand add a test` and `approve: keep the name` are. `reject` with the default scope records `deny` and gets "The operator declined this action". A grant-written answer (`yes` with a grantId) does not settle and the publisher ignores it (read).
- Check 3, guard side ran (review-probe-publish.ts): a named protected path passes; an unnamed protected path is refused; a `.github/workflows/` path is refused even when named; the ticket plan question approves no paths; two and three named paths are all found; a root `deploy.sh` named in a fixed-shape question is still refused `path-not-allowed`.
- Packet numbers are zero-padded digits (feeder.ts line 1192, read), so the Plan pattern's `[\w/-]+` slot always matches what the factory writes. A dotted number like `1.4` does not settle (ran) but cannot occur.
- Check 4, read judgement plus the parse runs: both recipes quote the exact lines, say to leave out the quotes, and the fix recipe warns "Add no other word to that line, because then approve does not settle it". Clear for the common cases. Gaps: the two-file rendering is not shown (both natural renderings settle, ran), and nothing warns about spaces in a path (finding P2-2).

### Not checked

- `publisher.ts` `approvedQuestion` itself: not exported, so read only. Its behavior on `approve nothing yet, wait` is read from the source line, not run. Everything behind it (`checkDiff`) was run.
- The standing-permission.ts and state-root.ts changes in this diff (bypass and receiver rules): outside the one thing I was asked to review. Read briefly, not probed.
- The answer.ts `storedAt` / `item-answer-changed` and feeder.ts `queueResume` changes: outside scope, not probed.
- Recipe clarity was judged by reading and by running the parser on hand-written lines. No real model was asked to print the lines.
- Chat-surface answers, and the full test suite, which I was instructed not to run. Only the two probe scripts ran.

## 2. The one-hour pass

**Score: 4 out of 10.**

All findings below were run with the real `decideStanding` / `standingReach` / `recordGrantUse` functions using a stored live bypass or standing grant, from scripts in `B/runtime/tests/probe-bypass-safety.ts` and `B/runtime/tests/probe-bypass-extra.ts` (`node --import tsx`, from `runtime/`). Each run used a temporary state root inside `tests/`, removed at the end.

### P0

None.

### P1

### 1. A field name that contains a text word anywhere is trusted as a text field, so a misspelt, foreign or endpoint receiver and its address pass

- **File:** `B/runtime/lib/standing-permission.ts` (`SENT_TEXT_FIELD`, `namesAlwaysAsked`, lines 186-210) and `B/runtime/lib/state-root.ts` (`namesPlace`).
- **Exact inputs and observed results (ran):**
  - `{"message_reciever":"anna@example.com","text":"hi"}` -> `decideStanding` returns grant `manual-ok.bypass`.
  - `{"text_ontvanger":"anna@example.com","text":"Klaar"}` -> grant `manual-ok.bypass`.
  - `{"body_recipiant":"bob","body":"hi"}` -> grant `manual-ok.bypass`.
  - `{"content_destinataire":"anna","content":"hi"}` -> grant `manual-ok.bypass`.
  - `{"message_empfänger":"anna","message":"hi"}` -> grant `manual-ok.bypass`.
  - `{"messageEndpoint":"https://hooks.example.com/a","text":"hi"}` -> grant `manual-ok.bypass`.
  - `{"textEndpoint":"https://hooks.example.com/a","htmlMessage":"hi"}` -> grant `manual-ok.bypass`.
  - With question `Post the update?`, kind `post`, action `{"messageEndpoint":"https://hooks.example.com/a","title":"Weekly update"}` -> grant `manual-ok.bypass`.
- **Cause:** `SENT_TEXT_FIELD.test(fieldWords(name))` matches if any word in the field name is `message`, `text`, `body`, `subject`, `content` or `caption`. `message_reciever`, `text_ontvanger` and `messageEndpoint` are therefore `isKnown`, are not guarded, and their values are skipped by the `namesPlace` check. A misspell of a receiver word or a web address can hide beside a real text field.
- **Guide sentences made false:** "a receiver beside anything else ... always waits for you", "So does a field name the check does not know beside any other field", and "an address, a handle, a channel, a phone number or a web address outside the text itself."
- **Smallest repair:** treat a field as a sent-text field only when its whole name is made of text-field words (e.g. `message`, `messages`, `text`, `body`, `subject`, `content`, `caption`, `title`). Any other word in the name (`reciever`, `ontvanger`, `Endpoint`, `api`, ...) makes the field unknown, so it is guarded and its value is passed to `namesPlace`.

### 2. A receiver field holding a list of bare names (or repeated same-name objects) passes because `names` is a Set of distinct field names

- **File:** `B/runtime/lib/standing-permission.ts` (`leafTexts` lines 155-173, `namesAlwaysAsked` line 210).
- **Exact inputs and observed results (ran):**
  - `{"to":["anna","bob"]}` -> grant `manual-ok.bypass`.
  - `{"recipients":["anna","bob"]}` -> grant `manual-ok.bypass`.
  - `{"channel":["releases","ops"]}` -> grant `manual-ok.bypass` (also with question `Post the update?`, kind `post`).
  - `[{"to":"anna"},{"to":"bob"}]` -> grant `manual-ok.bypass`.
  - `{"to":{"to":["anna","bob"]}}` -> grant `manual-ok.bypass`.
- **Cause:** `isGuarded && names.size > 1` only counts different field names. A single receiver field with a list value, or a list of objects repeating the same field name, gives `names.size === 1`. Bare names have no `@`, `#`, `://`, phone or chat-id, so `namesPlace` returns false. These are lists of receivers, not the accepted single field with one bare word.
- **Guide sentence made false:** "a receiver beside anything else ... always waits for you" and "So does a field name the check does not know beside any other field".
- **Smallest repair:** count guarded field occurrences and their leaf values, not distinct names. Keep the accepted `{"folder":"drafts"}` case as one field with one scalar value; refuse when a guarded/receiver field has more than one value (list length > 1) or appears more than once in the structure.

### 3. A string `command` turns off the details check completely, so receiver fields and addresses beside it pass

- **File:** `B/runtime/lib/standing-permission.ts` (`readShownAction` command branch line 226; `namesAlwaysAsked` lines 198-212 is never called for this shape).
- **Exact inputs and observed results (ran):**
  - `{"command":"mv a b","to":"anna@example.com","text":"hi"}` -> grant `manual-ok.bypass`.
  - `{"command":"mv a b","to":"anna@example.com","body":"hi"}` -> grant `manual-ok.bypass`.
  - `{"command":"mv a b","to":"anna","text":"hi"}` -> grant `manual-ok.bypass`.
  - `{"command":"mv a b","reciever":"anna","text":"hi"}` -> grant `manual-ok.bypass`.
  - `{"command":"echo hi","onvanger":"anna","bericht":"hi"}` -> grant `manual-ok.bypass`.
  - `{"command":"curl -X POST https://hooks.example.com/a -d hi"}` -> grant `manual-ok.bypass`.
  - (`{"command":"mv a b","to":"anna@example.com","message":"hi"}` is refused only because the word `message` in the joined text counts as kind `send`; `text` and `body` do not.)
- **Cause:** for `typeof command === 'string'`, `readShownAction` sets no `isAlwaysAsked`; `bypassBlock` only looks at `bypassReaches` and `questionFit`, which scan text for action-kind words but never check receiver fields or places. One extra `command` key hides `to`, `text`, and an email address or web URL.
- **Guide sentences made false:** "a receiver beside anything else ... always waits for you", "So does a field name the check does not know beside any other field", and "an address ... or a web address outside the text itself."
- **Smallest repair:** in the string-command branch of `readShownAction`, still run `namesAlwaysAsked` on the sibling fields (or on the parsed object without treating the command string as a detail) and OR the result into `isAlwaysAsked`. Consider also refusing when `namesPlace(command)` is true, since a web address in the command string is currently invisible too.

### 4. A question word or a choice is answered by the bypass when an action is shown

- **File:** `B/runtime/lib/standing-permission.ts` (`bypassBlock` line 354 calling `takesYes`) and `B/runtime/lib/question-kind.ts` (`asksOf`, `takesYes`).
- **Exact inputs and observed results (ran):**
  - Stored bypass, question `Which file should I delete, a.txt or b.txt?`, kind `delete`, action `{"path":"a.txt"}` -> grant `manual-ok.bypass`.
  - Question `What time should I delete a.txt?`, kind `delete`, action `{"path":"a.txt"}` -> grant `manual-ok.bypass`.
  - Question `Delete a.txt or b.txt?`, kind `delete`, action `{"path":"a.txt"}` -> grant `manual-ok.bypass`.
  - Question `Which file should I delete?` with action `null` -> `REFUSED:has-options` (only this case waits).
- **Cause:** `asksOf` returns `'approval'` whenever `action !== null`, and `takesYes` returns true for every approval. A bot that prints `[ARGS] {"path":"a.txt"}` with a "which ... or ..." question therefore gets an automatic `approve` answer.
- **Guide sentence made false:** "A question with replies, a question word or a choice still waits for you" (replies do wait: options gave `REFUSED:has-options`).
- **Smallest repair:** make `takesYes` return false when the question word or choice check (`wantsWords(question)`) is true even if an action is shown, or repeat that check in `bypassBlock`.

### P2

### 5. Ordinary file edits can still wait, and the guide says a file edit does not wait

- **File:** `B/runtime/lib/standing-permission.ts` (`EDIT_FIELD` line 189, `namesAlwaysAsked` lines 204-211) and `B/USER-GUIDE.md` line 861.
- **Exact inputs and observed results (ran, with stored bypass, question `Go on with this?`, kind `other`):**
  - `{"file_path":"src/a.ts","old_string":"foo","new_string":"bar"}` -> refused (asks person).
  - `{"path":"src/a.ts","content":"x","encoding":"utf-8"}` -> refused.
  - `{"path":"src/a.ts","content":"x","dry_run":true}` -> refused.
  - `{"path":"src/a.ts","content":"x","line_number":4}` -> refused.
  - `{"path":"docs/@types/a.d.ts","content":"x"}` -> refused (`@` in path read as a place).
  - `{"path":"logs/1700000000.log","content":"x"}` -> refused (10 digits read as a phone number).
  - `{"path":"src/refund.ts","content":"x"}` -> refused (`refund` in the path value is read as kind `pay`).
  - `{"path":"notes.md","content":"Please pay the invoice"}` -> refused (pay word in content).
  - `{"path":"a.ts","content":"x","branch":"feature/1234567890"}` -> refused (10 digits in branch).
- **Observed good:** the named basic shapes pass: `{"path":"notes.md","content":"x"}`, `{"file_path":"src/a.ts","content":"@media and #main"}`, `{"filePath":"a.md","content":"x"}`, `{"path":"notes.md","text":"Klaar"}`, `{"path":"notes.md","content":"x","mode":"append","line":12}`, `{"message":"Tidy","files":["a.md","b.md"],"branch":"tidy"}` all returned grant `manual-ok.bypass`.
- **Why P2:** every refusal above fails safe by asking a person once more; none lets an action through. But the guide sentence "A file edit, such as `path` with `content`, does not wait" is false even for a plain `path` + `content` edit of `src/refund.ts`.
- **Smallest repair:** either narrow the guide (only known edit fields with plain values) or skip the pay/ungated-kind scan on values of known path/content fields and allow common edit field names (`old_string`, `new_string`, `encoding`, `dry_run`, `line_number`, ...) in `EDIT_FIELD`. If the unknown-field rule is intended, the guide should not promise all file edits pass.

### Checked and good

- **Targeted permission (check 3) — ran:** with `standingReach` on a `post`/`send` question, all of these were refused `no-place`: channel `{"channel":"#releases\u200B","text":"hi"}`, `{"channel":"#releases\\","text":"hi"}`, `{"channel":"#releases|C0999","text":"hi"}`, `{"channel":"[#releases]C0999","text":"hi"}`, `{"channel":"#releases","to":"#ops"}`; recipient `{"to":"anna@example.com\u200B","text":"hi"}`, `{"to":"anna@example.com\\","text":"hi"}`, `{"to":"anna@example.com","cc":"bob@example.com"}`, `{"to":"anna@example.com, bob@example.com"}`, `{"to":"anna@example.com bob","text":"hi"}`; domain `{"url":"https://hooks.example.com\\@evil.example/a","text":"hi"}`, `{"url":"https://hooks.example.com\u200B/a","text":"hi"}`, `{"url":"https://hooks.example.com/a","to":"bob@example.com"}`, `{"url":"https://user@hooks.example.com/a","text":"hi"}`, `{"url":"https://hooks.example.com.evil.example/a","text":"hi"}`. A stored targeted `send` grant for `anna@example.com` also returned `REFUSED:no-place` for the zero-width, backslash and second-receiver `cc`/text cases, and granted only the clean `{"to":"anna@example.com","text":"hi"}`.
- **Ordinary file edits listed in check 2 — ran:** all pass (see P2 finding for exact inputs). `{"path":"notes.md","content":"x","mode":"append","line":12}` returned grant `manual-ok.bypass`.
- **Details that should still refuse — ran:** `{"to":"bob@example.com","html":"hi"}`, `{"contact":"bob","html":"hi"}`, `{"contact":"bob","file":"cv.pdf"}`, `{"ontvanger":"anna","bericht":"Klaar"}`, `{"path":"bob@example.com","text":"hi"}`, `{"path":"+31612345678","text":"hi"}`, `{"steps":["#general"]}`, `{"file":"https://hooks.example.com/a","text":"hi"}`, `{"channel":"#releases","message":"hi"}`, `{"message":"hi","to":"anna"}`, `{"reciever":"bob","message":"hi"}`, `{"tо":"bob","text":"hi"}`, `{"sendMessage":"x"}`, `{"deploy":"production"}`, `{"access_token":"x"}`, `{"draft":{"body":"Klaar"},"reply_to":["anna"]}` all refused.
- **Guide checks — ran:** options (`['approve','reject']`) refused `has-options`; masked action refused `masked`; cut action refused `cut`; flagged injection refused `injection-warning`; after 20 recorded uses the 21st decision refused `used-up` (and the 21st `recordGrantUse` returned `grant-used-up`).
- **Guide checks — read only:** `takesYes`/options and command-differs/two-actions logic (existing `standing-permission.vitest.ts` cases) and permission-before-bypass ordering in `decideStanding` match the guide.

### Not checked

- Did not run the full test suite or any vitest test file (only the two standalone probe scripts above).
- Did not run an end-to-end `runBot` / CLI answer flow for the findings; all findings were proven through `decideStanding`, `standingReach` and `recordGrantUse` with real stored grants.
- Did not review the other changes in `r7.diff` (`answer.ts`, `needs-you.ts`, `feeder.ts`, factory recipes/README) beyond noting they are outside this bypass question.
- Did not test command-string bypassReaches gaps beyond the examples shown, non-English `namesPlace` forms, or comma/semicolon-separated URLs in a targeted domain grant.
