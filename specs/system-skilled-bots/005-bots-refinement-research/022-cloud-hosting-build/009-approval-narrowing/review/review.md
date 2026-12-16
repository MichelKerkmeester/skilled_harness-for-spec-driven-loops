# Adversarial Review: Phase 9 approval-narrowing

- Diff reviewed: `worktrees/679-bots-claude-code-dark-match..HEAD` (HEAD `5902514c5527195155faa95ff59d7bb0f4d59cfd`)
- Spec docs read first: `spec.md`, `acceptance-criteria.md`, `implementation-summary.md`
- Scope of review: the four changed runtime library files, the new test file, the updated USER-GUIDE, and the runner/answer/needs-you paths they plug into.

## Verdict

The library seam is mostly careful, and the channel-only standing-grant refusal works. The build is not ready to close: the approval binding and the use-time check are never called by production code, so the vulnerability the phase exists to close is still live, while acceptance criteria AC-001, AC-002 and AC-005 are marked `Met` on the strength of tests that only call the unreferenced library functions. Two argument-handling defects can also bypass the binding if the seam is wired as-is.

## Acceptance-criteria audit

| AC | Status in this review | Evidence |
|----|-----------------------|----------|
| AC-001 (REQ-001 reuse refused) | **Does not hold in the product** | `tests/approval-narrowing.vitest.ts:229` proves `useApproval` refuses a second call sequentially, and it would fail on the old code (no such export). But `useApproval` has no production caller: `rg -n "useApproval"` finds only `lib/needs-you.ts:820` and tests. No run, resume, action or CLI path calls it. |
| AC-002 (REQ-002 mismatch refused) | **Does not hold in the product**; library holds for ordinary JSON | `tests/approval-narrowing.vitest.ts:247` proves mismatch without spend and the reordered-key match. `useApproval` is unreferenced in production (same as AC-001). Separate canonicalization collisions break "different arguments never hash the same" (F-002). |
| AC-003 (REQ-003 terminal-only always) | Holds in code; test would fail on old code | `answer.ts:454-462` refuses `ctx.surface === 'channel'` with `grant-terminal-only` before any write; `resolveSurface` (`answer.ts:289-294`) maps bare `channel` and every `channel:<name>` including `channel:terminal` to `kind: 'channel'`. `tests/approval-narrowing.vitest.ts:326` asserts refusal for `channel` and `channel:telegram` and success for `terminal`; old code allowed channel always. Ad-hoc check also refused `channel:terminal`, declaration-token and legacy-kind items (see below). |
| AC-004 (REQ-004 gated kinds unchanged) | Test files pass, but "exactly as before" is not true | `answer.vitest.ts` and `channel-approval.vitest.ts` pass unchanged (this review ran both: 204 passed across six files). However adding `merge`/`deploy` to the classifier changes `mentionedKinds`/`grantKinds` and breaks some existing gated-kind grant matches (F-005). Builder's evidence had not run `channel-approval.vitest.ts`; this review did, and it is green. |
| AC-005 (REQ-005 arguments shown) | **Does not hold in the product**; library holds | `tests/approval-narrowing.vitest.ts:168` and `:192` prove `prepareApprovalItem` renders args and truncates over 2 KB. `prepareApprovalItem` also has no production caller; `runner.ts:2615-2645` writes the item without calling it, so a real parked item of kind `send` still has no arguments in its question. |

## Answers to the review questions

### 1. Does every `Met` criterion hold in code and in a test that would fail on the old code?

No. AC-003 and the library-level assertions of AC-001/AC-002/AC-005 are backed by tests that fail on the old tree (the exports do not exist; channel always used to succeed). But AC-001, AC-002 and AC-005 are only demonstrated against functions that production never calls. `rg -n "prepareApprovalItem|useApproval|checkApprovalUse"` finds:
- `lib/approval-ladder.ts` (definitions only),
- `lib/needs-you.ts:18,454,820` (imports/definitions only),
- `tests/approval-narrowing.vitest.ts` (the only callers).

`lib/runner.ts:2615-2645` still constructs and writes an unbound item (no `argsDigest`, no `nonce`, no `nonceSpentAt`, question not rendered), and no resume/action path consumes the approval. The implementation summary itself records this in Deviations ("`runner.ts` does not yet call `prepareApprovalItem` or `useApproval`"), yet AC-001/002/005 claim `Met` with closeable `Yes`. The product behavior those criteria describe is absent; F-001.

### 2. Can a spent nonce be reused through any path?

