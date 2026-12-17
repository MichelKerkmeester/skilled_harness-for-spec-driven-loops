---
title: "Feature Specification: Phase 1: chain-step-loss-notice"
description: "A ready workflow chain step whose inbox rename fails is skipped with no line saying so, and its kept seen marker makes a later follow look like a duplicate. This phase reports each failed chain step enqueue in one chain step lost notice line beside the unchanged ran line without retrying it or changing the marker."
trigger_phrases:
  - "chain step loss notice"
  - "phase 1 chain step loss notice"
  - "chain step lost notice"
  - "workflow chain step enqueue failure"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: chain-step-loss-notice

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-provider-reset-delay |
| **Handoff Criteria** | With an approved two-step workflow and the inbox rename for step two failing, one drain returns the unchanged `ran` line plus one `chain step lost: <workflow-id>/<step-id> (<reason>)` notice line, step two has no inbox file and is not retried, a normal enqueue and a real duplicate stay quiet, and the whole bots vitest suite and typecheck pass on the integration branch |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Build the four verified hapimatic-core recommendations for Skilled bots specification. It builds research recommendation R1 (`../025-hapimatic-core-research/research/research.md` section 2): report a failed successor enqueue instead of dropping the chain step. Effort S, risk Low.

**Scope Boundary**: One reporting path in `runtime/lib/request-drain.ts`, its new cases in `runtime/tests/chain.vitest.ts`, and doc lines in `USER-GUIDE.md`, `runtime/lib/README.md` and `runtime/tests/README.md`. The queue's seen marker, duplicate handling, chain progress, the drain's existing lines and the CLI stay as they are.

**Dependencies**:
- None. The phase starts at once.
- Phase 002 (`002-provider-reset-delay`) also edits `request-drain.ts` in a different function. Whichever child merges second rebases one small textual change there.

**Deliverables**:
- `queueReadySteps` returns `{ queued, lost }` and collects `{ workflowId, stepId, reason }` for each ready step whose `enqueueRequest` result is not ok
- `followChain` takes an optional diagnostic collector and keeps its `string[]` return of newly queued request ids
- One `chain-step-lost` drain line rendered by `formatDrainLine` as `chain step lost: <workflowId>/<stepId> (<reason>)`, pushed after the unchanged `ran` line only when losses exist
- Cases in `runtime/tests/chain.vitest.ts` for a rename failure on step two, a normal enqueue staying quiet, a real duplicate staying quiet and several lost ready steps in one notice line
- Guide and README lines in `USER-GUIDE.md`, `runtime/lib/README.md` and `runtime/tests/README.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When an approved workflow chain queues its next ready step, `queueReadySteps` calls `enqueueRequest` and discards a refused result with the bare `if (!sent.ok) continue` at `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:574-575`. If step two's inbox rename fails after its seen marker is written, `enqueueRequest` returns `enqueue-rename-failed` and keeps the marker on purpose (`.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:227-233`, comment at `:231`). The drain ignores the list `followChain` returns (`request-drain.ts:835`) and its done branch pushes only the `ran` line for step one (`request-drain.ts:836-838`), so the chain stops with no line saying so. For the operator running an approved multi-step workflow this is a silent loss: the first step reads `ran` while the next step never runs. A later follow that finds the kept marker gets `duplicate` and counts the step as started with no inbox file (`request-drain.ts:576-578`, `request-queue.ts:224`).

**Research reference.** Research recommendation R1 (`../025-hapimatic-core-research/research/research.md` section 2) found the gap by comparing how hapimatic-core returns a recipient's outcome separately from a sender's (`hapimatic:server/src/web/routes/federation/sessionData.ts:375-402`). Hapimatic-core is AGPL-3.0-only, so this phase builds the idea independently and copies no code or text.

### Purpose
A ready chain step whose enqueue fails is named in one notice line and left unqueued instead of vanishing silently, while every successful enqueue, real duplicate, existing `ran` line and kept marker behaves exactly as before.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read on the integration branch `worktrees/679-bots-claude-code-dark-match` at HEAD `87e681cf31f` on 2026-12-17. The research cited `request-drain.ts:565-566` and `:818-821` from its own checkout, and the same lines sit at `:574-575` and `:835-838` here. No test was run for this plan.
```text
$ git rev-parse --short=11 HEAD
87e681cf31f
$ rg -n "const sent = enqueueRequest|if \(!sent\.ok\) continue" .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
574:    const sent = enqueueRequest(context.stateRoot, built.value);
575:    if (!sent.ok) continue;
$ rg -n "followChain\(chainContext|outcome: .ran." .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
835:        if (outcome?.kind === 'completed') followChain(chainContext, request, outcome.runId);
838:        lines.push({ requestId: request.id, outcome: 'ran', reason: null, runId, run: outcome, reply: appendReply(stateRoot, identity, request, outcome, route, dispatch) });
$ rg -n "marker stays|enqueue-rename-failed" .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts
231:    // The marker stays, so this event is lost rather than ever run twice.
233:    return { ok: false, reason: 'enqueue-rename-failed', detail: errorCode(error) };
$ rg -n "chain step lost|chain-step-lost" .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/USER-GUIDE.md
(no output, exit 1)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Change `queueReadySteps` in `runtime/lib/request-drain.ts` so each ready step whose `enqueueRequest` result is not ok adds a loss entry `{ workflowId, stepId, reason }` beside the queued ids, while the loop still writes progress once and leaves the started push, duplicate count and seen marker as today.
- Give `followChain` an optional fourth diagnostic collector parameter without changing its `string[]` return or its existing three-argument callers, and forward losses only from a completed lock callback.
- Extend `DrainOutcome` with `'chain-step-lost'`, render it in `formatDrainLine` as `chain step lost: <workflowId>/<stepId> (<reason>)`, and in the drain done branch push one such line after the unchanged `ran` line only when losses exist.
- Add cases in `runtime/tests/chain.vitest.ts` for a rename failure on step two, a normal enqueue staying quiet, a real duplicate staying quiet and several lost ready steps in one notice line.
- Update the drain output paragraph and Recipe 7 sentence in `USER-GUIDE.md`, the `request-drain.ts` row in `runtime/lib/README.md` and the `chain.vitest.ts` row in `runtime/tests/README.md`.

