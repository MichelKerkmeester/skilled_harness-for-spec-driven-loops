---
title: "Implementation Plan: Phase 12: bots-ask-each-other"
description: "Add one bounded peer ask through the `[ASK-BOT]` marker line and a `peer-ask.ts` module over the existing needs-you, request and resume paths. The runner parks the asking run and queues one normal run of the asked bot. Apply weaker rights plus the stricter sandbox and stamp both run records."
trigger_phrases:
  - "bots ask each other plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: bots-ask-each-other

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript for `backend/lib` on Node |
| **Framework** | Existing bots runtime with no new framework and no CLI verb |
| **Storage** | Owner-only needs-you item under the identity state root and the existing request queue |
| **Testing** | Vitest in `.skilled/skills/system-skilled-bots/backend/tests` |

### Overview
Add `backend/lib/peer-ask.ts` as the one owner of allowlist checks, weaker pair rights, sandbox strictness and comparability, ask item fields and limits. Add the `[ASK-BOT] <bot-id> <question>` marker in `dispatch.ts` beside the existing decision and remember markers. The runner in the operator process parses the marker, writes one `peer-ask` needs-you item, parks the asking run and enqueues one request for the asked bot. The asked bot runs once from the normal queue with weaker rights and the stricter sandbox. Its answer writes into the ask item and queues a resume of the asking bot through the existing resume path, where the answer is escaped in a labelled data block that approves nothing. Prove it with Vitest on macOS and Linux and one manual playbook scenario with the next free BOT number.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts tests/peer-ask-runner.vitest.ts` prints pass and exits 0
- [ ] The full backend suite passes on macOS and on Linux
- [ ] Docs updated in `USER-GUIDE.md`, the feature catalog, the manual testing playbook and the changelog file of the next version in `changelog/`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Marker line plus one parked item plus the normal request queue and resume path

### Key Components
- **`backend/lib/peer-ask.ts`**: Owns the ordered pair allowlist check, pair rights for secret, spec folder, network and browser, the sandbox order `read-only`, `workspace-write`, `danger-full-access` from `posture.ts:40`, the comparability refusal, the ask item fields and status, the 2,000 character and 30 minute constants and the escaped data block for the answer.
- **`backend/lib/repo-config.ts`**: Adds `peerAsk.allow` to `RepoConfig` and refuses a malformed pair by name.
- **`backend/lib/needs-you.ts`**: Adds item kind `peer-ask` at `needs-you.ts:78` and a `buildResumedPrompt` branch at `needs-you.ts:1432-1462` that puts the answer escaped in a labelled data block with `ANSWER_INSTRUCTION` at `needs-you.ts:1298` and never writes an approved action line at `needs-you.ts:1459`.
- **`backend/lib/answer.ts`**: Cancels a waiting `peer-ask` item from the inbox and refuses an ordinary answer to it. The existing resume request builder sits at `answer.ts:955-967`.
- **`backend/lib/dispatch.ts`**: Adds `ASK_BOT_MARKER` and its parser beside `DECISION_MARKER` at `dispatch.ts:81`, `REMEMBER_MARKER` at `dispatch.ts:99`, `parseDecisionMarkers` at `dispatch.ts:1298-1305` and `parseRememberMarker` at `dispatch.ts:1401-1410`. Adds the asker prompt line and the asked question block naming the asker. Omits the marker line from an asked run prompt.
- **`backend/lib/request-record.ts` and `backend/lib/request-drain.ts`**: Carry one optional `peerAsk` join and the `peer-ask` source, keep the request out of chain start and conversation reply, and sweep waiting asks past 30 minutes.
- **`backend/lib/runner.ts`**: Parses the marker at `runner.ts:3690` or `runner.ts:3943`, checks the pair and limits, writes the ask item and parks the asking run, queues one asked request, applies weaker rights and the stricter sandbox, handles the asked outcome and resumes the asker through the existing path at `runner.ts:2924-2928`. Writes `peerAsk` on both records.
- **`backend/lib/spend-window.ts`**: Checks both bots before the ask through `windowSpend` at `spend-window.ts:307` and counts an asked run cost toward both windows.
- **`.skilled/bin/bots.cjs`**: Unchanged. The child write bar at `bots.cjs:627`, `bots.cjs:784-788` and `bots.cjs:6511-6516` stays as it is and no `ask` verb is added.

### Data Flow
A bot with an allowed target prints `[ASK-BOT] B Q` in its final answer and stops. The runner in the operator process parses the marker, checks `peerAsk.allow` from `bots/config.json`, the 2,000 character bound, the one-question limit, both spend windows and the sandbox pair. On refusal it ends the run with a named reason because the runner already fails an invalid decision block at `runner.ts:3704-3707`. On success it writes one needs-you item of kind `peer-ask` with status waiting, parks the asking run on it, stamps `peerAsk` role asker on the asking record and enqueues one request for B with source `peer-ask` and a `peerAsk` join. B runs once from the normal queue with the weaker rights and the stricter sandbox of the pair, and its prompt carries Q in an untrusted block naming A with no ask marker line. When B completes, its runner writes the bounded answer into the ask item and enqueues the resume request of A through the existing resume path. The runner of the resumed A builds its prompt with `buildResumedPrompt` and puts the answer escaped in a labelled data block with `ANSWER_INSTRUCTION` and no approved action line. If B parks, fails or is refused, or the 30 minute wait ends, or the person cancels in the inbox, the ask ends with its named status and A resumes once with `no answer` and the reason in the data block.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/repo-config.ts` | Owns `bots/config.json` policy and `TOP_LEVEL_KEYS` at `repo-config.ts:203-224` | update | Parse tests in `repo-config.vitest.ts` accept `peerAsk.allow` and refuse a bad pair |
| `backend/lib/approval.ts` | Owns approval and `configDigest` at `approval.ts:137-139` | no code change, covered by test | Approval test shows a `bots/config.json` change yields `definition-drifted` until reapproval |
| `backend/lib/needs-you.ts` | Owns item kinds at `needs-you.ts:78` and `buildResumedPrompt` at `needs-you.ts:1432-1462` | update | Item tests accept kind `peer-ask`, refuse an ordinary answer and put the answer in an escaped data block with no approved action line |
| `backend/lib/answer.ts` | Owns operator answers and resume request build at `answer.ts:955-967` | update | Inbox cancel test closes the ask and queues one resume with `no answer` |
| `backend/lib/dispatch.ts` | Owns markers at `dispatch.ts:81` and `dispatch.ts:99`, the prompt builder and untrusted request block at `dispatch.ts:1046-1061` | update | Prompt tests show the asker line only with an allowed target, no marker line in an asked run and the question in an untrusted block naming A |
| `backend/lib/request-record.ts` | Owns the closed request record shape at `request-record.ts:115-141` and resume rule at `request-record.ts:252-263` | update | Record tests accept and reject `peerAsk` and accept source `peer-ask` |
| `backend/lib/request-drain.ts` | Owns request routing, chain start and resume routing at `request-drain.ts:899-912` | update | A peer-ask source starts no chain and no conversation reply, and a waiting ask past 30 minutes resumes its asker with `no answer` |
| `backend/lib/runner.ts` | Owns marker handling at `runner.ts:3690`, approval, posture, secrets, prompt and record writes | update | Runner tests show marker refusal reasons, parked ask, asked run normal path, weaker rights, stricter sandbox, parked-asked failure and both records |
| `backend/lib/run-record.ts` | Owns the record shape and validation at `run-record.ts:591-609` | update | Record validation tests accept and reject `peerAsk` |
| `backend/lib/spend-window.ts` | Owns per-bot spend sums at `spend-window.ts:307` | update | Window test shows an asked run counts for both bots and the ask refuses at a cap |
| `backend/lib/posture.ts` | Owns sandbox order at `posture.ts:40` and `danger-full-access` host rule at `posture.ts:167` | read only | Sandbox tests read the order and refuse an incomparable pair |
| `.skilled/bin/bots.cjs` | Owns the child write bar at `bots.cjs:627`, `bots.cjs:784-788` and `bots.cjs:6511-6516` | unchanged | Tests show every write verb still prints `child-write-refused` and no `ask` verb exists |
| `backend/lib/conversation.ts` | Reads conversation blocks and chat routing | not a consumer | Chat routing stays unchanged and no peer question enters a conversation file |
| `backend/lib/definition.ts` | Owns the closed `BOT.md` key set at `definition.ts:287-326` | unchanged | Definition tests show no `peer_ask` key is added |

