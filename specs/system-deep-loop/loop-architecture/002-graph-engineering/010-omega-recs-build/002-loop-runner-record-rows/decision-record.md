---
title: "Decision Record: Phase 2: loop-runner-record-rows"
description: "The six design choices behind the record-row rules: row identity, the stall trigger, the started row, who runs the final verify, scoped staleness and rollback targets."
trigger_phrases:
  - "loop runner record rows decision record"
  - "rollback row target decision"
  - "final verify runner decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows"
    last_updated_at: "2026-12-13T07:40:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded six proposed design decisions"
    next_safe_action: "Build REQ-001 in tasks.md after phase 001 lands"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-loop-runner-record-rows"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 2: loop-runner-record-rows

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Row identity and superseded rows through the shared work-row helper

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-001-context -->
### Context

Every reader in `loop.cjs` skips non-work rows with a two-kind denylist (`rebind` and `baseline`) at six sites [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:858] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:985-986]. Phase 001 replaces those with one `isWorkRow(row)` helper. This phase adds three kinds and a rollback, and a rollback needs a stable name for the row it takes back. Rows carry no id, and `readState` drops blank lines as it parses [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:808-822].

### Constraints

- Phase 001 owns `isWorkRow(row)` and its call sites. This phase must not add a second helper.
- Logs written before this phase must read the same, and their rows have no id field.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: To keep each row's 1-based line number on a module symbol in `readState`, mark superseded rows there and add one not-superseded check inside 001's `isWorkRow(row)`.

**How it works**: `readState` numbers lines as it reads them, collects `supersedes_line` from every rollback row and marks those rows. `isWorkRow` returns false for a marked row. A rollback names its target by line number plus the sha256 of that line's text.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Line number and line hash, superseded check inside `isWorkRow`** | Works on old logs, one helper, no call-site edits | A hand-inserted line shifts numbers, caught by the hash | 9/10 |
| New `id` field on every row | Explicit identity | Old rows have none, so they could never be rolled back | 5/10 |
| Timestamp as identity | Already stored | Not unique, two rows can share one | 2/10 |
| A second helper for superseded rows | No change to 001's helper | Two filters at every reader, which is the bug pattern 001 removes | 3/10 |

**Why this one**: It names every row in every log, old or new, and keeps one filter.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- Every later row kind, here and in phases 003 and 007, is excluded by default.
- A rollback can name any row in any log.

**What it costs**:
- `readState` does one more pass over rollback rows. Mitigation: the pass is linear and reads rows already in memory.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A hand-edited log shifts a superseded line | M | Every runner command checks the stored line hash and refuses with the line named |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | A rollback has no other stable way to name its target |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed above |
| 3 | **Sufficient?** | PASS | One symbol and one check, no new helper |
| 4 | **Fits Goal?** | PASS | REQ-001 is the base every other REQ builds on |
| 5 | **Open Horizons?** | PASS | Phases 003 and 007 inherit the exclusion |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `readState` in `loop.cjs` keeps line numbers and marks superseded rows.
- `isWorkRow` in `loop.cjs` gains the not-superseded check.

