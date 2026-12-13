---
title: "Decision Record: Phase 11: schedule-and-queue-guards"
description: "Three guards, each settled before its code: an opt-in catch_up policy that refuses a stale fire as misfire-skipped, a claim that removes only its own sidecar and ages from its claim time, and an opt-in stuck_repeats judge that ends a run repeating one tool error."
trigger_phrases:
  - "catch_up misfire policy decision"
  - "stale sidecar claim race decision"
  - "stuck repeats judge decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards"
    last_updated_at: "2026-12-13T09:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the three guard decisions before their code"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 11: schedule-and-queue-guards

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: An opt-in catch_up policy refuses a stale fire as misfire-skipped

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's request for a design note before each wave 4 item |

---

<!-- ANCHOR:adr-001-context -->
### Context

Slot accounting already knows how late a fire is: `accountFire` names the slot a fire stood for, its lateness in seconds and the grace window, half the schedule period clamped to 120 s and 7,200 s. The runner records all three on the run record and then dispatches anyway. A 09:00 digest whose host slept until 17:00 still runs at 17:00, eight hours stale. Missed earlier slots are already summarized and never run, so the open question is only the fire that does run.

### Constraints

- A bot that sets nothing must run exactly as today.
- The fire must still be counted once, so the next fire never lists it as missed again.
- Only a schedule fire has a slot; manual and queued runs have nothing to be late for.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: a top-level `catch_up` key with three forms.

**How it works**:
- `catch_up: run`, or no key, runs every fire as today.
- `catch_up: skip` refuses a fire whose lateness is past its grace window.
- `catch_up: <minutes>`, a whole number from 1 to 10,080 (a week), refuses a fire later than that many minutes.

A refused fire ends as the refusal `misfire-skipped`, class none, exit 4, with a detail naming the lateness, the slot and the limit. It is decided after slot accounting has written its snapshot, so the fire is counted once. It comes after the disabled and completed checks, so a bot that is off still says so. The key is refused as `catch_up-invalid` for any other value, and as `catch_up-needs-cron` on a bot whose trigger is not a cron start, the rule the `cursor` key already follows. Lateness is measured from the latest slot at or before the fire. A fire that wakes seconds after a slot, after a week asleep, stands for that fresh slot and runs, and the slots it stood in for stay summarized.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **`catch_up: run, skip or minutes`, default run** | Off by default, one key, reuses the grace window the record already shows | A third value shape to parse | 8/10 |
| Skip by default (rejected) | Stale digests stop at once | Changes every existing cron bot's behavior without a word, against the phase's off-by-default decision | 3/10 |
| Refuse on the lateness class `catch-up` (rejected) | No number to choose | A fire that wakes just after its own slot is fresh, yet its class is `catch-up` because it stood in for missed slots | 4/10 |

**Why this one**: it acts on numbers the runner already computes and records, and a bot that opts in can say what stale means for it.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A stale fire of an opted-in bot ends by name instead of running with old framing.

**What it costs**:
- A skipped fire waits for the next slot. Mitigation: the refusal record names the slot and the lateness, so the operator can run it by hand.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A grace window wider than an author expects | L | `skip` uses the window the run record already shows; a number states the limit exactly |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No `catch_up` or misfire setting existed; lateness was recorded and ignored |
| 2 | **Beyond Local Maxima?** | PASS | A default skip and a class-based rule were weighed |
| 3 | **Sufficient?** | PASS | One key, one refusal cause, one comparison |
| 4 | **Fits Goal?** | PASS | A stale fire ends by a named rule |
| 5 | **Open Horizons?** | PASS | A later `catch_up` form, such as a deferral, fits the same key |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
### ADR-002: A claim removes only its own sidecar and ages from its claim time

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's request for a deterministic two-claimer test first |

---

<!-- ANCHOR:adr-002-context -->
### Context

A claim writes an owner sidecar exclusively, then renames the request out of the inbox. When the sidecar already exists and names a dead drain, the claimer deletes it by path and writes its own. A claimer whose rename loses deletes its sidecar by path. A claim with no sidecar is judged by the claimed file's mtime, which a rename keeps, so a request that sat in the inbox for over five minutes reads as orphaned the moment it is claimed.

Two claimers that both read the dead drain's sidecar before either deletes it can interleave: the first deletes it, writes its own and wins the rename, and the second then deletes the first one's sidecar by path, writes its own, loses the rename and deletes that too. The winner's claim is left with no sidecar and an old mtime, so the next drain pass recovers it while it is still running.

The two-claimer test plants a dead sidecar and a request whose mtime is ten minutes old, then pauses the second claimer right after it reads the dead holder and runs the first claimer to completion. On the code before this change the test failed: the winner's sidecar was gone and `orphanedClaimDetail` read `no owner` for a claim whose drain was alive. The race is real in the code. How often the three conditions meet in practice stays unmeasured.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: three narrow changes inside the claim.

**How it works**:
- Each sidecar carries a random `claimId`, so two claims never write the same bytes, even from one process in one millisecond.
- A stale sidecar is not deleted by path. The claimer renames it aside into `tmp/`, which only one claimer can do, and reads what it moved. When that is the dead holder's sidecar it reads before, it is deleted. When it is anything else, a live claim's sidecar that replaced it in between, it is linked back in place and the claim is lost.
- A claimer whose rename loses deletes the sidecar only while it still holds its own bytes.
- Just before the rename, the claimer sets the request file's mtime to now, so a claim that has no sidecar ages from its claim time, not from its enqueue.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Rename aside, compare and restore; touch before rename** | Every step is one atomic filesystem call or a comparison of what that call returned | One more rename and read on the rare stale path | 8/10 |
| A lock file around the whole claim (rejected) | Simple to reason about | A lock left by a dead drain needs its own staleness rule, the problem this fixes | 3/10 |
| Write the claim time into the request body (rejected) | The time is explicit | A second write through `tmp/` on every claim, and the body is the producer's | 5/10 |

