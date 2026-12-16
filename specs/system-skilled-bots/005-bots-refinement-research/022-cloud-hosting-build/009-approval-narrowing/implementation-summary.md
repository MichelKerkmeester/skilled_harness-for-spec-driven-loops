---
title: "Implementation Summary: Phase 9: approval-narrowing"
description: "Approvals for action kinds with no later gate now carry an argument digest and a one-time nonce, refuse reuse or argument mismatch at the point of use, and take a standing grant only from the terminal."
trigger_phrases:
  - "approval narrowing implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing"
    last_updated_at: "2026-12-16T17:51:52Z"
    last_updated_by: "generate-context"
    recent_action: "Merged 754 into 679 uncommitted; conflicts resolved"
    next_safe_action: "Update chat and golden test expectations, rerun suite"
    packet_purpose: "Purpose: An approval for an action with no later gate is valid for exactly the arguments shown and for one use, and only the terminal can grant such an action standing."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/cli-chat.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/cli-golden-output.vitest.ts"
    session_dedup:
      fingerprint: "sha256:c6231ad9496297ec28446d032f601ee85f51afdd567f337bd15673f2ad8def8d"
      session_id: "build-022-009"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "6e827a31-ade2-448c-b912-b6ace7e609a1"
      workspace: "/Users/michelkerkmeester/worktrees/public/679-bots-claude-code-dark-match"
      savedAt: "2026-12-16T17:51:52Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 009-approval-narrowing |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

An approval for an action kind with no later gate is now bound to the exact arguments it approved and to one use, while gated kinds keep their existing behaviour.

- `action-kind.ts` exports `UNGATED_ACTION_KINDS = ['send', 'merge', 'deploy', 'credentials']`, `UngatedActionKind` and `isUngatedActionKind`. `send` covers external send and `credentials` covers secret use. `merge` and `deploy` join `ALL_ACTION_KINDS` with whole-word classification, while `ACTION_KINDS` keeps its six existing entries in their order. The existing classifier and golden action-kind suites are unchanged.
- `approval-ladder.ts` exports `canonicalArguments` (stable JSON with object keys sorted recursively; `undefined` and `null` read as `{}`), `argsDigestOf` (`sha256:` plus the hex SHA-256 of the canonical JSON), `newApprovalNonce` (16 random bytes as 32 lower-case hex characters) and `checkApprovalUse`. The check passes gated kinds unchanged; for an ungated kind it requires an approved once-only answer, a valid stored digest and nonce, the presented stored nonce, an unspent nonce and an argument digest that matches. Refusals are `approval-unapproved`, `approval-denied`, `approval-unreadable`, `approval-nonce-invalid`, `approval-reused` and `approval-args-mismatch`. A refusal spends nothing.
- `needs-you.ts` adds optional `argsDigest`, `nonce` and `nonceSpentAt` item fields with validation: a digest has the `sha256:<64 hex>` shape, a nonce has the 32-hex shape, `nonceSpentAt` is an instant and the digest and nonce travel together. Existing items with none of the fields still validate and read. `renderApprovalQuestion` appends the canonical arguments to the question; above 2 KB in UTF-8 bytes it shows the first 2 KB with the total byte count and a truncation note while the digest covers all bytes. `prepareApprovalItem` binds an ungated item at ask time to the argument digest, a fresh nonce and `nonceSpentAt: null`, and returns a gated item unchanged. `useApproval` takes the existing item lock, reads the item, maps a torn or missing item to `approval-unreadable`, runs `checkApprovalUse`, and writes the item with `nonceSpentAt` set in one atomic `writeNeedsYouItem` call before returning the spent item. Gated kinds pass unchanged without a spend.
- `answer.ts` carries the surface class through `LockedContext` and refuses an `always` answer for an ungated kind from any channel surface (`channel` or `channel:<name>`) with `grant-terminal-only` before anything is written. The terminal surface still writes the standing grant as before, and a gated kind from a channel still works as before.
- At the first build, `tests/approval-narrowing.vitest.ts` held 12 cases: the ungated list and classification, canonical JSON and digest, nonce shape and freshness, ask-time binding and chat rendering, the 2 KB preview of arguments over 64 KB, empty arguments, nonce reuse, argument mismatch without spending, unknown nonce, unapproved item, denied item, torn approval file, legacy unbound item, gated-kind pass-through at ask and use, terminal-only standing grants from both channel forms, and the gated-kind channel grant still working.
- `tests/answer.vitest.ts` was left unchanged so existing answer and channel approval tests stay as they were.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts` | Modified | The ungated kinds, the `merge` and `deploy` kinds and their words |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts` | Modified | Canonical arguments, digest, nonce and the use-time check |
| `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts` | Modified | The item fields, ask-time binding, question rendering and locked atomic spend |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | Terminal-only `always` for ungated kinds from channels |
| `.skilled/skills/system-skilled-bots/runtime/tests/approval-narrowing.vitest.ts` | Created | The 12 approval-narrowing cases |

