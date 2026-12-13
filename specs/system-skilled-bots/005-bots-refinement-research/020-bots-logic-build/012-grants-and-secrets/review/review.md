---
title: "Review: 012-grants-and-secrets"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "012-grants-and-secrets review"
importance_tier: "normal"
contextType: "general"
---
# Review: 012-grants-and-secrets

Reviewed `git diff 2ddd075fb65..HEAD` (build commit `5c8ebddc2b8`, 34 files) in worktree `727-r020-012`, as a security review. The baseline was the `sk-code-review` mode of sk-code, with the review-core severity and reach rules. Surface: SKILLED (TypeScript runtime, `bots.cjs`).

**Overall assessment**: REQUESTED_CHANGES. No P0. Two P1 findings: a targeted grant fails open on mixed destinations, and encoded matching misses the default wrapped output of common encoders.

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F-01 | P1 | `runtime/lib/state-root.ts:661` and `:697` (`questionDestinations`, `grantCoversQuestion`) | The check only looks at places it can read. If a question holds one covered place, every other place the parser cannot read is ignored, and the grant answers. Probe results, all `COVERED` by a narrowed grant: `domain:example.com` on `Send to https://api.example.com/hook and also evil.net?`, on `Send to bob@example.com and to +15551234567?` and on `Send it to https://evil.net\.example.com/x?` (the WHATWG URL parser reads that host as `evil.net`). `channel:#ops` on `#ops and ＃general` (fullwidth) and on `#ops and DM U012ABCDE`. `recipient:@alice` on `@alice and @аlice` (Cyrillic first letter), on `@alice and ＠mallory` and on `@alice and mallory`. | This breaks NFR-S02 ("an action with no readable target asks") and ADR-001's own consequence line ("A destination written in a form the reader does not know is not seen, so the question asks"). A narrowed grant approves an action that also goes somewhere the operator never named, and the Unicode lookalike widening the brief asked about does get through. Reach: any parked question. The question text is runtime input that the bot writes. | Fail closed on leftovers. After the readable places are removed, ask when the rest still holds any place-like token: `@` or `#` (including fullwidth `＠` and `＃`), an `@` or `#` followed by a non-ASCII letter, a bare host (`label.label`), a phone-number shape, a chat user id, or a URL whose host differs once parsed with `new URL()`. Read URL hosts with `new URL()` rather than splitting on `/?#`. Add one test per probe line above. |
| F-02 | P1 | `runtime/lib/secret-matcher.ts:258` (`encodedSecretForms`), `runtime/lib/runner.ts:930` (line-at-a-time scan) | Every form encodes the whole value as one unbroken run, and the file scan works one line at a time. Probe with an 89-byte stored key: one-line base64, upper-case hex and `echo` piped into `base64` are caught. GNU `base64` default output (wrapped at 76 characters) is missed. `xxd -p` default output (wrapped at 60 hex characters) is missed. Hex with a separator between bytes is missed. HTTP Basic credentials for `user:<key>` and base64 of `KEY=<key>` are also missed, because the value no longer starts on a 3-byte boundary. | REQ-004 holds only when the encoder prints one line. GNU base64 wraps any value of 58 bytes or more, and `xxd -p` wraps any value over 30 bytes. Most current API keys are that long, so the default shape of the two most common encoders gets past the matcher. The docs do say "a value cut into pieces ... is not caught", but this is the encoder's default output, not a deliberate cut. | Add the leading chunk of each long form as its own form: the first 76 base64 or base64url characters and the first 60 hex characters, which are still at least 30 bytes of the value. Add the base64 of the value at the two other byte offsets, with the boundary characters trimmed. Pin a wrapped-base64 case and an `xxd -p` case in `secret-matcher.vitest.ts` and in the runner scan test. |
| F-03 | P2 | `runtime/lib/secrets.ts:968` (`forgetSecret`) | With `VITEST` or `SKILLED_BOTS_TEST` set, forgetting a name held in the keychain removes its index row, skips the keychain because there is no program (`if (io === null) continue`) and returns `leftover: null`. The CLI then reports success while the item stays in the login keychain. | An operator who forgets a rotated token believes it is gone. A later forget with no marker still removes it, because the missing row makes both backends get tried, but nothing tells the operator to run one. Reach needs the marker set outside a test. | When the entry's own backend has no program, report `leftover: { backend: 'keychain', reason: 'keychain-unavailable' }` so the existing "was not removed" stderr line prints. |
| F-04 | P2 | `runtime/lib/secrets.ts:258` (marker guard) | `SKILLED_BOTS_TEST` or `VITEST` in a production shell or job environment changes three things. A new `secret set` with no store named lands in the 0600 file store, and the CLI prints `(file)`, so it is not silent. A held keychain name set again moves to the file store with the existing "old keychain value was not removed" warning. Every run whose vault holds a keychain item refuses with `secret-store-unreadable`. That is fail closed, not a leak. | It is not a downgrade an attacker can use. Setting the variable takes same-user code execution, and that already reads both stores (the model section says so). It does cost at-rest protection: file-store values go into backups and sync of the state root. Today nothing says the marker caused it. | When a marker forced the file store, print one stderr notice naming the variable, in `secret set` and in `bots doctor` or `status`. |
| F-05 | P2 | `.skilled/bin/bots.cjs:1346` to `runtime/lib/state-root.ts:553` (`revokeStandingGrant`) | Revoke and its history append run under no lock, while issue and replace run under the answer lock. `writeStandingGrant` reads `replaced` (`state-root.ts:447`) and `revokeStandingGrant` reads the target before it unlinks, so both are time-of-check reads against each other. | Two operator commands racing can record `replace` over a grant that was just revoked, or record a revoke line naming the old target while the new grant file is the one removed. The live grant state stays consistent. Only the trail can mislead. Reach: concurrent operator commands, which is rare. | Take the same lock the answer path holds, around the target read, the unlink and the append. |
| F-06 | P2 | `runtime/lib/state-root.ts:739` (`appendGrantHistory`) | A torn last line (for example a partial write on ENOSPC) is not newline-terminated. The next append is glued onto it, so `readGrantHistory` skips both, and the next real event is lost from `--history`. | The history is meant to be the durable trail of grant changes. | Before appending, check whether the file ends with `\n`, and write one first when it does not. |
| F-07 | P2 | `runtime/lib/channel-approval.ts:1289` (`notApproverReply`) | Whether a reply is due is inferred from `lastReplyAt === now.toISOString()`. A second refusal in the same millisecond keeps that stamp, so it also replies. | Negligible: at most one extra reply. | Return the `due` flag from `countNotApprover` rather than inferring it from the stamp. |
| F-08 | P2 | `decision-record.md:85` (ADR-001 "Why this one") | The ADR says the target narrows a grant "without trusting the bot's own claim about where an action goes". The question it checks is text the bot writes, so a steered bot can name the granted place and then act elsewhere. Only the injection-warning guard partly covers that case. | It overstates the security property that the rejected marker alternative was scored against. | Reword: the target limits which honestly-asked questions a grant may answer, and it does not bind where the resumed bot acts. |
| F-09 | P2 | `runtime/tests/secrets.vitest.ts:288` and `:1384` | Two cases blank both markers on purpose, and only PATH order keeps them off the real `security`. The `scratch keychain` case (pre-existing, `it.runIf(darwin)`) runs the real `/usr/bin/security` by absolute path (`create-keychain`, `unlock-keychain`, `delete-keychain`), so a PATH recorder cannot see it. The `security` man page says `delete-keychain` also edits the user's keychain search list. Whether `create-keychain` adds to that list on current macOS is UNKNOWN; the man page here does not say so. | No login-keychain item is touched. But a broken or missing fake bin in the two unmarked cases would fall through to the login keychain, and the scratch case reaches the real keychain program on every macOS run. | In the unmarked cases, assert that `hostKeychainProgram` resolves inside the fake bin before spawning. Gate the scratch case behind an opt-in variable so a default suite run never calls the real program. |

