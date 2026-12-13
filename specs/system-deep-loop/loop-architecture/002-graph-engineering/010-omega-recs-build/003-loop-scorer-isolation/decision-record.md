---
title: "Decision Record: Phase 3: loop-scorer-isolation"
description: "The six design choices behind the trials, held-out, pinned and isolate rules, each with the options weighed."
trigger_phrases:
  - "loop scorer isolation decision record"
  - "trials wilson pinned isolate decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation"
    last_updated_at: "2026-12-13T07:40:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded six proposed design decisions"
    next_safe_action: "Operator reviews the ADRs, then build WP1 in tasks.md"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-loop-scorer-isolation"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 3: loop-scorer-isolation

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The runner owns the noisy-scorer rule through a trials line

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-001-context -->
### Context

A noisy verify that passes once by luck records `verified`, because `record --run` maps one exit to a status [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1384-1392]. One baseline run decides the baseline refusal [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1393-1401]. omega judges self-edits on Wilson bands over many trials [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:35-41]. The question is where the repeated-run rule lives. The study row asks for an outcome row per run [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:136]. This phase deliberately keeps each run's exit in `verify.trials.exits` on the existing row instead, so no row kind is added.

### Constraints

- The runner must observe every run it counts, because a caller-supplied result is the self-report the runner already refuses.
- Phase 002 replaces the row-kind denylist with `isWorkRow`, so a new row kind costs every reader a review.
- A deterministic verify must keep its single run.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Add a `trials: <id> <n>` line that the runner parses and acts on, storing the counts on the existing baseline and work rows.

**How it works**: `parseTrials` returns the per-item n. For a listed item `captureBaselineIfNeeded` and `record --run` call `runTrials`, store `verify.trials` with `runs`, `passes` and `exits` and decide by `compareTrials` from `trial-stats.cjs`. Items without the line keep one run.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Runner-owned `trials:` line** | The runner observes every run and reuses the baseline row | n runs per record for listed items | 9/10 |
| Helper script the verify cell calls | No runner change | Invisible to the runner and the agent can drop it from the cell | 4/10 |
| A `trial` row kind with one row per run | Full per-run audit | Every reader must learn the kind and the log grows n times | 5/10 |

**Why this one**: Only the runner-owned line makes the rule something the agent cannot skip, and it adds fields instead of a row kind.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A single lucky run no longer counts as an improvement for a listed item.
- A noisy baseline pass no longer blocks an honest item, because the Wilson rule replaces the single-run refusal for that item.

**What it costs**:
- n verify runs per baseline and per record for a listed item. Mitigation: opt-in per item and n capped at 20.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| An agent lists a deterministic verify to dodge the baseline refusal | M | The Wilson rule still refuses a verify that passed every baseline run, since its upper bound is 1 |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study rates R27 for loops with stochastic scorers and nothing handles them today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements weighed above |
| 3 | **Sufficient?** | PASS | Fields on existing rows, no new kind |
| 4 | **Fits Goal?** | PASS | It is REQ-002 of this phase |
| 5 | **Open Horizons?** | PASS | The Wilson math sits in one module that phase 011's `compare-variants.cjs` requires instead of copying |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `loop.cjs`: `parseTrials`, `runTrials` and the record and baseline branches
- `trial-stats.cjs`: new pure module

**How to roll back**: Revert the `loop.cjs` and `trial-stats.cjs` commits and rerun the node suite. Rows with `verify.trials` stay readable because `verify.exit` is kept.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Wilson bounds at z 1.96 with n from 4 to 20

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-002-context -->
### Context

The trials rule needs a pass condition that is sample-size aware and never blocks a deterministic verify listed by mistake. omega uses `wilsonInterval` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/genome-evolution.mjs:158-164] with `minTrials = 8` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:64].

### Constraints

- Each run sits under the 120-second ceiling [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1126-1131], so n multiplies wall time.
- A deterministic verify goes from 0 passes to n passes and must clear the rule.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Record `verified` only when the Wilson lower bound of the record runs is strictly above the Wilson upper bound of the baseline runs at z 1.96, with n from 4 to 20.