### Out of Scope
- Removing or rewriting the seen marker on a failed enqueue, or retrying the predecessor to repair the handoff, because the research keeps the marker and leaves recovery to the operator. The earlier studied marker removal and workflow approval notice are separate diagnostics.
- Changing `request-queue.ts` enqueue behavior, `chain.ts` planning `planChain`, the progress schema or its lock, or any other drain outcome line, because the notice is reporting only.
- A CLI edit in `.skilled/bin/bots.cjs`, because it already prints every report line through `formatDrainLine` and adds no new verb or output path.
- Reporting a `buildRequest` refusal (`!built.ok`), a plan refusal (`chain-unapproved` or `chain-hash-drift`), the step cap or a failed or parked run, because each keeps its current quiet behavior.
- Copying any hapimatic-core code or text, because it is AGPL-3.0-only against this MIT repository.
- Rust changes in bots-tui, because none are needed and its `cargo test` and `cargo clippy` gates stay unchanged for this child.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Modify | Loss entries in `queueReadySteps`, optional collector on `followChain`, the `chain-step-lost` outcome and notice line in the done branch |
| .skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts | Modify | Cases for the failed enqueue notice, normal enqueue quiet, real duplicate quiet and several losses in one notice line |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | The drain output paragraph and the Recipe 7 sentence that says queueing adds no line |
| .skilled/skills/system-skilled-bots/runtime/lib/README.md | Modify | The `request-drain.ts` row names the lost-step notice line |
| .skilled/skills/system-skilled-bots/runtime/tests/README.md | Modify | The `chain.vitest.ts` row describes the loss cases |

