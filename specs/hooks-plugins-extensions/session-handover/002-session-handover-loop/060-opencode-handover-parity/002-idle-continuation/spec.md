---
title: "Feature Specification: Phase 2: idle-continuation"
description: "When the last step of an OpenCode 2.5.1 turn crosses the handover threshold, no request follows to carry the nudge, so the session sits idle until the operator types. The plugin now admits one queued continuation from the host's idle hook, so the model gets the nudge and can act on it."
trigger_phrases:
  - "idle continuation"
  - "phase 2 idle continuation"
  - "opencode experimental idle"
  - "handover nudge after final answer"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: idle-continuation

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `worktrees/752-opencode-handover-parity` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 2 |
| **Predecessor** | 001-same-request-nudge |
| **Successor** | None |
| **Handoff Criteria** | The three OpenCode plugin test files pass with the new idle tests, the probe admits one continuation, and a live `opencode run` with the plugin loaded completes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the OpenCode handover parity work. Phase 001 made the nudge reach the next request. This phase covers the turn that has no next request.

**Scope Boundary**: a bridge mapping from the raw 2.5.1 `experimental.idle` hook to a v1-style plugin hook, the session-handover handler for it, and their tests.

**Dependencies**:
- Phase 001's `readLatestUsage(ctx, sessionID)` helper in `.opencode/plugins/lib/v2-bridge.js`.
- OpenCode 2.5.1 `experimental.idle`, which hands the hook `{ sessionID, background[] }`, and `ctx.session.synthetic({ sessionID, text, description?, delivery?, resume? })` (`@opencode/client@2.5.1`).

**Deliverables**:
- The bridge registers `experimental.idle` for a plugin that defines `experimental.session.idle`.
- The plugin admits one continuation per nudge when the turn ends holding one.
- Tests for the bridge mapping and the plugin handler.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The plugin delivers the nudge only inside a model request, through its `experimental.chat.system.transform` handler. When the step that crosses the threshold is the last step of a turn, no request follows it, so the session goes idle holding a nudge the model never saw and waits for the operator to type. The probe below shows a turn that ends at 90 of a 100-token window: the plugin has no idle hook and admits 0 continuations.