**How it works**: Computed in node on 2026-12-13 with the omega formula: at n of 4 the bounds are 0.510 against 0.490, so a clean flip passes, and at n of 3 they are 0.438 against 0.562, so it would fail. At n of 10, 8 passes against 3 fails (0.490 against 0.603) and 9 against 2 passes (0.596 against 0.510).
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Wilson, floor 4, cap 20** | Smallest n that never blocks a clean flip | Weak power at small n | 8/10 |
| omega's floor of 8 | More power | Doubles the cost of a mislabelled deterministic verify | 6/10 |
| Mean-difference threshold | Simple | Not sample-size aware, so 1 of 1 beats 0 of 1 | 2/10 |

**Why this one**: Four is the smallest n at which the rule cannot block a deterministic verify, and twenty bounds the worst case.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A noisy win must clear a 95 percent interval before it counts.
- A deterministic verify listed by mistake still passes at every allowed n.

**What it costs**:
- Small n gives little power, so a real but small gain can fail. Mitigation: the docs advise n of 10 or more for scorers that flip often.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Worst case 20 runs at the ceiling is 40 minutes per record | M | State it in the contract doc beside the line |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The rule needs a concrete pass condition |
| 2 | **Beyond Local Maxima?** | PASS | Three conditions weighed |
| 3 | **Sufficient?** | PASS | One formula already in omega |
| 4 | **Fits Goal?** | PASS | Part of REQ-002 |
| 5 | **Open Horizons?** | PASS | z and bounds are constants that a later phase can change in one module |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `trial-stats.cjs`: `wilsonInterval` and `compareTrials`
- `loop.cjs`: n bounds in `parseTrials`

**How to roll back**: Change the constants in `trial-stats.cjs` and `parseTrials`, or revert the commit.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Held-out guidance with protected files and a doc example check

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-003-context -->
### Context

The study asks self-improvement guidance to keep a held-out set the diagnose item never reads [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:137]. `SKILL.md` has no self-improvement section, and the playbook's prompt loop reviews and re-evaluates on the same five cases [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md:31]. Phase 010 plans `ofx-loop-001` with a held-out check and asks this phase to reuse it.

### Constraints

- The runner cannot observe what an executor reads.
- DLM-016 and DLM-022 carry a recent live record that an edit would void.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Write the guidance, tell authors to list the held-out files and the scorer under `protected:`, and test that the documented example passes `check`.

**How it works**: A Self-Improvement Loops subsection in `SKILL.md` with one fenced example loop and a paragraph in `README.md`. A node test extracts the fence and runs `check`. The runnable outcome proof is phase 010's fixture, named only in the behavior-benchmark `framework.md`, because the subject of that fixture's scenario loads `SKILL.md`.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Guidance, `protected:` and a doc example test** | Honest about what is enforced, no live run needed | Reads stay unenforced | 8/10 |
| Amend DLM-022 to split its cases | Runnable proof today | Voids its live record and needs a rerun | 5/10 |
| New playbook scenario | Runnable proof | Duplicates phase 010's fixture | 5/10 |
| A `held out:` runner line | Visible in the contract | Duplicates `protected:` and checks nothing more | 3/10 |

**Why this one**: It claims only what the runner can enforce, keeps one fixture across phases and still fails a test when the doc example drifts.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- Authors get a pattern that keeps the score off the diagnosis data.
- Tampering with the held-out set refuses through the existing digest.

**What it costs**:
- An agent can still read the held-out files. Mitigation: the docs say so as a non-claim.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Phase 010 slips and the runnable proof waits | L | The doc example test lands here regardless |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The overlap exists in the playbook today |
| 2 | **Beyond Local Maxima?** | PASS | Four forms weighed |
| 3 | **Sufficient?** | PASS | Docs and one test |
| 4 | **Fits Goal?** | PASS | REQ-003 |
| 5 | **Open Horizons?** | PASS | Phase 010 and 011 share the vocabulary |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `SKILL.md` and `README.md`: guidance and example
- `loop.test.cjs`: the example check

**How to roll back**: Revert the doc and test commit.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Pinned verify through a packet-local store and LOOP_PINNED_DIR

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-004-context -->
### Context

