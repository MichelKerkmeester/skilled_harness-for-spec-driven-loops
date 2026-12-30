---
title: "Feature Specification: Phase 6: checkable-findings"
description: "Let a research or planning bot record a claim with its evidence, what would refute it, a due date and a measure, keep one claims file per bot under the state root, skip quiet cycles with a precheck and let one daily recipe judge due claims and report how often the bot was right and how many claims were unclear."
trigger_phrases:
  - "checkable findings"
  - "phase 6 checkable findings"
  - "claims file"
  - "claim judge recipe"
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
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: checkable-findings

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 13 |
| **Predecessor** | 005-forgotten-promises |
| **Successor** | 007-tickets-from-meeting-notes |
| **Handoff Criteria** | Every requirement is met, `validate.sh --strict` prints `RESULT: PASSED` and the claims suite passes on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the A research bot writes down what would prove it wrong and comes back on that date specification.

**Scope Boundary**: One claims file per bot under the state root, the opt-in `claims` key, read-only claim commands, one review path for writes and one judge recipe. No replay over old data and no scheduler change.

**Dependencies**:
- The existing precheck gate in `backend/lib/runner.ts` and `[SILENT]` marker.
- The existing needs-you review flow and item validation in `backend/lib/needs-you.ts` and `backend/lib/answer.ts`.
- The existing run record store in `backend/lib/run-record.ts` and the recipe gate in `scripts/recipe-instantiate.cjs`.

**Deliverables**:
- One claims store with the six fields per claim and an 8-hex id. An outcome is `right`, `wrong` or `unclear`.
- One opt-in `claims: true` BOT.md key that is off by default.
- One `[CLAIM]` marker and one `[CLAIM-OUTCOME]` marker, both settled by a confirmed `claim-proposal` item. One review item exists for each outcome.
- Read-only `bots claim list`, `bots claim due` and `bots claim report` commands. The report counts unclear claims apart and an unclear claim is not due again.
- One `claim-judge` recipe that runs daily by default with a precheck that prints `[SILENT]` when no claim is due.
- Updated user guide, feature catalog, manual testing playbook and changelog.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A research or planning bot writes a finding in its answer and the finding is gone when the next run starts. Nothing records what would refute the finding, when to check again or how the check came out. The operator cannot tell how often a bot's claims came true.

### Purpose
A bot can leave a checkable claim tied to a completed run, one recipe comes back when the claim is due, the operator confirms the outcome and `bots claim report` shows how often the bot was right and how many claims were unclear.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read from `.skilled/skills/system-skilled-bots` on 2026-12-30. No claims code exists today. The first command exits 1 because nothing matches.

```text
$ rg -n "claims" backend/lib/state-root.ts backend/lib/memory.ts backend/lib/skill-proposal.ts
exit=1
$ rg -n "memory|proposals|conversations" backend/lib/state-root.ts | head -12
77:  /** Per-bot memory files, made owner-only by the first append and never by a read. */
78:  memory: string;
82:  proposals: string;
84:  conversations: string;
152:    memory: join(base, 'memory'),
154:    proposals: join(base, 'proposals'),
155:    conversations: join(base, 'conversations'),
414:/** The memory file every bot of every identity reads, beside the identity folders. Creates nothing. */
416:  return join(stateRoot, 'memory', 'shared.md');
437:    paths.conversations,
444: * Create a memory folder owner-only, with the state root above it. A memory file is made by
1885: * Only the tail is read, so a log of any size costs one cap of memory. Its
$ rg -n "PRECHECK_SILENT_MARKER|stdout.includes" backend/lib/runner.ts
227:export const PRECHECK_SILENT_MARKER = '[SILENT]';
1253:      } else if (stdout.includes(PRECHECK_SILENT_MARKER)) {
1254:        finish({ cause: 'precheck-silent', detail: `printed ${PRECHECK_SILENT_MARKER}` });
$ rg -n "REMEMBER_MARKER|parseRememberMarker|memory-proposal" backend/lib/dispatch.ts backend/lib/runner.ts | head -6
backend/lib/dispatch.ts:99:export const REMEMBER_MARKER = '[REMEMBER] ';
backend/lib/dispatch.ts:1401:export function parseRememberMarker(output: string): RememberSignal {
backend/lib/dispatch.ts:1403:  const marker = REMEMBER_MARKER.trim();
backend/lib/dispatch.ts:1404:  const line = lines.find((candidate) => candidate.startsWith(REMEMBER_MARKER) || candidate.trimEnd() === marker);
backend/lib/runner.ts:81:  parseRememberMarker,
backend/lib/runner.ts:769:      ({ item, state }) => state === 'open' && item.kind === 'memory-proposal' && item.proposalBotId === botId && same(item.proposalFact),
$ ls assets/recipes
artifact-hand-off ci-queue-worker clickup-code-review commit-reviewer deep-loop-sweep factory-fix factory-parity factory-review factory-standards factory-ticket factory-upkeep nightly-report README.md review-then-fix scheduled-deep-review
```

