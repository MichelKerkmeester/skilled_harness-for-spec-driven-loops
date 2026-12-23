---
title: "Review round 8"
description: "The two reviewer verdicts of round 8 on the built design, with every fault and its repair."
trigger_phrases:
  - "live run view review round 8"
importance_tier: "normal"
contextType: "implementation"
---
# Review round 8

The last round the plan allows. Two command-line reviewers with other models read the repairs made after round 7. Mistral 5 Flash read how an approve reaches the publisher, gave 9 of 10 and found nothing. DeepSeek Flash read the one-hour pass, gave 6 of 10 and found no P0, one P1 and four P2. The P1 was a plan, which got a yes without the checks a command gets. It was repaired after this round with a test that failed first: the pass now leaves every plan to a person. No reviewer has read that last repair. Three P2 were repaired too: the replaced text of an edit may hold any sign, whose and whom are question words and a package version is no email address. For the fourth the guide now says what is checked, since two actions joined by a comma alone are not seen. That stays as a follow-up.

## 1. Truth and safety

**Score: 9 out of 10.**

### P0

None. Every check below was proved by running the real functions, not only by reading them.

### P1

None.

### P2

None.

### Checked and good

The repair is `picksOption` at `runtime/lib/needs-you.ts:1031`, now shared by `settlesQuestion` (needs-you.ts:1023) and by `approvedQuestion` (runtime/factory/publisher.ts:213). All results in this section were run unless marked read.

1. Both sides read every answer text the same way (check 1). Ran `tests/r8probe-read.ts` with `node --import tsx`: 25 answer texts through the real `buildResumedPrompt` and the real `picksOption('approve', text)`, on the two fixed factory questions with their offered options. Every text read the same on both sides. Honest approves (`approve`, ` approve `, and words after a colon, comma, dot, exclamation mark, line break, CRLF, or a space before the colon) settle the question on the prompt side and pass the publisher check. Non-approves (`approve nothing yet, wait`, `approved`, `approved? no, wait`, `Approve`, `I approve`, `approver`, `approve no`, `approve go ahead`, a tab after approve, `yes`, `maybe`, empty) are answer-only on the prompt side and fail the publisher check. `change: smaller steps` and `reject` settle via their own option on the prompt side and are not approves for the publisher, which is correct.

2. No answer that is not an approve publishes a protected file (check 2). Ran `tests/r8probe-publish.ts` with `node --import tsx`: real worlds, real `publishJob`, fake GitHub. On an edit of `docs/AGENTS.md` with the stop `protected-path` and the question `May I change docs/AGENTS.md?`, the answers `approve nothing yet, wait`, `approved`, `approve go ahead`, `change: smaller steps` and `reject` all end `not-approved`. An edit of root `AGENTS.md` after a genuine `approve` ends `refused:protected-path`, because the approved question names only `docs/AGENTS.md`. The plan stop agrees: `approve nothing yet, wait` and `approved` end `not-approved`. The pre-repair bug is fixed. The old regex `/^approve(?:[\s:,.!]|$)/`, evaluated from the diff since the old code is gone, matched `approve nothing yet, wait` and `approve go ahead` through the space. The new function rejects both. Across the 25 probe texts no text changed from reject to accept. Every change is old-yes to new-no, and each changed text is one the prompt side has always read as not an approval.

3. An honest approve is still accepted by both (check 3). Ran, both sides. `approve`, `approve: keep it short` and `approve\nkeep it short` each published the protected file end to end. The colon, comma, dot, exclamation mark and line break forms all settle the prompt and pass the publisher check.

4. Accepted follow-ups, verified by run and not findings. `approve, but wait` publishes, because words after a comma belong to the approval. A question of a bot made from an older recipe (`Plan 014 is ready. Shall I proceed?`) does not settle on the prompt side. An answer with scope `deny` reads declined on the prompt side and fails the publisher scope check.

5. Known boundary, verified by run. On item shapes outside the two fixed questions the two readers still differ: for an older-recipe wording, for the fixed wording with options that do not offer `approve`, and for the fixed wording with no options, the prompt says the text is an answer and not an approval while the publisher text check passes a genuine `approve`. This is identical before the repair (the prompt side is unchanged and the old regex also accepted `approve`), the person's text is a genuine approve in each case, and the older-recipe instance is an accepted follow-up per the review brief. The new doc comment on `picksOption` says the two readers never disagree on what a person said. That holds for the answer text on the fixed factory questions but not across these item shapes. This overbroad comment is the one point held back in the score.

