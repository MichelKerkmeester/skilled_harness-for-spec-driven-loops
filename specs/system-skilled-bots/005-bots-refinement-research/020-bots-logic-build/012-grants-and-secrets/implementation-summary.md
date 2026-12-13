---
title: "Implementation Summary: Phase 12: grants-and-secrets"
description: "Tests can no longer reach the login keychain, a standing grant can be narrowed to one recipient, channel or domain and every grant change is logged, stored values are caught in hex, base64 and percent-encoded form, the same-user secrets model is written down, and a stranger hears one refusal per ten minutes."
trigger_phrases:
  - "grants and secrets summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets"
    last_updated_at: "2026-12-13T13:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the review findings F-01, F-02, F-03, F-05, F-06 and F-09 and recorded the evidence"
    next_safe_action: "Re-review the fixes and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 012-grants-and-secrets |
| **Completed** | 2026-12-13 |
| **Level** | 2 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

**Test guard, built first.** Under `VITEST` or `SKILLED_BOTS_TEST`, in the process environment or the one a caller passes, `hostKeychainProgram` finds no keychain program unless the caller names a scratch `keychainPath`. Every set, read, forget and the CLI's `--store keychain` check start there, so a test's default set lands in the file store and no test runs `security` or `secret-tool` against the login keychain. The marker list is pinned equal to the Messages channel's `TEST_RUNNER_MARKERS`. A CLI case drives `bots secret set` with no store named, as the email setup test did, with a fake `security` first on PATH: it prints `(file)` and the fake records no call, and the same command with the markers removed reaches the fake.

**Keychain preference.** A new name with no store named still goes to the keychain where the host has one. A name already stored, set again with no store named, now stays in the backend that holds it instead of moving into the keychain.