What is read: `state-root.ts` names no claims folder at lines 136-158. `memory.ts` and `skill-proposal.ts` write under the state root only after the operator confirms a review item. `runner.ts` already skips a run when a precheck prints `[SILENT]`. `assets/recipes` holds no claim recipe. What is guessed: none. Every new path and behavior is proposed in this spec.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add one claims file per bot at `<state-root>/<identity>/claims/<botId>.json` with `claim`, `evidence`, `refutes`, `due`, `measure` and `outcome` plus an 8-hex id and the backing run ids. The folder is `0700` and the file is `0600` under the state root. No database service.
- Add the opt-in `claims` key to `BOT.md`. Absent or false keeps the new behavior off for bots of today. Any value other than a boolean is refused `definition.claims-invalid`.
- Add one `[CLAIM]` marker on a completed run of an opted-in bot. The runner reads the first line, attaches the current completed run id, refuses missing fields, a bad due date, a secret literal, a hidden character or an unknown run and raises one `claim-proposal` needs-you item. The operator confirms and only then is the claim written with outcome `pending`.
- Add one `[CLAIM-OUTCOME]` marker on a completed run of an opted-in bot. The runner checks that the named claim of the target bot is pending and raises one `claim-proposal` item. One review item exists for each outcome. No batch review exists. Confirm records `right`, `wrong` or `unclear` once. Reject writes nothing.
- Add read-only commands `bots claim list <bot-id>`, `bots claim due <bot-id>` and `bots claim report <bot-id>`. `due` prints due pending claims or exactly `[SILENT]` when none is due. An unclear claim counts apart in the report and is not due again. It writes nothing and stays open inside a bot run. `report` prints the right count over the judged count and the unclear count apart.
- Add one recipe `claim-judge` under `assets/recipes/claim-judge/`. Its precheck is `node .skilled/bin/bots.cjs claim due <target_bot>` in the checkout, its definition sets `claims: true`, it runs daily by default with schedule `0 9 * * *`, it judges one due claim per run and its operator lines include the report command.
- Update `USER-GUIDE.md`, `feature-catalog`, `manual-testing-playbook`, `assets/recipes/README.md` and `changelog`.