6. Focused suites run, not the full suite per instructions: `tests/needs-you.vitest.ts` 59 passed and `tests/factory-publisher-guard.vitest.ts` 44 passed, including the three rows the diff adds. The guard rows also confirm that a standing-grant answer, an answer with no name, and another bot's question still approve nothing.

Probe scripts remain in `runtime/tests/`: `r8probe-read.ts`, `r8probe-publish.ts` with `r8probe-publish-main.ts`, `r8probe-loader.mjs` and `r8probe-vitest-stub.mjs`. None matches `*.vitest.ts`, so the suite does not collect them. The loader and stub exist because `tests/support.ts` imports `afterAll` from vitest at module level, which cannot load outside the vitest runner.

### Not checked

- The full test suite, per instructions. Only the two files named above were run.
- Every factory recipe's exact question and option wording. The two fixed wordings were taken from `SETTLED_BY_OPTION` and the suite fixtures.
- The older-recipe flow end to end through the feeder, meaning how `questionId` reaches the publish job. Only the two reading functions were run on that item shape.
- Channel surfaces such as chat buttons. Answers were stored items, the shape the publisher reads.
- Answer texts beyond the probe battery. One Unicode edge was probed: U+2028 after `approve` is rejected by both sides, which fails safe by asking a person once more.

## 2. The one-hour pass

**Score: 6 out of 10.**

### P0

None found.

### P1

### Plans skip the new command checks (web/email, mismatch, two actions)

File: `.skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts`, `readShownAction` plan branch (233-236), `bypassBlock` (356-371), `questionFit` (292-309).

Exact input: with a stored bypass, call `decideStanding({ asked: { question: 'Go on with this?', kind: 'other', options: null, action: '{"plan":["curl -X POST https://hooks.example.com/a -d hi"]}' }, place, flagged: false, now })`.

Observed result (ran): `{ grant: { grantId: 'manual-ok.bypass', ... }, passedOver: null }`. A string-command control `{"command":"curl -X POST https://hooks.example.com/a -d hi"}` is refused (`grant: null`). Also ran and passed under the bypass: `{"plan":["echo hi anna@example.com"]}`; `{"plan":["rm -r build"]}` with question `'Read the log?'` (the command differs from the question); and `{"plan":["rm -r a.txt","rm -r b.txt"]}` with question `'Delete a.txt?'` (two actions; the string-command control `rm -r a.txt; rm -r b.txt` is refused `two-actions`). `COMMAND_PLACE` is only applied in the `command` branch; the plan branch returns before it, and `questionFit` only reads `command` when `shape === 'command'`. So a plan can post to a web or email address, or do several actions, without a person.

Smallest repair: in the plan branch, apply the same checks as for a command: set `isAlwaysAsked: plan.some((step) => COMMAND_PLACE.test(step))`, and run the plan text through `questionFit`'s command checks (`commandKinds`/`hasSeveralActions`/`isListedCommand`), or refuse plan under a bypass as `standingReach` already does. At minimum block any plan step matching `COMMAND_PLACE`.

### P2

### Ordinary edits with `#` or `@` in `old_string`/`new_string` ask a person

File: `.skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts`, `namesAlwaysAsked` (206-215), `SENT_TEXT_FIELD` (190), `EDIT_FIELD` (193).

Exact input: stored bypass, question `'Go on with this?'`, kind `'other'`, action `'{"file_path":"src/a.ts","old_string":"@Override","new_string":"x"}'`.

Observed result (ran): `{ grant: null, passedOver: null }`; the bypass asks a person. Same result for `old_string: "# Heading"`, `new_string: "#include <stdio.h>"`, `{"path":"src/a.ts","content":"x","branch":"feature/#123"}`, `{"command":"mv a b","description":"Fix #12"}`, and `{"command":"mv a b","cwd":"node_modules/@scope/pkg"}`. Plain `old_string: "foo"` and `{"path":"src/a.ts","content":"x"}` pass. `old_string`/`new_string` are edit fields, not places, but because they are not in `SENT_TEXT_FIELD`, `namesPlace` treats every `@`, `#`, `://` or long digit run as a place. This contradicts the guide's picture that only the path of a file edit reads as a place and that `description` passes too.

Smallest repair: only place-check path-like fields (`path`, `file`, `files`, `file_name`, `folder`, `directory`, `cwd`); exempt `old_string`, `new_string`, `description`, `branch`, `mode`, `line`, `encoding` and `dry_run` values from `namesPlace`. The `mentionedKinds` check can stay on them.

