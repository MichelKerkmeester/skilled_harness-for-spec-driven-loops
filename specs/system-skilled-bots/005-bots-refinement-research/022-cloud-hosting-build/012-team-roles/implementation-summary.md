---
title: "Implementation Summary: Phase 12: team-roles"
description: "Roster schema 2 adds per-bot owners and per-kind approvers, every definition approval records its actor, and multi-owner runs read executor credentials only from the bot owner's vault namespace."
trigger_phrases:
  - "team roles summary"
  - "per-kind approvers summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles"
    last_updated_at: "2026-12-16T20:48:50Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified 022/012 (486128704a5)"
    next_safe_action: "Run whole suite, then dispatch review"
    packet_purpose: "Purpose: Once a second approver exists, each bot has an owner, each action kind its approvers, every definition approval names its actor, and each owner's runs use that owner's own keys."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/answer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/secrets.ts"
    session_dedup:
      fingerprint: "sha256:b5d91a92da57023154fe52d8397c52808a762ac574b05b96fc15c83fbb62f05e"
      session_id: "build-022-012"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "7d58c14b-26b1-46df-9d9a-cd6ab20ec7c6"
      workspace: "/Users/michelkerkmeester/worktrees/public/758-r022-012"
      savedAt: "2026-12-16T20:48:50Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 012-team-roles |
| **Status** | Complete |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

Roster schema 2 now names a per-bot owner and approver lists per action kind, while a schema 1 roster keeps the existing flat rules: the owner and every member approve every bot and kind. On schema 2 a member who is not listed for an item's action kind is refused `not-approver-for-kind`; a missing or empty kind list falls back to the bot owner, a torn roster refuses `roster-unreadable`, and `bots channel --check` warns about unknown bot entries. Every definition approval written by install, enable or a manual run records `approvedByActor` beside `approvedBy`, and older approval files without it still read. On a host with more than one owner, executor credentials are read only from the bot owner's vault namespace, with a missing owner credential refused `owner-credential-missing`.

---

<!-- ANCHOR:what-built -->
## What Was Built

### Roster schema 2 and per-kind approvers

`lib/channel-link.ts` reads both schema 1 and schema 2 `operators.json` files. Schema 2 adds a `bots` map keyed by bot id, each entry carrying an optional `owner` and an `approvers` map of action kind to actor names. `isApprover` takes an optional bot and kind scope; without one it keeps the existing membership check, and with a kind it applies the schema 2 list using a set lookup, including the `external-send`/`send` spelling alias. `readRosterResult` keeps a missing roster apart from a torn one, and `isApprover` returns `roster-unreadable` for a damaged file. The roster write verbs preserve a schema 2 roster's per-bot roles, and `rosterWarnings` reports schema 2 entries naming a bot the checkout does not hold.

### Answer path

`lib/answer.ts` keeps the pre-lock membership check and runs the per-kind check after reading the item under the lock and before any write. A non-listed member is refused `not-approver-for-kind` with the item left open; a torn roster is refused `roster-unreadable` on both surfaces. `lib/channel-ntfy.ts` also fails closed on an unreadable roster.

### Approval actor

`lib/approval.ts` writes `approvedByActor` on every approval: an explicit actor when given, else the OS user, with `unknown` as the last fallback so every new approval carries the field. `readApproval` still accepts files without the field. Install and enable callers in `lib/installer.ts` pass the resolved operator and the manual-run path in `lib/runner.ts` passes the run actor (`--as` or OS user).

### Owner vault namespaces

`lib/secrets.ts` adds owner-scoped vault folders under `<identity>/secrets/owners/<owner>/`, with set, list, forget, resolve and known-value reads taking an optional owner. `lib/dispatch.ts` adds `withOwnerLoginToken`: on a single-owner host or schema 1 it keeps the shared vault; on a multi-owner schema 2 host it reads the bot owner's namespace only and refuses `owner-credential-missing` when the owner has no credential, never falling back to a shared or exported host token. `lib/run-context.ts` names the new refusal cause and `lib/runner.ts` uses the owner-aware lookup before dispatch.

### CLI check and guide

`.skilled/bin/bots.cjs` accepts `bots channel --check`, reads the roster and prints a warning for each schema 2 entry naming an unknown bot while ignoring that entry. `USER-GUIDE.md` documents schema 2, owners, per-kind approvers, the owner fallback, the approval actor and the rule that each person uses their own keys in their vault namespace.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts` | Modified | Schema 2 parsing, per-kind check, owner helpers, torn-roster refusal, roster warnings |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | Per-kind check and `not-approver-for-kind` / `roster-unreadable` refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `approvedByActor` on every approval, legacy files still read |
| `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts` | Modified | Owner vault namespace folders and options |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Owner-aware executor credential lookup and refusal |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Owner credential lookup wiring and manual-run approval actor |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | Install and enable approvals pass the resolved operator |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts` | Modified | `owner-credential-missing` refusal cause |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-ntfy.ts` | Modified | Fails closed on an unreadable roster |
| `.skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts` | Created | 15 cases covering approvers, schema 1 default, edge cases, actors, owner keys, torn-roster refusal, owner-namespace secret scanning, host-key stripping and unmapped kinds |
| `.skilled/bin/bots.cjs` | Modified | `bots channel --check` roster warning |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Team roles documentation |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How Was It Delivered

Built in the assigned worktree. The baseline ran before any edit: the named required files passed 121 tests. The new `tests/team-roles.vitest.ts` was written first and failed eight of its eleven tests before the implementation; each piece followed until the full required set passed.

Verification on the final state:

- `npx vitest run --no-coverage tests/team-roles.vitest.ts`: 1 file passed, 15 tests passed, 0 failed, exit 0.
- `npx vitest run tests/channel-link.vitest.ts`: 1 file passed, 17 tests passed, 0 failed, exit 0.
- `npx vitest run tests/approval.vitest.ts`: 1 file passed, 13 tests passed, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/team-roles.vitest.ts tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/runner.vitest.ts tests/dispatch.vitest.ts tests/secrets.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts`: 9 files passed, 350 tests passed (1 skipped), 0 failed, exit 0.
- `npm run typecheck`: exit 0, no diagnostics.
- `rg -n -i 'approvers' .skilled/skills/system-skilled-bots/USER-GUIDE.md`: 3 matching lines (1641, 1643, 1653), exit 0.
- CHK-011, CHK-013 and CHK-030 greps printed nothing on the runtime, CLI and guide changes; the new untracked test file was grepped directly with no match.