## What I verified and how

- **No test reaches the real keychain.** I put recording fake `security` and `secret-tool` programs first on PATH. Each logs its arguments and exits 44. I ran them with a throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT` and `XDG_STATE_HOME` under my scratch folder.
  - The builder's 15 affected files (`secrets`, `secret-matcher`, `state-root`, `answer`, `channel-approval`, `approval-ladder`, `cli-logic`, `cli-golden-output`, `needs-you`, `dispatch`, `delivery`, `import-closure`, `suite-shape`, `runner`, `channel-setup`): `Test Files 15 passed (15)`, `Tests 497 passed, 1 skipped (498)`, exit 0, and the recorder logged 0 calls.
  - The one skipped case is the `scratch keychain` case. I excluded it with `-t` because it calls `/usr/bin/security` by absolute path (F-09).
  - The adapter-side files (`channel-conformance`, `channel-link`, `channel-transports`, `channel-imessage`, `channel-discord`, `channel-sms`, `channel-teams`, `cli-channel`): `8 passed (8)`, `351 passed (351)`, exit 0, and 0 recorder calls.
  - Grep: `keychainPath` appears in `secrets.vitest.ts` only, and every value is a `tempDir` path (the fake keychain's `scratch.keychain-db`, its `x` variant and the scratch case's temp file).
  - No test spawns a node child with a literal environment that drops the markers.
  - In-process calls with a trimmed `env` stay guarded, because the guard also reads `process.env`.
- **Typecheck and syntax.** `npm run typecheck` exit 0, and `node --check .skilled/bin/bots.cjs` exit 0.
- **Grant target parsing.** These were refused as `grant-target-invalid`: `domain:example.com.`, `domain:`, the empty string, `channel:`, `channel:#`, `recipient:@`, `domain:com`, `domain:localhost` and a Cyrillic-letter domain. `domain:Example.COM` is stored lower-cased.
  - These questions all ask: `evil-example.com`, `example.com.evil.net`, `example.com:443@evil.net`, `user@example.com@evil.net` and a Cyrillic host.
  - A trailing-dot host on the granted domain is covered, which is correct.
  - An untargeted grant returns covered for any question, so it behaves exactly as before.
  - The fail-open cases are in F-01.