**How to roll back**: Revert the `readState` and `isWorkRow` edit in one commit and rerun `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: A stall is two consecutive failures with one signature, reported only

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-002-context -->
### Context

The study asks for a stall report "when a repaired unit fails again with the same signature". Since R2, a repaired row's `new_cmd` must equal the declared verify [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1300-1302], so the normal retry is failed, fix, `record --run` again with no repaired row [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:117]. omega flags a repeat at a count of two and only advises [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:429].

### Constraints

- R4's failure cap already stops the loop, so this rule may not add a second hard stop.
- Two different bugs can normalize to the same text.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: To report a unit in `status.stalls` when its last two failed rows carry the same stored signature, whether or not a repaired row sits between them, and leave the stop value unchanged.

**How it works**: Each failed `record --run` row stores `verify.failure_signature`. `getStatus` compares the last two failed rows per unit. Rows without a signature never stall.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Consecutive failures, advisory list, stored signature** | Fires on the real retry path, refuses nothing, auditable | Two bugs with one tail give a false report | 8/10 |
| Trigger only after a repaired row | Matches the study wording | Almost never fires since R2 | 3/10 |
| A new stop or an early `no_progress` | Stops a no-op repair sooner | A false match blocks real work, and R4 already bounds the loop | 4/10 |
| Recompute the signature from `output_tail` at status time | No new row field | Old logs gain stalls retroactively and the normalization becomes a hidden contract | 4/10 |

**Why this one**: It catches the useless retry on the path the workflow actually takes, at no cost to a loop that is making progress.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The operator sees a no-op fix before the third failure ends the loop.

**What it costs**:
- One more field on failed rows. Mitigation: the field is optional and old rows simply lack it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A false stall on two bugs with one tail | L | Advisory only, the cap stays the guarantee |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Nothing compares two failures today |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed above |
| 3 | **Sufficient?** | PASS | One field and one list |
| 4 | **Fits Goal?** | PASS | R11 in the phase scope |
| 5 | **Open Horizons?** | PASS | A later phase can promote the list to a stop if data shows few false matches |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `failureSignature` is added to `loop.cjs` and called on the failed record path.
- `getStatus` returns `stalls`.

**How to roll back**: Revert the signature commit. Rows that already carry the field stay readable, because unknown fields are ignored.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: A start subcommand with an advisory lease

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-003-context -->
### Context

The log has no dispatch row, and a dispatched writer shows only as a ready unit with no row [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:175]. The writer guard already refuses a second writer [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1249-1256], so the gap is who started what and when, seen on resume. omega writes a claim with an id, a time, a lease and an optional takeover on every started record [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:15-24].

### Constraints

- `next` may offer several read-only items, and the AI may dispatch only some of them.
- A resume after a crash must not be blocked by the record it reads.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: A new `start` subcommand the workflow calls before each dispatch, writing a `started` row with an owner, a lease that `status` reports as expired or not, and a `takes_over` line on a restart.

**How it works**: `start` runs the same item, area and readiness checks as `record` and appends the row. `status` and `next` list units whose latest started row has no later work row. The owner is `--owner` or the item's executor cell, and the lease defaults to 600000 ms.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **`start` subcommand, advisory lease** | Records only real dispatches, never blocks a resume | The workflow must call it | 8/10 |
| `next` writes started rows | No new subcommand | Marks offered items that were never dispatched and turns every `next` into a write | 3/10 |
| Enforced lease that refuses a second start | Prevents a double dispatch | Blocks the resume the row exists to help, and the writer guard already covers writers | 4/10 |

**Why this one**: It records what was dispatched, not what was offered, and leaves the decision on a half-applied writer to the operator.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A resume names each started, unrecorded unit with its owner and start time.

**What it costs**:
- One more runner call per dispatch. Mitigation: `start` reads the state already in memory and writes one line.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A workflow that skips `start` records nothing | M | The workflow edit is in this phase, and old logs keep today's behavior |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No row says when work started |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed above |
| 3 | **Sufficient?** | PASS | One subcommand and one list |
| 4 | **Fits Goal?** | PASS | R12 in the phase scope |
| 5 | **Open Horizons?** | PASS | Phase 007's write inventory can attach to the started row later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `parseRunnerArgs`, `main` and `runRunner` in `loop.cjs` route `start`.
- `step_dispatch_ready` and `step_resume_check` in `deep-loop.yaml` call `start` and read `in_flight`.

**How to roll back**: Revert the `start` commit and the workflow edit together, so the workflow never calls a missing subcommand.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: next runs the final verify and counts its failures under the cap

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-004-context -->
### Context

A list or graph loop is `done` once every item is verified [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1017-1019]. omega requires at most one bounded final end-to-end verification before it stops [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:23-25]. `next` already runs a command itself for baselines [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1349-1351]. Any `loop.md` line with a pipe joins the table [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:126-141], and the common final verify, a child `status` piped to `grep`, needs one.

### Constraints

- `status` must stay read-only, because a parent loop's verify calls a child's `status`.
- A failed final verify leaves no item recoverable, since every item is verified.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: To have `next` run the final command when it is the only open gate, store a `final` row, count failed final rows under the existing failure cap and exempt the `final verify:` line from the table parser.

**How it works**: The final-verify gate in `getStatus` applies only where a `done` branch fires today: every item verified in a list or graph loop, plus the clean-round branch in a rotation loop. In a rotation loop the final verify gates the rotation `done` branch the same way. The gate returns `continue` when no non-superseded final row follows the latest non-superseded work row, `blocked` when the latest such final row failed and `no_progress` when failed final rows reach the failure cap. `next` runs the command while the gate returns `continue` or `blocked` and appends a final row whose `status` is `passed` or `failed`. The cap counts every non-superseded failed final row, which matches the per-unit item cap and the ADR-006 constraint that a rollback must not weaken the cap. Since a rollback cannot target a failed row, a rollback never resets that count, so a loop whose failed final rows reached the cap returns to `no_progress` once its items are verified again, the same way an item that reached the cap stays capped. An item that must be redone is reopened with a rollback. Once that item is no longer verified the gate does not apply, so the loop returns to `continue` and `next` offers the item.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **`next` runs it, cap shared, pipe allowed** | No new workflow step, status stays read-only, one bound | `next` runs one more command | 8/10 |
| A new `final` subcommand | Explicit | A workflow that forgets it never reaches `done` | 5/10 |
| `status` runs it | Always fresh | Status would write and run commands, breaking the child-loop verify | 2/10 |
| Refuse a pipe in the line | No parser change | Forces a wrapper script for the main use case | 4/10 |
| A separate final cap line | Separate tuning | More surface for little gain | 4/10 |

**Why this one**: It reuses the two mechanisms the runner already has, a runner-run command in `next` and the failure cap.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A loop whose parts pass alone but fail together cannot report `done`.

**What it costs**:
- One more verify run per loop, bounded by the 120-second ceiling. Mitigation: the line is optional.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A final failure that needs an item redone | M | Rollback of that item's verified row reopens it |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No whole-loop check exists before `done` |
| 2 | **Beyond Local Maxima?** | PASS | Five options weighed above |
| 3 | **Sufficient?** | PASS | One line, one row kind, no new subcommand |
| 4 | **Fits Goal?** | PASS | R13 in the phase scope |
| 5 | **Open Horizons?** | PASS | Phase 003 can run the final verify from a pinned copy |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `parseFinalVerify` and the `collectPipeBlocks` exemption in `loop.cjs`.
- The final branch in `getStatus` and the final run in the `next` path of `runRunner`.

**How to roll back**: Revert the final-verify commit. A `loop.md` that still carries the line then fails the table check, so remove the line from any packet that runs on the reverted runner.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Scoped content fingerprint and advisory staleness

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-005-context -->
### Context

A work row holds no duration, producer or tree fingerprint [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1411-1432]. omega records `durationMs` and `authoredBy` on a proof [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:27] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:33]. The study warns that an unrelated dirty file marks every item stale unless the fingerprint is scoped. The table has six fixed columns [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:12], and a caller-supplied value cannot establish a result [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1285-1288]. Phase 001's review row records a reviewer as `{executor, model}`.

### Constraints

- Old `loop.md` files must keep parsing.
- Authorship may not rest on a self-reported flag.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: An optional `scope: <id> <paths>` line, a content hash of the scoped files, an advisory `stale` list, and authorship recorded as `producer` in 001's `{executor, model}` shape plus `verify.source` naming the approving rebind line.

**How it works**: `treeFingerprint` lists scoped files with `git ls-files --cached --others --exclude-standard` and hashes each one's content into `scope_sha256`, beside `head` from `git rev-parse HEAD`. Outside git it hashes the named files. A listed path that no longer exists hashes as its path plus a deleted marker. `status` compares each verified item's stored hash with the current one.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Scoped content hash, advisory, producer and source** | A commit of the same content stays fresh, old packets parse, no self-report | One git call and file reads per scoped item | 8/10 |
| `git diff HEAD -- <scope>` hash | Cheap | Committing the same content changes the hash and marks the item stale | 4/10 |
| Whole-tree diff hash | No scope line | Any unrelated edit marks every item stale | 2/10 |
| A seventh table column | Scope beside the item | Breaks every existing `loop.md` | 2/10 |
| Stale blocks `done` | Strict | A later item that edits an earlier item's files, normal in a graph, blocks forever | 3/10 |
| `--author` flag | Simple | Self-reported, which the runner refuses for exit codes | 2/10 |

**Why this one**: It answers which code a pass ran against without false alarms from unrelated files or from commits.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- Each run row says how long it took, who produced the work and what approved the verify.
- A verified item whose files changed is named.

**What it costs**:
- `status` work grows with the declared scope. Mitigation: unscoped items pay nothing, and the build measures `status` on a test packet.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A large scope slows `status` | L | Scope is opt-in per item |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Run rows hold no provenance today |
| 2 | **Beyond Local Maxima?** | PASS | Six options weighed above |
| 3 | **Sufficient?** | PASS | One line, one helper, one list |
| 4 | **Fits Goal?** | PASS | R32 in the phase scope |
| 5 | **Open Horizons?** | PASS | Phase 003's worktree runs pass their root to the same helper |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `runVerify`, `parseScopes`, `treeFingerprint` and the record row in `loop.cjs`.
- `getStatus` returns `stale`.

**How to roll back**: Revert the provenance commit. Rows with the new fields stay readable, and a `loop.md` with a `scope:` line needs the line removed.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Rollback targets verified rows only and cannot itself be undone

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, spec writer |

---

<!-- ANCHOR:adr-006-context -->
### Context

`record` is refused at `done` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1243-1245], so a finished loop cannot be reopened. omega's rollback names the decision it supersedes and refuses a target that is missing, not a promotion or already rolled back [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:193-224]. The failure cap counts failed rows [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:985-990], and a passed baseline refuses a later pass [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1395-1401].

### Constraints

- A rollback must not weaken the failure cap or the vacuity baseline.
- The superseded set must be computable in one pass.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: To let `rollback` target only a verified work row or a passed final row that is not already superseded, at any stop, with no rollback of a rollback.

**How it works**: The rollback row stores the line, its hash, the item, the area and the reason. The superseded row drops out of every computation. For the latest-row readers the rollback row stands as the latest row of its unit, so rows of that unit before the rollback no longer make the unit failed or verified, and the item is open again at `continue` even when it failed earlier. Its failed rows still count toward the failure cap. A rolled-back passed final row is skipped by the final reader, so the gate returns `continue` and the next `next` reruns the final verify. To restore an item, it is recorded again.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Verified and final rows only, no undo** | Keeps the cap and the baseline intact, single-pass | A mistaken rollback needs a rerun | 8/10 |
| Any row | Most flexible | Rolling back failed rows resets the cap and a baseline resets the vacuity guard | 2/10 |
| Rollback of a rollback restores the row | Reversible both ways | Supersession chains need a fixpoint pass | 4/10 |
| Refuse rollback at `done` | Simpler stop rules | Cannot reopen a finished loop, the main use | 2/10 |

**Why this one**: It mirrors omega's promote-only target rule and cannot be used to escape a guard.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A wrong pass can be taken back with an audited reason instead of a hand edit.

**What it costs**:
- One more subcommand and row kind. Mitigation: readers see it only through `isWorkRow`.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Dependents of a rolled-back item stay verified | M | Scoped dependents show in `stale` and the final verify gates `done` |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | A done loop cannot be reopened today |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed above |
| 3 | **Sufficient?** | PASS | One subcommand, one row kind |
| 4 | **Fits Goal?** | PASS | R34 in the phase scope |
| 5 | **Open Horizons?** | PASS | Phase 003 can add a file revert beside the row |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `parseRunnerArgs`, `main` and `runRunner` in `loop.cjs` route `rollback`.
- `readState` checks each superseded line's hash.

**How to roll back**: Revert the rollback commit, then remove rollback rows by hand from any log that must run on the reverted runner.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->

---