### Out of Scope
- Replay over old data or backfilling claims from past run records. The research calls replay a second step.
- Comparing every number in a claim with the run's stdout log. Run records hold no answer text, so this is a known limit.
- A batch review item for several outcomes. One review item exists for each outcome.
- A claim shared across bots, a global claims file or a claims database service.
- A scheduler change. The existing precheck gate is enough.
- A new skill mode, an open port or a model or provider recommendation in shared docs.
- Writing a claim directly from a bot child process. Every write stays with the operator through a review item.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/claims.ts` | Create | Owns the claims file path, validation, read, write, due filter and report |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Modify | Adds the `claims` folder to `IdentityStatePaths` and `identityStatePaths`, not to `ensureIdentityState` |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modify | Adds the closed `claims` key with default false and the refusal of a non-boolean |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Modify | Adds the `[CLAIM]` and `[CLAIM-OUTCOME]` marker constants and grammar |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Reads the two markers after a completed run and writes claim proposal items |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modify | Adds the `claim-proposal` item kind and validates its stored fields |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Modify | Adds the claim proposal review kind. Confirm applies the claim or outcome, reject writes nothing |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | Modify | Adds the `claim-proposals` review sentinel and reserves the id |
| `.skilled/skills/system-skilled-bots/backend/lib/question-facts.ts` | Modify | Exposes the claim fields the review card reads |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-approval.ts` | Modify | Treats `claim-proposal` like a skill or fixture review that offers reject alone in chat |
| `.skilled/bin/bots.cjs` | Modify | Adds the read-only `claim` verb group with `list`, `due` and `report` |
| `.skilled/skills/system-skilled-bots/assets/recipes/claim-judge/bot.txt` | Create | The judge bot with the due precheck and the `[CLAIM-OUTCOME]` instruction |
| `.skilled/skills/system-skilled-bots/assets/recipes/claim-judge/recipe.json` | Create | The recipe parameters, samples and operator commands |
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | Modify | Lists `claim-judge` in the recipe table and adds a recipe format note |
| `.skilled/skills/system-skilled-bots/backend/tests/claims.vitest.ts` | Create | Unit tests for the claims file, due filter, report and refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/claims-run.vitest.ts` | Create | Runner, review, CLI and recipe gate tests for the two markers |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Documents the `claims` key, the markers, the review and the three read commands |
| `.skilled/skills/system-skilled-bots/feature-catalog/claims/checkable-findings.md` | Create | Current-state feature reference with source files and tests |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Adds the claims entry and link |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/claims/claim-due-and-judge.md` | Create | Operator scenario under the next free BOT number for the claim, silent precheck, judge and report |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Adds the manual scenario row |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The changelog file of the next version for the new behavior |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Bumps the version to match the changelog file of the next version |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `BOT.md` accepts a boolean `claims` key. Absent or `false` reads as off and the runner ignores `[CLAIM]` and `[CLAIM-OUTCOME]` lines. A value other than a boolean is refused by the checker with `definition.claims-invalid`. Existing bot definitions without the key behave as before. |
| REQ-002 | `state-root.ts` names a `claims` folder for each identity. The claims file of one bot is `<state-root>/<identity>/claims/<botId>.json`, written at `0600` in a `0700` folder by the first confirmed write. A read never creates the folder or the file. A missing file reads as no claims. Each claim carries `id`, `claim`, `evidence`, `refutes`, `due`, `measure`, `outcome`, `runIds`, `proposedByRunId` and `createdAt`. `outcome` is `pending`, `right`, `wrong` or `unclear`. The id is eight lowercase hex characters derived from the stored claim fields. A bot id that is not a safe segment is refused `bot-id-invalid`. |
| REQ-003 | A completed run of a bot with `claims: true` may print one `[CLAIM]` line with a JSON object carrying `claim`, `evidence`, `refutes`, `due` and `measure`. The runner reads the first line, requires all five non-empty strings, a real `YYYY-MM-DD` due date on or after the run's UTC date and at least one completed run record of that bot as backing. The runner attaches the current completed run id. A missing field, bad date, unknown run, non-completed run, stored secret literal or hidden character is refused with a named post-run cause and creates no item. A valid line creates one `claim-proposal` item under the `claim-proposals` sentinel. Confirm writes the claim with outcome `pending` once. Reject writes nothing. A parked or failed run creates no item. A repeated open claim is not raised twice. |
| REQ-004 | A completed run of a bot with `claims: true` may print one `[CLAIM-OUTCOME]` line with a JSON object carrying `bot`, `claimId`, `outcome` and `note`. `outcome` is `right`, `wrong` or `unclear` and `note` is a string of at most 500 characters. The runner requires a safe bot id, a claim that exists in that bot's claims file and outcome `pending`. A valid line creates one `claim-proposal` item. One review item exists for each outcome. No batch review exists. Confirm records the outcome and the note once with `outcomeAt`. Reject leaves the claim pending. An unknown claim id, an already judged claim or a bad outcome is refused with a named post-run cause and creates no item. An `unclear` outcome is final. An unclear claim is not due again. |
| REQ-005 | `bots claim due <bot-id>` prints one line per due pending claim and exits 0. A claim is due when `outcome` is `pending` and `due` is on or before today's UTC date. An unclear claim is not pending and is not due again. With no due claim it prints exactly `[SILENT]` and exits 0. `--json` prints one object with `botId` and `due` rows. `bots claim list <bot-id>` prints every claim with its id, due date and outcome. `bots claim report <bot-id>` prints the right count, the judged count, the whole percent, the unclear count and the pending count. The judged count is `right` plus `wrong`. The unclear count is shown apart and is not in the judged count. All three commands are read-only and stay open inside a bot run. A missing claims file prints `[SILENT]` for `due`, `bots: no claims for <bot-id>` for `list` and `0 right of 0 judged (0%), 0 unclear and 0 pending` for `report`. |
| REQ-006 | One recipe `claim-judge` exists under `assets/recipes/claim-judge/` with `bot.txt` and `recipe.json` in the seven-key recipe format. It has required parameters `bot_id` and `target_bot` and an optional `schedule` parameter with default `0 9 * * *`, so the judge runs daily by default. It sets `claims: true` and its precheck runs `node .skilled/bin/bots.cjs claim due` with the `target_bot` value in the checkout. The recipe gate prints `PASS: claim-judge`. The bot body reads the first due claim with the JSON form, judges it with read-only evidence, prints at most one `[CLAIM-OUTCOME]` line with outcome `right`, `wrong` or `unclear` and runs the report command for `target_bot`. Its operator commands include `bots claim report` for the target. |
| REQ-007 | Every claim write passes through one confirmed `claim-proposal` item. No CLI write form exists for claims. `bots claim due` and `bots claim list` are allowed inside a bot run. A chat answer offers only reject for a `claim-proposal` item and refuses a confirm with `approval-not-shown`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | Docs agree with the code. `USER-GUIDE.md` documents the `claims` key, both markers, the review, the three read commands and the `claim-judge` recipe. `feature-catalog` gains one claims entry with source files and tests. `manual-testing-playbook` gains one claims scenario. `assets/recipes/README.md` lists `claim-judge`. The changelog file of the next version in `changelog/` gains one entry and `SKILL.md` carries its version. No shared doc names a model or provider. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With a claim confirmed through a `claim-proposal` item, `<state-root>/<identity>/claims/<botId>.json` exists at mode `600` under a `700` folder and holds one claim with outcome `pending`.
- **SC-002**: With one due pending claim, `node .skilled/bin/bots.cjs claim due <bot-id>` prints one line and exits 0. With none due, it prints `[SILENT]` and exits 0 and creates no file.
- **SC-003**: With one claim confirmed `right`, one confirmed `wrong` and one confirmed `unclear`, `node .skilled/bin/bots.cjs claim report <bot-id>` prints `1 right of 2 judged (50%), 1 unclear and 0 pending`.
- **SC-004**: `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge` and the recipe defaults to schedule `0 9 * * *` so it runs daily.
- **SC-005**: With one claim confirmed `unclear`, `node .skilled/bin/bots.cjs claim due <bot-id>` does not return it and `claim report <bot-id>` counts it as `1 unclear` apart from the judged count.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The needs-you review pipeline and run record store | A change to item kinds or run records can break old items | Add the new kind and fields without changing existing kinds. Keep old items readable and test a stored memory item |
| Dependency | The existing precheck gate in `runner.ts` | A precheck that is not silent costs a model call on every fire | Test both the due line and the `[SILENT]` line through the real runner |
| Risk | A model invents numbers without a run behind them | The operator trusts a weak claim | Attach the completed run id, refuse a claim with no valid completed run and show the claim in a review item before it is written |
| Risk | A claim holds a secret or a hidden character | A secret could reach a screen or a reviewer | Run the same secret and hidden character checks as `memory.ts` in both proposal paths |
| Risk | Two confirmations write the same bot claims file at once | One confirmed claim is lost | Serialize writes on a lock file beside the claims file with the same stale-lock rule as the needs-you item lock |
| Risk | New behavior changes bots of today | Existing bots change output or raise items | Default `claims` to false. Ignore both markers unless the bot names `claims: true` |
| Risk | The judge recipe never runs because the precheck never clears | Claims stay pending | Test the due output and one end-to-end stub run of the recipe. Keep the report command in the operator lines |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: `bots claim due <bot-id>` reads one claims file and makes no network call.
- **NFR-P02**: The `claim-judge` precheck starts no executor when no claim is due. The runner records the skip with cause `precheck-silent`.

