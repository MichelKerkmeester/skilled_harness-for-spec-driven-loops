---
title: "Feature Specification: Phase 8: vendor-sandbox-delegate"
description: "Every PR task runs on the host itself with the host's credentials in reach, and bots cannot hand a task to a vendor cloud sandbox or learn when it finished. This phase adds an opt-in delegated executor that starts the task in Claude Code cloud or Codex cloud and closes the loop through intake."
trigger_phrases:
  - "vendor sandbox delegate"
  - "phase 8 vendor sandbox delegate"
  - "delegate to claude cloud"
  - "codex cloud delegated executor"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: vendor-sandbox-delegate

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 15 |
| **Predecessor** | 007-push-and-pr-step |
| **Successor** | 009-approval-narrowing |
| **Handoff Criteria** | A fixture bot with a delegate set runs through the 001 fakes, records the vendor id, ends finished or timeout, and an intake pull_request event marks it delivered |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 7 (the integration half) of the cloud hosting research (wave 2, effort M, risk Medium).

**Scope Boundary**: A default-off delegated executor mode for PR bots and the intake mapping that closes its loop. The vendor surfaces are reached only through their CLIs.

**Dependencies**:
- 001-vendor-sandbox-spike (the harness and its field mapping)
- 004-linux-host-move (the intake tunnel that brings the pull_request event back)
- Enabling waits for operator action OA6: a passing live spike recorded in the parent decision record

**Deliverables**:
- `executor.delegate: claude-cloud | codex-cloud` in BOT.md, default off
- A delegate path that starts the vendor task, records its id and URL and polls to a bounded end
- An intake mapping from a `pull_request` event to the delegated run that produced it
- A `delegate.enabled` switch in `bots/config.json` that the operator sets after OA6
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Even on its own host, bots runs every PR task beside the host's state root and credentials. The vendors' cloud sandboxes give each task its own VM with GitHub credentials kept outside it and no separate VM charge, but bots cannot start a task there, record which task belongs to which run, or learn when the work finished.

### Purpose
A PR bot can opt in to run its task in a vendor cloud sandbox while bots keeps the schedule, chat, approvals and inbox, and the result comes back as a pull request that intake maps to the run.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "'cli-claude-code'" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | head -3
14:  'cli-claude-code',
115:  'cli-claude-code': ['model', 'configDir', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
216:  'cli-claude-code': Object.freeze({
$ rg -c -e 'cli-claude-cloud' -e 'cloud-delegate' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `executor.delegate: claude-cloud | codex-cloud` to BOT.md, refused unless `bots/config.json` sets `delegate.enabled: true`.
- Start the task with `claude --cloud "<task>"` or `codex exec --cloud [--env <id>]`, record the vendor id and URL in the run record, and poll on a bounded interval up to the bot's `maxDurationMinutes`. OpenAI removed the old `codex cloud` command on 2026-12-02 (openai/codex `21e643d32e5`), so the 001 fakes, which follow the last source that shipped it, are updated to the `codex exec --cloud` surface here, and its output shape is pinned by OA6.
- Read the 001 harness result by its `sent` and `state` fields: `started-unknown` (exit 5, `sent: true`) means a vendor task may exist, so the run records it as open with whatever id or URL came back and never treats it as "no task".
- End the run `finished`, `failed` or `timeout` from the vendor state, releasing the lease on every path.
- Map an intake `pull_request` event whose head branch matches the delegated run's recorded branch to that run, adding the pull request URL to its delivery.

### Out of Scope
- Reaching GPT models through any provider other than OpenAI, including DevPass - the operator ruled GPT to the GPT provider only.
- Managing vendor scheduled tasks or their schedules - bots keeps its own schedule.
- Turning delegation on - the operator sets `delegate.enabled` after OA6.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts | Create | Start, poll and end a vendor task |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Route a delegated bot to `delegate.ts` |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Modify | The `executor.delegate` field |
| .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts | Modify | Map a pull_request event to a delegated run |
| .skilled/skills/system-skilled-bots/runtime/tests/delegate.vitest.ts | Create | Both vendors through the 001 fakes, timeout, argv checks |
| .skilled/skills/system-skilled-bots/runtime/tests/event-intake.vitest.ts | Modify | The pull_request mapping |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Delegation, its switch and its limits |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With the 001 fake `claude` first on PATH and `delegate.enabled: true`, a manual run of a fixture bot with `delegate: claude-cloud` records the vendor session id and URL and ends `finished` when the fake reports done. |
| REQ-002 | The same holds for `codex-cloud` through `codex exec --cloud` with a validated `--env=<id>`, polling the task the way the current Codex CLI reports it (the retired `codex cloud exec` and `codex cloud status` are not used). |
| REQ-003 | A fake that never finishes ends the run `timeout` at the bot's `maxDurationMinutes`, and the lease is released. |
| REQ-004 | An intake `pull_request` opened event whose head branch matches a delegated run's branch adds the pull request URL to that run's delivery; an unmatched event changes no run. |
| REQ-005 | No delegated argv contains a bypass or skip-permission flag, and `codex-cloud` never names a provider other than OpenAI. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | With `delegate.enabled` absent or false, a delegated bot is refused `delegate-disabled` and no vendor binary runs. |
| REQ-007 | A bot without `delegate` dispatches exactly as before. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A delegated fixture run of each vendor ends with a recorded id and a mapped pull request.
- **SC-002**: Delegation stays off until the operator's switch is set.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The live spike result (OA6) and research-preview vendor surfaces | The real output may differ from the fakes | Default off; the switch waits for OA6, and any shape difference OA6 records is fixed before the switch is set |
| Risk | Bots posture is not enforced inside the vendor VM | Med | Delegation is per bot and opt-in; the user guide says which bots suit it (PR-only bots with no secrets) |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Polling uses a 30 s interval by default and never more than one status call per 10 s.

### Security
- **NFR-S01**: No GitHub credential is passed to the vendor; the vendor's own GitHub connection pushes the branch.

### Reliability
- **NFR-R01**: A vendor status error is retried with backoff and ends the run `failed` with the last error after 5 tries.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No pull_request event ever arrives: the run ends on the vendor state and records `pr: pending`.
- Maximum input: Two delegated runs on one bot: the lease keeps one active run per bot, as today.
- Failure path: The vendor CLI is missing: `delegate-unavailable` with the reason, no lease held.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 600 LOC over 7 files |
| Risk | 13/25 | External surfaces in research preview |
| Research | 6/20 | Completion signal known only from the spike |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which branch prefix does each vendor push? `claude/` for Claude scheduled tasks; Codex UNKNOWN until OA6. The intake mapping keys on the branch the run recorded from the vendor output, so no prefix is hard-coded.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
