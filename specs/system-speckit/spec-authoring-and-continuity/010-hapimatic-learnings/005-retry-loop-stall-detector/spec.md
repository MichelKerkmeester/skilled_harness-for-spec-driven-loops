---
title: "Feature Specification: Phase 5: retry-loop-stall-detector"
description: "AGENTS.md asks an agent to stop retrying after three failed fixes, and no hook counts the failures. This packet adds an advisory concern that notices the third consecutive failure of one tool in a session and says so once."
trigger_phrases:
  - "retry loop stall detector"
  - "phase 5 retry loop stall detector"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: retry-loop-stall-detector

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
| **Branch** | `scaffold/005-retry-loop-stall-detector` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 5 |
| **Predecessor** | 004-parallel-task-overlap-check |
| **Successor** | None |
| **Handoff Criteria** | The concern, its switch, its docs and its suite ship, and `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Hapimatic learnings: five spec-kit improvement phases specification.

**Scope Boundary**: This phase covers one hook concern and the registrations that deliver its event. It changes no rule text in `AGENTS.md`, no retry policy in `sk-code`, and no behavior of another concern.

**Dependencies**:
- The parent packet at `../spec.md`.
- The hook tree conventions in `.skilled/hooks/README.md`, which fix where a core lives, how a concern names its switch, and how the coverage matrix records a runtime gap.
- The per-runtime registration surfaces in `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` and `.vibe/hooks.toml`.

**Deliverables**:
- One policy core that counts consecutive tool failures per session and returns one advisory at the third.
- One adapter per runtime that registers a post-tool-result event.
- The `SYSTEM_RETRY_LOOP_STALL_DISABLED` switch, documented in the hook index and the switch template.
- One test suite covering the threshold, the reset and the disabled switch.
- One state folder README beside the per-session state files.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`AGENTS.md:180` tells an agent to stop local retries after three failed fixes for the same symptom, and names that count as the one that governs the debugging loop. No hook counts the failures, so the third failure looks like the second and the loop runs until a human notices. A search of the hook tree for the concern finds no line, which the Measured Behavior block records.

### Purpose
Add one advisory that reaches the agent at the moment it has failed the same tool three times in a session, so the rule at `AGENTS.md:180` arrives when it applies instead of only at the top of the turn.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ ls .skilled/hooks | grep -ci -E 'retry|stall'; echo "exit=$?"
0
exit=1
$ node -e "console.log(require('./.skilled/hooks/shared/hook-flags.cjs').concernFlag('retry-loop-stall'))"
SYSTEM_RETRY_LOOP_STALL_DISABLED
$ rg -n 'retry-loop' .skilled/hooks | wc -l
       0
```

The first command finds no concern folder for the behavior. The third finds no line in the hook tree that names it. The second shows the switch name already resolves from the slug at `.skilled/hooks/shared/hook-flags.cjs:327`, so this packet adds no line to the resolver.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `retry-loop-stall` concern whose core counts consecutive failures of one tool name in one session and returns one advisory when the count reaches three.
- Persist the per-session count under `.skilled/skills/.state/retry-loop-stall/`, in one file named from a SHA-256 digest of the session id, following the state convention that `.skilled/hooks/subagent-dispatch-guard/lib/subagent-dispatch-guard.cjs:47` and `.skilled/hooks/subagent-dispatch-guard/lib/subagent-dispatch-guard.cjs:293` already use.
- Resolve the concern's kill switch through `.skilled/hooks/shared/hook-flags.cjs`, which needs no edit because `concernFlag()` derives `SYSTEM_RETRY_LOOP_STALL_DISABLED` from the slug.
- Wire one adapter per runtime that registers a post-tool-result event, through the registration surfaces the repository already generates.
- Document the concern in `.skilled/hooks/README.md` at its kill-switch index, its directory tree and its coverage matrix, and add the switch line to `.skilled/hooks/hook-flags.env.example`.