- **Ordinary race between two uses**: `useApproval` takes the existing item lock (`needs-you.ts:822-825`) and re-reads under it (`:827`), then writes `nonceSpentAt` atomically via `writeStateAtomic` (temp + fsync + rename in `atomic-state.ts`) before returning. Two callers in one process are synchronous; two processes serialize on the lock. No ordinary double-pass found. Residual pre-existing observations: the 60 s stale-lock reclaim in `acquireItemLock` (`needs-you.ts:858-1026`) could reclaim a live lock if a holder is stalled >60 s, and `useApproval` does not CAS the write against the old item—both worth a real concurrency test (O-002, O-003).
- **Torn write**: `readNeedsYouItem` returns `item-invalid`/`item-missing`/`item-unreadable`, and `useApproval` maps every read failure to `approval-unreadable` (`needs-you.ts:827-828`); the test at `approval-narrowing.vitest.ts:296-298` covers a torn JSON file. Atomic write means readers see old or new complete file. Holds.
- **Re-ask / re-bind**: On an item that already carries `argsDigest` or `nonce`, `prepareApprovalItem` returns it unchanged (`needs-you.ts:456`), so a second prepare does not mint a new nonce or reset `nonceSpentAt`. However, for an item with **no `grants` object** (legacy item), rendering arguments into `question` can change its classified kind to a gated kind (e.g. args containing `delete`), after which `useApproval` treats the kind as gated and returns `ok` with `checked: false` forever without ever spending the nonce. Reproduced: first and second `useApproval` both `ok: true`, `nonceSpentAt` null (F-003). Also `prepareApprovalItem` has no state guard and will bind an already-answered item, changing the question after approval; a legacy answer `"no"` with no stored scope is normalized to `scope: 'once'` (`needs-you.ts:500-501`), so it can become an approvable bound item (F-004).
- **`answerByGrant`**: it only writes when `item.answer === null` (`needs-you.ts:783`), re-reads under the same lock, and spreads the item preserving `nonceSpentAt`; it does not mint or reset a nonce. No reuse path found through it. Note an auto-answered item is left unspent until the single use, and `answerByGrant` does not itself call `prepareApprovalItem`; if future wiring binds items after `answerByGrant` writes the answer, a post-answer binding would let arbitrary arguments be approved (F-004).

### 3. Can arguments that differ hash the same?

Yes, several ways (F-002, verified with `tsx` against `canonicalArguments`/`argsDigestOf`):
- `canonicalArguments(JSON.parse('{"__proto__":{"to":"evil"}}'))` returns `"{}"`, identical digest to `{}`. `{"a":1,"__proto__":{"x":1}}` returns `"{"a":1}"`, identical digest to `{"a":1}`. Cause: `sorted` is `{}` and `sorted[key] = record[key]` (`approval-ladder.ts:140-141`); assigning the own key `__proto__` invokes the prototype setter and drops the property. The raw JSON string still contains `"__proto__"`, so a consumer that serializes or inspects own properties sees different arguments than the digest/preview bound.
- `{a: undefined}` vs `{}` → both `"{}"`.
- `[undefined]` vs `[null]` → both `"[null]"`.
- `{a: NaN}`, `{a: Infinity}`, `{a: -Infinity}` vs `{a: null}` → all `{"a":null}`.
- `new Map([["a",1]])`, `new Set([1])`, functions, symbols and objects whose `toJSON()` returns `undefined` all collide with `{}`. `-0` vs `0` also collide (JSON canonicalization).
- **Key order** is correct for ordinary objects, recursively, including objects nested in arrays (verified).
- **Unicode**: NFC `"é"` and NFD `"e\u0301"` hash differently (false mismatch at worst, not a collision); lone surrogates are escaped and distinct from U+FFFD. No collision found here.

### 4. Can a channel answer get a standing grant for send, merge, deploy or credentials by any route?

No route found for an ungated kind:
- Bare `channel` with no origin: `resolveSurface('channel')` returns `kind:'channel'` and `answer.ts:458` refuses `grant-terminal-only`; test covers it.
- Named channels (`channel:telegram`, etc.): same refusal; test covers `channel:telegram`; ad-hoc check covered `channel:slack`.
- Terminal transport: `lib/channel-terminal.ts:234` passes `surface: 'channel:terminal'`. `isAnswerOrigin('channel:terminal')` is true and `resolveSurface` maps it to kind `channel`, so an always request is refused `grant-terminal-only` (ad-hoc observed). Note the terminal transport never passes `scope` at all today, so it cannot request always anyway.
- Declaration token: for `grants: null`, `ungatedKindOf` uses `classifyAction(item.question)`, which strips/includes `[ACTION: ...]`; `[ACTION: send]`/`[ACTION: credentials]` questions are refused `grant-terminal-only` (ad-hoc observed). When `grants` exists, `ungatedKindOf` trusts `grants.kind`; a mismatched item with `grants.kind:'post'` and send words writes a `post` grant (gated), never an ungated grant. Legacy `grants.kind:'other'` on a deploy question is refused `grant-kind-too-wide` by `writeStandingGrant` (`state-root.ts:542`).
- Caveat: a legacy item with `grants: null` whose rendered question from `prepareApprovalItem` flips to a gated kind can get a channel `always` grant for that gated kind (e.g., `delete`), not for the ungated kind it started as—same root cause as F-003.

