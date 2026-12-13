---
title: "Feature Specification: Phase 1: pr-pushed-status-line"
description: "When the pull request step fails after the push, the run's line reads `pr-failed: <reason>` and never says the branch landed, and `bots runs show` drops the pull request evidence entirely. This phase marks the pushed branch in the line and carries the line and the evidence into the run detail, plain and JSON."
trigger_phrases:
  - "pr pushed status line"
  - "phase 1 pr pushed status line"
  - "pr-failed branch pushed"
  - "pull request line pushed branch"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: pr-pushed-status-line

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 12 |
| **Predecessor** | None |
| **Successor** | 002-retry-after-ceiling |
| **Handoff Criteria** | A failed pull request step whose push landed reads `pr-failed (branch pushed): <cause>` in the run message and in `bots runs show`, and `bots runs show --json` carries the evidence and the line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Omega recommendations build. It builds rank 3 of the verified Omega research (`023-omega-research/research/research.md` section 2.3): say "branch pushed" when the pull request step fails after the push. Effort S, risk Low. The research filed it under 020/014. This packet takes the runtime half here, and 020/014 keeps only the screen that shows it.

**Scope Boundary**: The words of one line and the run detail that prints it. The pull request step itself, the record schema and the bots-tui screen do not change.

**Dependencies**:
- None. It starts at once.

**Deliverables**:
- `pullRequestLine` marks a pushed branch on a failed, refused or skipped end
- `bots runs show` prints that line, and `--json` carries the evidence and the line
- The USER-GUIDE row for `pr-api-failed` reads the new form
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The pull request step records `pushed: true` once git accepts the push (`runtime/lib/pull-request.ts:601`). Three later failures keep it true: a token re-mint refusal (`pull-request.ts:603-604`), a failed open pull request list (`pull-request.ts:608-611`) and a refused create call (`pull-request.ts:621-622`). But `pullRequestLine` never reads `pushed`. It renders every such end as `pr-<state>: <reason>: <detail>` (`runtime/lib/run-record.ts:277-282`), and a test pins `pr-failed: pr-api-failed: HTTP 422: Validation Failed` for a record with `pushed: true` (`runtime/tests/pull-request.vitest.ts:570-571`). That line is the run message's only pull request line (`runtime/lib/delivery.ts:278`). `bots runs show` reads the record through `runDetail` (`runtime/lib/run-history.ts:160-181`), which copies no pull request evidence at all, so neither its plain lines (`run-history.ts:183-204`) nor its JSON (`.skilled/bin/bots.cjs:4175-4180`) say what the step did. An operator whose pull request call failed is not told that the branch is on the remote and that opening the pull request by hand is the whole fix.