### Out of Scope
- Denying or rewriting a tool call - the advisory exists to change the agent's next choice, and a deny would break a retry the operator may intend.
- Recognizing "the same symptom" beyond a tool name - the payload a post-tool event carries names the tool, its input and its result, and nothing that labels two failures as one symptom, as `.skilled/hooks/cli-dispatch/claude/dispatch-audit-posttooluse.mjs:57` and `.vibe/plugins/repo-guards/post-edit-quality.mjs:48` show.
- Pruning the state directory - the hook overwrites one file per session, and a shared sweeper is a separate change.
- Editing `AGENTS.md` or `sk-code` - the rule and its escalation path already exist there.
- Editing `.skilled/hooks/shared/hook-flags.cjs` - the switch name resolves today, so an edit would add a line the resolver does not need.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs | Create | Policy core: payload mapping per runtime, streak state, advisory text, fail-open wrapper |
| .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs | Create | Suite for the threshold, the reset, the disabled switch and the fail-open path |
| .skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs | Create | Claude Code `PostToolUse` adapter |
| .skilled/hooks/retry-loop-stall/codex/retry-loop-stall.cjs | Create | Codex `PostToolUse` adapter |
| .skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts | Create | Pi `tool_result` adapter |
| .skilled/hooks/retry-loop-stall/opencode/retry-loop-stall.js | Create | Relative link to the OpenCode plugin |
| .skilled/hooks/retry-loop-stall/vibe/retry-loop-stall.mjs | Create | Relative link to the Vibe repo guard |
| .opencode/plugins/retry-loop-stall.js | Create | OpenCode `tool.execute.after` plugin |
| .vibe/plugins/repo-guards/retry-loop-stall.mjs | Create | Vibe `post_tool` adapter |
| .skilled/hooks/retry-loop-stall/README.md | Create | Concern README, with the failure marker each adapter reads |
| .skilled/skills/.state/retry-loop-stall/README.md | Create | Tracked README beside the ignored per-session state files |
| .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json | Modify | Claude, Codex and Pi bindings for the concern |
| .claude/settings.json | Modify | Generated by `sync-hook-registrations.cjs` from the registry |
| .codex/hooks.json | Modify | Generated by `sync-hook-registrations.cjs` from the registry |
| .pi/extensions/retry-loop-stall.ts | Create | Rendered by `sync-hook-registrations.cjs` from its entry template |
| .vibe/hooks.toml | Modify | One `post_tool` entry for the Vibe adapter |
| .skilled/hooks/README.md | Modify | Kill-switch row, tree line, coverage-matrix row, validation command |
| .skilled/hooks/hook-flags.env.example | Modify | One commented switch line in the alphabetical block |
| .skilled/hooks/coverage-rationale.md | Modify | Why a runtime ships no adapter, when one does not |
| .claude/hooks/README.md | Modify | Registration row for the new Claude hook |
| .codex/hooks/README.md | Modify | Registration row for the new Codex hook |
| .pi/extensions/README.md | Modify | Registration row for the new Pi entry |
| .opencode/plugins/README.md | Modify | Registration row for the new OpenCode plugin |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The core counts consecutive failures of one tool name in one session and returns an advisory when the count reaches three. |
| REQ-002 | The core returns no advisory at counts one and two, and exactly one advisory at count three. |
| REQ-003 | A success on the same tool clears that tool's count, so a later advisory needs three fresh failures. |
| REQ-004 | State is one file per session at `.skilled/skills/.state/retry-loop-stall/<16 hex>.json`, named from a SHA-256 of the session id and written through a temporary file and a rename. |
| REQ-005 | `SYSTEM_RETRY_LOOP_STALL_DISABLED=1` or `SYSTEM_HOOKS_DISABLED=1` makes the hook write no state and print nothing. |
| REQ-006 | A payload the adapter cannot read, a missing session id, a missing tool name, or a state read or write error exits 0 and prints nothing. |
| REQ-007 | The advisory is context only: no adapter denies a call, and no adapter changes a tool result. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | One adapter exists per runtime that registers a post-tool-result event, and each adapter reads the failure marker recorded for its runtime. |
| REQ-009 | `.skilled/hooks/README.md` carries a kill-switch row, a tree line and a coverage-matrix row for the concern. |
| REQ-010 | `.skilled/hooks/hook-flags.env.example` carries a commented `SYSTEM_RETRY_LOOP_STALL_DISABLED` line inside its alphabetical per-concern block. |
| REQ-011 | The concern folder carries its own README, and the state folder carries a tracked README beside its ignored state files. |
| REQ-012 | One suite covers the threshold, the reset, the disabled switch and the fail-open path. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0`.
- **SC-002**: A `node -e` call to `isHookEnabled('retry-loop-stall', { SYSTEM_RETRY_LOOP_STALL_DISABLED: '1' })` prints `false`, and the same call with an empty environment prints `true`.
- **SC-003**: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` exits 0 after the registry entries land.
- **SC-004**: `rg -n 'retry-loop-stall' .skilled/hooks/README.md` prints at least three lines, one each for the index row, the tree line and the matrix row.
- **SC-005**: A session that fails one tool three times prints one advisory line, and a session that fails three different tools once each prints none.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Each runtime's post-tool payload | An adapter cannot separate a failure from a success | Record the marker per runtime from a captured failed call, and ship no adapter for a runtime whose payload carries none |
| Dependency | `shared/hook-flags.cjs` resolution | The switch would not silence the hook | `concernFlag('retry-loop-stall')` already prints the name, and a test pins the disabled decision |
| Risk | Advisory fatigue | The same streak nags on every later failure and the agent starts ignoring it | One advisory per streak, repeated only after a success clears the count |
| Risk | One state file per session | Thousands of small files over a year | The file is overwritten in place and holds counters only. Its contents are ignored by `.gitignore:136`, and pruning is recorded as an open question rather than absorbed |
| Risk | A hook on every tool result | A long session pays the cost on each call | A success with no recorded failures writes nothing, and NFR-P01 caps the observed cost |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: An observed tool result costs under 20 ms at p95, from one small JSON read and at most one write, with no child process and no network call.
- **NFR-P02**: A successful tool call with no recorded failures writes no state file.

