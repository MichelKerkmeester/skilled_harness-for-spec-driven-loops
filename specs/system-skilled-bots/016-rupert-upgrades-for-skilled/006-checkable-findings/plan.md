---
title: "Implementation Plan: Phase 6: checkable-findings"
description: "Add one claims file per bot under the state root, a `claims` opt-in key, two run markers settled by one review item for each outcome, three read-only CLI commands and one daily judge recipe with a silent precheck, proven by Vitest suites on macOS and Linux."
trigger_phrases:
  - "checkable findings plan"
  - "claims file plan"
  - "claim judge recipe plan"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-checkable-findings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: checkable-findings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or newer, with the existing strict `tsconfig` under `backend` |
| **Framework** | Existing bots backend modules and the `.skilled/bin/bots.cjs` CLI |
| **Storage** | Files only. One JSON claims file per bot under the user-level state root |
| **Testing** | Vitest in `backend/tests`, with the existing macOS and Linux CI matrix |

### Overview
Add `backend/lib/claims.ts` as the one owner of the claims file. It reuses `identityStatePaths`, `isSafeSegment`, `STATE_DIR_MODE`, `STATE_FILE_MODE` and `writeStateFile` from `state-root.ts`, `readRunRecord` from `run-record.ts`, `findHiddenCharacter` from `memory.ts` and the secret check from `dispatch.ts`. A completed run of a bot with `claims: true` turns one marker line into one `claim-proposal` needs-you item, using the same proof and review path that `memory.ts` and `skill-proposal.ts` use. One review item exists for each outcome. No batch review exists. The operator confirms and the answer review writes the claim or outcome to the state root. An outcome is `right`, `wrong` or `unclear`. An unclear claim counts apart in the report and is not due again. Comparing each number with the run log stays out of scope and is a known limit. The CLI gains three read-only claim commands. One recipe under `assets/recipes/claim-judge/` checks for a due claim in its precheck, runs daily by default with schedule `0 9 * * *` and judges one claim per run. Prove it with new Vitest suites, the recipe gate and one manual playbook scenario.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented in `spec.md`
- [ ] Success criteria measurable with exact commands
- [ ] Dependencies identified and available on the build machine
- [ ] The existing precheck, needs-you review and recipe patterns have been read

### Definition of Done
- [ ] All acceptance criteria met and `acceptance-criteria.md` shows the evidence
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts tests/claims-run.vitest.ts` exits 0 with no failed test
- [ ] `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge`
- [ ] The bots runtime workflow passes the new suites on macOS and Linux
- [ ] Docs updated and `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
File store plus review gate.

### Key Components
- **`backend/lib/claims.ts`**: Owns the path `identityStatePaths(...).claims/<botId>.json`, the claim schema with outcomes `right`, `wrong` and `unclear`, the 8-hex id, validation, the due filter, the report math and a small lock around read-modify-write. The due filter skips an unclear claim so it is not due again. The report counts unclear claims apart from the judged count and the pending count. It uses `writeStateFile` to replace the whole file atomically. A read never creates a file or folder.
- **`backend/lib/state-root.ts`**: Adds `claims` to `IdentityStatePaths` and `identityStatePaths` only. It stays out of `ensureIdentityState` so a read makes no folder, as the memory folder does today.
- **`backend/lib/dispatch.ts`**: Adds `CLAIM_MARKER = '[CLAIM] '` and `CLAIM_OUTCOME_MARKER = '[CLAIM-OUTCOME] '` plus pure parsers for one JSON object on the first matching line. This mirrors `parseRememberMarker`.
- **`backend/lib/runner.ts`**: After a completed run only, reads the two markers when `definition.claims` is true. It validates through `claims.ts` and checks the cited run through `readRunRecord`. It refuses a secret or hidden character and raises one `claim-proposal` item for each outcome. No batch item exists. A refused marker becomes a named post-run cause and never changes the run exit.
- **`backend/lib/needs-you.ts`**: Adds `claim-proposal` to `ITEM_KINDS` and stores the claim proposal fields on the item with validation.
- **`backend/lib/answer.ts`**: Adds the `claim-proposal` review kind. Its precheck revalidates the stored proposal. Its settle calls `claims.ts` once on confirm and does nothing on reject. One item covers one outcome, including `unclear`. No batch review exists.
- **`backend/lib/label.ts`**: Adds `CLAIM_PROPOSALS_BOT_ID = 'claim-proposals'` and adds it to reserved bot ids.
- **`.skilled/bin/bots.cjs`**: Adds the read-only `claim` verb with `list`, `due` and `report`. These stay open inside a bot run because they write nothing.
- **`assets/recipes/claim-judge/`**: One recipe bot with `claims: true`, an optional `schedule` parameter defaulting to `0 9 * * *` so the judge runs daily by default and a precheck that calls the due command with `node .skilled/bin/bots.cjs` so the bare launchd PATH still finds Node from the job environment.