- **History.**
  - Each line holds `at`, `event`, `grantId`, `botId`, `kind`, `target`, `by` and `expiresAt`. It never holds an answer text or a value, and the state-root test pins that a stored value is absent.
  - The file is created 0600 and only appended to.
  - Issue and replace are written under the answer lock. Revoke is not (F-05).
- **Encoded matching.**
  - Encoded forms of `passwordpassword`, `hello world!`, `administrator`, `aaaaaaaaaaaa`, `000000000000` and `changemechangeme` match nothing in the first 2 MB of `/usr/share/dict/words`, so there is no false-positive storm. The literal value of a common word was already matched before this change, at 8 characters and up.
  - Cost: `findSecretLiteral` over 1 MB with 50 values took 85.4 ms literal-only and 89.5 ms with the encoded forms, about +4 ms per MB.
  - Stdout and stderr are scanned whole, so a stream chunk boundary does not split a value. Line wraps do split it (F-02).
- **Cooldown.**
  - The cooldown only runs inside the `not-approver` start branch and the `answer-not-approver` press branch. The actor comes from the link record, matched on the provider's sender id, so the operator or a linked approver never reaches it. The roster-missing reply (M17) is not rate-limited.
  - A silent refusal still blocks the action. The press was already refused by `answerItem`, and the test pins `answer: null` on the item. The start branch queues nothing, and every adapter already handled a `null` `replyText`.
  - The count and the reply stamp are written in one `withIndex` locked write.