### Security
- **NFR-S01**: The state file holds tool names, counters and one timestamp. It holds no command text, no tool output and no file path.
- **NFR-S02**: The on-disk name is a SHA-256 digest of the session id, so the raw session identifier never reaches disk.

### Reliability
- **NFR-R01**: Any error inside the hook exits 0 and prints nothing, the fail-open answer `.claude/hooks/README.md:110` states for every guard.
- **NFR-R02**: A missing or corrupt state file starts a fresh count instead of failing the hook.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a payload with no session id or no tool name prints nothing and writes no state.
- Maximum input: a session with ten thousand failures keeps one file with one entry per tool name, and the advisory repeats only after a success clears that tool's count.
- Failure path: an unwritable state directory leaves the tool call untouched, prints nothing, and exits 0.
- Alternating tools: three failures spread across three tool names reach no threshold, because each tool keeps its own count.
- Tool name variants: the count keys on the name the runtime reports, so `file_system.bash` and `bash` stay separate until an adapter maps them onto one name.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Eight new files under the hooks tree and the runtime trees, five registrations, four index files. |
| Risk | 8/25 | Advisory only, fail-open, one gitignored state file per session, no change to an existing concern. |
| Research | 6/20 | Five payload shapes, four of them already read by an existing adapter in this tree. |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does each runtime's payload mark a failed call? Answered by live captures in `scratch/payloads/`: Claude Code fires `PostToolUseFailure`, OpenCode sets `metadata.error` or a non-zero `metadata.exit`, Pi sets `isError`, and Codex shows no marker, so it ships no adapter. Before the captures this read UNKNOWN for Claude Code, Codex, OpenCode and Pi. Vibe already answers with `tool_status` at `.vibe/plugins/repo-guards/post-edit-quality.mjs:48`. A runtime whose payload carries no marker ships no adapter, and `.skilled/hooks/coverage-rationale.md` records why.
- Should this packet prune `.skilled/skills/.state/retry-loop-stall/`? Decision: no. The state is one small file per session, overwritten in place, and a shared sweeper is a separate change.
<!-- /ANCHOR:questions -->

---