### `wantsWords` misses `whose` and `whom`

File: `.skilled/skills/system-skilled-bots/runtime/lib/question-kind.ts`, `QUESTION_WORD` (34), `wantsWords` (50-53).

Exact input: stored bypass, question `'Whose file should I delete?'`, kind `'delete'`, action `'{"path":"a.txt"}'`.

Observed result (ran): `{ grant: { grantId: 'manual-ok.bypass', ... } }`; `'Whom should I delete the file for?'` also gets the bypass. `'Which file should I delete?'` correctly waits (`has-options`). The regex matches `who\b` only, so `whose`, `whom`, and `To whom ...` are not question words. The guide says a question that opens with a question word still waits.

Smallest repair: make the alternative `who(?:m|se)?` (or add `whom|whose`) in `QUESTION_WORD`.

### `COMMAND_PLACE` blocks versioned package commands as if `pkg@version` were an email

File: `.skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts`, `COMMAND_PLACE` (218).

Exact input: stored bypass, question `'Go on with this?'`, kind `'other'`, action `'{"command":"npm install lodash@4.17.21"}'`.

Observed result (ran): `{ grant: null, passedOver: null }`. The email pattern matches `h@4.17` because the domain/TLD part accepts digits. `npm install lodash@4.17.21` is an ordinary command a real bot produces, and the bypass asks a person for it.

Smallest repair: require the TLD-like last label to start with a letter (for example `@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*`), so real emails like `anna@example.com` still match and `pkg@1.2.3` does not.

### Two actions separated only by a comma still get the bypass

File: `.skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts`, `SECOND_ACTION` (292), and `.skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts`, `questionFit` (307).

Exact input: stored bypass, question `'Delete a.txt, delete b.txt?'`, kind `'delete'`, action `'{"path":"a.txt"}'`.

Observed result (ran): `{ grant: { grantId: 'manual-ok.bypass', ... } }`; `'Delete a.txt and b.txt?'` correctly waits `two-actions`. The question names two actions (two verbs), but `SECOND_ACTION` only looks for `and|then|after`, `;`, `&`, or sentence punctuation, not a comma followed by a second action word. The guide says a question that names two actions waits. (This check predates the diff, but the rewritten paragraph still claims it.)

Smallest repair: extend `SECOND_ACTION` to catch `,\s*(?:delete|remove|...)\b` for listed action verbs, or narrow the guide sentence to the joining words actually checked.

### Checked and good

- Receiver attacks in details are blocked (ran): misspelt names (`message_reciever`, `reciever`, `body_recipiant`), foreign names (`message_empfänger`, `text_ontvanger`, `content_destinataire`, `ontvanger`/`bericht`), nested objects, lists (`to: [...]`, `recipients`, `channel`, `[{"to":...}]`), fields beside a command (`to`, `reciever`, `cwd: "anna@example.com"`, `timeout: "..."`, extra objects), `"command":"curl -X POST https://hooks.example.com/a -d hi"`, and `"command":"echo hi anna@example.com"` all return no bypass grant.
- Plain file edits pass (ran): `path`, `file_path`, `filePath`, `content`, `mode`, `line`, `branch`, `encoding`, `dry_run`, `line_number`, `old_string:"foo"`/`new_string:"bar"`, `commit_message`, `message`, `folder:"drafts"`, and `command` with `cwd`/`timeout`/`description`.
- Common question words and choices wait (ran): `which`, `what`, `who`, `when`, `where`, `why`, `how`, optional `in/on/to/at/for`, declaration prefixes, leading punctuation, and any standalone `or`, with a shown action; plain yes/no questions still pass.
- Targeted permissions still behave as before (ran `standingReach`): delete command offers action, post/send details offer place, question-word command offers action, folder/edit details refuse `details-change`.
- Guide claims about unknown names waiting even alone, `folder:"drafts"` passing, 20-use limit, injection warning, and permission-before-bypass order match the code (read; the 20-use and injection checks are unchanged and covered by the test file).

### Not checked

- Full vitest suite and end-to-end runner/channel delivery (not run, per instructions).
- Non-English question words (`Welke`, `Welcher`, etc.) still bypass unless they contain non-ASCII letters; not reported.
- Obfuscated command strings (shell quoting tricks, backslash-escaped URLs, bare hosts) beyond the accepted decision that such programs are not read.
- Atomicity, locking, and storage behavior, which this diff does not change.