### Review fix rounds

An adversarial review found the binding unwired (P0) plus argument collisions, a reclassification bypass, post-answer binding and missing tests. Two fix rounds closed them:

- **Arguments.** `canonicalArguments` accepts only plain finite JSON: it refuses undefined, non-finite numbers, non-plain objects, `toJSON`, accessors, symbols, bigint and cycles, and keeps an own `__proto__` key, so two different argument sets cannot share a digest. The preview and digest come from one canonical text.
- **Kind and state.** A bound item stores `approvalKind` (captured before the question is rendered) and `approvedArgs` (the full canonical text, validated against the digest). Every kind lookup reads `approvalKind` first. `prepareApprovalItem` returns a Result and binds only an open, unanswered, unspent, unbound item, and a NO answer is never usable.
- **Run path.** `parseDecisionMarker` reads one `[ARGS] <json>` line after the options (`{}` when absent, `args-invalid` when malformed), and the bot prompt teaches it for send, merge, deploy and credentials. The runner binds the item before writing it and before a standing grant answers it, and fails the run on a refused binding. A resume of a bound item calls `useApproval` with the stored nonce and arguments before any child starts, refuses with the reason and no child, and the resumed prompt carries the approved arguments verbatim. `run-context.ts` registers the approval refusal causes.
- **Third round (re-review).** The resume now spends the nonce just before the child is dispatched, after the lease, the parked tree and the prompt are settled, so a refusal on any of them leaves the approval usable and the retry starts one child. An answered ungated item with no binding, written before the binding existed, is refused `approval-unreadable` with no child. Only the first non-blank line after the options can carry `[ARGS]`, it needs the space, a second `[ARGS]` line or one further down is `args-invalid`, and the scan stops at the next decision marker. `args-invalid` is listed in `FAILED_RUN_REASONS` and quarantined at once with the other no-retry failures.
- **Fourth round (review-3).** A dispatch that ends with no child (a command builder that throws, a gateway refusal or cost cap, a metered key, a seatbelt refusal) now hands the approval back: `releaseApproval` clears `nonceSpentAt` under the item lock only when it still holds the instant this run wrote, so the same request's retry can spend it once. A crash between the spend and the child keeps the approval spent, which fails closed. The resume also re-reads the stop request just before the spend, so a stop already on disk spends nothing.
- **Fifth to seventh rounds (review-4 to review-6).** The runner gives the approval back on its own spawn observation, in a `finally`, so a spawn error or a dispatch that throws before spawn also releases it. `releaseApproval` never throws: a lock, read or write error is a refusal the runner names in the record detail, on the failed exit and on every post-spend refusal, without widening the detail allowlist. Dispatch reports `dispatched` only when a child actually spawned, so a worktree resume keeps its parked tree and the budget counts no iteration. The terminal observation writes the gated exit detail, not raw executor output. A crash of the runner between the spend and the child still keeps the approval spent; the operator accepted that (spec Out of Scope).
- **Tests.** `tests/approval-run-path.vitest.ts` drives parked and resumed runs through a fake executor (17 cases); `tests/approval-narrowing.vitest.ts` holds 26 cases; `tests/dispatch.vitest.ts` covers the `[ARGS]` line.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