**Grant target and history.** `bots answer <item> <text> --scope always --expires <h> --target recipient:<email or @handle> | channel:#<name> | domain:<host>` writes the target on the grant file. The runner, beside the injection-warning guard, lets a targeted grant answer only a question that names at least one place it can read (an address, an `@handle`, a `#channel`, a URL's host read with the WHATWG URL parser) and whose every named place the target covers, so a question naming no place asks, and so does a question holding anything place-like the reader cannot read beside the places it did. Each issue, replace and revoke appends one line to `grants-history.jsonl` in the identity folder, under the lock the answer path holds, and `bots grants list --history [--json]` prints it. An untargeted grant's file, list row, JSON row and answer line are unchanged.

**Encoded matching.** `encodedSecretForms` gives lowercase and uppercase hex, the base64 and base64url core at each of the three byte offsets, and percent-encoding of a stored value of 12 bytes or more. `findSecretLiteral`, which delivery, answers, prompts, memory facts and proposals use, adds those forms for stored values, and the post-run scan adds the two forms it lacked. Both read the text through `unwrapEncodedRuns`, which joins the line breaks inside wrapped encoder output, and the post-run scan reads each file whole so a wrapped run spanning lines is one stretch.

**Secrets model.** A section of `run-queue-and-answer.md` states the same OS user boundary, what detection catches and misses, the backend choice and the test guard, and marks the Codex and Cursor sandbox defaults UNKNOWN with the operator probe.

**Stranger cooldown.** `notApproverReply` counts a refusal and returns the reply only when that actor was not told in the last ten minutes, stamping `lastReplyAt` on the count row. The press refusal and the run refusal every chat adapter sends both go through it, so message refusals are now counted too.

### Review Round

The independent review (`review/review.md`) raised two P1 and seven P2 findings. Six are fixed here, and each fix carries a test that fails on the build commit.

- **F-01, a narrowed grant fails closed.** `questionDestinations` became `questionPlaces`, which reads URL hosts with `new URL()` and returns the places it read beside whether anything place-like is left. Every read place is replaced by a private-use mark, and what remains is refused when it holds a stray `@` or `#` in any width, another URL scheme, a phone number, a bare host in any script, a chat platform id, a read place glued to more letters, or a read place listed beside a plain name. Ten cases, one per probe line in the finding.
- **F-02, wrapped and prefixed encodings.** `encodedSecretForms` gives the base64 and base64url core at byte offsets 0, 1 and 2, with the characters that also carry the bytes around the value cut from both ends, so base64 of `user:<value>` and of `KEY=<value>` is caught. `unwrapEncodedRuns` joins a line break that ends a run of 16 or more base64 or hex characters and is followed by another, so GNU base64 at 76, PEM at 64 and `xxd -p` at 60 with `\n` or `\r\n` read as one run, and the post-run scan reads each file whole and maps every stretch back to the original offsets. Eight form cases and one post-run scan case.
- **F-03, a forget under the marker.** A name filed in the keychain whose backend has no program reports `leftover` with `no keychain program under <marker>`, so the existing "was not removed" line prints and the command exits 1 instead of reporting a clean removal while the item stays.
- **F-05, revoke under the lock.** `writeStandingGrant` and `revokeStandingGrant` both take `grants.lock` around the read of the grant they replace or remove, the file change and the history append. A live holder is waited on for ten seconds and then refused `grants-busy`, which changes nothing; a lock whose owner is gone or that is older than a minute is taken over.
- **F-06, a torn history line.** An append checks whether the file ends with a newline and writes one first when it does not, so a torn line never swallows the next event.
- **F-09, the PATH-order tests.** Both cases that blank the markers now assert `hostKeychainProgram` resolves inside the fake bin before the child runs, and the scratch-keychain case runs only with `SKILLED_BOTS_RUN_SCRATCH_KEYCHAIN_TEST=1`, so a default suite run never calls the real program.

F-04, F-07 and F-08 stay open and are not part of this round.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts` | Modified | `KEYCHAIN_TEST_MARKERS` and the guard in `hostKeychainProgram`; `backendToStore` keeps a held name in its backend; `VAULT_KEY_PREFIX` exported; a forget of a keychain-held name under the guard reports the value as left behind, naming the marker |
| `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts` | Modified | Section 5, `ENCODED_FORM_MIN_BYTES`, `encodedSecretForms` at the three byte offsets and `unwrapEncodedRuns`; the lifted matcher code is untouched and the header says so |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `findSecretLiteral` adds the encoded forms of stored values (not in the scope table: delivery's check lives here, and the fix addendum asks every output surface to use the widened forms) |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | The target coverage check beside the injection-warning guard; the post-run scan adds `encodedSecretForms` |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `GrantTarget`, `parseGrantTarget`, `isGrantTarget`, `formatGrantTarget` and `grantCoversQuestion` with its fail-closed reading; the target on `writeStandingGrant` and its check in `readLiveGrant`; the grants lock both grant changes take; `revokeStandingGrant` takes `{ by, now }`; `grantHistoryFile`, the append that ends a torn line and `readGrantHistory` |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | `AnswerInput.target`, parsed with the scope always and refused `grant-target-needs-always` beside any other scope |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` | Modified | `NotApproverCount.lastReplyAt`, `NOT_APPROVER_REPLY_COOLDOWN_MS`, `notApproverReply`; the press refusal uses it |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-{discord,imessage,signal,slack,sms,teams,telegram,whatsapp}.ts` | Modified | One expression each: the M24 run refusal goes through `notApproverReply`, plus its import (not in the scope table: the research's rank 27 names this branch) |
| `.skilled/bin/bots.cjs` | Modified | `answer --target`, `grants list --history`, the target on the answer and list lines and JSON rows of a targeted grant, the revoke actor, the help lines |
| `runtime/tests/secrets.vitest.ts` | Modified | Four `test marker` cases and the preference case, one `encoded` post-run scan case; fake-keychain cases name a scratch keychain, an unmarked CLI call asserts the fake resolves before it spawns, and the scratch-keychain case is opt-in |
| `runtime/tests/secret-matcher.vitest.ts` | Modified | Eleven `encoded` cases, eight of them the wrapped and prefixed forms |
| `runtime/tests/state-root.vitest.ts` | Modified | Five `history` cases, one of them the torn line that must not swallow the next event and one the grants lock |
| `runtime/tests/answer.vitest.ts` | Modified | Fifteen `target` cases, two of them full runs through `runBot`, ten of them one per place the reader cannot read |
| `runtime/tests/channel-approval.vitest.ts` | Modified | Three `cooldown` cases |
| `runtime/tests/channel-link.vitest.ts`, `runtime/tests/channel-conformance.vitest.ts` | Modified | The second of two stranger messages is counted and not told; the conformance pin reads the new refusal expression |
| `runtime/tests/cli-golden-output.vitest.ts`, `runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | A `grants list --history` step; regenerated with `BOTS_GOLDEN_UPDATE=1`, and the diff is only the two help entries and the new step |
| `skilled-bot-execution/references/run-queue-and-answer.md`, `skilled-bot-execution/references/approval-ladder.md` | Modified | The secrets model section; the target and history paragraph |
| `decision-record.md` (this folder) | Created | ADR-001 to ADR-003 |

No screen file changed, so no screenshot was retaken.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

In worktree `727-r020-012`, fast-forwarded to `2ddd075fb65`. The test guard was built before any other code: its three cases were written, failed on the old `secrets.ts` (3 failed) and passed on the guarded one. The ADRs were written next, then the encoded forms, the grant target and history and the cooldown, each with its tests.

The review round came next, finding by finding. Each of the six was written as a test first and run against a copy of this runtime carrying the build commit's six changed `lib` files, so the red was observed rather than assumed: ten `target` cases, eight `-t encoded` cases, two `-t 'history'` cases, one `-t 'test marker'` case, one post-run scan case and one CLI keychain case, all failing there. The fixes came after, and the same cases pass here.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The guard sits in `hostKeychainProgram` | Every backend choice, read, delete and the CLI's check start there, so one check closes them all |
| Fake-keychain tests name a scratch `keychainPath` | The requirement allows a keychain program under a marker only with one; on Linux `secret-tool` has no keychain file, so the path there is the test's statement that the program is a fake |
| A grant target is read from the question, and every named place must be covered (ADR-001) | A target the bot declares could be steered; reading the question fails closed |
| The history line names the actor, and revoke resolves it the way `secret set` does | The point of the history is who did what and when |
| JSON and plain rows add `target` only for a targeted grant | Old verbs keep their output (operator decision D007) and the machine contract stays the same for an untargeted grant |
| Encoded forms only for stored values of 12 bytes or more (ADR-002) | Hex and base64 of a short value are ordinary-looking text |
| The secrets model is a section of an existing leaf | A new reference leaf would change the mode's router, leaf manifest and compiled routing |
| One reply per actor per ten minutes, through one helper (ADR-003) | The press and the message refusals are both stranger replies; a broken index keeps the old reply |
| A narrowed grant asks whenever the question holds a place the reader cannot read (F-01) | The check reads text the bot writes, so the only safe answer to a place it cannot name is the operator. An extra press costs a minute, an unintended send cannot be taken back |
| URL hosts are read with `new URL()` and the parsed host is compared | Splitting on `/?#` reads `https://evil.net\.example.com/x` as a subdomain of `example.com`, which is exactly the widening the reader must not do |
| The leftover scan reads a dot at a time and a capital run at a time (F-01) | The same checks written as nested patterns backtracked quadratically over one long token; these readers stay linear, and the inherited email, handle and channel patterns keep their measured cost |
| The encoded forms are the three byte-offset cores (F-02) | Basic adds a five-byte prefix and `KEY=` four, and a form for every prefix would be unbounded. The three cores are the shortest text any such prefix keeps, and the offset-0 core still starts the whole-value base64 |
| A line break inside a run of 16 or more encoding characters is read as a wrap (F-02) | GNU base64 wraps at 76, PEM at 64 and `xxd -p` at 60, which are the defaults of the two most common encoders. Joining only those breaks keeps every match in the original text a match |
| The post-run scan reads each file whole and maps a stretch back by offset (F-02) | A line at a time cannot see a wrap. Replacing the joined stretch and keeping the offsets means the rest of the file is written back byte for byte |
| The grants lock is a file beside the grants folder (F-05) | The answer path already serialises grant changes on a lock file, so a second mechanism would be a seam. A lock older than a minute or owned by a gone process is taken over, so a crashed command cannot wedge the answer path |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `2ddd075fb65`, 15 affected files (secrets, secret-matcher, state-root, answer, channel-approval, approval-ladder, cli-logic, cli-golden-output, needs-you, dispatch, delivery, import-closure, suite-shape, runner, channel-setup) | 15 passed, 480 passed (480), 0 failed |
| Same 15 files after the change | 15 passed, 498 passed (498), 0 failed, +18 tests |
| 15 more files that read the changed modules (channel-conformance, channel-discord, channel-imessage, channel-link, channel-sms, channel-teams, channel-transports, cli-channel, cli-channel-setup, conversation, github-app, pull-request, skill-proposal, memory, channel-ntfy) | 15 passed, 561 passed (561), 0 failed, no baseline taken |
| The 15 affected files after the review round | 15 passed, 519 passed, 1 skipped (520), 0 failed, exit 0, +21 tests over the build's 498 |
| The 8 adapter files after the review round (channel-conformance, channel-discord, channel-imessage, channel-link, channel-sms, channel-teams, channel-transports, cli-channel) | 8 passed, 351 passed (351), 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/answer.vitest.ts -t target` | 15 passed, 63 skipped, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t encoded` | 11 passed, 3 skipped, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t cooldown` | 3 passed, 47 skipped, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/state-root.vitest.ts -t history` | 5 passed, 18 skipped, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/secrets.vitest.ts -t 'test marker'` | 4 passed, 58 skipped, 0 failed, exit 0 |
| The new cases against the build commit `5c8ebddc2b8` | A copy of this runtime with the six changed `lib` files taken from that commit and the working-tree tests: `-t 'beside a covered place'` 10 failed, `-t encoded` 8 failed, `-t 'history'` 2 failed, `-t 'test marker'` 1 failed, `-t 'encoded: redacts wrapped'` 1 failed, `-t 'stores in the keychain by default on macOS'` 1 failed with `expected +0 to be 1`. Every one of them fails there and passes here |
| `npm run typecheck` after the review round | exit 0 |
| Wrapped-run cost, `unwrapEncodedRuns` and `findSecretLiteral` over 1 MB with 50 stored values | Prose 11.0 ms and 0.4 ms, one base64 line 13.3 ms and 0.0 ms (no newline, so no scan), base64 wrapped at 76 12.8 ms and 3.3 ms, worst case 17-character lines 26.2 ms and 12.9 ms. A 100 KB unbroken token costs 8.9 s here and 8.4 s on the build commit, so the superlinear part is the inherited patterns, not this round |
| Login keychain `skilled-bots` items (counted with `security dump-keychain`, count only) | 4 before the first test run, 4 after every run |
| Encoded matching cost at the build (NFR-P01), `findSecretLiteral`, 20 runs each | 100 KB, 20 stored values: 7.72 ms literal-only, 6.18 ms with the encoded forms (no measurable added cost). 1 MB, 50 values: 29.88 ms and 34.74 ms, +4.86 ms |
| `npm run typecheck` | exit 0 |
| `node --check .skilled/bin/bots.cjs` | exit 0 |
| `verify_alignment_drift.py --root runtime/lib` | PASS, 82 files, 0 findings |
| Comment hygiene (CHK-011) | prints nothing |
| Whole runtime suite | Not run here: the coordinator's brief bars it in a build worktree and runs it once at merge |
| `validate.sh <this folder> --strict` | RESULT: PASSED |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Sandbox defaults** - whether the Codex and Cursor sandboxes deny state-root reads or egress stays UNKNOWN until the operator's probe.
2. **Existing keychain items** - the four `skilled-bots` items the email setup test wrote are still in the login keychain; this phase never touches the real keychain, so removing them is the operator's.
3. **Linux `secret-tool`** - it has no keychain file, so under a marker a caller that passes a `keychainPath` reaches whatever `secret-tool` is on PATH. The tests put a fake one first.
4. **Bare hosts** - a question that names a host with no scheme (`post to example.com`) names no place a domain grant can read, so it asks.
5. **Docs outside this mode** - `feature-catalog/operator-loop/needs-you-answer.md`, `skilled-bot-execution/README.md` and `runtime/lib/README.md` describe the grant verbs and modules without the target and history.
6. **Seams for the merge** - `revokeStandingGrant(stateRoot, identity, grantId, options?)` gains an optional fourth argument; `writeStandingGrant` input gains `target`; `StandingGrant.target` is optional; `NotApproverCount` gains optional `lastReplyAt`; `notApproverReply` is new; `VAULT_KEY_PREFIX` is exported from `secrets.ts`. In `channel-approval.ts` the old private `countRefusal` is replaced by `notApproverReply`. In each of the eight chat adapters only the M24 expression and the `./channel-approval.js` import line changed. In `runner.ts` only the grant check block (the `checked` constant) and one line in `scanForms`. In `dispatch.ts` only `findSecretLiteral` and two import lines. In `bots.cjs` `FLAG_OPTIONS`, `VERB_SPECS` (answer, grants), `KNOWN_OPTIONS`, `checkActorOptions`, the grants parse, `answerVerb`, `grantsVerb`, the new `grantsHistory` and the help lines.
7. **Likely conflicts** - the channel phases (email, degradation ladder, Matrix) in `channel-approval.ts` and the adapters; a new adapter's run refusal should call `notApproverReply`, and the conformance pin in `channel-conformance.vitest.ts` names the new expression. Schedule and queue guards (011) and spec-kit integration (013) in `runner.ts` and `dispatch.ts`. Phase 014 reads `bots grants revoke`, whose output is unchanged.
8. **Still open from the review** - F-04 (a notice when a marker forced the file store), F-07 (the cooldown infers `due` from the stamp) and F-08 (ADR-001's "without trusting the bot's own claim" line) are untouched by this round.
9. **The question reader is superlinear on a very long unbroken token** - the email, handle and channel patterns this phase inherited backtrack over a token that holds no match. Measured through `grantCoversQuestion`: 2,000 characters 2.8 ms, 20,000 0.6 s, 100,000 8.4 s, the same on the build commit and now. The readers added here are linear and do not change that number.
10. **The scratch-keychain case is opt-in** - it calls the real macOS program, so a default run skips it (1 skipped in the suite) and only `SKILLED_BOTS_RUN_SCRATCH_KEYCHAIN_TEST=1 npx vitest run --no-coverage tests/secrets.vitest.ts` runs it.

<!-- /ANCHOR:limitations -->