### 5. Do gated kinds behave exactly as before?

Not exactly (F-005). Why:
- Adding `merge` and `deploy` at the end of `CLASSIFIER_KINDS` (`action-kind.ts:31`) means `matchedKinds`/`wordKind` return the earlier kind for any question that already matched one of the six, so existing non-`other` kinds are unchanged. Questions that previously fell to `other` now classify as `merge` or `deploy` (e.g., `"Merge the fix branch?"`, which is even in `tests/needs-you.vitest.ts:54`; intended behavior).
- Declaration tokens: `[ACTION: deploy]`/`[ACTION: merge]` were previously refused `action-kind-invalid`; now accepted. New eligibility, not a regression for existing valid questions.
- Grant matching **is** changed through `mentionedKinds` (`action-kind.ts:254-257`): the new `mentionPattern` matches inflections (`deployment`, `merged`, `redeploy`). Runner eligibility requires `named.length === 1` (`runner.ts:2582-2591`). Example observed: `"Pay the invoice for the server deployment?"` still classifies `pay`, `grantKinds` is `['pay']`, but `mentionedKinds` is now `['pay','deploy']` (was `['pay']`), so an existing `pay` standing grant that used to answer now parks the question for the operator. Likewise `"Send the report and deploy the build?"` moves from grant-eligible to operator-only (USER-GUIDE documents the deploy case, but the blanket REQ-004 "gated kinds behave exactly as before" is false and untested).

### 6. Does the argument preview truncate safely?