The verify runs the live files [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1141-1143] and the digest covers listed files only, checked at command start [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1323-1335]. A protected path must be a file [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:566-568]. omega builds its reference data from the pinned commit's git objects in a fresh read-only directory [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:145-149].

### Constraints

- The scorer must still read the live work product.
- Playbook scorers are created without a commit.
- Bare package imports must still resolve.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Copy the protected files into `<packet>/.loop-pinned/` after a passing contract check, rehash the copy before each run and pass its path as `LOOP_PINNED_DIR`, which every mutating verify must name.

**How it works**: `ensurePinnedCopy` fills the store from `next`, `record` or `start` when the live bytes match the approved digests, and at `rebind` after its row is appended. `status`, `check`, `rollback`, `review` and `review-prompt` never write it. `assertPinnedCopy` refuses a changed stored file. Relative imports inside the store resolve only to stored copies, so an unlisted one fails closed, and bare imports walk up to the project's `node_modules`.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Packet-local store and env variable** | Small, fails closed on a forgotten file | Store shows in `git status` | 8/10 |
| Full-tree overlay copy as cwd | Verify cells unchanged | Copies the whole project per run | 3/10 |
| Rewrite paths in the verify command | Verify cells unchanged | Brittle shell parsing | 2/10 |
| Materialise from git objects | Content-addressed like omega | Needs the scorer committed before approval | 5/10 |
| Directory entries in `protected:` | Covers a closure in one entry | Widens R1's file-only contract | 5/10 |

**Why this one**: It pins exactly the bytes the operator approved, needs no commit and turns a forgotten import into a failed verify instead of a silent live read.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A scorer helper changed in the live tree no longer changes the grade.
- Bytes cannot change between the digest check and the run without a refusal.

**What it costs**:
- Authors list the scorer's whole import closure. Mitigation: a missing file fails the verify with a load error the row's tail shows.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A scorer reads data by absolute project path | M | Name it as a non-claim in the contract doc |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The unlisted-import gap exists at HEAD |
| 2 | **Beyond Local Maxima?** | PASS | Five mechanisms weighed |
| 3 | **Sufficient?** | PASS | One store and one variable |
| 4 | **Fits Goal?** | PASS | REQ-004 |
| 5 | **Open Horizons?** | PASS | Phase 002's final verify uses the same store |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `loop.cjs`: `parseVerifyFrom`, `ensurePinnedCopy`, `assertPinnedCopy` and the env option

**How to roll back**: Revert the commit and remove any `.loop-pinned/` folder from test packets.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Throwaway copy as a plain directory copy with a private git repository

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-005-context -->
### Context

Mutating executors write the live tree [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:61]. sk-git forbids creating a branch with git primitives and forbids choosing the session workspace autonomously [SOURCE: .skilled/skills/sk-git/SKILL.md:58]. Its `create-detached` command allocates a number and runs `git worktree add --detach` from a base that defaults to the current branch [SOURCE: .skilled/skills/sk-git/scripts/worktree-naming.sh:441-454] [SOURCE: .skilled/skills/sk-git/scripts/worktree-naming.sh:391-393] and does not provision dependencies.

### Constraints

- Earlier loop items leave uncommitted edits in the live tree that the copy must carry.
- The state file must stay in the live tree, because `readState` refuses another worktree [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:833-843].
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Copy the live tree's tracked and untracked files into `os.tmpdir()` and give the copy its own `git init` and first commit so the diff can be computed.

**How it works**: `git ls-files -co --exclude-standard` lists the files, leaving out the runner-owned `<packet_path>/loop-state.jsonl` and `<packet_path>/.loop-pinned`. A listed path that no longer exists in the live tree is skipped, so an earlier deletion carries into the copy as an absence. The private repository holds the starting state. After the executor runs, `git add -A` and `diff --cached --binary` inside the copy give the patch. Every git call inside the copy runs with `-c core.hooksPath=/dev/null -c user.name=deep-loop -c user.email=deep-loop@localhost -c commit.gpgsign=false`, and the base commit uses `commit --no-verify -q -m base`, so no user or repository hook runs and no identity is needed.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Plain copy with a private repository** | Carries uncommitted state, no branch, no worktree entry, one remove to clean | Full copy cost and no ignored dependencies | 8/10 |
| `git worktree add --detach` at HEAD | Cheap checkout | Misses uncommitted edits and adds a `.git/worktrees` entry to prune | 4/10 |
| sk-git `create-detached` | Follows the repo's numbering | Same HEAD gap, uses a shared counter per item, lives under the operator's worktree base and couples deep-loop to a sk-git script | 3/10 |