### Purpose
An OpenCode session whose turn ends near its context limit gets the nudge in a follow-up request without an operator prompt, at most once per nudge.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/002-idle-continuation/scratch/probe-idle-continuation.mjs
idle hook: absent
idle 1 (last step crossed 90/100): 0 continuations
idle 2 (last step crossed 90/100): 0 continuations
```

The live 2.5.1 probe (`scratch/live-probe-2.5.1.jsonl`, plugin `scratch/idle-probe-plugin.js`) recorded the host order this phase builds on:

```text
1797418096083 step_finish of the answer step (stop)
1797418096092 hook experimental.idle, background []
1797418096098 synthetic admitted, delivery queue
1797418096109 event session.step.ended for the answer step
1797418099369 text CONTINUED from the continuation step
1797418103110 hook experimental.idle, background []
1797418103115 event session.execution.succeeded
```

Two facts follow. The idle hook runs before the final step's usage event reaches plugins, so the handler must read stored usage itself. And `session.execution.succeeded`, which the bridge aliases to `session.idle`, fires only after the continuation, so `ask-surface-guard`, `opencode-goal` and the plugin's own arm step still see one idle at the true end.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Map the raw 2.5.1 `experimental.idle` hook in the bridge to a plugin hook named `experimental.session.idle`, passing `{ sessionID, background, readLatestUsage, continueSession }`. `continueSession({ text, description })` calls `ctx.session.synthetic` with `delivery: "queue"` and `resume: true`. A host that refuses the registration leaves the plugin's other hooks working.
- Extract the stored-usage apply step phase 001 put in the transform into one helper, so the transform and the idle handler share the dedup.
- Add the plugin's idle handler: read stored usage, queue the nudge when the usage crosses, and admit one continuation when the session holds a pending nudge or an active one it would still push.
- Add tests for the bridge mapping and the handler.

### Out of Scope
- Changing `ask-surface-guard`, `opencode-goal` or the arm step - the live probe shows the host ends the execution only after the continuation, so they need no change.
- Continuing a session with background work running - the host will wake it again, and the next idle with an empty `background` admits the continuation.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.opencode/plugins/lib/v2-bridge.js` | Modify | Map `experimental.idle` to `experimental.session.idle` |
| `.opencode/plugins/session-handover.js` | Modify | Shared stored-usage helper and the idle handler |
| `.opencode/plugins/tests/v2-bridge.test.cjs` | Modify | Bridge mapping tests |
| `.opencode/plugins/tests/session-handover.test.cjs` | Modify | Idle handler tests |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Modify | Keep step reads `Then run this exact command, unchanged:`. Shared text: it also reaches the Vibe and Codex adapters outside the loop |
| `.skilled/hooks/session-handover/tests/adapter-conformance.test.cjs` | Modify | Pins the keep-step wording |
| `.opencode/plugins/README.md`, `.opencode/plugins/ARCHITECTURE.md`, `.opencode/plugins/tests/README.md`, `.skilled/hooks/session-handover/README.md`, `.skilled/hooks/session-handover/handoff-protocol.md`, `.skilled/hooks/injection-contract.md` | Modify | Name the stored-usage read and the idle continuation |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With the last step at 90 of a 100-token window known only through `readLatestUsage()`, the first idle calls `continueSession` once, and the next transform returns the nudge. |
| REQ-002 | A second idle for the same nudge calls `continueSession` no more, whether the nudge is still pending or was delivered by the continuation's request. |
| REQ-003 | An idle below the threshold, for a child session, with a non-empty `background`, or with the plugin disabled calls `continueSession` not at all. |
| REQ-004 | The bridge registers `experimental.idle` only for a plugin with an `experimental.session.idle` hook, and `continueSession` calls `ctx.session.synthetic` with the session id, `delivery: "queue"` and `resume: true`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A rejected `continueSession` or `readLatestUsage` leaves the handler resolved, and a host whose `ctx.session.hook('experimental.idle', ...)` throws still registers the plugin's other hooks. |
| REQ-006 | A session whose handoff record is already pending gets no continuation, because `shouldPushActiveNudge` returns false for it. |
| REQ-007 | A live `opencode run` on 2.5.1 with the plugin enabled completes a turn and exits 0. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The scratch probe prints `idle hook: present`, then `1 continuations` after both idles.
- **SC-002**: `node --test` on the three OpenCode plugin test files passes with more tests than the phase 001 counts of 82, 56 and 11 and no failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `experimental.idle` and `session.synthetic` on 2.5.1 | Without them the turn still ends holding the nudge | Registration and the call fail open, and phase 001's next-request delivery still applies when the operator types |
| Risk | A model that ignores the nudge gets continued at every idle | High | One continuation per nudge object, tracked in `state.continuedNudge`; a new crossing or a compaction makes a new object |
| Risk | The continuation runs ahead of idle-time work in other plugins | Med | The live probe shows `session.execution.succeeded` fires after the continuation, so those plugins act once at the true end |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: At most one `ctx.session.context` read per idle, made only by session-handover's handler.
- **NFR-P02**: At most one synthetic message per nudge.

### Security
- **NFR-S01**: The continuation text is a fixed string from the plugin. No session content goes into it.
- **NFR-S02**: N/A: no new trust boundary; the synthetic message goes to the session that went idle.

### Reliability
- **NFR-R01**: Every error in the handler is swallowed, so the host's idle path never sees a throw from it.
- **NFR-R02**: The phase 001 tests keep passing.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an idle with no stored usage and no held nudge admits nothing.
- Maximum input: repeated idles for one nudge admit one continuation in total.
- Failure path: a rejected `synthetic` call is swallowed, and the nudge stays held for the next request.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two source files, two test files, about 150 lines |
| Risk | 14/25 | Starts a model turn without an operator; a loop would burn tokens |
| Research | 6/20 | Live 2.5.1 probe already answered the ordering questions |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should an active nudge the model already saw get a continuation? Decision: yes, once, because the turn ended without the handoff being prepared, and `shouldPushActiveNudge` already says the nudge is still owed.
<!-- /ANCHOR:questions -->

---
