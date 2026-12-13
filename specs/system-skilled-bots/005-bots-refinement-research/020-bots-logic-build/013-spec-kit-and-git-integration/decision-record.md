---
title: "Decision Record: Phase 13: spec-kit-and-git-integration"
description: "Three design notes: how a spec-bound bot gets its packet goal and an opt-in validate postcheck, how a rewrite supersedes the requests of the commits it replaced, and the form and route of the Skilled-Bot commit trailer."
trigger_phrases:
  - "bot goal slice budget decision"
  - "post-rewrite supersede decision"
  - "skilled-bot trailer decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/013-spec-kit-and-git-integration"
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the goal slice, rewrite supersede and trailer decisions"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 13: spec-kit-and-git-integration

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: The goal slice reaches the prompt through goal.cjs packet, capped at 4,096 bytes, and the validate postcheck is opt-in

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 18 order and the goal's decisions D1 and D2 |

---

<!-- ANCHOR:adr-001-context -->
### Context

A bot bound to a packet got one prompt line, `Bound spec folder: <path>`, and never saw the packet's goal. Nothing ran `validate.sh` after a run that wrote spec documents. The goal file has one owner, the goal hook, whose `goal.cjs packet <path> --workspace <root>` prints the packet's durable `chat_slice` as one JSON-quoted line and exits 1 with `PACKET_GOAL_NOT_FOUND` when the folder holds no `goal.md`. The prompt has a 32,000-character bound for every block together, and the goal posture rule already caps a durable slice at 4,000 characters.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**Goal slice**: when a run builds a fresh prompt for a bound spec folder, the runner starts `node <skilled tree>/.skilled/hooks/goal/bin/goal.cjs packet <spec_folder> --workspace <checkout>` and reads its `chat_slice` line. Bots never parse `goal.md` themselves. The slice lands in its own `goal` block right after the spec folder line, under a header naming the file it came from. A slice over 4,096 UTF-8 bytes is not inlined: the block then names `goal.md` and tells the child to read it. A folder with no goal, a failed or slow hook (5 s bound) or a hook missing from the tree adds no block and refuses nothing. A resumed run keeps its parked prompt, as every other block does.