Required inventories:
- Same-class producers: `rg -n "CHILD_REFUSED_VERBS|isBotChild" .skilled/bin/bots.cjs` lists the child bar and every write verb check. `rg -n "DECISION_MARKER|REMEMBER_MARKER|ASK_BOT_MARKER" .skilled/skills/system-skilled-bots/backend/lib` lists every marker.
- Consumers of changed symbols: `rg -n "QueuedRequest|RunRecord|buildResumedPrompt|windowSpend|ITEM_KINDS" .skilled/skills/system-skilled-bots/backend/lib` lists every reader of the changed request, record, resume prompt, spend and item kind shapes.
- Matrix axes: pair allowlist (absent, reverse pair, exact pair, malformed pair), caller (operator, asking bot child, asked bot child), refusal cause (not on list, malformed, limit, spend cap, sandbox incomparable, chain), secret (none, one side, same name), folder (none, one side, different, same), network (none, one side, overlap, disjoint), browser (neither, one, both), approval (no grant, one-sided grant, two-sided grant, forged answer approval), sandbox pair (read-only with workspace-write, workspace-write with danger-full-access, delegated pair, unresolved pair), size (bound, bound plus one), time (answer in 30 minutes, timeout, answer after the timeout or the cancel), spend (under cap, at cap), chain (first marker, second marker in same run, marker in asked run, marker in a resumed run), inbox (waiting, answered, cancelled, failed, timeout).
- Algorithm invariant: an ask has one allowed ordered pair, one question and one answer. Rights of the asked run are the intersection of the two bots plus the stricter sandbox. A peer answer never consults a standing grant or bypass and never fills an approved action line. The asked child can never ask another bot. A run resumed after an ask can never ask again, so one job holds at most one ask. An ended ask takes no late answer. Adversarial cases are a reverse pair, a self pair, an id with path characters, a question that holds a stored secret, an answer that holds a stored secret, a question that asks for approval, an answer that forges approval, a marker in an asked run and a config edit that opens a pair without reapproval.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state. Setup reads the existing marker, resume, approval, config and sandbox lines. Implementation adds the peer-ask module, the allowlist parser, the `peer-ask` item kind and answer block, the marker parser and prompts, the request and record fields, the runner and drain flow, the spend check and cancel. Verification runs the new tests on macOS and Linux, the full suite, the docs checks with the next free BOT number and the changelog file of the next version, and the packet validator.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Allowlist check, pair rights, sandbox order and comparability, size bounds, item validation and escaped answer block in `peer-ask.ts` and `needs-you.ts` | Vitest |
| Integration | Marker parse and refusal, ask item and park, one reserved request through `drainQueue`, asked prompt block, no standing grant, stricter sandbox, both records, resume with escaped answer, forged approval, asked park failure, timeout, cancel and spend sums | Vitest with stub executor |
| Manual | One allowed ask and the main refusals in `manual-testing-playbook/conversations/peer-ask-between-bots.md` with the next free BOT number | Plain terminal with the stub executor |
| Cross-platform | The new and existing backend tests on macOS and Linux | Vitest under Node on both hosts |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node and backend `node_modules` | Internal | Green | Cannot typecheck or run Vitest |
| Existing stub executor in `backend/tests/fixtures` | Internal | Green | Integration tests would call a model |
| Existing request queue, needs-you, runner, approval and secret scan | Internal | Green | No peer ask without them |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A peer ask opens a write outside the allowed pair, a stronger right or looser sandbox leaks into the asked run, or the child bar or recursion guard changes.
- **Procedure**: Revert the phase commit. Because `peerAsk.allow` is absent on existing configs, no existing bot changes until the operator names a pair and approves the changed config.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase close |
<!-- /ANCHOR:phase-deps -->

---
