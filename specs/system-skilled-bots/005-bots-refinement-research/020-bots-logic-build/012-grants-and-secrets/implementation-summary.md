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
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the evidence"
    next_safe_action: "Review and merge the phase"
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

**Grant target and history.** `bots answer <item> <text> --scope always --expires <h> --target recipient:<email or @handle> | channel:#<name> | domain:<host>` writes the target on the grant file. The runner, beside the injection-warning guard, lets a targeted grant answer only a question that names at least one place it can read (an address, an `@handle`, a `#channel`, a URL's host) and whose every named place the target covers, so a question naming no place asks. Each issue, replace and revoke appends one line to `grants-history.jsonl` in the identity folder, and `bots grants list --history [--json]` prints it. An untargeted grant's file, list row, JSON row and answer line are unchanged.

**Encoded matching.** `encodedSecretForms` gives lowercase and uppercase hex, base64 and base64url without padding, and percent-encoding of a stored value of 12 bytes or more. `findSecretLiteral`, which delivery, answers, prompts, memory facts and proposals use, adds those forms for stored values, and the post-run scan adds the two forms it lacked.

**Secrets model.** A section of `run-queue-and-answer.md` states the same OS user boundary, what detection catches and misses, the backend choice and the test guard, and marks the Codex and Cursor sandbox defaults UNKNOWN with the operator probe.

**Stranger cooldown.** `notApproverReply` counts a refusal and returns the reply only when that actor was not told in the last ten minutes, stamping `lastReplyAt` on the count row. The press refusal and the run refusal every chat adapter sends both go through it, so message refusals are now counted too.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts` | Modified | `KEYCHAIN_TEST_MARKERS` and the guard in `hostKeychainProgram`; `backendToStore` keeps a held name in its backend; `VAULT_KEY_PREFIX` exported |
| `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts` | Modified | Section 5, `ENCODED_FORM_MIN_BYTES` and `encodedSecretForms`; the lifted matcher code is untouched and the header says so |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `findSecretLiteral` adds the encoded forms of stored values (not in the scope table: delivery's check lives here, and the fix addendum asks every output surface to use the widened forms) |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | The target coverage check beside the injection-warning guard; the post-run scan adds `encodedSecretForms` |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `GrantTarget`, `parseGrantTarget`, `isGrantTarget`, `formatGrantTarget`, `grantCoversQuestion`; the target on `writeStandingGrant` and its check in `readLiveGrant`; `revokeStandingGrant` takes `{ by, now }`; `grantHistoryFile`, the append and `readGrantHistory` |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | `AnswerInput.target`, parsed with the scope always and refused `grant-target-needs-always` beside any other scope |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` | Modified | `NotApproverCount.lastReplyAt`, `NOT_APPROVER_REPLY_COOLDOWN_MS`, `notApproverReply`; the press refusal uses it |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-{discord,imessage,signal,slack,sms,teams,telegram,whatsapp}.ts` | Modified | One expression each: the M24 run refusal goes through `notApproverReply`, plus its import (not in the scope table: the research's rank 27 names this branch) |
| `.skilled/bin/bots.cjs` | Modified | `answer --target`, `grants list --history`, the target on the answer and list lines and JSON rows of a targeted grant, the revoke actor, the help lines |
| `runtime/tests/secrets.vitest.ts` | Modified | Three `test marker` cases, the preference case; fake-keychain cases name a scratch keychain, and the CLI keychain-default case blanks the markers so it reaches the fake |
| `runtime/tests/secret-matcher.vitest.ts` | Modified | Three `encoded` cases |
| `runtime/tests/state-root.vitest.ts` | Modified | Four `history` cases |
| `runtime/tests/answer.vitest.ts` | Modified | Four `target` cases, two of them full runs through `runBot` |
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

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `2ddd075fb65`, 15 affected files (secrets, secret-matcher, state-root, answer, channel-approval, approval-ladder, cli-logic, cli-golden-output, needs-you, dispatch, delivery, import-closure, suite-shape, runner, channel-setup) | 15 passed, 480 passed (480), 0 failed |
| Same 15 files after the change | 15 passed, 498 passed (498), 0 failed, +18 tests |
| 15 more files that read the changed modules (channel-conformance, channel-discord, channel-imessage, channel-link, channel-sms, channel-teams, channel-transports, cli-channel, cli-channel-setup, conversation, github-app, pull-request, skill-proposal, memory, channel-ntfy) | 15 passed, 561 passed (561), 0 failed, no baseline taken |
| `-t 'target'` / `-t 'history'` / `-t 'encoded'` / `-t 'cooldown'` / `-t 'test marker'` | 4, 4, 3, 3 and 3 passed, 0 failed |
| The `test marker` cases on the old `secrets.ts` | 3 failed, 56 skipped |
| Login keychain `skilled-bots` items (counted with `security dump-keychain`, count only) | 4 before the first test run, 4 after every run |
| Encoded matching cost (NFR-P01), `findSecretLiteral`, 20 runs each | 100 KB, 20 stored values: 7.72 ms literal-only, 6.18 ms with the encoded forms (no measurable added cost). 1 MB, 50 values: 29.88 ms and 34.74 ms, +4.86 ms |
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

<!-- /ANCHOR:limitations -->