**Why this one**: Only the plain copy starts from the live state the item would otherwise edit, and it touches no branch and no worktree registry.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- A failed item leaves the live tree untouched.
- The applied diff is the exact write set of the item.

**What it costs**:
- A copy per isolated item and no `node_modules`. Mitigation: isolation is opt-in and the gate offer names the dependency caveat.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A very large tree makes isolation slow | M | Opt-in per item, and phase 002's `scope:` can narrow the fingerprint |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No rollback path exists today |
| 2 | **Beyond Local Maxima?** | PASS | The three mechanisms the phase note names were weighed |
| 3 | **Sufficient?** | PASS | No new dependency |
| 4 | **Fits Goal?** | PASS | REQ-005 |
| 5 | **Open Horizons?** | PASS | Phase 007's write inventory can read the diff |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `loop.cjs`: `createWorkspace` and `applyWorkspace`

**How to roll back**: Revert the commit. An open copy under the temp directory can be removed by hand.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Copy made at start and applied only after a pass on an unchanged live tree

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator review |

---

<!-- ANCHOR:adr-006-context -->
### Context

Phase 002 adds `start --item`, which appends a `started` row when a writer is dispatched. The runner never dispatches executors itself [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:67]. An executor with a fixed working directory may write the live tree instead of the copy.

### Constraints

- `next` is called repeatedly and on resume, so a copy made there must be idempotent.
- The applied bytes must equal the verified bytes.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: Create the copy in `start` and apply its diff in `record --run` only after a pass, a matching live fingerprint and a clean `git apply --check`.

**How it works**: `start` stores `workspace.path` and `workspace.live_fingerprint` on its row, using phase 002's `treeFingerprint` over the item's `scope:` paths when declared, else over the whole tree minus the runner-owned files, listed once with `git ls-files -co --exclude-standard -- . ":(exclude)<packet_path>/loop-state.jsonl" ":(exclude)<packet_path>/.loop-pinned"` (with `<packet_path>` as `.` when the packet is the git root), and never passed back to git as per-file arguments. Leaving out the state file keeps the `started` row appended after the fingerprint from changing it. `record --run` refuses when the fingerprint changed, which also catches an executor that wrote the live tree. If phase 002 ships without `start`, `next` creates the copy for the one ready mutating item.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Create at `start`, apply after a pass on an unchanged tree** | One row marks dispatch and copy, verified bytes are applied bytes | Depends on phase 002 | 8/10 |
| Create at `next` | No dependency | `next` would write on every call and resume | 5/10 |
| A new `isolate` subcommand | Explicit | A fourth runner surface for one step | 4/10 |
| Apply, then rerun the verify live | Double check | Twice the cost, and phase 002's final verify already checks the whole tree | 5/10 |
| Leave applying to the agent | No runner code | Puts trust back on the agent | 2/10 |

**Why this one**: It ties the copy to the moment of dispatch and never lets unverified bytes reach the live tree.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- An executor that wrote the wrong tree is caught by a refusal instead of passing silently.

**What it costs**:
- A coupling to phase 002's `start` row shape. Mitigation: the `next` fallback.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The live tree changes for an unrelated reason during isolation | L | The refusal names the item and the operator reruns `start` |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Without an apply rule isolation proves nothing |
| 2 | **Beyond Local Maxima?** | PASS | Five options weighed |
| 3 | **Sufficient?** | PASS | Reuses `start` and `treeFingerprint` |
| 4 | **Fits Goal?** | PASS | REQ-005 |
| 5 | **Open Horizons?** | PASS | Phase 002's rollback rows can later pair with a stored diff |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `loop.cjs`: `start` branch and the record apply step
- `deep-loop.yaml`: workspace path as the executor's working directory

**How to roll back**: Revert the commit. Rows with `workspace` stay readable as extra fields.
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