### Purpose
Every surface that prints a run's pull request step says when the branch was pushed, so a failed API call reads as "open the pull request yourself", not "nothing landed".
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run from the worktree root at HEAD `3dde91c9091`:
```text
$ rg -n "pullRequestLine\(" .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs
.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:278:  if (record.evidence.pullRequest !== undefined) lines.push(pullRequestLine(record.evidence.pullRequest));
.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:277:export function pullRequestLine(pull: PullRequestEvidence): string {
exit 0

$ rg -c "pullRequest" .skilled/skills/system-skilled-bots/runtime/lib/run-history.ts .skilled/skills/system-skilled-bots/runtime/lib/status.ts
exit 1

$ rg -c "pr-|pull" .skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt
exit 1
```
The first command shows one caller of the line, the run message. The second shows that neither the run detail nor the status list reads the evidence. The third shows the CLI golden file holds no pull request line, so the golden output does not change.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Change `pullRequestLine` so a `failed`, `refused` or `skipped` end with `pushed: true` reads `pr-<state> (branch pushed): <reason>[: <detail>]`, and every other end keeps its exact current text.
- Add `pullRequest` (the record's evidence, or null) and `pullRequestLine` (the line, or null) to `RunDetail`, and print the line in `formatRunDetail` after the delivery lines.
- Update the pinned test at `pull-request.vitest.ts:571` and add the cases each requirement names.
- Update the `pr-api-failed` row of the USER-GUIDE pull request table and the `bots runs show` paragraph.

### Out of Scope
- The record schema and `validateRunRecord` (`run-record.ts:607-621`) - `pushed` already exists and is already checked.
- The status list row (`status.ts` `formatStatus`) and the `bots show <bot>` timeline - neither carries pull request evidence today, and adding it widens the status index summary. A later status child can add it.
- The bots-tui run-detail view - 020/014 owns it, and it reads the new JSON keys.
- A `pr-step-threw` end that happened after the push - `runner.ts:2618-2628` records `pushed: false` whatever the step reached. See open questions.
- Any change to how the step pushes, retries or opens a pull request - 022/007 is Complete and idempotent.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Modify | `pullRequestLine` marks a pushed branch, and its doc comment names the new form |
| .skilled/skills/system-skilled-bots/runtime/lib/run-history.ts | Modify | `RunDetail` gains `pullRequest` and `pullRequestLine`, and `formatRunDetail` prints the line |
| .skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts | Modify | The pinned 422 line, a table case over every end, a run message case |
| .skilled/skills/system-skilled-bots/runtime/tests/run-history.vitest.ts | Modify | Run detail plain and JSON shape with and without evidence |
| .skilled/skills/system-skilled-bots/runtime/tests/cli-logic.vitest.ts | Modify | `bots runs show` and `--json` on a record that holds a pushed, failed step |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | The `pr-api-failed` table row and the `bots runs show` paragraph |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | For evidence with `state: 'failed'`, `reason: 'pr-api-failed'`, `detail: 'HTTP 422: Validation Failed'` and `pushed: true`, `pullRequestLine` returns exactly `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed`. |
| REQ-002 | The marker follows `pushed`, not the reason: a `failed`, `refused` or `skipped` end with `pushed: true` gains ` (branch pushed)` after `pr-<state>`, and the same end with `pushed: false` keeps today's exact text, such as `pr-failed: push-failed: <git's line>`. `opened`, `updated` and `none` lines never change. |
| REQ-003 | The run message body from `deliveryMessage` (`delivery.ts:262-281`) for a record holding the REQ-001 evidence contains the REQ-001 line, with no change to `delivery.ts`. |
| REQ-004 | `runDetail` on a record holding pull request evidence returns `pullRequest` equal to that evidence and `pullRequestLine` equal to `pullRequestLine(evidence)`, and `formatRunDetail` prints that line once, after the delivery lines and before the worktree line. A record with no evidence returns both keys as null and prints no `pr` line. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `bots runs show <run-id>` on a record holding the REQ-001 evidence exits 0 and prints the REQ-001 line, and `bots runs show <run-id> --json` exits 0 with `run.pullRequest.pushed` true and `run.pullRequestLine` equal to the REQ-001 line. |
| REQ-006 | The USER-GUIDE pull request table row for `pr-api-failed` reads `pr-failed (branch pushed): pr-api-failed: HTTP <status>: <message>`, and the `bots runs show` paragraph names the pull request line and the two JSON keys. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A test pins `pr-failed (branch pushed)`, which is the research's phase 1 exit check for rank 3.
- **SC-002**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` passes with no golden update.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | None to wait for | The phase can start at once | Built off this branch in its own numbered worktree |
| Risk | A reader parses the line by its `pr-failed:` prefix | Low | No code in the repository parses it (the measured `rg` shows one caller, which only prints it). The marker sits between the state and the colon, so `pr-failed` still starts the line |
| Risk | A sibling edits `run-record.ts` or `run-history.ts` in parallel | Low | The edits are one function body and one interface plus one formatter line. plan.md names the siblings and the merge order |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A. The change is string formatting over one record already in memory, with no new read or call.

### Security
- **NFR-S01**: The new line and JSON keys carry only fields the record already holds. No token, credential, push URL or request header is printed, logged or added to the record.
- **NFR-S02**: Every test uses fakes: hand-built evidence, a temp state root and the existing loopback GitHub fake. No test reaches a real GitHub, a real credential or a real remote.

### Reliability
- **NFR-R01**: A record written before this change reads the same way after it, because `PullRequestEvidence` and its validation (`run-record.ts:607-621`) do not change.
- **NFR-R02**: The CLI golden output (`tests/fixtures/golden/cli-plain-output.txt`) does not change.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A record with no `evidence.pullRequest` (a bot without `deliver: pull-request`) gets `pullRequest: null` and `pullRequestLine: null`, and `bots runs show` prints no `pr` line.
- Maximum input: A `failed` end with `pushed: true`, a reason and a `null` or empty detail reads `pr-failed (branch pushed): <reason>`, with no trailing colon. A token re-mint refusal after the push reads `pr-failed (branch pushed): <mint cause>`.
- Failure path: A `push-failed` end has `pushed: false` and keeps `pr-failed: push-failed: <git's line>`, so a rejected push never claims the branch landed.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Files: 6, LOC: about 60 with tests, Systems: run record line, run detail |
| Risk | 5/25 | Auth: N, API: additive JSON keys only, Breaking: one pinned line |
| Research | 2/20 | Done by the Omega research and checked again at HEAD |
| **Total** | **13/70** | **Level 2** |

recommend-level scores this as Level 0 (score 24/100 with `--loc 60 --files 5 --api`). The packet stays Level 2 as scaffolded, because the acceptance-criteria closure gate is what the parent's children share.
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should a `pr-step-threw` end that happened after the push say so? The runner's catch writes `pushed: false` (`runner.ts:2618-2628`), so the line cannot know. Decision for this phase: leave it, since a throw after the push needs the step to return its partial evidence, which is a change to 022/007's step and not a wording fix.
- Should the status list row and the `bots show <bot>` timeline carry the line? Not in this phase. Neither reads pull request evidence today. 020/014's run-detail view reads `bots runs show --json`, which this phase extends.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