### Data Flow
A completed opted-in run prints one `[CLAIM]` JSON line or one `[CLAIM-OUTCOME]` JSON line in its final answer. The runner parses it, verifies fields, secrets and completed run ids, then writes one `claim-proposal` needs-you item through `writeNeedsYouItem`. One review item exists for each outcome. No batch review item exists. The operator answers `confirm` or `reject` in the terminal. On confirm the answer review calls `claims.ts`, which locks the bot claims file, reads it, applies the claim or outcome once and writes it through `writeStateFile`. An outcome is `right`, `wrong` or `unclear`. An unclear claim is final and is not due again. The `claim-judge` precheck calls `bots claim due <target>` and the runner skips the run when the output holds `[SILENT]`. The recipe runs daily by default with schedule `0 9 * * *`. When a claim is due, the recipe body calls the JSON form of the due command, judges the first due claim with read-only evidence, prints one `[CLAIM-OUTCOME]` line and runs `bots claim report <target>` for the confirmed score so far. Comparing each number with the run log is out of scope. It is a known limit because `RunRecord` at `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts:489-519` stores no answer text.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds a feature. The surfaces below are the producers and consumers the change touches.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/state-root.ts` | Owns every state-root path | Update: add `claims` to `IdentityStatePaths` and `identityStatePaths` | `rg -n "claims" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints the path |
| `backend/lib/claims.ts` | New owner of claim records | Update: create the module | `rg -n "export function botClaimsFile" .skilled/skills/system-skilled-bots/backend/lib/claims.ts` prints one line |
| `backend/lib/definition.ts` | Closed BOT.md key set | Update: add `claims` default false and `definition.claims-invalid` | `rg -n "claims" .skilled/skills/system-skilled-bots/backend/lib/definition.ts` finds the key and the refusal |
| `backend/lib/dispatch.ts` | Marker grammar | Update: add two marker constants and parsers | `rg -n "CLAIM" .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` finds both |
| `backend/lib/runner.ts` | Reads completed-run markers and raises items | Update: read the two claim markers after a completed run | `rg -n "parseClaimMarker\|parseClaimOutcomeMarker" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` finds both calls |
| `backend/lib/needs-you.ts` | Item kind list and item validation | Update: add `claim-proposal` and its fields | `rg -n "claim-proposal" .skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` finds the kind and validation |
| `backend/lib/answer.ts` | Review kinds for items | Update: add the claim proposal review | `rg -n "CLAIM_PROPOSAL_REVIEW" .skilled/skills/system-skilled-bots/backend/lib/answer.ts` finds the review kind |
| `backend/lib/question-facts.ts` | Facts shown by the status and app cards | Update: expose the claim proposal fields | `rg -n "claim-proposal" .skilled/skills/system-skilled-bots/backend/lib/question-facts.ts` finds the case |
| `backend/lib/channel-approval.ts` | Chat choice of review words | Update: add `claim-proposal` to the reject-only review kinds | `rg -n "claim-proposal" .skilled/skills/system-skilled-bots/backend/lib/channel-approval.ts` finds the condition |
| `app/src/state/overlay.rs` | Maps item kinds to card sort groups | Not a writer. An unknown kind already falls to the generic ask card at line 326. No change unless the card reads badly | `rg -n "memory-proposal\|skill-proposal\|fixture-candidate" .skilled/skills/system-skilled-bots/app/src/state/overlay.rs` shows the existing matches |
| `.skilled/bin/bots.cjs` | CLI verb table and parser | Update: add read-only `claim` verb and usage lines | `node .skilled/bin/bots.cjs claim due --help` exits 2 with the claim usage and no write form |
| `assets/recipes/claim-judge/bot.txt` | New recipe description | Update: create | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge` |
| `assets/recipes/claim-judge/recipe.json` | New recipe parameters | Update: create | `node -e "JSON.parse(require('fs').readFileSync('.skilled/skills/system-skilled-bots/assets/recipes/claim-judge/recipe.json','utf8'))"` exits 0 |
| `USER-GUIDE.md`, `feature-catalog`, `manual-testing-playbook`, `assets/recipes/README.md`, `changelog`, `SKILL.md` | Operator and developer docs | Update: describe the key, markers, outcomes, review, commands and recipe. The playbook scenario takes the next free BOT number and the changelog adds the changelog file of the next version in `changelog/` | `rg -n "claim-proposal\|claim-judge\|bots claim" .skilled/skills/system-skilled-bots` finds every required mention and `rg -n "claim" .skilled/skills/system-skilled-bots/changelog` finds the new entry |

Required inventories:
- Same-class producers: `rg -n "ITEM_KINDS|kind: 'memory-proposal'|kind: 'skill-proposal'|parseRememberMarker" .skilled/skills/system-skilled-bots/backend/lib` lists every place that adds a review kind or reads a run marker.
- Consumers of changed symbols: `rg -n "identityStatePaths|ITEM_KINDS|reviewFor\(" .skilled/skills/system-skilled-bots/backend/lib .skilled/bin/bots.cjs` lists readers of the state paths and review dispatch.
- Matrix axes: claim path presence (missing, valid, corrupt), `claims` key value (absent, false, true, invalid), marker kind (`[CLAIM]`, `[CLAIM-OUTCOME]`, none), outcome value (right, wrong, unclear, invalid), due date (past, today, future, invalid), run backing (current completed, other completed, failed, missing) and answer verdict (confirm, reject, chat confirm). Tests cover each axis at its boundary.
- Algorithm invariant: every write of one bot claims file happens under that bot's claims lock and replaces the file through `writeStateFile`. A refused validation, a reject answer, a read, a due check and a report write nothing. Secret check runs before any item is written and again before any confirm writes.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the existing memory, skill proposal, precheck, recipe gate and review code. Implementation adds the claims module, state path, key, markers, review kind, CLI read commands and judge recipe. Verification runs the suite on macOS and Linux, the recipe gate, the manual playbook and the doc checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Claim schema, id, due date, due filter, report math, lock, bounds, secret and hidden character refusals in `claims.vitest.ts` | Vitest |
| Integration | Definition key, both marker parsers, runner item creation, answer confirm and reject, right, wrong and unclear outcomes, chat refusal, CLI read commands, recipe gate and stub run of the daily judge recipe in `claims-run.vitest.ts` | Vitest and the existing stub executor |
| Manual | One operator scenario under `manual-testing-playbook/claims/claim-due-and-judge.md` with the next free BOT number | POSIX shell and the real CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 or newer and the existing `backend` package | Internal | Green | No runtime or test can start |
| Existing needs-you item store and review flow | Internal | Green | No confirmed claim write path |
| Existing run record store | Internal | Green | No completed-run check for a claim |
| Existing recipe gate and stub executor | Internal | Green | The recipe cannot be proven |
| No new package, service or port | None | Green | Nothing to install |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A confirmed claim writes the wrong file, corrupts a claims file, changes a bot without `claims: true` or the new key breaks an existing bot definition.
- **Procedure**: Revert the build commit or commits. Remove `claims: true` from any `bots/<id>/BOT.md` that the build added, because an older binary refuses an unknown key. The claims files are plain JSON under `<state-root>/<identity>/claims/`. Delete that folder only when the operator wants the claims gone. No database migration exists: none runs.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close of this phase |
<!-- /ANCHOR:phase-deps -->

---