### Security
- **NFR-S01**: Every claim field is checked against every stored vault secret before a proposal item is written or confirmed. A match refuses the claim and names the secret by name only.
- **NFR-S02**: The claims folder is `0700` and the claims file is `0600` under the state root. No claim value reaches a notice or a log beyond the review item the operator reads.

### Reliability
- **NFR-R01**: A missing claims file reads as empty and creates nothing. A repeated confirm of the same claim or outcome writes once. A repeated reject writes nothing.
- **NFR-R02**: A malformed claims file is refused by name `claims-invalid` instead of being overwritten. No other bot's claims file is touched.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no claims file and no due claim make `bots claim due` print `[SILENT]`, exit 0 and create no folder or file.
- Maximum input: a bot holds at most 200 claims. Each text field holds at most 500 characters. The 201st confirmed claim is refused `claims-full` and the file stays unchanged.
- Failure path: a `[CLAIM]` line with a missing field or a `[CLAIM-OUTCOME]` line for an unknown claim records a named post-run cause, raises no item and leaves the run outcome as it was.
- Outcome edge: a claim marked `unclear` is final. It counts apart in the report and not in the judged count. It is not due again.
- Date edge: a claim due today in UTC is due. A claim due tomorrow is not due. An invalid calendar date such as `2026-02-30` is refused before an item is raised.
- Run edge: a claim from a parked or failed run is never read. A claim naming a run of another bot is refused.
- File edge: a missing file reads as empty. A corrupt JSON file is refused `claims-invalid` and is never rewritten by a read or a proposal.
- App card: `app/src/state/overlay.rs:314-331` has no card for the new kind, so the general question card draws it. The builder checks that card at 80 and 120 columns. It must show `claim-proposal`: the claim, its evidence, what refutes it and the due date. If it does not, this phase adds a card of its own with an app test.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | One new module, one state folder, two markers, one review kind, one CLI read group, one recipe and docs |
| Risk | 10/25 | State root writes, secrets in new text fields and a new opt-in definition key |
| Research | 8/20 | The research and the existing memory, skill proposal and precheck code are read. The design is clear |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:

- An outcome is `right`, `wrong` or `unclear`. An unclear claim counts apart in the report and is not due again.
- One review item exists for each outcome. No batch review exists.
- Comparing each number with the run log stays out of scope. It is a known limit because `RunRecord` at `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts:489-519` stores no answer text.
- The judge runs daily by default with schedule `0 9 * * *`.
<!-- /ANCHOR:questions -->

---
