---
title: "Implementation Plan: Phase 11: egress-allowlist"
description: "A loopback CONNECT proxy in the gateway service that allows executor traffic only to listed domains."
trigger_phrases:
  - "egress allowlist plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: egress-allowlist

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, `node:net` and `node:http` |
| **Framework** | The gateway service from 010 and the dispatch env builder |
| **Storage** | Refusals in the run record evidence |
| **Testing** | vitest with a loopback fake upstream and a child that connects through the proxy |

### Overview
The gateway service also listens as a CONNECT proxy. Dispatch sets proxy variables on the child when enforcement is on. The proxy tunnels to listed hosts and records every refusal against the run that made it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 010 is merged (gateway runtime present in this worktree and its suite passes)
- [x] The baseline vitest count is recorded in `goal.md` (named required files: 98 passed)

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met
- [x] Worker-scoped gate: the four required suites report 117 passed, 0 failed, and typecheck exits 0; whole-suite run deferred to the coordinator merge gate per worker ban
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
An allowlisting forward proxy keyed by run token.

### Key Components
- **`egress.ts`**: CONNECT handling, matcher, refusal record
- **Dispatch env**: Proxy variables behind `egress.enforce`
- **Config**: `egress.allow` and `egress.enforce`

### Data Flow
Child connection to proxy to host match to tunnel or 403 plus a record entry.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| 010 gateway service | Holds keys and caps spend | also starts the proxy | The gateway suite prints 0 failed |
| Chat channels | Bots' own outbound traffic | unchanged | The channel suites print 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and the CLI proxy support list. Implementation adds the proxy, the matcher, the env and the config. Verification runs the refusal record check and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Integration | Allowed, refused, env switch, drift | vitest with a real loopback connection |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 010 merged | Internal | Planned | No service to host the proxy |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An allowed host is refused, or a child without enforce changes.
- **Procedure**: Revert with `git revert <sha>`; with enforce off nothing is routed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 010 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 012-team-roles |
<!-- /ANCHOR:phase-deps -->

---
