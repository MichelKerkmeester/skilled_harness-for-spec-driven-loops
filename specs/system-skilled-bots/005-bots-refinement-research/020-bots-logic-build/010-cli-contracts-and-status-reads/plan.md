---
title: "Implementation Plan: Phase 10: cli-contracts-and-status-reads"
description: "Surveys exit-code readers, then adds a usage refusal object, an internal-error code, per-verb help and --json on five write verbs, and widens the read-only status allowlist."
trigger_phrases:
  - "cli contracts and status reads plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: cli-contracts-and-status-reads

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | CommonJS on Node 22+ |
| **Framework** | The bots CLI and the bots skill mode registry |
| **Storage** | None |
| **Testing** | vitest in the runtime; cargo test for any crate reader |

### Overview
A survey lists every reader of exit 1 before anything changes. The CLI then prints one object for a usage error under --json, exits with a new code on a crash, answers per-verb help, and prints JSON from five write verbs. The status mode's allowlist gains the pure reads.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The exit-code survey is written in scratch
- [ ] The runtime and crate baselines are recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` and `cargo test --locked` report 0 failed and clippy exits 0
- [ ] Each touched verb's human output is byte-identical to its snapshot
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Uniform machine contract at the CLI edge

### Key Components
- **`usageExit`**: The one place a usage error is printed
- **The exit code table**: Names every code a script may see
- **`mode-registry.json`**: The read-only allowlist

### Data Flow
The CLI parses arguments; a usage error goes through usageExit, which prints prose or one object by the --json flag; a thrown error reaches the top-level handler, which exits with the internal-error code.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase changes a public contract (exit codes and JSON output), so the addendum lists every surface that reads them.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `bots.cjs` usageExit and top-level handler | Prints refusals and sets exit codes | update | `npx vitest run --no-coverage tests/cli-json-error.vitest.ts` |
| Command YAML assets under `.skilled/commands/bots/assets/` | Read exit codes of bots verbs | update or unchanged per survey | `npx vitest run --no-coverage tests/command-assets.vitest.ts` |
| Git hooks (`post-commit` bots leg) | Reads the enqueue exit | unchanged per survey | `bash $R/tests/post-commit-leg.test.sh` |
| bots-tui `Remote<T>` calls | Read verb exits and JSON | update or unchanged per survey | `cargo test --locked` |
| `/bots:status` allowlist | Bounds read-only Bash | update | `npx vitest run --no-coverage tests/hub-routing.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup surveys exit-code readers, snapshots touched verbs and records both baselines. Implementation adds the usage object, the internal-error code, per-verb help, the five --json outputs and the allowlist. Verification compares snapshots and runs both suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | usageExit both ways; help per verb | vitest |
| Integration | Each write verb with --json against a temp state root; the crate's CLI calls | vitest, cargo test |
| Manual | bots inbox --json --bogus in a terminal | The bots CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The exit-code survey | Internal | Yellow until written | The code change may break a reader |
| cargo toolchain | External | Green | Crate readers untested |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A script or the screen misreads a bots exit.
- **Procedure**: Revert the phase merge commit; the survey names each reader to recheck.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 004, 005 and 006 merged | Implementation |
| Implementation | Setup's baselines and failing tests | Verification |
| Verification | Implementation | The review item of this phase |
<!-- /ANCHOR:phase-deps -->