I recorded the named-file baseline before any edit: `answer`, `needs-you`, `approval-ladder` and `action-kind` passed 140 tests (140) across four files; `tests/approval-narrowing.vitest.ts` did not exist. The builder brief bars the whole vitest suite, so the baseline and final run use the named files only. I then wrote the new test file first and ran it: 11 failed, 1 passed (12). The one passing case was the gated-kind channel grant, which already worked and is kept as a regression. The failures named each missing behaviour and missing export. I implemented the four library changes, reran the file and saw 11 passed; the large-argument case failed because its assertion counted the JSON prefix outside the 2 KB preview, so I corrected the assertion to compare the first 2,048 bytes of the canonical text. The file then passed 12 (12). The named five-file run passed 152 (152) and `npm run typecheck` exited 0. No real channel, message, account, key or network call is used: the tests work in temp worlds and fakes only.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Map external send to `send` and secret use to `credentials`; add `merge` and `deploy` as extra kinds | The existing six classification kinds and their golden order stay frozen; the two named actions with no kind get their own words and classifier entries |
| `argsDigest` is `sha256:` plus SHA-256 of canonical JSON | Matches the repository's existing digest format and binds reordered objects to the same digest |
| Null and undefined arguments digest as `{}` | An action with no arguments still has one empty argument set to bind |
| Store the spend time in `nonceSpentAt` | A spent nonce is visible in the item file, and the atomic item write records when it was claimed |
| Put the pure check in `approval-ladder.ts` and the locked I/O wrapper in `needs-you.ts` | Avoids an import cycle with the item store and reuses the existing item lock and atomic writer; the lock covers concurrent answers and uses |
| Show arguments in the question with a 2 KB preview note | The chat renders `item.question`; the digest still covers every byte, including arguments over 64 KB |
| Refuse ungated `always` from channels as `grant-terminal-only` before any write | The item stays open and no grant is written; the terminal keeps the existing grant path |
| Leave `tests/answer.vitest.ts` untouched; wire `runner.ts` after the review | The spec's success criteria require existing answer tests unchanged; the operator widened the phase to the run path after the review's P0 |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Baseline, before | Pass | Named files `answer`, `needs-you`, `approval-ladder`, `action-kind`: 140 passed (140), 4 files, exit 0 |
| New tests, before | Fail as expected | `tests/approval-narrowing.vitest.ts`: 11 failed, 1 passed (12), exit 1 |
| New tests, after | Pass | `tests/approval-narrowing.vitest.ts`: 12 passed (12), exit 0 |
| Named regression set | Pass | Five files (`approval-narrowing`, `answer`, `needs-you`, `approval-ladder`, `action-kind`): 152 passed (152), exit 0; the four existing files held their 140 passed |
| Typecheck | Pass | `npm run typecheck` exit 0 from the final state |
| Whole suite and channel approval | Not run | Reserved for the coordinator's gate under the builder brief, which restricts this run to the named files |
| Diff hygiene | Pass | Lib/tests diff and new-test scan print nothing for labels, bypass flags and hardcoded secret patterns |
| After fix rounds | Pass | Eleven files 382 passed (382), typecheck exit 0; the pre-fix library failed 17 of 59 in `approval-run-path` and `dispatch` |
| After third round | Pass | Nine files 417 run: the first run failed 1 (`request-queue` found `args-invalid` missing from `FAILED_RUN_REASONS`, a gap from the second round), fixed with the list entry and a quarantine row; `request-queue` then 68 passed (68), the other eight files 349 passed; typecheck exit 0. Against the old lib 6 of the new tests failed |
| After fourth round | Pass | Nine files 422 passed (422), typecheck exit 0; the four new tests (release on builder throw, release on gateway unavailable, release only on a matching instant, stop re-read before the spend) fail on the previous library |
| Spec validator | Pass | `validate.sh ... --strict` prints `RESULT: PASSED` from the final state |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:deviations -->
## Deviations

- The whole vitest suite and `tests/channel-approval.vitest.ts` were not run because the builder brief limits tests to the named files; their green state is left to the coordinator's merge gate.
- `USER-GUIDE.md` was edited outside the phase's Files to Change to close `CHK-041`: it now names the four ungated kinds and their refusals, and its section 4.3 example no longer says `deploy` is in no word list, which this phase made false.
- `run-context.ts` was edited outside the Files to Change to register the approval refusal causes the resume path returns.
- The binding covers the arguments the approval shows; what the resumed child then does with them is not policed, as the amended spec's Out of Scope says.
- `tests/runner.vitest.ts` changed one expectation: a parked merge question now shows `Arguments: {}`, because merge is an ungated kind.

<!-- /ANCHOR:deviations -->