Every test file that imports the changed module is listed in `plan.md` section 3, both the direct importers and the suites that load it through `tests/queue-support.ts`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With an approved two-step `pair` workflow, step one queued, a fake completed runner, and the inbox folder read-only only while the drain follows step one, one `drainQueue` pass returns the `ran` line for step one plus exactly one extra line whose `outcome` is `chain-step-lost` and whose reason carries `pair/two (enqueue-rename-failed)`, and the inbox holds no `chain` request for step two. |
| REQ-002 | On the same failed-enqueue pass, the `ran` line stays first with its fields unchanged, chain progress `started` gains no `two`, the seen marker for step two stays in place, and a second drain returns no lines and leaves no step-two request in the inbox, so the lost step is never retried. |
| REQ-003 | A normal enqueue of a ready step adds no notice line: the drain returns only the `ran` line, the queued step's request is in the inbox, and its id joins progress `started`. |
| REQ-004 | A real duplicate stays quiet: when the seen marker and inbox request already exist, `followChain` returns no queued ids and adds no loss to the diagnostic collector, so no notice line appears and no second inbox request is written. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A single loss renders through `formatDrainLine` as `chain step lost: <workflowId>/<stepId> (<reason>)`, and when several ready steps fail enqueue in one pass the single notice line lists each `<workflowId>/<stepId> (<reason>)` in plan order separated by `, `. The reason is the `enqueueRequest` refusal reason (`enqueue-write-failed`, `seen-marker-failed` or `enqueue-rename-failed`), and the notice holds only the workflow id, step id and that reason. |
| REQ-006 | `followChain` keeps its `string[]` return of newly queued request ids and its existing three-argument callers unchanged, and takes an optional fourth diagnostic collector parameter that receives each lost step as `{ workflowId, stepId, reason }`. A thrown chain fault still returns `[]`, never throws and adds no notice to the route. |
| REQ-007 | `USER-GUIDE.md` describes the `chain step lost:` notice in the drain output paragraph and in the Recipe 7 sentence that says queueing adds no line, the `request-drain.ts` row in `runtime/lib/README.md` names the lost-step notice, and the `chain.vitest.ts` row in `runtime/tests/README.md` describes the loss cases. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The new cases in `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts` fail against the code before the change, because no `chain-step-lost` line is produced and no collector is accepted, and `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/chain.vitest.ts)` prints 0 failed after it.
- **SC-002**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed for the whole bots suite and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- **SC-003**: `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 2, and the same search prints one line in `.skilled/skills/system-skilled-bots/runtime/lib/README.md` and one line in `.skilled/skills/system-skilled-bots/runtime/tests/README.md`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | None to start. Sibling phase 002 (`002-provider-reset-delay`) also edits `request-drain.ts` in its own function | The second merge rebases a small textual conflict | Keep every edit inside the chain section, the outcome and format lines, and the done branch that `plan.md` section 3 names, and rebase onto whichever child merges first |
| Risk | A concurrent merge shifts the lines around the chain section before the build starts | Med | Re-read the exact seam lines in `plan.md` at build start and apply the change by symbol, not by bare line number |
| Risk | A notice line shares the completed request id with the `ran` line | Low | `bots drain` prints every line through `formatDrainLine`, and `bots chat` plus the terminal channel take the first line for a request id, which stays the unchanged `ran` line. The notice line is appended after it, and a case asserts the line order and exact notice text |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The notice adds no file read, no write, no retry and no wait. A pass with no loss allocates one empty array and returns the same lines as before. A pass with losses formats one extra line.
- **NFR-S01**: The notice carries only the workflow id, step id and enqueue refusal reason, all already present in the workflow file and queue result. No prompt, secret, token, path or environment value enters it, and a case asserts the exact notice text.
- **NFR-S02**: The change adds no dependency, no environment variable and no log line. New cases use temp `botWorld` folders, `chmodSync` on the temp inbox restored in `finally`, and a fake `completed` runner, so no real executor, network or checkout state is touched.
- **NFR-R01**: `followChain` still never throws and still returns the queued ids. When following succeeds every existing chain test keeps its previous report lines, progress bytes and seen markers.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no ready steps, a plan refusal (`chain-unapproved` or `chain-hash-drift`), a failed or parked run, a `buildRequest` refusal and a normal enqueue all produce no loss entries and no notice line.
- Maximum input: when several ready steps fail enqueue in one pass, up to the chain cap of 8, the drain adds one notice line listing each `<workflowId>/<stepId> (<reason>)` in plan order, separated by `, `.
- Failure path: `enqueue-write-failed`, `seen-marker-failed` and `enqueue-rename-failed` each add a loss entry carrying the refusal reason and never throw. A real duplicate returns `ok` with status `duplicate`, so it counts as started and stays quiet. A thrown chain fault returns `[]` and changes nothing on the route.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Files: 5 (1 runtime module, 1 test suite, 3 docs), LOC: about 30 in the runtime and about 80 in tests, Systems: queue drain and declared chain |
| Risk | 5/25 | Auth: N, API: an additive optional collector and one new outcome value, Breaking: N on existing output and stored state |
| Research | 3/20 | Done in the hapimatic-core research, R1 (iterations 2 and 6). The counterexample is static and the new case reproduces it |
| **Total** | **14/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The research counterexample is static, so the T002 rename failure case is the first runtime reproduction and fixes the exact notice text before T003 to T005.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Research**: `../025-hapimatic-core-research/research/research.md` section 2, R1
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
