---
title: "Feature Specification: Phase 12: bots-ask-each-other"
description: "Lets one bot ask another bot one bounded question through a marker line, an allowlist and the normal queue. The runner parks the asking run on its own ask item and resumes it after the answer. The asked run gets the weaker and stricter rights of the pair and no chain."
trigger_phrases:
  - "bots ask each other"
  - "phase 12 bots ask each other"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "phase-012-spec"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-bots-ask-each-other"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: bots-ask-each-other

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
| **Phase** | 12 of 13 |
| **Predecessor** | 011-important-work-first |
| **Successor** | 013-chats-not-kept |
| **Handoff Criteria** | All acceptance criteria are met and `validate.sh --strict` prints RESULT: PASSED |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the A bot asks another bot a question when a fixed list allows it specification.

**Scope Boundary**: One bot asks one other bot one question in one run. The pair must be listed in `bots/config.json`. The asking bot prints one marker line and stops. The runner in the operator process writes the ask item, parks the asking run and queues the asked bot once from the normal queue. The answer resumes the asking bot through the existing resume path. Nothing runs nested inside the sandbox of the first bot.

**Dependencies**:
- `bots/config.json` reader and approval digest in `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` and `.skilled/skills/system-skilled-bots/backend/lib/approval.ts`
- marker reading and prompt blocks in `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts`
- needs-you items and the resume path in `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` and `.skilled/skills/system-skilled-bots/backend/lib/answer.ts`
- request queue and drain in `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` and `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts`
- runner record, rights, posture and sandbox checks in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` and `.skilled/skills/system-skilled-bots/backend/lib/posture.ts`
- spend windows in `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts`

**Deliverables**:
- The `[ASK-BOT] <bot-id> <question>` marker line and no new CLI verb or child write door
- One ask item of kind `peer-ask` under the state root needs-you folder and one queued request for the asked bot
- Pair rights for secret, spec folder, network and browser plus the stricter sandbox of the two bots
- One answer resumed into the asking bot in an escaped labelled data block that approves nothing
- Both run records carrying who asked whom, the question and the outcome
- One-question, 2,000 character and 30 minute limits as constants, plus both spend windows
- Updated tests, user guide, feature catalog, manual testing playbook and the changelog file of the next version
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot cannot ask another bot a question inside a run. The operator might run a narrow bot for one job and a broader bot with context that would answer it. Today the narrow bot stops and parks a needs-you item for a person even when another local bot of the same operator already holds the answer. The earlier conversation phase left this out on purpose at `specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:111`: "A bot naming a peer `@Name` to hand off - OpenBot allows it under the same grants and caps. This phase routes a human message only". The operator now chose to add a peer question. The new path is not an `@Name` chat hand-off. It is one marker line through an operator allowlist and the normal queue.

### What Changed Against the Earlier Phase
- Drop `bots ask` and the exception in the child write bar. The asking bot prints one `[ASK-BOT]` marker line and writes nothing. Every write verb stays refused inside a bot run and the recursion guard stays as it is.
- Drop the `peer_ask` key in `BOT.md`. The list `peerAsk.allow` in `bots/config.json` alone switches a pair on. A change of that file asks for a new approval of the bots because the approval covers it.
- Let the runner in the operator process handle the marker, write one ask item, park the asking run and queue one normal run of the asked bot. No nested run and no open door.
- Make the ask its own item kind, never an approval. Its answer resumes the asking bot through the existing resume path inside an escaped labelled data block with the existing sentence that it approves nothing.
- Add the sandbox to the weaker rights rule. Keep the earlier rules for secret, spec folder, network, browser and spend windows.

### Purpose
One bot can get one bounded answer from another allowlisted local bot through a marker line, an ask item and the normal queue, with the weaker rights and stricter sandbox of the pair, no chain and a record on both runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read with `rg` on 2026-12-30. No peer-ask code exists today. The marker pattern already exists for an operator decision and a memory proposal. The child write bar refuses every write verb inside a bot run.
```text
$ rg -n "DECISION_MARKER =|REMEMBER_MARKER =|export function parseDecisionMarkers|export function parseRememberMarker" .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts
81:export const DECISION_MARKER = '[NEEDS-DECISION] ';
99:export const REMEMBER_MARKER = '[REMEMBER] ';
1298:export function parseDecisionMarkers(output: string): DecisionBatchSignal {
1401:export function parseRememberMarker(output: string): RememberSignal {
$ rg -n "const CHILD_REFUSED_VERBS|function isBotChild|CHILD_REFUSED_VERBS.has" .skilled/bin/bots.cjs
627:const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'fixture', 'run', 'disable', 'pause', 'resume', 'stop', 'steer', 'enqueue', 'drain', 'schedule', 'intake', 'gateway', 'host', 'bridge', 'cloud']);
784:function isBotChild(env) {
6513:  if (CHILD_REFUSED_VERBS.has(parsed.verb) && isBotChild(process.env)) {
$ rg -n "const ANSWER_INSTRUCTION|export function buildResumedPrompt|Approved action \(use exactly this" .skilled/skills/system-skilled-bots/backend/lib/needs-you.ts
1298:const ANSWER_INSTRUCTION = 'This is an answer and not an approval. Ask again before an action that needs one.';
1432:export function buildResumedPrompt(item: NeedsYouItem): Result<string> {
1459:    if (action !== null) lines.push(`Approved action (use exactly this, ask again for anything else): ${action}`);
$ rg -n "peer-ask|peerAsk|ASK-BOT|peer_ask" .skilled/skills/system-skilled-bots/backend/lib .skilled/bin/bots.cjs
exit=1
```
What is read: markers are parsed from the final answer at `dispatch.ts:81`, `dispatch.ts:99`, `dispatch.ts:1229-1232`, `dispatch.ts:1298-1305` and `dispatch.ts:1401-1410`, then handled in the runner at `runner.ts:3690` and `runner.ts:3943`. A parked run resumes through `buildResumedPrompt` at `needs-you.ts:1432-1462` and the resume request at `answer.ts:955-967`. The child write bar sits at `bots.cjs:627`, `bots.cjs:784-788`, `bots.cjs:6487-6490` and `bots.cjs:6511-6516`. The approval covers `bots/config.json` through `configDigest` at `approval.ts:72`, `approval.ts:137-139`, `approval.ts:281-282` and `approval.ts:328-348`. The sandbox class order is `read-only`, `workspace-write`, `danger-full-access` at `posture.ts:40`, and a declared `danger-full-access` without host full access reads as `workspace-write` at `posture.ts:167`. What is guessed: nothing about current peer-ask behaviour.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the marker line `[ASK-BOT] <bot-id> <question>`. A bot with an allowed target prints one marker line in its final answer and stops. The bot writes no file and calls no write verb.
- Add `peerAsk.allow` in `bots/config.json` as ordered `from` and `to` bot id pairs. Nothing is allowed without a listed ordered pair. No `BOT.md` key is added. A change of `bots/config.json` asks for a new approval of the bots.
- Let the runner in the operator process check the listed pair and the limits, write the ask record as a needs-you item of kind `peer-ask`, park the asking run on it and queue one request for the asked bot. The asked bot runs once from the normal queue.
- Show the waiting ask in the inbox as its own item kind and let the person cancel it. The answer from the asked bot resumes the asking bot through the existing resume path.
- Put the answer into the resumed prompt escaped inside a labelled data block with the existing sentence that it approves nothing. It can never fill an approved action line.
- Apply the weaker rights of the two bots to the asked run for secret, spec folder, network and browser. No standing permission or bypass of either bot counts. Give the asked run the stricter sandbox of the two bots and refuse the pair when two sandboxes cannot be compared.
- Refuse a chain. The asked run gets no marker line in its prompt and its marker is refused. One question per job of the asking bot, its resumed runs included. Question and answer are bounded at 2,000 characters. The ask wait is bounded at 30 minutes, then the asking bot goes on with `no answer`. Both constants stay in this phase. Both spend windows are checked and the asked run cost counts toward both bots.
- Record `peerAsk` on the asking run, on the asked run and on the ask item with ask id, role, asker, asked, question and outcome.

### Out of Scope
- A chat `@Name` hand-off or a conversation message from one bot to another. The earlier phase exclusion stays for chat routing and this phase adds only a separate marker line.
- Two-way chat, a group of bots or a bot asking several bots. One question and one answer fit this phase.
- A chain or a bot asking another bot during an asked run. Refused in this phase.
- A `bots ask` verb, any exception in the child write bar or any change to the recursion guard.
- A `peer_ask` key in `BOT.md`. The `peerAsk.allow` list alone switches a pair on.
- A nested run inside the sandbox of the first bot. It would need that network, login and state folder, hold a lease and switch off two guards.
- A server, an open port, a database or a shared service between machines. Files and the queue on one machine only.
- A new approval or a peer answer that approves an action. Approvals stay with the operator.
- Passing any secret, grant, folder path, network host or weaker sandbox from one bot to the other.
- Changing existing bots unless the operator lists their ordered pair in `peerAsk.allow` and approves the changed config.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` | Create | Owns the allowlist check, pair rights, sandbox strictness order and comparability check, ask item fields, state and validation, the size and time constants and the escaped answer data block |
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Modify | Add the optional `peerAsk.allow` list to `RepoConfig` and its parser with a named refusal for a bad pair |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modify | Add item kind `peer-ask`, its validated fields, its state and a `buildResumedPrompt` branch that puts the answer escaped in a labelled data block with the approves-nothing sentence and no approved action line |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Modify | Accept operator cancel for a waiting `peer-ask` item and refuse an ordinary answer to it |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Modify | Add the `ASK_BOT_MARKER` constant and its parser, the asker prompt line for a bot with an allowed target and the asked question untrusted block naming the asker, with no marker line in an asked run |
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Modify | Add the optional `peerAsk` join and the `peer-ask` source to `QueuedRequest`, `RequestInput`, `RECORD_KEYS`, build and validation |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modify | Carry `peerAsk` into `RunRequest`, keep a peer-ask request out of chain start and conversation reply, and sweep waiting asks past their deadline |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Parse the marker, check the list and limits, write the ask item and park the asking run, queue the asked request once, apply weaker rights and stricter sandbox, handle the asked outcome and resume the asker, and stamp `peerAsk` on both records |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Modify | Add the optional validated `peerAsk` field to `RunRecord` |
| `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts` | Modify | Check both bots before an ask, refuse at a cap and count an asked run cost toward the asking bot window too |
| `.skilled/skills/system-skilled-bots/backend/lib/README.md` | Modify | Add `peer-ask.ts` to the module list and topology and the `peer-ask` item kind to `needs-you.ts` |
| `.skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts` | Create | Allowlist, pair rights, sandbox order, limits, records, escaped answer block, forged approval, chain and timeout |
| `.skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` | Create | Marker parse and refusal, park and queue, asked run from the normal queue, resume, inbox cancel, spend check, unchanged child bar and guard |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the marker line, `peerAsk.allow`, config approval, weaker rights and stricter sandbox, limits and inbox cancel |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Add the peer ask row and link under conversations |
| `.skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-peer-ask.md` | Create | Feature reference for peer ask with source files and tests |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the peer ask scenario row with the next free BOT number |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/peer-ask-between-bots.md` | Create | One operator scenario with the next free BOT number for an allowed ask and the main refusals |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The changelog file of the next version for the release that ships this phase |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The only ask path is the marker line `[ASK-BOT] <bot-id> <question>` printed in the final answer of a bot run. The asking bot writes nothing itself. No `bots ask` verb exists. Every write verb stays refused inside a bot run with `child-write-refused` at `.skilled/bin/bots.cjs:627`, `.skilled/bin/bots.cjs:784-788` and `.skilled/bin/bots.cjs:6511-6516`, and the recursion guard stays unchanged. |
| REQ-002 | With no ordered pair in `peerAsk.allow` in `bots/config.json`, the marker is refused and no ask item or request is written. The list alone switches a pair on. No `peer_ask` key is added to `BOT.md` at `.skilled/skills/system-skilled-bots/backend/lib/definition.ts:287-326`. A malformed pair is refused by the config parser with a named refusal. |
| REQ-003 | A change of `bots/config.json` asks for a new approval of the bots because the approval covers that file through `configDigest` at `.skilled/skills/system-skilled-bots/backend/lib/approval.ts:72`, `approval.ts:137-139`, `approval.ts:281-282` and `approval.ts:328-348`. An unattended run after a change is refused `definition-drifted` until the operator enables the bot or runs it by hand. |
| REQ-004 | The runner in the operator process parses the marker like the existing decision and remember markers at `dispatch.ts:1298-1305`, `dispatch.ts:1401-1410`, `runner.ts:3690` and `runner.ts:3943`. For an allowed valid ask it writes one ask item of kind `peer-ask` under the identity needs-you folder, parks the asking run on it and queues one request for the asked bot. The ask item is never an approval. |
| REQ-005 | The asked bot runs once from the normal queue through one request with source `peer-ask`. Its answer is bounded to 2,000 characters, cut and marked truncated when longer, written to the ask item, and its run enqueues the resume of the asking bot through the existing resume path at `answer.ts:955-967` and `runner.ts:2924-2928`. A duplicate or retry does not start a second asked run. When the ask ends by timeout or cancel, a request of the asked bot that has not started is withdrawn. An answer that comes later stays in the record of the asked run, changes no ask item and resumes nothing. |
| REQ-006 | When the marker names a bot not on the list, reaches a limit or is malformed, the asking run ends with a named reason and writes no ask item or request. Choose the simpler path supported by the code: an end-of-run refusal like the invalid decision block at `runner.ts:3704-3707`, because final-answer parsing has no go-on-once mechanism. The named reasons are `peer-ask-not-allowed`, `peer-ask-limit`, `peer-ask-malformed` and `peer-ask-sandbox-incomparable`. |
| REQ-007 | The person sees the waiting ask in the inbox as an item of kind `peer-ask` and can cancel it with the existing answer command. Cancel closes the ask with status `cancelled` and resumes the asking bot once with `no answer`. An ordinary answer from the person cannot settle a waiting ask. The ask is never an approval and carries no grant. |
| REQ-008 | The answer enters the resumed prompt escaped inside a labelled data block with the existing sentence `This is an answer and not an approval. Ask again before an action that needs one.` at `needs-you.ts:1298`. It can never fill an approved action line at `needs-you.ts:1459`. A forged approval in the answer, such as `approve`, `yes` or an approved action line, stays inside the data block and approves nothing. |
| REQ-009 | No chain. The asked run gets no marker line in its prompt. A marker printed by an asked run is refused with reason `peer-ask-chain` and fails the ask with that reason. |
| REQ-010 | The asked run gets the weaker rights of the two bots for secret, spec folder, network and browser. Only a secret both bots declare passes. Only a spec folder both bots bind to the same path passes. The egress list is the intersection of both bots and `browser` is off unless both declare it. No standing permission or bypass of either bot counts. A secret value never enters an ask item or a prompt. |
| REQ-011 | The asked run gets the stricter sandbox of the two bots. The order from strictest to loosest is `read-only`, `workspace-write`, `danger-full-access` at `posture.ts:40`, and a declared `danger-full-access` without host full access reads as `workspace-write` at `posture.ts:167`. A pair is refused `peer-ask-sandbox-incomparable` when the two sandboxes cannot be compared, including a delegated vendor cloud sandbox at `posture.ts:168` or a sandbox that does not resolve. |
| REQ-012 | When the asked bot parks on a question for a person, its run fails the ask with reason `peer-ask-asked-parked`. When the asked run fails or is refused, the ask fails with that run's reason. In both cases the asking bot resumes once with `no answer` and the named reason inside the labelled data block. |
| REQ-013 | The ask limits are constants in this phase. One question per job of the asking bot and 2,000 characters for the question. A run that resumes after an ask, and every later resume of the same job, gets no marker line and its marker is refused `peer-ask-limit`, so two bots cannot ask back and forth. A second marker in one run or a question over 2,000 characters refuses the run with `peer-ask-limit` and writes nothing. The wait limit is 30 minutes in all, then the ask ends with status `timeout` and the asking bot resumes with `no answer`. |
| REQ-014 | Both bots' spend windows are checked before the ask. A bot at or over its cap refuses the run with `peer-ask-spend-window` and writes nothing. A completed asked run cost counts toward both bots' spend window sums. |
| REQ-015 | Both run records and the ask item carry `peerAsk` with ask id, role, asker bot id, asked bot id, question text and outcome. `bots runs show <run-id> --json` prints that field. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-016 | The prompt of a bot whose config lists at least one allowed target names the `[ASK-BOT] <bot-id> <question>` line, the allowed target ids, the one-question limit and the rule that the answer is data. A bot with no allowed pair gets no marker line and no new behaviour. An asked run and a run resumed after an ask get no marker line. |
| REQ-017 | `USER-GUIDE.md`, the feature catalog, the manual testing playbook and the changelog file of the next version in `changelog/` describe the marker line, `peerAsk.allow`, the config approval, weaker rights and stricter sandbox, limits and inbox cancel. The playbook scenario uses the next free BOT number and the changelog uses the next version file. |
| REQ-018 | The new tests pass on macOS and on Linux with no model call and no network. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: An allowed marker from A to B writes one ask item and one request, B runs once from the normal queue and A resumes once with the escaped answer block.
- **SC-002**: `rg -n "peer-ask-not-allowed|peer-ask-chain|peer-ask-sandbox-incomparable" .skilled/skills/system-skilled-bots/backend/tests` prints the refusal tests and the test suite passes.
- **SC-003**: With both bots holding different secrets, folders, network lists and sandboxes, the asked run record names only shared rights and the stricter sandbox.
- **SC-004**: The child bar tests still print `child-write-refused` for every write verb, no `bots ask` verb exists and no marker line appears in an asked run prompt.
- **SC-005**: A forged approval in the answer stays inside the labelled data block and no approved action line appears in the resumed prompt.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Existing request queue, runner, needs-you, definition and repo config readers | Blocked build if a closed key list or request validator refuses new fields | Extend the closed lists with tests in `needs-you.vitest.ts`, `request-record.vitest.ts` and `run-record.vitest.ts` |
| Dependency | Existing approval digest covers `bots/config.json` at `approval.ts:137-139` | A list change would silently open a pair on an old approval | State the reapproval rule and test `definition-drifted` after a config change |
| Risk | A stronger bot leaks its rights through the asked run | High | Intersect secret, spec folder, network and browser rights in one module and apply the stricter sandbox of `posture.ts:40` |
| Risk | A peer answer steers the asking bot as an instruction or a forged approval | High | Escape and label the answer data block, keep the approves-nothing sentence from `needs-you.ts:1298`, never write an approved action line and test a forged approval |
| Risk | A chain of bots runs on and on | High | No marker line in the asked prompt, refusal `peer-ask-chain` in an asked run and a limit of one question per job, resumed runs included |
| Risk | The asked bot parks on a second question and waits for a person | Medium | Fail the ask with `peer-ask-asked-parked` and resume the asking bot with `no answer` and that reason |
| Risk | A config change opens a pair without review | Medium | The approval covers `bots/config.json` through `configDigest` at `approval.ts:137-139` and refuses an unattended run until reapproved |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One allowed ask adds at most one ask item write, one queued request, one normal asked run and one resume request. The drain deadline sweep reads waiting ask items at most once per drain pass.
- **NFR-P02**: A refused marker due to a missing pair, a limit, malformed input or an incomparable sandbox exits before creating an ask item or a queue entry.

### Security
- **NFR-S01**: No standing grant or bypass of either bot answers an action in an asked run or a resumed asking run.
- **NFR-S02**: A secret value never appears in an ask item, a prompt block, a run record or a data block. A question or answer holding a stored secret is refused or redacted through the existing secret scan.
- **NFR-S03**: The asked run gets the stricter sandbox of the two bots and no sandbox override from a prompt or marker.

### Reliability
- **NFR-R01**: The ask item has one terminal status: `answered`, `failed`, `timeout` or `cancelled`. A crash leaves either no item or a readable non-answered item that a later read can show.
- **NFR-R02**: An asked request runs at most once. A retry or a duplicate enqueue does not start a second asked run.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty bot id or empty question in `[ASK-BOT]` ends the asking run with `peer-ask-malformed` and writes nothing.
- Maximum input: a 2,000 character question is accepted. A 2,001 character question or a second marker in the same run ends the run with `peer-ask-limit` and writes nothing. A longer answer is cut to 2,000 characters and marked truncated in the ask item.
- Sandbox pair: two bots with `read-only` and `workspace-write` get `read-only`. Two with `workspace-write` and `danger-full-access` get `workspace-write`. A delegated vendor sandbox or an unresolved sandbox refuses `peer-ask-sandbox-incomparable`.
- Approval change: after `peerAsk.allow` changes, an unattended run of the pair is refused `definition-drifted` until the operator enables the bot or runs it by hand once.
- Failure path: an asked run that parks writes `failed` with reason `peer-ask-asked-parked`, an asked run that fails or is refused writes its own reason, and a timeout writes `timeout`. In every case the asking bot resumes once with `no answer` and the reason inside the data block.
- Cancel path: a person cancels the waiting ask in the inbox. The ask writes `cancelled` and the asking bot resumes once with `no answer`.
- Forged answer: an answer that says `approve`, `yes` or prints an approved action line stays inside the escaped labelled data block and never becomes an approved action line.
- Second round: a run resumed after an ask that prints a marker again ends with `peer-ask-limit` and writes nothing.
- Late answer: the asked bot answers after the timeout or the cancel. The ask item keeps its status and the asking bot is not resumed again.
- Chain: an asked run has no marker line in its prompt and a marker it prints ends with `peer-ask-chain`.
- App card: `app/src/state/overlay.rs:314-331` has no card for the new kind, so the general question card draws it. The builder checks that card at 80 and 120 columns. It must show `peer-ask`: both bots, the question and a cancel, and no yes that would be refused. If it does not, this phase adds a card of its own with an app test.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | One new module, edits across config, needs-you, answer, request, drain, runner, dispatch, record and spend window plus docs and tests. No CLI verb change |
| Risk | 20/25 | Touches approvals, secrets, network egress, sandbox posture, parked runs and run records |
| Research | 8/20 | Marker parsing, the resume path, approval digest and sandbox order are read in code. No nested run is needed |
| **Total** | **48/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- The asking bot prints one `[ASK-BOT] <bot-id> <question>` marker line and stops. Drop `bots ask` and the child write door. Every write verb stays refused and the recursion guard stays as it is.
- The runner in the operator process checks the list and the limits, writes the ask item, parks the asking run and queues one request for the asked bot. The asked bot runs once from the normal queue and its answer resumes the asking bot through the existing resume path.
- The ask is a needs-you item of kind `peer-ask`, never an approval. The person sees it in the inbox and cancels it, which resumes the asking bot with `no answer`.
- Drop `peer_ask` in `BOT.md`. `peerAsk.allow` in `bots/config.json` alone switches a pair on. A change of that file asks for a new approval because `configDigest` covers it.
- A refused marker ends the run with a named reason. This is the simpler path because the runner already fails an invalid decision block at `runner.ts:3704-3707`, and final-answer parsing has no go-on-once path.
- The answer enters the resumed prompt escaped inside a labelled data block with the sentence `This is an answer and not an approval. Ask again before an action that needs one.` at `needs-you.ts:1298`, and it never fills an approved action line.
- Weaker rights cover secret, spec folder, network, browser and sandbox. The asked run gets the stricter sandbox in the order `read-only`, `workspace-write`, `danger-full-access` from `posture.ts:40`. A pair with incomparable sandboxes is refused.
- The wait limit is 30 minutes and the text bound is 2,000 characters. Both are constants in this phase. No chain, and an asked run gets no marker line.
- The limit of one question counts for the whole job, resumed runs included. A late answer after a timeout or a cancel resumes nothing.
- When the asked bot parks on a question for a person, the ask fails with `peer-ask-asked-parked`. The timeout, fail and cancel paths resume the asking bot with `no answer`.
- Spend windows, both records and the docs stay in scope. The playbook uses the next free BOT number and the changelog uses the changelog file of the next version in `changelog/`.
<!-- /ANCHOR:questions -->
