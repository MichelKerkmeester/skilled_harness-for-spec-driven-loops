# Adversarial Review: 012-team-roles

- **Reviewer**: adversarial code reviewer (leaf implementer)
- **Date**: 2026-12-16
- **Change**: `git diff worktrees/679-bots-claude-code-dark-match..HEAD` (HEAD `2c3444abe0e`)
- **Scope**: team roles build: per-bot owners, per-kind approvers, definition approval actor, per-owner vault namespaces
- **Verification run**: six named test files (`tests/team-roles.vitest.ts`, `tests/channel-link.vitest.ts`, `tests/approval.vitest.ts`, `tests/answer.vitest.ts`, `tests/command-assets.vitest.ts`, `tests/cli-golden-output.vitest.ts`) with throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT`: **6 files passed, 132 tests passed, 0 failed, exit 0**. `npm run typecheck` in `.skilled/skills/system-skilled-bots/runtime`: **exit 0**, no diagnostics. Whole suite was not run (worker ban).

---

## 1. Answers to the review questions

### 1.1 Do the `Met` criteria hold in code and in a test that would fail on the old code?

| Criterion | Code holds? | Test fails on old code? | Evidence / caveat |
|-----------|-------------|-------------------------|-------------------|
| AC-001 (REQ-001) | Yes for the schema 2 answer path | Yes (inferred from the pre-diff `readRoster`, which rejected `schemaVersion: 2`, so the old answer returned `channel-roster-missing` instead of `not-approver-for-kind`) | `answer.ts:393-396` pre-lock membership, `answer.ts:469-479` kind check after lock; `team-roles.vitest.ts:59-86` asserts refusal reason and item left open, then alice accepted. |
| AC-002 (REQ-002) | Yes for valid schema 1 files | No: this is a regression guard and passes on old code too | `channel-link.ts:113-129` keeps schema 1 validation; `channel-link.ts:211` returns `approver` for schema 1 regardless of scope; `team-roles.vitest.ts:88-102`; `channel-link.vitest.ts` 17 tests pass. Caveat: damaged schema 1 roster now yields `roster-unreadable` instead of `roster-missing`, and chat start transports mishandle it (F-05). |
| AC-003 (REQ-003) | Yes for definition approvals | Yes (old approval files lacked `approvedByActor`) | Every `approveDefinition` call passes `actor`: `installer.ts:1426,1706,1794,1807`, `runner.ts:1814`; `approval.ts:199-200` always writes it; `approval.ts:223` accepts absence, rejects blank/non-string. `team-roles.vitest.ts:241-315` covers install/enable/manual-run/direct/legacy. |
| AC-004 (REQ-004) | Yes for the tested `cli-claude-code` path; **not complete for REQ-004 broadly** | Yes (old `withLoginToken` read the shared vault) | `team-roles.vitest.ts:319-351` verifies alice token and `owner-credential-missing` with shared token still present. Broader gaps: torn roster fails open to shared vault (F-01), exported host keys override owner token (F-03), unmapped executor kinds skip owner lookup (F-04). |
| AC-005 (REQ-005) | Yes | N/A (docs criterion) | `USER-GUIDE.md:1641,1643,1653` match `approvers`. Doc contradiction at `USER-GUIDE.md:1612` vs `1643` noted in Observations. |

### 1.2 Can an actor not listed as an approver for a kind approve it on any path?

- **Gate paths**: `answerItem` performs an unscoped roster-membership check before the lock (`answer.ts:393-396`) and the kind-scoped check after reading the item under the lock (`answer.ts:469-479`). CLI `bots answer` (`bots.cjs:1425-1439`), every channel transport (`channel-*.ts` call `answerItem` with the link actor and a `surface`), web push, email, ntfy presses (`channel-ntfy.ts:888-901`), and review/standing-grant *creation* all go through this path.
- **Refusal named/tested**: `answerItem` returns the named reason `not-approver-for-kind` and the test at `team-roles.vitest.ts:59-86` covers direct `answerItem` on `surface: 'channel'`. Chat surfaces do **not** test or display the message (F-05); `tasks.md:133` overclaims that the CLI/answer refusals have passing tests.
- **Bypass found**: a standing grant auto-answers an item via `answerByGrant` (`needs-you.ts:813-858`, called from `runner.ts:2720,2788`) with no `isApprover` re-check for the grant's actor/kind, and `rosterRemove` does not revoke grants. A grant-holder no longer listed for that kind can still approve through the grant (F-06).
- **Definition approvals**: `install`/`enable`/manual-run write definition approvals without consulting per-kind approvers. That matches the spec scope ("answer path"), and scheduled runs only check an existing approval (`runner.ts:1783-1786`); they do not write approvals.

### 1.3 Owner fallback when a bot has no owner or a kind has no approvers

- Schema 2 behavior in `isApprover` (`channel-link.ts:211-216`): a member must still be on the roster (`onRoster`, line 209); if the kind list is absent/empty, only `entry?.owner ?? roster.owner` returns `approver`; everyone else returns `not-approver-for-kind`. If the bot has no entry, only the top-level roster owner is allowed. The fallback does **not** widen to all members or to the top-level owner when a per-bot owner exists. Verified by `team-roles.vitest.ts:104-136`.
- Caveat: a per-bot owner who is not also in top-level `members`/`owner` is refused `answer-not-approver` (line 210), even though they are named as the bot owner; the fallback then locks the bot to nobody. The tests always put the per-bot owner in `members`. This is fail-closed but worth noting (Observation).
- `team-roles.vitest.ts:112` defines `claude-ok` (owner alice, no approvers) but never asserts its fallback; only `manual-ok` and its absent `delete` kind are asserted.

### 1.4 Torn/half-written roster and fail-closed readers

- `readRosterResult` (`channel-link.ts:93-160`): partial JSON, non-object, wrong `schemaVersion`, invalid `owner`, non-array `members`, non-object `bots`/entry, non-object `approvers`, non-array kind list, non-string approver actor all return `roster-unreadable`. `isApprover`, `answerItem`, `startLink`, and `linkNtfyReplyTopic` return/refuse `roster-unreadable`.
- Duplicate actors in `members` or approver lists are harmless: `includes`/`Set` dedupe them and no wider authority results. Non-string entries in `members` (schema 1 and 2) are silently skipped, preserving old schema 1 behavior; non-string approver names are rejected as unreadable (line 149).
- **Not all readers fail closed**:
  - `credentialOwnerFor` (`channel-link.ts:239-245`) collapses `!read.ok` to `null`, and `withOwnerLoginToken` (`dispatch.ts:1543-1544`) treats `null` as "use shared vault / exported env". A torn roster on a multi-owner host therefore falls back to shared credentials (F-01).
  - `bots channel roster list` (`bots.cjs:2523-2528`) calls `readRoster`, gets `null` for a torn roster, prints `no roster` and exits 0; `channel-setup.ts:510-513` also treats a torn roster as missing and its apply path calls `rosterAdd(owner)`, which replaces the torn schema 2 file with a fresh schema 1 empty-members roster.
  - Safe owner string is not validated: a schema 2 owner like `../bob` passes parsing and later throws `owner-invalid` in `ownerSecretsFolder` (F-08).
  - JSON keys `__proto__` collide with plain object assignment in `readRosterResult` (F-09).

### 1.5 Schema 1 compatibility and schema 2 refusal scope

- Valid schema 1 files parse exactly as before: `schemaVersion` absent or 1, owner non-empty string, `members` optional array, non-string member entries skipped, extra fields (including `bots`) ignored; `channel-link.ts:113-129` matches the pre-diff logic. `rosterAdd`/`rosterRemove` write schema 1 for schema 1 inputs (`nextRoster`, lines 292-298). `isApprover` returns `approver` for on-roster actors regardless of scope on schema 1 (line 211). The schema 1 test passes.
- One behavior change on damaged schema 1 files: `isApprover` now returns `roster-unreadable` instead of `roster-missing`. That is required for answers by NFR-R01, but `mayStartFromChat` (`channel-link.ts:280-290`) propagates the new value and chat transports only handle `roster-missing`/`not-approver`, so a damaged schema 1 roster gets a misleading verb-refused reply on start (F-05).
- Schema 2 rejects only new malformed shapes and enforces per-kind/owner rules; it does not turn valid schema 1 into a refusal. The only schema 2 widenings/refusals are documented in code/tests; no unexpected schema 1-valid/schema 2-refused case found beyond the intended per-kind list.

### 1.6 Is `approvedByActor` recorded on every approval path?

- **Definition approvals**: yes. `approveDefinition` always sets `approvedByActor` (`approval.ts:199-200`) using explicit actor, else `osActor() ?? 'unknown'` (`approval.ts:165-172`). Every call site passes an actor: install (`installer.ts:1426,1706`), enable (`1794,1807`), manual run (`runner.ts:1814` with `seed.actor`, resolved from `--as`/pinned/OS at `runner.ts:1669-1672`). Legacy approval files without the field still read (`approval.ts:223`, test lines 279-299).
- **Channel replies and resumed runs**: they do not write a `DefinitionApproval` at all. Channel answers record `answer.by` and `seed.answeredBy` through the existing `answer.ts:543,563` and `runner.ts:1890` mechanisms, not `approvedByActor`. No missing `approvedByActor` write was found in any definition-approval path. There is no test exercising `approvedByActor` through a channel reply or a resumed run (and none is produced by those paths).
- Note: invalid explicit `actor` throws from `approvalActor` (`approval.ts:168`); `runBot` catches and records `approval-unwritten` (`runner.ts:1816-1819`), while installer passes only normalized/`null` actors.

### 1.7 Cross-owner credential namespaces

- Lookup selection is by roster (`credentialOwnerFor` -> `ownerForBot`), and the folder is `<identity>/secrets/owners/<owner>/` (`secrets.ts:309-317`). Keychain accounts derive from the real path of that folder (`secrets.ts:246-249`), so the tested owner namespace does not collide with the shared keychain account. `ownerSecretsFolder` rejects unsafe path segments.
- **Can one owner read/write another's namespace?** At the runtime API level yes: `setSecret`/`forgetSecret`/`resolveSecret`/`listSecrets`/`knownSecretValues` take a caller-supplied `owner` (`secrets.ts:871-883,937-938,957-961,1004-1018,1036-1041`) with no check that `setBy` (or any caller actor) matches `owner`, and no roster authorization. The CLI has no `--owner` flag (`secret` options only `store`, `bots.cjs:425,893-907`), so owners cannot provision their own namespace via the documented CLI and the only current callers are tests/runtime. See F-07.
- Also, owner-scoped secret values are not included in the known-secret scanner (F-02), so an owner token can leak into output/answers unscanned.

### 1.8 Does the ntfy path fail closed?

- Link path: `linkNtfyReplyTopic` checks `isApprover` (`channel-ntfy.ts:418-423`) and now refuses `roster-unreadable`; it fails closed for missing/unreadable/non-approver.
- Answer path: ntfy presses go through `answerFromChat` -> `answerItem` (`channel-ntfy.ts:878-904`), so the roster and per-kind checks run. On any reply with `reason !== null` or `text === null` (including `not-approver-for-kind` and `roster-unreadable`), `takePress` sends a refusal notice named `outcome.value.reason` and does **not** burn the token (`channel-ntfy.ts:906-915`). That is fail-closed and named.
- Gap: no test covers the new `roster-unreadable` or `not-approver-for-kind` behavior on ntfy; other chat transports do not surface these reasons at all (F-05).

---

## 2. Findings

### F-01 [P1] Torn roster falls back to shared/host credentials instead of failing closed

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:239-245`; `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1542-1544`; runner caller `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2112-2119`
- **Failure scenario**: A schema 2 roster on a multi-owner host is half-written/partial JSON or contains a wrong type. `readRosterResult` returns `roster-unreadable`, but `credentialOwnerFor` returns `null` on `!read.ok`, and `withOwnerLoginToken` treats `null` as the single-owner/schema 1 case and calls `withLoginToken` against the shared vault (and leaves an exported host token in env). A scheduled or manual run of alice's bot then runs with the shared host credential or exported token instead of refusing, defeating REQ-004's owner isolation and NFR-R01's fail-closed intent.
- **Fix**: Keep the roster-read refusal distinct from "single-owner/absent". Return a `Result`/refusal from `credentialOwnerFor` (e.g. `roster-unreadable`) when `readRosterResult` fails, propagate it out of `withOwnerLoginToken` as a refusal cause (add `roster-unreadable` to `REFUSAL_CAUSES` or reuse an operator refusal), and refuse before dispatch. Keep the shared-vault path only for valid schema 1, missing roster, or a single-owner schema 2 roster. Add a test that tears the roster after setting a shared token and asserts the run refuses without starting a child.
- **Fixed**: F-01 fixed — `credentialOwnerFor` now refuses torn rosters and `withOwnerLoginToken` propagates `roster-unreadable` before dispatch (`.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:242`, `lib/dispatch.ts:1559`, `lib/run-context.ts:87`).

