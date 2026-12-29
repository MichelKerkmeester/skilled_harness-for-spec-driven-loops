---
title: "Implementation Plan: Phase 23: vibe-plan-login"
description: "On Linux a Vibe run shares the home that holds the sign-in and brings its own settings in its run folder."
trigger_phrases:
  - "vibe plan login plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 23: vibe-plan-login

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node 24, CommonJS and TypeScript |
| **Framework** | None |
| **Storage** | `~/.vibe/oidc_tokens.json`, written by Vibe only |
| **Testing** | Vitest on the Mac and on Linux, then the server |

### Overview
Vibe shares a sign-in only between runs with the same `VIBE_HOME`. So on Linux each run gets the home of the host and carries its own settings as project settings in its run folder.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] Both whole suites and the deep-loop suite print no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One shared home for the sign-in, one run folder for the settings.

### Key Components
- **`vibe-account-home.cjs`**: decides between the keychain, the token file and a chosen metered key
- **`buildVibeLineageCommand` in `fanout-run.cjs`**: writes `config.toml` and `hooks.toml` into `vibe-home/` as today, or into `.vibe/` of the run folder on the new path. `--trust` is already in its arguments

### Data Flow
1. The runner finds no keychain and no chosen metered key, and sees the token file.
2. It writes the settings and hooks into `<run folder>/.vibe/` and sets `VIBE_HOME` to the home of the host.
3. Vibe reads the sign-in, takes the lock beside the file when it must renew it and writes the file itself.

### Ways that were rejected
- A copy of the token file for each run: the first renewal revokes the sign-in of all others
- A link to the token file: Vibe refuses a symlink, and its atomic write parts a hard link
- One run at a time with a copy back: a killed run loses the renewed token
- A keyring service in the container: one more daemon and one more password to unlock
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup proved the design with a free trial. Implementation changes the runner, the sandbox check and the guides. Verification runs the cases, a second model, both whole suites and the server.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Which sign-in is chosen, where the settings go, the refusal | Vitest, `vibe-account-home.vitest.ts` and `fanout-run.vitest.ts` |
| Integration | The login probe and a bot run with a stand-in Vibe | Vitest, `executor-login.vitest.ts` |
| Live | Two runs at once on the plan, then a schedule | The server, after the operator logged in |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Vibe login in `bots` | External | Open, the operator | No live proof |
| Weekly Vibe allowance | External | Spent until 2026-12-30 09:55 UTC | No live proof |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Vibe runs lose their sign-in, or a run starts without the guards
- **Procedure**: Switch the Vibe bots off with `bots disable <bot>` and revert the commit. A Vibe run on Linux then asks for a metered key again. The login file stays valid
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The trial of the settings | The design |
| Implementation | The design | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

---