The byte truncation itself is safe:
- `previewOf` (`needs-you.ts:415-425`) iterates code points with `for...of`, counts UTF-8 bytes per code point, and stops before exceeding 2,048 bytes; it never splits a surrogate pair or emits invalid UTF-8 (verified with 1,200 `é` and 600 `😀`: preview is 2,048 / 2,046 bytes, valid, no replacement chars).
- It can cut in the middle of a JSON escape sequence (e.g. at a trailing `\` of `\"` or inside `\uXXXX`) and can split a grapheme cluster; that is a display/readability wrinkle under a clearly marked "truncated" note, not a digest break—the digest covers all bytes, and the argument preview is only appended text. The existing test only exercises ASCII (`approval-narrowing.vitest.ts:193-206`), so multibyte behavior is untested.
- Helpers `renderApprovalQuestion` and `argsDigestOf` each call `canonicalArguments(args)` separately (`needs-you.ts:438,460`); a `toJSON`/getter with side effects can make the shown preview disagree with the hashed value. Combine canonicalization once or require plain JSON data (part of F-002's fix).

## Findings

### F-001 — P0 — `runner.ts:97,2615-2645`, `needs-you.ts:454,820`
**Failure scenario:** The approval binding is completely unwired in production. A real bot parks an ungated question via `runner.ts:2615-2645` and writes an item without `argsDigest`, `nonce`, `nonceSpentAt`, or rendered arguments; nothing on resume or before an external send/merge/deploy/credential action calls `useApproval`. Therefore a permitted `send` approval can still be replayed for different arguments in production, and no operator sees the arguments in the prompt, despite REQ-001/002/005 and AC-001/002/005 marked `Met`. All 12 new tests call the dead library seam directly; none runs through `runBot`, a resume, or a CLI answer path.
**Fix:** Call `prepareApprovalItem` before writing the item (and before `answerByGrant` answers a bound item), carry the nonce through the resumed run/action path, and call `useApproval` before the ungated action executes, propagating `approval-reused`/`approval-args-mismatch`/`approval-unreadable` as refusals. Add an end-to-end test that parks an ungated question, checks the rendered question and binding fields, runs the action once, and asserts the second use is refused. Because `runner.ts` is outside the packet's declared Files to Change, amend the spec/scope rather than silently leaving the deviation; keep AC-001/002/005 `Unmet` until wired.

### F-002 — P1 — `approval-ladder.ts:135-147` (digest at `:154-156`)
**Failure scenario:** `canonicalArguments` maps distinct argument sets to the same canonical JSON and therefore the same `argsDigest`: (a) an own `__proto__` key is dropped because `sorted` is a normal object and `sorted[key] = record[key]` invokes the prototype setter—`{"__proto__":{"to":"evil"}}` hashes as `{}` and `{"a":1,"__proto__":{"x":1}}` hashes as `{"a":1}`, while the original object still carries the own `__proto__` property for any consumer that reads/serializes own keys; (b) `{a: undefined}` vs `{}`, `[undefined]` vs `[null]`, `{a: NaN}/{a: Infinity}` vs `{a: null}`, non-JSON values (`Map`, `Set`, functions, `toJSON` returning `undefined`) vs `{}`. An approved call with one argument object can therefore pass `checkApprovalUse` for a different effective argument object.
**Fix:** Build sorted objects with `Object.create(null)` or `Object.defineProperty` so `__proto__` is an own key; reject non-JSON values and non-finite numbers/undefined (or tag them explicitly) instead of letting `JSON.stringify` silently coerce/drop them; reject cycles. Add tests asserting distinct digests for the collision cases above (and keep the key-order tests).

### F-003 — P1 — `needs-you.ts:405-409,454-463` (also `answer.ts:301-307,416-423`)
**Failure scenario:** For an item with `grants` absent/null (legacy items the spec says must still read), `prepareApprovalItem` appends the canonical arguments to `item.question` and later `approvalKindOf`/`ungatedKindOf`/`answeredGrant` reclassify that rendered question. If the argument text contains a word from an earlier-ranked kind, the item's kind changes. Example reproduced: original question `"Send the report?"`, args `{to:"ops@example.com", subject:"Please delete the old archive"}`; after prepare, `classifyAction(question)` returns `delete` (gated, earlier than `send` in `CLASSIFIER_KINDS`). `answerItem` writes `grants.kind: "delete"`; `useApproval` derives kind `delete` via `approvalKindOf`, `checkApprovalUse` returns `{checked:false}` because the kind is gated, and `useApproval` returns `ok:true` on every call with `nonceSpentAt` still null—unlimited reuse of the same nonce and digest, with no mismatch check. The same mutation can change `ungatedKindOf` for channel `always` decisions.
**Fix:** Never derive the action kind from an argument-rendered question. Capture/persist the kind (or a separate original question) before rendering, or store the argument preview in a separate display field rather than mutating `question`, and make `approvalKindOf`/`ungatedKindOf` use the stored kind; add a regression test with a `grants:null` item whose arguments contain another kind's words.

### F-004 — P2 — `needs-you.ts:454-463,495-503` (and `approval-ladder.ts:205-206`)
**Failure scenario:** `prepareApprovalItem` does not check item state. It will bind an already-answered item (including an item whose answer was stored before scopes existed as `"no"` with no `scope`, which `normalizeAnswer`/`readNeedsYouItem` fills in as `scope: 'once'`), changing the question to show new arguments the operator never saw and setting a digest/nonce for them. A later `useApproval` then treats that post-answer binding as approved. It also means a legacy `"no"` answer can become usable once the missing-grants path is wired.
**Fix:** Make `prepareApprovalItem` bind only unapproved, unspent, open items (return a refusal/throw otherwise), reject an item that already has `answer` or `nonceSpentAt`, and have `checkApprovalUse` reject legacy answers whose text is a NO even if the stored scope is missing; add tests for answered/denied legacy items.

### F-005 — P2 — `action-kind.ts:21-31,189-216,240-268`, `runner.ts:2581-2591`
**Failure scenario:** REQ-004 ("Action kinds outside the ungated list behave exactly as before") is not met for standing grant matching. `mentionedKinds` now includes `merge`/`deploy` (including `deployment`/`merged`/`redeploy` via the mention stems). A gated-kind question such as `"Pay the invoice for the server deployment?"` still classifies `pay` and `grantKinds` still returns `['pay']`, but `mentionedKinds` is now `['pay','deploy']` instead of `['pay']`, so `named.length === 1` is false in `runner.ts:2582-2591` and an existing live `pay` grant no longer auto-answers. `"Send the report and deploy the build?"` similarly breaks a send grant. The safer behavior is understandable (a send grant must not authorize deploy), but it is a behavior change that contradicts the spec's exactness clause and is untested; only the USER-GUIDE example was updated.
**Fix:** Either amend REQ-004/AC-004 and the docs to state the intentional gated-grant eligibility change, and add a test for the pay/send-with-deploy examples, or scope the new mention words so they only affect ungated classification/eligibility without changing gated grant matches (while preserving the no-send-grant-for-deploy safety property).

### F-006 — P2 — `tests/approval-narrowing.vitest.ts:129-391`, `tests/needs-you.vitest.ts` (unchanged)
**Failure scenario:** The new test file misses the paths where the defects live: no test calls the production runner/resume path (F-001); no concurrent two-process `useApproval` race test (NFR-S01); no test of `prepareApprovalItem` on a `grants:null` item with cross-kind argument text (F-003) or on an answered item (F-004); no canonicalization collision tests (`__proto__`, undefined, NaN, Map, undefined-in-array) (F-002); no validation tests for the newly accepted/rejected `argsDigest`/`nonce`/`nonceSpentAt` combinations (`needs-you.ts:348-368`); no `channel:terminal` or declaration-token channel-always test; no multibyte/escape-boundary preview test; no test of the gated-grant mention regression (F-005). This lets the suite stay green while the requirements are unmet.
**Fix:** Add the above cases, including at least one end-to-end parked-item test that would fail on the pre-change tree for the right behavioral reason rather than only due to a missing export.

## Observations

- **O-001 — Lock/race residual:** The item lock (`needs-you.ts:944-1027`) is pre-existing. Two concurrent `useApproval` calls should serialize, but the stale reclaim path has a narrow restore window (`renameSync` then `linkSync`/`unlinkSync` at `:997-1021`) where a fresh lock could be displaced, and a holder stalled past the 60 s stale bound could lose the lock. `useApproval` also trusts its read-modify-write without re-checking the old `nonceSpentAt` (no CAS). No ordinary-path reuse found; worth a concurrency test and eventually a compare-and-set on spend.
- **O-002 — Crash window:** `useApproval` writes `nonceSpentAt` before returning the approval, so a crash after the write and before the external action runs leaves the approval spent and the action not done. That is the safe direction (never both done and reusable) but not literally NFR-R01's "leaves the nonce unspent"; clarify the wording.
- **O-003 — Channel transports:** Current channel adapters call `answerItem` without `scope`/`expires`, so they cannot request `always` at all; the refusal test exercises the library surface directly. That is fine for defense in depth, but an end-to-end channel test is still missing. `channel:terminal` is locally the terminal transport yet maps to `kind:'channel'` and is refused for ungated always; confirm that is intended for the local terminal transport.
- **O-004 — Validation gaps:** `validateNeedsYouItem` accepts binding fields on gated-kind items and does not require `answer`/`grants` consistency beyond existing checks; new field validation branches at `needs-you.ts:348-368` are untested. The out-of-scope doc `lib/README.md:66` and comments in `action-kind.ts:301,305` still say "seven" action kinds / six word lists, now stale (six classification words plus merge/deploy = eight).
- **O-005 — Accepted deviations:** `tests/answer.vitest.ts` is unchanged as required; `USER-GUIDE.md` was edited outside the Files to Change (documented in implementation-summary Deviations) and now documents the deploy grant-eligibility change. `runner.ts` not calling the seam is also documented as a deviation, but that deviation defeats the phase's handoff criteria and should not close as `Complete`.
- **O-006 — Preview display:** Truncation can end mid-JSON-escape or mid-grapheme, and the note/ellipsis adds text beyond the 2 KB shown; no invalid UTF-8 and no digest ambiguity beyond the canonicalization issue in F-002.

## Verification run (this review)

- Throwaway `HOME`/`SKILLED_BOTS_STATE_ROOT` under a new `$TMPDIR` folder, deleted after.
- `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/home SKILLED_BOTS_STATE_ROOT=$TMPROOT/state npx vitest run --no-coverage tests/approval-narrowing.vitest.ts tests/answer.vitest.ts tests/needs-you.vitest.ts tests/approval-ladder.vitest.ts tests/action-kind.vitest.ts tests/channel-approval.vitest.ts)` → 6 test files passed, 204 passed (204), 0 failed, exit 0.
- `npm run typecheck` in the same runtime with the same throwaway env → exit 0, no diagnostics.
- Ad-hoc `tsx` probes confirmed the canonicalization collisions (F-002), the grants-null reclassification/nonce-reuse bypass (F-003), post-answer binding (F-004), channel-always refusals including `channel:terminal`/declaration tokens, the gated grant-match change (F-005), and multibyte preview truncation (Observation O-006). No repository files other than this review were written.

Review status: changes-needed
COUNTS p0=1 p1=2 p2=3

## Current verdict (after review-7)

Later rounds were reviewed in `review-2.md` to `review-7.md`. Review-7 found R6-001 and R6-002 fixed and no new finding; the runner-crash window between the spend and the child is accepted out of scope by the operator. The counts below supersede every earlier count in this file.

Review status: clean
COUNTS p0=0 p1=0 p2=0