**Why this one**: it keeps the queue's rule that each state change is one rename, and the stale path stays rare.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A live claim's sidecar can no longer be removed by a second claimer, so a running request is not recovered and run again.
- A sidecar-less claim is given its full grace from the moment it was claimed.

**What it costs**:
- A touched inbox file whose rename another claimer wins reads younger by a moment. Mitigation: nothing reads an inbox file's mtime.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A third claimer writes a sidecar between the aside rename and the restore | L | The restore is a link that refuses an existing file, and the claim is lost either way, so no claim runs twice |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The two-claimer test failed on the old code |
| 2 | **Beyond Local Maxima?** | PASS | A claim lock and a body timestamp were weighed |
| 3 | **Sufficient?** | PASS | The same test passes, and the existing race and orphan tests still do |
| 4 | **Fits Goal?** | PASS | A double claim ends by rule |
| 5 | **Open Horizons?** | PASS | The sidecar shape only gains a field; old sidecars still read |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
### ADR-003: An opt-in stuck_repeats judge ends a run repeating one tool error

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's medium false-positive risk rating |

---

<!-- ANCHOR:adr-003-context -->
### Context

`stall_minutes` ends a run whose child writes nothing. A child that loops on the same failing tool call writes all the time, so it runs to its budget. The OpenHands stuck detector ends an agent whose last steps repeat the same error; the research offers it as a pattern, not code. The risk is ending a run that was legitimately retrying a flaky tool.

### Constraints

- Off unless a bot opts in.
- Executors write different output formats: plain text, Claude stream JSON, OpenCode JSON and DeepSeek JSON.
- Kinds that write nothing until they end cannot be watched, the same reason `stall_minutes` refuses them.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: a top-level `stuck_repeats` key, a whole number from 3 to 50, read by the runner's control timer.

**How it works**: the timer reads the child's output log from where it last stopped and takes each complete line as an error, a success or neither. A JSON line is an error when it holds an object with `is_error: true` (its `content`), `type: "error"` (its `message` or `error`), or a `status` or `state` of `error` (its `error`). It is a success when it holds a tool result not marked as an error, or a `status` or `state` of `completed`, `success` or `succeeded`. Any other JSON line, such as the model's message or its tool call, is neither. A plain line is an error when it holds the word `error`, and any other plain line that is not blank is a success, because plain output marks no tool call, so only back-to-back error lines count there. The error text is trimmed and its whitespace collapsed, and the whole text is compared through its SHA-256 digest, with no length cut. Only consecutive identical failures count: a different error starts the count again, and a success between two errors resets it to zero. When the count reaches `stuck_repeats`, the run is ended like a stall, through the abort signal, and recorded as failed with the reason `stuck-repeating-error`, class `author`. Its detail names the count only: never the error text, because the text is the child's own output and may hold a secret the post-run scan never sees in a detail, and never a digest of it either, because an unkeyed digest of a short secret inside a predictable sentence can be guessed back. The digest lives only in memory, for the comparison. Each error also carries its source: a top-level JSON `type: "error"` event or `type: "result"` with `is_error` is the executor's own; a tool result, a nested event and every plain line is a tool's. A run whose dispatch classed it `provider-unavailable` keeps that reason only when the repeated error was the executor's own, so a provider outage the executor keeps reporting still waits in the queue. A repeated tool error ends stuck even when a provider word such as `429` or `Unauthorized` appears in it or on a stray stderr line, because the dispatch's provider classifier reads those words anywhere in the output. The drain quarantines that reason at once: a second dispatch would loop on the same error. The reason counts toward the failure streak, because the loop is the bot's. The key is refused as `stuck_repeats-invalid` outside 3 to 50 and as `stuck_repeats-unsupported` for the kinds `stall_minutes` refuses.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **The same error text N times in a row with no success between, opt-in, 3 to 50** | An error whose text changes between tries (a counter, a new id) never trips it; a generic error that comes back between successful calls never trips it; one number to set | A loop whose error text carries a changing id is not caught; on plain-text executors any commentary line between errors resets the count | 7/10 |
| Count any error N times (rejected) | Catches more loops | A run that meets several different errors while working ends wrongly | 3/10 |
| On by default (rejected) | Protects every bot | Out of scope; false positives are the named risk | 2/10 |

**Why this one**: it errs toward letting a run go on, which is today's behavior, and catches the plain loop the research names.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A bot that opts in stops burning its budget on one repeated failure, and the request is not retried into the same loop.

**What it costs**:
- The timer reads the new part of the output log once a poll for an opted-in bot. Mitigation: it reads only bytes it has not seen.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A flaky tool that fails the same way several times before it works | M | Opt-in, a floor of 3, and a test where an error whose text changes leaves the run alone |
| An executor whose errors match none of the shapes | L | The judge then never fires, which is today's behavior |
| The child's error text holds a secret | H | The detail carries only the count, no text and no digest; a test puts a vault secret in the repeated error and finds it in neither the record, the status index summary nor `bots runs show` |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No stuck detector existed; `stall_minutes` judges only silence |
| 2 | **Beyond Local Maxima?** | PASS | Any-error counting and a default-on judge were weighed |
| 3 | **Sufficient?** | PASS | One key, one exit reason, one routing row |
| 4 | **Fits Goal?** | PASS | An error loop ends by a named rule |
| 5 | **Open Horizons?** | PASS | Another executor's error shape is one more branch in the line reader |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->
<!-- /ANCHOR:adr-003 -->
