---
title: "Implementation Plan: Phase 5: retry-loop-stall-detector"
description: "One fail-open hook concern that counts consecutive tool failures per session and returns one advisory at the third, wired into the runtimes that register a post-tool-result event."
trigger_phrases:
  - "retry loop stall detector plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: retry-loop-stall-detector

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript CommonJS for the core, ESM and TypeScript for two adapters, Node builtins only |
| **Framework** | None. The hook tree's own adapter-to-core contract |
| **Storage** | One JSON file per session under `.skilled/skills/.state/retry-loop-stall/` |
| **Testing** | `node --test` |

### Overview
The packet adds one concern beside the twenty-five existing concern folders and the shared helpers. A policy core keeps a per-session count of consecutive failures for each tool name and returns an advisory when one count reaches three. Five thin adapters map their runtime's post-tool payload onto the core and print the advisory as context. The switch resolves from the slug, so the resolver takes no edit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0`
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Adapter to core, the dependency direction `.skilled/hooks/README.md:69` draws: a runtime adapter converts that runtime's payload, a core holds the policy, and a core never imports an adapter.

### Key Components
- **`lib/retry-loop-stall.cjs`**: The whole policy. It maps a runtime payload to `{ tool, ok }`, reads and writes the session streak, decides whether this failure is the third, and renders the advisory text. It is the only file a test needs to reach.
- **`shared/hook-flags.cjs`**: Resolves `SYSTEM_RETRY_LOOP_STALL_DISABLED` from the slug at `.skilled/hooks/shared/hook-flags.cjs:327`. Unchanged by this packet.
- **`claude/`, `codex/`, `pi/`, `opencode/`, `vibe/`**: One adapter per runtime, each under forty lines, each printing its own runtime's context envelope.
- **`.skilled/skills/.state/retry-loop-stall/`**: One JSON file per session, named from a SHA-256 of the session id, overwritten on each observed failure.

### Data Flow
A runtime fires its post-tool-result event. The adapter reads the stdin or event payload, asks the core to map it to a tool name and an ok flag, and returns early when the concern is switched off or the payload is unusable. The core reads the session file, clears the tool's count on a success, and increments it on a failure. At exactly three it marks the streak as advised, writes the file through a temporary file and a rename, and returns one advisory line. The adapter prints that line in its runtime's context envelope and exits 0. Any error on the path returns the empty answer.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

The packet closes a policy gap rather than a reported defect, and it touches persistence, a shared switch resolver and five runtime registrations, so the inventory applies.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/hooks/shared/hook-flags.cjs` | Owns switch resolution for every concern | unchanged | `node -e "console.log(require('./.skilled/hooks/shared/hook-flags.cjs').concernFlag('retry-loop-stall'))"` prints `SYSTEM_RETRY_LOOP_STALL_DISABLED` |
| `.skilled/hooks/README.md` | Kill-switch index at line 32, directory tree at `## 3`, coverage matrix at line 221, validation commands at line 293 | update | `rg -n 'retry-loop-stall' .skilled/hooks/README.md` prints at least three lines |
| `.skilled/hooks/hook-flags.env.example` | Switch catalog, alphabetical block opening at line 21 | update | `rg -n 'SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/hook-flags.env.example` prints one line |
| `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` | Canonical hook set and per-runtime bindings | update | `sync-hook-registrations.cjs --check` exits 0 |
| `.claude/settings.json` | Claude `PostToolUse` registrations at line 279 | update through the registry | `rg -c 'retry-loop-stall' .claude/settings.json` prints at least 1 |
| `.codex/hooks.json` | Codex `PostToolUse` registrations at line 144 | update through the registry | `rg -c 'retry-loop-stall' .codex/hooks.json` prints at least 1 |
| `.pi/extensions/` | Rendered entry files, `tool_result` bindings listed at `.pi/extensions/README.md:100` | update through the registry | `ls .pi/extensions/retry-loop-stall.ts` prints the path |
| `.vibe/hooks.toml` | Vibe hook table, `post_tool` entries from line 92 | update | `rg -c 'retry-loop-stall' .vibe/hooks.toml` prints 1 |
| `.opencode/plugins/` | OpenCode plugin folder, `tool.execute.after` handlers | update | `node --check .opencode/plugins/retry-loop-stall.js` exits 0 |
| `.skilled/hooks/coverage-rationale.md` | Why a runtime lacks a concern | update only for a runtime left unwired | `rg -n 'retry-loop-stall' .skilled/hooks/coverage-rationale.md` prints one line per unwired runtime |
| `AGENTS.md` line 180 | Holds the rule the advisory quotes | not a consumer, read-only | `rg -n 'Stop local retries' AGENTS.md` prints the line |
| `.skilled/hooks/shared/hook-flags.test.cjs` | Asserts switch resolution across concerns | not a consumer of the new concern | `node --test .skilled/hooks/shared/hook-flags.test.cjs` prints `fail 0` |

Required inventories:
- Same-class producers: `rg -n 'isHookEnabled\(' .skilled/hooks --glob '!*.test.*'` lists every adapter that resolves its own switch, so the new adapter matches the family.
- Consumers of the state path: `rg -n "skills/\\.state" .skilled/hooks --glob '!*.test.*'` lists every writer under the state tree, so the new path follows the existing ones.
- Matrix axes: runtime (five) by failure marker (present or absent), streak position (one, two, three, four), switch state (on, concern off, master off), state file state (missing, valid, corrupt).
- Algorithm invariant: within one streak a tool name produces at most one advisory, and a session never owns more than one state file.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup opens the five runtime event registrations, records the failure marker each payload carries, and confirms the switch already resolves from the slug. Implementation writes the core, the suite, the five adapters, the registrations and the two documented indexes. Verification runs the new suite, the hook library suites the tree already names, both registration checks, the switch proof and packet validation.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Streak increment, success reset, third-failure advisory, per-tool separation, disabled switch, corrupt state, missing session id | `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` |
| Integration | One recorded payload per runtime mapped through `payloadToObservation()` to the tool name and ok flag the adapter will pass | The same suite, one fixture per runtime |
| Manual | One real session that fails the same tool three times on each wired runtime, then one that fails three different tools | The runtime's own session, checked against `scratch/payloads/` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 20 or newer, for `node --test` | Internal | Green | The suite cannot run under a test runner the tree already uses |
| `rg` for the grep proofs | Internal | Green | The doc and matrix checks fall back to `grep -n` |
| `sync-hook-registrations.cjs` | Internal | Green | Claude, Codex and Pi registrations would be hand-edited, which the registry forbids |
| A capture of one failed tool call per runtime | External | Yellow | A runtime with no captured marker ships no adapter and is recorded in `coverage-rationale.md` |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An advisory that denies a call, a hook error that changes a tool result, or a state write outside `.skilled/skills/.state/retry-loop-stall/`.
- **Procedure**: Set `SYSTEM_RETRY_LOOP_STALL_DISABLED=1` to silence the concern in place, then revert the registry entries and the `.vibe/hooks.toml` entry, rerun `sync-hook-registrations.cjs` to regenerate the Claude and Codex files, and delete `.skilled/skills/.state/retry-loop-stall/`.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | Setup, for the recorded failure markers | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---