- **The marker in production** is covered in F-04: fail closed for reads, file store for new sets, and no attacker-usable downgrade.
- **Comment hygiene.** I grepped the added lines in `runtime/` and `bots.cjs` for spec paths and REQ, ADR, NFR, CHK, AC, phase or rank ids. There were no hits.
- **Not checked.**
  - The whole runtime suite (the coordinator's merge gate).
  - The `scratch keychain` case, which I did not run on purpose.
  - Linux `secret-tool` behaviour on a real host.
  - Whether the tests fail when the change is reverted. I did not revert code, so that rests on the builder's report of 3 failed on the old `secrets.ts`.

COUNTS p0=0 p1=2

## Re-check of the fix

Re-checked `git show a2b7a579d67` (parent `5c8ebddc2b8`, 18 files, 6 of them in `runtime/lib`). The count line above is the state before the fix.

Each verdict rests on two things: the changed code read in full, and the new tests run twice, once on this worktree and once on a copy of the runtime carrying the build commit's six `lib` files. Every red below was observed on that copy, not assumed.

| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| F-01 | P1 | Fixed | `grantCoversQuestion` now returns false when the leftover scan reports anything unreadable (`runtime/lib/state-root.ts:919`), and `questionPlaces` (`:865`) replaces each read place with a private-use mark before checking what is left: a stray or full-width sigil (`:788`), a second URL scheme (`:890`), a phone shape (`:791`), a bare host in any script (`:805`), a chat platform id (`:826`), a mark glued to a longer token (`:842`), a mark listed beside a plain word (`:836`, `:839`). URL hosts come from `new URL()` (`:845` to `:851`). Every probe line in the finding now asks, and the three control questions still answer: `https://api.example.com/hook`, `#ops` and `@alice` alone are covered. The 10 `target: ... beside a covered place` rows failed 10 on the build copy and pass here. 15 passed, 63 skipped under `-t target`, exit 0. |
| F-02 | P1 | Fixed | `encodedSecretForms` now emits the base64 and base64url core at byte offsets 0, 1 and 2 (`runtime/lib/secret-matcher.ts:257`, `:279`), and `unwrapEncodedRuns` (`:335`) joins a line break that ends a run of 16 or more encoding characters. `findSecretLiteral` reads that joined view (`runtime/lib/dispatch.ts:436`) and the post-run scan reads each file whole and maps a stretch back by offset (`runtime/lib/runner.ts:894`). Probes: an 89-byte value in base64 wrapped at 76 and at 64, in `xxd -p` hex wrapped at 60, each with `\n` and `\r\n`, plus base64 of `user:<value>` and of `KEY=<value>`, are all caught. The 8 new form rows and the wrapped post-run scan row failed 8 and 1 on the build copy and pass here (11 passed, 3 skipped under `-t encoded`, exit 0). No new false positives: 0 hits for every old and new form of seven common values across 2.4 MB of `/usr/share/dict/words`. Separator-per-byte hex is still missed and is now named as missed in `run-queue-and-answer.md`. |
| F-03 | P2 | Fixed | A name whose own backend has no program now reports `leftover` (`runtime/lib/secrets.ts:978`) with a reason naming the marker (`:284`), so the existing stderr line prints and the verb exits 1 (`bots.cjs:3506`). The `test marker: a forget of a keychain-held name ...` row failed 1 on the build copy and passes here. |
| F-04 | P2 | Still open | Claimed neither by the commit nor by `implementation-summary.md`. `keychainUnreachable` is used only by the forget path, and no verb prints a marker-forced-store notice. |
| F-05 | P2 | Fixed | `writeStandingGrant` and `revokeStandingGrant` both run inside `withGrantsLock` (`runtime/lib/state-root.ts:620`), which covers the live-grant read, the file change and the history append. A live holder is waited on for 10 s and then refused `grants-busy`, a lock older than 60 s or owned by a gone process is taken over. The `history: a revoke waits for the grants lock ...` row failed on the build copy and takes 10,087 ms here, so the wait is exercised rather than vacuous. Lock order is safe: the only caller is the answer path, which takes the item lock first, and a revoke takes no other lock, so the grants lock is always innermost. |
| F-06 | P2 | Fixed | The append writes a newline first when the file does not end in one (`runtime/lib/state-root.ts:962`), through `endsTorn` (`:969` to `:984`). The torn-line half of `history: no stored value reaches the file ...` failed on the build copy and passes here. |
| F-07 | P2 | Still open | `runtime/lib/channel-approval.ts` is not in this commit, and `notApproverReply` still infers `due` from the stamp. `implementation-summary.md` lists it as open. |
| F-08 | P2 | Still open | `decision-record.md:85` still reads "without trusting the bot's own claim about where an action goes". The ADR-001 how-it-works bullet was updated to the new fail-closed reading, so the one overstated line is all that is left. |
| F-09 | P2 | Fixed | The scratch-keychain case now runs only with `SKILLED_BOTS_RUN_SCRATCH_KEYCHAIN_TEST=1` (`runtime/tests/secrets.vitest.ts:698`), the unmarked CLI helper refuses to spawn unless `hostKeychainProgram` resolves inside the fake bin (`:1172` to `:1175`), and the CLI keychain case asserts the same before the child runs. Evidence: with recording fake `security` and `secret-tool` programs first on PATH, a throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT` and `XDG_STATE_HOME`, all four touched files ran with 0 recorder calls. `secrets.vitest.ts` reports 61 passed and 1 skipped, and the one skip is the scratch case (the only other conditional is darwin-true on this host). |

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| N-01 | P2 | `runtime/lib/state-root.ts:836` and `:839` | `LIST_WORD` treats a bare `,`, `;`, `&`, `+` or `/` as a list join, so any punctuation after a read place makes the question unreadable. Probe: `channel:#ops` on `Post the weekly notes in #ops, please?` and on `#ops, then confirm` reads not covered, as does `recipient:@alice` on `Send it to @alice, thanks`. The same question without the comma is covered. | It fails closed, so nothing widens. But the ask is triggered by sentence punctuation rather than by a second, unreadable place, which `approval-ladder.md:88` and `decision-record.md:69` do not say, and every narrowed grant now pays an extra press for an ordinary phrasing. | Either keep the behaviour and add punctuation-only lists to both docs, or require a name-like token after the punctuation instead of any letter. |
| N-02 | P2 | `runtime/lib/secret-matcher.ts:335` with `runtime/lib/dispatch.ts:436` | `unwrapEncodedRuns` drops the line breaks inside a run of 16 or more encoding characters from the view the matcher reads. A stored value that itself holds such a break therefore stops matching literally: the joined view no longer contains it. Probe with a two-line 138-byte value: the build commit's `findSecretLiteral` returns `{ kind: 'key', name: 'vault:multi' }`, this one returns `null`. A value whose first line is short still matches, and the encoded forms are unaffected. | `findSecretLiteral` is what guards a delivery, an answer and a prompt, so a multi-line value would pass those checks unredacted. Reach is narrow today: the CLI stores one line (prompt or piped), so this needs a programmatic `setSecret` or a hand-written file-store value, and the file scan never matched a multi-line value even before this commit. | Match the literal forms against the raw text first and the joined view second, so joining can only add matches. |

### What I ran

Every row was run from `runtime/` with the local binary (`./node_modules/.bin/vitest run --no-coverage ...`), under a throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT`, `XDG_STATE_HOME` and `TMPDIR`, with recording fake keychain programs first on PATH.

| Command | Result |
|---------|--------|
| `npx vitest run --no-coverage tests/answer.vitest.ts` | 78 passed (78), exit 0 |
| `npx vitest run --no-coverage tests/secrets.vitest.ts` | 61 passed, 1 skipped (62), exit 0 |
| `npx vitest run --no-coverage tests/secret-matcher.vitest.ts tests/state-root.vitest.ts` | 37 passed (37), 2 files, exit 0 |
| `npx vitest run --no-coverage tests/answer.vitest.ts -t target` | 15 passed, 63 skipped, exit 0 |
| `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t encoded` | 11 passed, 3 skipped, exit 0 |
| `npm run typecheck` in `runtime/` | exit 0 |
| The same new rows on a copy carrying `5c8ebddc2b8`'s six `lib` files | `-t 'beside a covered place'` 10 failed, `-t encoded` 8 failed, `-t history` 2 failed, `-t 'test marker'` 1 failed, `-t 'redacts wrapped'` 1 failed. Each passes here. |
| Cost of `grantCoversQuestion`, old against new, best of 5 over nine adversarial shapes | New is equal or cheaper on every shape that grew: dot run 15.7 ms against 22.4 ms, unbroken token 21.4 ms against 106.1 ms, plain covered question 0.01 ms. The superlinear unbroken-token cost the summary lists as inherited is present on both. |
| Recording fake `security` and `secret-tool` first on PATH, throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT` and `XDG_STATE_HOME` | 0 calls across every run above |

Comment hygiene: no added line in `runtime/` or `bots.cjs` names a spec path, a phase, a REQ, ADR, NFR or finding id.

### Not checked

- The whole runtime suite. That is the merge gate and outside this re-check.
- The login-keychain item count the acceptance row quotes. Counting it needs `security`, which I did not run. What I did observe is that no test reached a keychain program at all.
- Linux `secret-tool` against a real host, and the scratch-keychain round trip, which is now opt-in and was skipped.
- Two processes racing on a lock both judge stale. I read the code and did not build the race.

COUNTS p0=0 p1=0
