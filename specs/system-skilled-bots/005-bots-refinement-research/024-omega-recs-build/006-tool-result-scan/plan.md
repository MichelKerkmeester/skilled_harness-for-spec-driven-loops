---
title: "Implementation Plan: Phase 6: tool-result-scan"
description: "A post-run scan of the web and fetch tool results in the saved, redacted Claude Code stream, whose high hit skips the standing grant, with contentScan recorded on every dispatched run."
trigger_phrases:
  - "tool result scan plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: tool-result-scan

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript bots runtime |
| **Framework** | The runner's post-run pipeline and the existing grant-skip guard |
| **Storage** | One optional field on the run record. No new file under the state root |
| **Testing** | vitest with the claude stub on `PATH` and fixture streams |

### Overview
A new module reads the saved stream per log format and, for `claude-stream-json`, pairs each `tool_result` with its `tool_use` and runs `scanInboundText` over web and fetch results only. The runner calls it right after the redaction scan, ORs its high hit into the flag the grant guard already reads, and writes the result as `contentScan` on the record. Tests drive a granted bot through the claude stub with a new directive that prints a fetch result.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `020-bots-logic-build/012-grants-and-secrets` is merged into this branch. Check: `git log --oneline -20` names its merge.
- [ ] The guard's current lines are re-cited in `goal.md` section 4. Check: `rg -n 'givenTextFlagged' $L/runner.ts` prints the lines written there.
- [ ] The targeted baseline is recorded. Check: `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed and its passed count is in `goal.md`.

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0
- [ ] Open questions 2 and 3 are answered in `goal.md` section 4
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Post-run audit feeding an existing guard.

### Key Components
- **`tool-result-scan.ts`**: Takes a log format and the redacted stdout. Returns `scanned` with the web result count and the tripped rules, or `unavailable` with a reason. It imports `injection-scan.ts` only, so it stays in the request pipeline group and closes no cycle. A separate module keeps `dispatch.ts` and `injection-scan.ts`, both shared with many in-flight phases, untouched.
- **Runner hook**: After `scanRunOutput` (`runner.ts:2306` at HEAD), call the scan, keep the result on the seed, and compute `toolResultFlagged`. The guard at `runner.ts:2372-2375` then skips the grant when either flag is high, writing the request-text reason first.
- **Resume carry**: Where the runner reads the parked record for its request warnings (`runner.ts:1710-1714`), it also reads the parked record's `contentScan` and treats a high warning there as flagged.
- **Record field**: `contentScan` beside `postRunCauses`, written by `buildRecord` (`runner.ts:503`) and checked by `validateRunRecord` (`run-record.ts:427`).

### Data Flow
Child exits, then `scanRunOutput` redacts stdout, then the tool-result scan reads the redacted stdout, then the result lands on the seed, then the decision marker is parsed, then the grant guard reads both flags, then `buildRecord` writes `contentScan`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Grant guard in `runner.ts` | Skips a grant on a high request-text flag | update: also reads the tool-result flag | The REQ-001 and REQ-002 runner cases print 0 failed |
| `injection-scan.ts` | The rule set | unchanged. Reused as is | `git diff --stat $L/injection-scan.ts` prints nothing |
| `scanRunOutput` redaction | Redacts known secrets in streams and files | unchanged. The scan reads its output | The REQ-004 canary case prints 0 failed |
| `run-history.ts` and `bots runs show` | Print `injectionWarnings` | not a consumer in this phase | `rg -n 'contentScan' $L/run-history.ts` prints nothing |
| `status-index.ts` and the screen crate | Read records | not a consumer. An extra optional field is ignored | The coordinator's full suite and `cargo test` at merge |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the 020/012 merge, re-cites the guard lines, records the baseline and answers the two log questions from saved or fixture logs. Implementation adds the module, the record field, the runner hook, the resume carry, the stub directive and the docs. Verification runs the targeted suites, typecheck, the timing case and the diff checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `README.md (skill root)` | 024/011 |
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/007, 024/008, 024/009, 024/010, 024/011, 024/012 |
| `run-record.ts` | 024/001, 024/005, 024/007, 024/008 |
| `runner.ts` | 024/003, 024/004, 024/005, 024/007, 024/008, 024/010 |
| `runner.vitest.ts` | 024/003, 024/008 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Stream parsing, tool filter, id pairing, content shapes, malformed lines, unavailable kinds, timing over a 5 MB fixture | vitest, `tests/tool-result-scan.vitest.ts` |
| Integration | A granted bot on the claude stub: web high hit parks, non-web hit answers, medium hit answers, resume carry, record field and canary absence | vitest, `tests/runner.vitest.ts` |
| Record | Malformed and absent `contentScan` on read-back | vitest, `tests/run-record.vitest.ts` |

Every new case must fail on the code before the change. The runner cases fail because the grant answers. The module cases fail because the module does not exist. The record case fails because `validateRunRecord` ignores unknown keys today (`run-record.ts:427-439`).
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `020-bots-logic-build/012-grants-and-secrets` merged | Internal | Red: being built | The guard edit collides. Do not start |
| `injection-scan.ts` rule set | Internal | Green | None |
| Saved `cli-claude-code` stream logs for open question 3 | Internal data | Yellow: may not exist | Record UNKNOWN. The web-only default stands |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A grant stops answering runs with no high hit, a run's exit changes, or tool-result text appears in a record or event.
- **Procedure**: Revert the phase's merge commit with `git revert -m 1 <sha>`. Records written with `contentScan` stay readable, because the reader before this phase ignores unknown keys.
<!-- /ANCHOR:rollback -->

---

## 8. SEAMS AND IN-FLIGHT SIBLINGS

| Shared file | Seam this phase edits | Siblings that touch the same file | Handling |
|-------------|-----------------------|-----------------------------------|----------|
| `$L/runner.ts` | The post-run block after `scanRunOutput`, the grant guard, the resume warning carry, `buildRecord` | 020/012 (grant guard target check, gate for this phase). 020/011 and 024/008 (run end time and output ceiling, near dispatch and stop reasons). 024/003 (memory proposal sightings, near the remember path). 022/010 (cost cap, near the stop reasons) | Wait for 020/012. Keep the edit to the four named seams and rebase on whichever of the others merges first. The coordinator merges in order |
| `$L/run-record.ts` | One optional field and one check line | 024/007 (withdrawn and success line) and 022/010 (cost-capped record) may add fields | Add the field and check as separate lines. A textual conflict is resolved by keeping both |
| `$T/runner.vitest.ts` | One new `describe` block after the existing grant and injection block | Most runner phases add cases | Append only. Reuse `grantBot` and `botWorld` |
| `$T/fixtures/stub-executor/claude-stub.cjs` | One new directive | 024/004 uses the codex stub, not this one (INFERRED from its title) | Additive directive. Default output unchanged |
| `$S/USER-GUIDE.md`, `$S/ARCHITECTURE.md` | One paragraph and one module row | Docs phases of 020 and 024 | Append near the injection scan text |

The sibling claims for 024/003, 024/004, 024/007 and 024/008 are INFERRED from their folder names, since those plans were not written when this one was. The builder re-checks with `rg -l 'runner.ts' ../*/spec.md` before the first edit.

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 020/012 merged | Implementation |
| Implementation | Setup baselines and log answers | Verification |
| Verification | Implementation | The coordinator's merge |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree off `worktrees/679-bots-claude-code-dark-match`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm 020/012 has merged.
4. Confirm no task needs a real account, credential, message, host or paid API. Each external surface has its fake.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change. Note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never run a live executor to answer a log question. Never add a bypass or skip-permission flag |
| TASK-GATE | Run targeted tests and typecheck only. The full suite is the coordinator's merge gate |

### Blocked Task Protocol
A task that cannot proceed is marked `[B]` with its blocker, its fake-backed part is finished, and the phase reports the block instead of working around it.