### F-02 [P1] Owner-namespace secrets are omitted from the known-secret scan, so owner tokens can leak

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:475-482`; `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:1036-1053`; callers `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts:514`, `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:464`, `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2181`, `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1280`, `.skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:432`
- **Failure scenario**: On a multi-owner host, alice's `claude-code-oauth-token` lives only in `secrets/owners/alice/` (`setSecret` with `owner` writes there, `secrets.ts:883-885`). `collectAllKnownSecrets` calls `knownSecretValues(stateRoot, identity, { env })` with no `owner`, so it reads only the shared `secrets/index.json`. Any string check via `findSecretLiteral` (answer text, bot body/AGENTS/memory/request prompt, outgoing delivery, conversation title, memory proposal) does not know alice's token and will not refuse or redact it. A bot that echoes its owner token in its final answer or a `remember` fact leaks the credential past all the existing secret guards; the code comment at `dispatch.ts:462-467` explicitly promises every stored value joins the map.
- **Fix**: Have `collectAllKnownSecrets` include every owner namespace (enumerate `secrets/owners/*` or pass the roster owners) with distinct keys like `vault:owners/<owner>/<name>`, and fail closed with `secret-store-unreadable` if any owner index is unreadable. Add a test that stores an owner token and asserts a bot body/answer/delivery containing it is refused/withheld.
- **Fixed**: F-02 fixed — `knownOwnerSecretValues` scans every `secrets/owners/*` namespace with distinct keys and fails closed, wired into `collectAllKnownSecrets` (`.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:1069`, `lib/dispatch.ts:478`).

### F-03 [P1] Exported host provider keys survive on a multi-owner host and override the owner credential

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1537-1558` (combined with the precedence documented at `dispatch.ts:99-105`)
- **Failure scenario**: `withOwnerLoginToken` returns `{ ...env, [credential.env]: stored.value }` (`dispatch.ts:1558`), preserving every other environment variable. Claude Code takes `ANTHROPIC_AUTH_TOKEN`/`ANTHROPIC_API_KEY` over `CLAUDE_CODE_OAUTH_TOKEN` (`dispatch.ts:100-101`), and Codex takes `CODEX_API_KEY` over `OPENAI_API_KEY` (`dispatch.ts:101-102`); the executor env allowlist passes `ANTHROPIC_*`, `OPENAI_*`, `CODEX_*`, `AZURE_OPENAI_*` through (`system-deep-loop/.../executor-audit.ts:167-185`). On a shared host where the operator's shell/launchd environment exports `ANTHROPIC_API_KEY` or `CODEX_API_KEY`, alice's run starts with both the owner token and the host key and uses the host key, violating the "never falling back to a shared or exported host token" claim and D2 (each person's own keys).
- **Fix**: On the multi-owner owner-scoped branch, remove all provider credential variables (for the kind's relevant allowlist / `METERED_KEYS` plus `ANTHROPIC_*`, `OPENAI_*`, `CODEX_*`, `AZURE_OPENAI_*`, `MISTRAL_API_KEY`) from the env before setting the owner credential; alternatively build the child env from an allowlist that excludes provider credentials on multi-owner hosts. Add a test with an exported host `ANTHROPIC_API_KEY` plus an owner token that asserts the host key is absent and the owner token is the one used.
- **Fixed**: F-03 fixed — the owner-scoped branch strips exported provider credentials before setting the owner credential (`.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1533`, `lib/dispatch.ts:1580`).

### F-04 [P1] Unmapped executor kinds bypass owner credential lookup and never refuse `owner-credential-missing`

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1451-1454,1545-1546`
- **Failure scenario**: `OWNER_CREDENTIAL_SECRETS` maps only `cli-claude-code` and `cli-codex`. `EXECUTOR_KINDS` also includes `cli-opencode`, `cli-pi`, `cli-mistral-vibe` and `native` (`system-deep-loop/.../executor-config.ts:12-18`). On a multi-owner host, a bot owned by alice running `cli-opencode`, `cli-pi`, `cli-mistral-vibe` or `native` hits `if (credential === undefined) return { ok: true, value: { ...env } }` — it never reads alice's namespace and never refuses `owner-credential-missing`; it can use shared host auth files (`~/.opencode`, `~/.pi`), a host-wide `MISTRAL_API_KEY` or Vibe keychain sign-in, or any inherited env. This violates REQ-004's "a run of a bot owned by alice reads executor credentials only from alice's vault namespace, and is refused `owner-credential-missing` when she has none" for those supported kinds.
- **Fix**: Define per-kind owner credential mappings for every executor kind that has credentials, or on a multi-owner host refuse unmapped kinds with `owner-credential-missing` (or an explicit `owner-credentials-unsupported` cause) rather than returning env unchanged. Ensure shared auth paths are not used for a multi-owner owner-scoped run. Add tests for at least one unmapped kind on a multi-owner roster asserting refusal when the owner namespace is empty.
- **Fixed**: F-04 fixed — an unmapped executor kind on a multi-owner host now refuses `owner-credential-missing` with a detail naming the kind (`.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1566`).

### F-05 [P2] Channel replies and chat starts do not surface `not-approver-for-kind` / `roster-unreadable`

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1350-1371` (`settle` default `replyOutcome(null, ...)`); `.skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:519-520,537` and the equivalent branches in the other transports; `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:203-205,280-290`
- **Failure scenario**: Bob (a roster member not listed for the item's kind) presses Approve on Telegram/Slack/WhatsApp/Discord/Signal/SMS/Teams/Matrix/IMessage/email. `answerItem` correctly refuses `not-approver-for-kind`, but `settle` has no case for it and returns `replyOutcome(null, itemId, 'not-approver-for-kind')`; transports assign `replyText = outcome.value.text` (null) and `queueReply(null)` sends nothing, so Bob gets no named refusal. Likewise a torn roster returns `roster-unreadable` (new), which is also null; for chat run starts, `mayStartFromChat` returns `roster-unreadable` and transport code only handles `roster-missing`/`not-approver`, falling through to `verbRefusedReply(...)` and telling the user the channel lacks the start verb. Ntfy sends a reason notice (`channel-ntfy.ts:906-907`) and web push returns the reason JSON, but the other chat surfaces do not.
- **Fix**: Add explicit cases in `settle` for `not-approver-for-kind` (a named reply, and rate-limit like `answer-not-approver` if desired) and `roster-unreadable` (message naming unreadable roster, analogous to M17). Handle `roster-unreadable` in every transport's `start !== 'approver'` branch. Add channel-reply tests covering both reasons.

### F-06 [P2] Standing-grant auto-answer bypasses the per-kind approver check and survives roster removal

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:793-858`; `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2720,2788-2795`; `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:358-388`
- **Failure scenario**: Alice obtained a live standing grant for bot `manual-ok` kind `send` before schema 2 roles were enabled (or while listed as approver). The operator then sets schema 2 with only Bob listed for `send` (or removes Alice from the roster; `rosterRemove` only drops links and leaves grants). The bot next asks a `send` question; `checkStandingGrant` finds Alice's live grant and `answerByGrant` writes `answer.by = grant.grantedBy` and enqueues the resume without calling `isApprover` for Alice/bot/kind. A non-listed actor's prior authority therefore approves the kind after the approver list changed.
- **Fix**: Before applying a standing grant (or when reading a live grant in the answer path), re-check `isApprover(stateRoot, identity, grant.grantedBy, { botId, kind }) === 'approver'`; skip/refuse the grant when the actor is no longer permitted (existing schema 1 behavior remains approver). Optionally revoke grants for an actor removed by `rosterRemove` and on schema 2 edits. Add a test that changes the roster/approver list after granting and asserts the non-listed actor's grant no longer auto-answers.

### F-07 [P2] Owner namespace is caller-supplied without authorization; no CLI way to write it

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:871-885,937-938,957-961,1004-1018,1036-1041`; `.skilled/bin/bots.cjs:425,893-907`; limitation `.skilled/skills/system-skilled-bots/.../implementation-summary.md:176`
- **Failure scenario**: Any runtime caller can call `setSecret({ ..., owner: 'bob', setBy: 'alice' })`, `forgetSecret({ ..., owner: 'bob' })`, `resolveSecret(..., { owner: 'bob' })` or `listSecrets(..., 'bob')`; no check verifies that the actor (`setBy` or caller) is the owner or an operator authorized to act for that owner. `owner` is only checked for path safety (`owner-invalid`) in `secretsFolderOf`/`ownerSecretsFolder`. The CLI's `bots secret` verbs accept only `--store`, so an owner cannot populate their own namespace through the documented CLI; the only writers are tests and future code. This means cross-owner read/write is possible through the library API (and by any same-user code), while the documented user flow cannot create a valid owner credential at all and multi-owner runs will always refuse `owner-credential-missing`.
- **Fix**: Decide the authorization contract: validate `owner` against the roster and require `setBy`/actor === owner (or an explicit operator/admin grant), and expose an owner-scoped CLI (`bots secret set --owner <name>` or `--as` mapped to owner) or document/implement the operator provisioning path. Add tests that a different `setBy`/caller cannot write or read another owner's namespace and that the CLI can provision an owner credential.

### F-08 [P2] Unsafe schema 2 owner string crashes the run with `owner-invalid` instead of a named refusal

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:137-141`; `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:309-312`; `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1547`; `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2113-2119`
- **Failure scenario**: A schema 2 roster sets a bot owner to `../bob` or `alice/bob` (any non-empty string passes parsing at `channel-link.ts:139`). `credentialOwnerFor` returns that string, `withOwnerLoginToken` passes it to `resolveSecret` with `owner`, and `ownerSecretsFolder` throws `new Error('owner-invalid')`. `withOwnerLoginToken` does not catch, so the throw becomes an unhandled/failed run (closed as a failed run via `runBot` catch) rather than the roster being rejected as `roster-unreadable` or the run refusing with a named cause. The same malformed owner can never match `isApprover` since actor names are normalized.
- **Fix**: Validate schema 2 `bots.<id>.owner` (and preferably approver/member names) with `normalizeActor`/`isSafeSegment` in `readRosterResult` and return `roster-unreadable` on failure; also make `ownerSecretsFolder` refusal non-throwing (return a Result) or catch and convert to `owner-credential-missing`/`roster-unreadable`. Add a test with an unsafe owner string asserting a named refusal and no child started.

### F-09 [P2] Schema 2 parser uses `{}` keyed by roster JSON keys, so `__proto__` pollutes maps and is skipped by owner/warning scans

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:131-157,212,220-225,249-255`
- **Failure scenario**: A schema 2 roster contains `"bots": {"__proto__": {"owner":"bob","approvers":{"send":["bob"]}}}` (or a kind key `__proto__` in an approvers map). `bots[botId] = ...` / `approvers[kind] = list` on a plain object invokes the `__proto__` setter instead of creating an own property. `Object.values(roster.bots)`/`Object.keys(roster.bots)` then omit that entry, so `rosterOwners` does not count Bob and the host remains in shared-vault mode, and `rosterWarnings` never warns about the unknown bot; `roster.bots?.[scope.botId]` also resolves inherited keys such as `constructor`/`toString` as if entries existed. This makes roster accounting inconsistent with `JSON.parse` input and can silently drop a per-bot owner from multi-owner detection.
- **Fix**: Build maps with `Object.create(null)` or `new Map`, and use `Object.hasOwn(roster.bots, scope.botId)` before reading an entry; likewise for `approvers`. Add a parser test with prototype-key entries proving they are either rejected as `roster-unreadable` or handled as ordinary own keys.

### F-10 [P2] Missing/incorrect tests and overclaimed verification evidence

- **File**:line: `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts:353-362` (title claims "for a single-owner schema 2 roster" but only calls `rosterAdd`, which writes schema 1); `:104-115` (`claude-ok` fallback declared but never asserted); `.skilled/skills/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles/tasks.md:133` (claims `not-approver-for-kind` CLI/answer refusals have passing tests, but the test calls `answerItem` directly only; no CLI or channel reply test)
- **Failure scenario**: A regression in schema 2 single-owner shared-vault handling, in the absent-entry fallback, in exported-key precedence, in unmapped-kind behavior, in torn-roster credential fail-closed, in owner-secret scanning, in cross-owner secret authorization, in channel reply/ntfy refusals, or in standing-grant rechecking would pass all 11 `team-roles` tests and the six-file gate. Additionally the test name and `implementation-summary` claim coverage that does not exist, and `tasks.md` records test evidence for CLI/channel paths that were never exercised.
- **Fix**: Add tests for: schema 2 single-owner roster (not only schema 1), `claude-ok` absent-entry fallback, exported `ANTHROPIC_API_KEY`/`CODEX_API_KEY` on multi-owner runs, an unmapped executor kind, torn roster with credentials set, owner secret echoed in output/answer, cross-owner secret read/write refusal, channel reply and ntfy `not-approver-for-kind`/`roster-unreadable`, and standing grant after approver-list/roster change. Correct the `tasks.md`/test title evidence.

---

## 3. Observations (not raised as findings)

- **O-01**: Schema 1 valid files retain old permissive behavior; the only schema 1 difference is that torn rosters now read `roster-unreadable` at `isApprover` and chat start callers do not handle that status (covered in F-05). Duplicate actors are harmless; non-string `members` entries are skipped exactly as before.
- **O-02**: A per-bot owner who is not also in top-level `members`/`owner` cannot approve an empty-kind fallback (locked out by `onRoster` at `channel-link.ts:209-210`). This fails closed, but the guide's schema 2 example includes the owner in `members` without stating that requirement.
- **O-03**: `rosterWarnings` only warns for unknown bot entries; `credentialOwnerFor` still counts owners from unknown bot entries in `rosterOwners`, so a stale entry for a deleted bot can flip a single-owner host to multi-owner namespace lookup and cause avoidable `owner-credential-missing` refusals. The warning text says "entry ignored", which is not true for owner counting.
- **O-04**: `USER-GUIDE.md:1612` says the three roster verbs "are the only way the roster is written", while the new team-roles section at `1643` instructs editing `operators.json` directly for schema 2. Documentation contradiction.
- **O-05**: `bots channel roster list` on a torn roster prints `bots: no roster` and exits 0 (`bots.cjs:2523-2528`), and channel setup treats it as missing; this does not grant authority but misleads the operator and its `rosterAdd` repair path rewrites the torn schema 2 file as schema 1 with no members.
- **O-06**: `approveDefinition` has no write path from channel replies or resumed runs; those paths only record `answer.by` / `seed.answeredBy` and check existing definition approval. No missing `approvedByActor` write exists there, but there are no tests for channel/resume actor propagation either.
- **O-07**: Known limitation from `implementation-summary.md:176-178`: owner namespace has no CLI flag (`bots secret set` writes the shared vault), and gateway-routed runs use host gateway keys rather than owner keys. The first is reflected in F-07; the gateway key limitation is outside this diff's stated scope but weakens D2 on a shared host if gateway routing is used.
- **O-08**: Declared `posture.secrets` resolution in `runner.ts:2105-2110` still reads the shared vault on multi-owner hosts; only the executor credential lookup was owner-scoped. If bot-declared secrets are meant to be owner keys, this needs the same namespace treatment; if they are host service secrets, document that distinction.
- **O-09**: `mayStartFromChat` is still unscoped, so any roster owner/member (including on schema 2) can start a run from chat regardless of per-bot owner/approver lists; per the spec only answering is kind-scoped, but this is worth confirming as intended.
- **O-10**: NFR-P01 (<1 ms per answer) was not timed; the test uses a 50-approver case only. Not a functional failure found.
- **O-11**: `bots channel --check` integration was tested through `runCli` in `team-roles` and passes; no golden output change was observed by the six-file run.

---

## 4. Verification commands observed

- `HOME=<throwaway> SKILLED_BOTS_STATE_ROOT=<throwaway> ./node_modules/.bin/vitest run tests/team-roles.vitest.ts tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts --no-coverage` from `.skilled/skills/system-skilled-bots/runtime`: `Test Files 6 passed (6)`, `Tests 132 passed (132)`, exit 0.
- `HOME=<throwaway> SKILLED_BOTS_STATE_ROOT=<throwaway> npm run typecheck` from `.skilled/skills/system-skilled-bots/runtime`: exit 0, no diagnostics.
- The old-vs-new "would fail on old code" statements above are inferred from the `worktrees/679-bots-claude-code-dark-match` diff (`readRoster` rejected schema 2 and approvals had no `approvedByActor`); no test was run against the old tree because the review was restricted to the named tests and read-only access outside `review.md`.

Review status: clean
COUNTS p0=0 p1=0 p2=6