No whole-suite vitest run was performed because the dispatched worker bans whole-suite runs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions (Implementation)

| Decision | Why |
|----------|-----|
| Schema 2 lives in `bots.<botId>.{owner, approvers}` under the existing `operators.json` | Keeps the roster file and the existing roster verbs while naming per-bot roles, with schema 1 unchanged as the default |
| A missing or empty approver list allows only the bot owner | Matches the documented fallback rule and never locks a bot to nobody |
| `external-send` and `send` are accepted as aliases in schema 2 approver lists | The action-kind module names the kind `send`, while operators may write the longer research wording |
| Torn roster returns its own `roster-unreadable` reason | A damaged file must refuse an answer by name instead of reading like a missing roster or granting |
| Owner credentials live in `secrets/owners/<owner>/` folders | Keeps the existing file and keychain vault rules intact while giving each owner an isolated namespace |
| Multi-owner runs ignore an exported host token and base-vault token | Enforces that each owner's run uses only that owner's own credential and refuses `owner-credential-missing` otherwise |
| `approvedByActor` defaults to the OS user and stays optional on read | Every new approval names a person, while older approval files keep loading |
| `bots channel --check` is the read-only roster warning surface | It satisfies the unknown-bot warning edge case without changing existing `channel list` or roster output |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification Results

| Check | Result |
|-------|--------|
| Baseline before edits (named required files) | 5 files, 121 passed, 0 failed, exit 0 |
| `tests/team-roles.vitest.ts` | 15 passed, 0 failed, exit 0 |
| `tests/channel-link.vitest.ts` | 17 passed, 0 failed, exit 0 |
| `tests/approval.vitest.ts` | 13 passed, 0 failed, exit 0 |
| Combined named nine-file gate | 9 files, 350 passed (1 skipped), 0 failed, exit 0 |
| `npm run typecheck` | exit 0 |
| Golden output | Unchanged; `tests/cli-golden-output.vitest.ts` passed |
| AC-005 grep | 3 matching lines in `USER-GUIDE.md` |
| CHK-011 / CHK-013 / CHK-030 | No added code/comment match; new test file grepped directly with no match |

### NFR Achievement

| NFR | Target | Result |
|-----|--------|--------|
| NFR-P01 | Per-kind check adds under 1 ms per answer | The check reuses the roster read and builds one set per call; not separately timed, covered by the 50-approver case |
| NFR-S01 | Actor comes from the terminal user or chat link, never answer text | Answer path resolves the actor before the roster lookup; tests pass explicit actors only as `--as`/link stand-ins |
| NFR-R01 | Torn roster refuses `roster-unreadable` instead of granting | Torn-roster case passes for both `isApprover` and the answer path |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole bots suite not run.** The worker brief bans whole-suite vitest runs. The nine named files passed 350 tests (1 skipped) and typecheck exited 0; the coordinator's merge gate runs the whole suite.
2. **Owner namespace has no CLI store flag yet.** `setSecret`/`resolveSecret`/`listSecrets`/`forgetSecret` take the owner scope in the runtime, and the guide names the `secrets/owners/<owner>/` folder; the `bots secret` CLI still writes the shared vault unless a later phase adds an owner flag.
3. **Gateway keys are not owner-scoped.** The multi-owner lookup covers the executor credential injected into a run (Claude OAuth token and Codex API key); a gateway-routed run still uses the host gateway's key table.
4. **Schema 2 roster writing is by file edit.** The existing `bots channel roster` verbs preserve a schema 2 roster but do not yet add per-kind approver flags.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Built | Why |
|---------|-------|-----|
| Files list in spec.md named four runtime libs | Also modified `dispatch.ts`, `runner.ts`, `installer.ts`, `run-context.ts` and `channel-ntfy.ts` | T005 names `dispatch.ts`; the runner selects the bot id for owner lookup, install/enable/manual callers must pass the actor, the new refusal needs a cause, and ntfy must fail closed on a torn roster |
| Roster commands gain per-kind flags | Kept the existing roster verbs and added `bots channel --check` | Tasks did not specify flag syntax and command assets do not cover new options; schema 2 is documented for direct file edit and the edge case names `--check` |
| Whole-suite gates (T001, T008) | Named required files plus typecheck | Worker brief bans whole-suite runs; baseline and final counts recorded for the named files |
| Golden output regeneration | Not needed | No existing verb output changed, so the golden file stayed byte-identical and its test passed |