**Postcheck**: a new definition key, `spec_validate: true`, turns it on. It needs `spec_folder` and is refused without one (`spec_validate-needs-spec_folder`). The runner fingerprints the bound folder in the working folder (every file's relative path and content hash) before the child starts and again after a run that claimed success and passed its own postcheck. When the fingerprint changed, it runs `bash <skilled tree>/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <folder> --strict` with the precheck's environment and bound, and the run fails as `postcheck-failed`, the reason the drain already never retries, unless all three hold: validate exits 0, it prints a `RESULT: PASSED` line, and it prints no other `RESULT:` line. A phase parent is validated recursively, one `RESULT:` line per folder with no overall line and the worst child's exit code, so a passed line alone proves nothing there. A run that did not touch the folder runs no validate.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **goal.cjs packet with a byte cap; opt-in validate on a changed folder** | One goal reader; a long goal never crowds the body; validate costs nothing on a run that wrote no spec doc | One extra node start per spec-bound run | 8/10 |
| Read `goal.md` in the runtime | No child process | A second goal parser that drifts from the hook's slice rules, against decision D1 | 3/10 |
| Validate after every spec-bound run | Simplest rule | Runs a multi-second validator on read-only runs, and fails a run for a packet it never touched | 4/10 |
| Detect spec writes with git status | Uses git | A bot that commits leaves a clean status; a worktree run would need two git calls per run | 5/10 |

**Why this one**: it keeps the goal hook the only reader, bounds the prompt cost, and runs the validator only when the run could have broken the packet.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A spec-bound bot sees the packet's objective, decisions and completion criteria.
- An operator who opts in learns from the run record, not from the next human session, that a bot left the packet invalid.

**What it costs**:
- A spec-bound run starts one more node process before dispatch. Mitigation: a 5 s bound, and no block on any failure.

| Risk | Impact | Mitigation |
|------|--------|------------|
| A goal slice crowds the prompt | M | The 4,096-byte cap; over it the prompt names the path |
| A bot writes spec docs outside its bound folder | L | The prompt binds it to the folder; the postcheck validates the bound one only |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Research rank 18: no runtime file read `goal.md` or ran `validate.sh` |
| 2 | **Beyond Local Maxima?** | PASS | Four options compared above |
| 3 | **Sufficient?** | PASS | One block, one key, one check |
| 4 | **Fits Goal?** | PASS | Decisions D1 and D2 |
| 5 | **Open Horizons?** | PASS | The cap and the bound are constants a later change can move |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `dispatch.ts`: `readGoalSlice`, `goalBlockLines` and the `goal` block of `buildBotPrompt`.
- `definition.ts`: the `spec_validate` key and its refusal.
- `runner.ts`: the goal read before the prompt, the folder fingerprint and the validate check.

**How to roll back**: revert the phase merge; a definition that sets `spec_validate` then fails the checker as an unknown key.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
### ADR-002: A rewrite supersedes the queued requests of the commits it replaced

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 22 order |

---

<!-- ANCHOR:adr-002-context -->
### Context

The post-commit leg queues one request per git-hook bot per commit, keyed `git-commit:<sha>`. The research's open question was whether rebase and cherry-pick fire post-commit per replayed commit. A scratch repository with counting hooks on git 2.50.1 settled it (also row 3 of `post-rewrite-leg.test.sh`):

```text
---amend
prepare message: c3b
post-commit 1e8d7c9
post-rewrite amend: 2853d6d... 1e8d7c9...;
---rebase
prepare message: c1
post-commit 9a50113
prepare message: c2
post-commit ed938fd
prepare message: c3b
post-commit b5273db
post-rewrite rebase: a5b89f7... 9a50113...;705f3fd... ed938fd...;1e8d7c9... b5273db...;
---cherry
prepare message: hcommit
post-commit cd8f24d
```

So an amend and every replayed commit of a rebase each fire post-commit for the new SHA, then post-rewrite once with every old and new pair on stdin. A cherry-pick fires post-commit and no post-rewrite, because the picked commit still exists.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: a bots leg in post-rewrite that calls `bots enqueue --git-rewrite <amend|rebase>` with git's pairs on stdin. For each git-hook bot and each pair, a request for the old SHA still in the watched folder is claimed (so a drain cannot take it at the same moment) and moved to quarantine under the reason `superseded`, with `rewritten as <new sha>` as its detail. When one was superseded, a request for the new SHA is enqueued, which is a duplicate when post-commit already queued it. A request already claimed, finished or quarantined is left alone: a running bot is not stopped, and a finished one is history. The leg is gated like the post-commit leg: a trusted source root, `gitHookTrigger` in `bots/config.json`, no `SKILLED_BOT_RUN_ID`, node present and the `bots-enqueue` switch on. It never fails the rewrite.

Cherry-pick keeps one request per commit, since both commits exist and git sends no pairs.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Supersede by old SHA in post-rewrite, replace with the new** | Works whatever post-commit did for the new SHA; leaves a record of what was dropped | One more node start per rewrite | 8/10 |
| Key commit requests by patch id | An amend of the message alone dedupes for free | An amend that changes the diff still queues two; changes the key every existing seen marker uses | 4/10 |
| Delete the superseded request | No status row | The operator cannot see why a queued commit never ran | 5/10 |
| Skip post-commit during an amend | No second request | Post-commit cannot tell an amend from a commit, and a rebase would still double | 2/10 |

**Why this one**: it needs no new key scheme and survives a git that stops firing post-commit during a rebase, because the replacement is enqueued from the pair itself.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- After an amend, one live request per git-hook bot remains, for the new SHA.
- A rebase of n commits leaves n live requests, not 2n.

**What it costs**:
- Status lists superseded requests under `quarantined superseded`. Mitigation: the reason names itself, and the detail names the new SHA.

| Risk | Impact | Mitigation |
|------|--------|------------|
| A drain claims the old request between post-commit and post-rewrite | L | The run goes ahead on the old SHA; nothing runs twice for the new one beyond what post-commit queued |
| Superseded files accumulate | M | No retention prunes request quarantine anywhere in the runtime today, so each amend or rebase adds one file per git-hook bot per rewritten commit and the status count grows without bound. Left open: a quarantine retention belongs with the existing done-folder bound, as its own change |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | An amend queued a second request per git-hook bot (row 1 of the leg test fails without the leg) |
| 2 | **Beyond Local Maxima?** | PASS | Four options compared |
| 3 | **Sufficient?** | PASS | One hook leg, one CLI option, one queue function |
| 4 | **Fits Goal?** | PASS | "Stop amends from doubling bot work" |
| 5 | **Open Horizons?** | PASS | A patch-id key can still be added later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `.skilled/scripts/git-hooks/post-rewrite`: the bots leg.
- `.skilled/bin/bots.cjs`: `enqueue --git-rewrite <amend|rebase>` reading pairs on stdin.
- `request-queue.ts`: `supersedeRewritten` and the `superseded` reason.

**How to roll back**: revert the phase merge; the leg is one block of the hook.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
### ADR-003: Bot commits carry `Skilled-Bot: <id> run <runId>`, stamped by prepare-commit-msg from the run's environment

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, after reading `sk-git/references/commit-workflows.md`, `sk-git/assets/commit-message-template.md` and `scripts/lib/message-contract.mjs` |

---

<!-- ANCHOR:adr-003-context -->
### Context

sk-git's rules: every commit ends with one trailer paragraph, `Spec:` and `Commit-Id:` must sit in that final paragraph with no prose beside them (`trailer.final-paragraph`), and a line counts as a trailer only when its key is in the contract's `looseKeys` or `strictKeys`. An unlisted `Skilled-Bot:` line is prose to the validator, so one in the final paragraph beside `Commit-Id:` blocks the commit, and one in a paragraph of its own counts as the prose body and is invisible to git's trailer parser. The run id carries no bot id, and the child's environment passes only keys the deep-loop gate admits; `SKILLED_BOT_RUN_ID` is admitted, nothing naming the bot is. A resumed run reuses its parked prompt, so a run id written into the prompt would name the wrong run.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: the trailer form `Skilled-Bot: <id> run <runId>`, with `Skilled-Bot` added to the commit contract's `strictKeys` so it is a trailer that may share the final paragraph with `Spec:` and `Commit-Id:`. The runner hands the child `SKILLED_BOT_COMMIT_TRAILER` holding the whole line, admitted by one alternation added to the deep-loop gate's caller namespace. prepare-commit-msg appends it to the trailer paragraph when the variable is set, holds exactly that form, and the message carries no `Skilled-Bot:` line yet; the stamper also treats a trailing `Skilled-Bot:` line as part of the machine paragraph, so `Commit-Id:` joins it. The prompt tells the child to pass `--trailer "$SKILLED_BOT_COMMIT_TRAILER"` to `git commit`, which covers a repository the stamper does not stamp; git applies `--trailer` before prepare-commit-msg runs (scratch repository, git 2.50.1), so the two never double.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Env from the runner, stamped by prepare-commit-msg, named in the prompt** | Deterministic where the Skilled hooks run; the prompt covers the rest; survives a resume | Touches the sk-git contract, the stamper and the deep-loop gate, one line each | 7/10 |
| Prompt only | No shared file | The trailer depends on the child obeying, and needs the contract key anyway | 4/10 |
| A bot committer identity (`GIT_COMMITTER_NAME`) | No message change | Changes the identity sk-git's rules describe; hides the run id | 3/10 |
| Rewrite bot commits after the run | Covers every repository | Rewrites history the bot may have pushed | 1/10 |

**Why this one**: it is the only option that marks the commit without trusting the child, inside the rules the commit-msg hook enforces.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- `git log --format='%(trailers:key=Skilled-Bot)'` lists every bot commit with its run.

**What it costs**:
- A repository without the Skilled hooks gets the trailer only when the child follows the prompt.

| Risk | Impact | Mitigation |
|------|--------|------------|
| A forged variable writes a second key | L | The stamper takes only `Skilled-Bot: <id> run <runId>`, the id from the bot id grammar (no length cap) and the run id from its own |
| A repository whose rules predate the key | M | The stamper stamps only when that repository's commit rules list `Skilled-Bot` in `strictKeys` or `looseKeys`, or it declares none, and otherwise prints why; the bot's commit then lands without the line. The prompt's `--trailer` line is not gated, so there a bot that follows it has its commit refused |
| A bot id containing a vendor name | L | The contract's `forbiddenTrailerValuePattern` refuses any trailer naming the vendor, so such a bot's trailered commits are refused; choose another id |
| Forged or suppressed attribution | L | The trailer marks attribution, not provenance: any shell can set the variable, and a child's own `--trailer` stops the stamp. Nothing may gate behavior on it (left open as a review finding) |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Research rank 26: no `Skilled-Bot` text anywhere in the runtime |
| 2 | **Beyond Local Maxima?** | PASS | Four options compared |
| 3 | **Sufficient?** | PASS | One env key, one stamper leg, one contract key |
| 4 | **Fits Goal?** | PASS | Decision D3: the form follows sk-git's rules |
| 5 | **Open Horizons?** | PASS | The key is a contract entry any repository can copy |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `runner.ts`, `dispatch.ts`: the environment key and the prompt line.
- `system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`: one alternation in the caller namespace.
- `sk-git/assets/commit-message-template.md`: `Skilled-Bot` in `strictKeys`.
- `.skilled/scripts/git-hooks/prepare-commit-msg`: the stamp.

**How to roll back**: revert the phase merge; existing bot commits keep their trailer, which then reads as prose to the validator only when a commit is re-validated.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->
