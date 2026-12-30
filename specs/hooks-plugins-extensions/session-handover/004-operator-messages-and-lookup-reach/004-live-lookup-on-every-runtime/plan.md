---
title: "Implementation Plan: Phase 4: live-lookup-on-every-runtime"
description: "Prove the history lookup in a live handover on all five runtimes and repair what fails."
trigger_phrases:
  - "live lookup on every runtime plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: live-lookup-on-every-runtime

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript for the Pi extensions and hooks, Node.js modules for the session readers |
| **Framework** | None |
| **Storage** | Each runtime's own session store, read only |
| **Testing** | `node:test`, Vitest and a live handover per runtime |

### Overview
Run a real handover on each runtime, find why a lookup fails and repair the cause. The proof is three counted live runs per runtime and the affected suites.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] The affected suites report no failure caused by this change
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend existing paths. No new module, command, switch or dependency.

### Key Components
- **Helper starts**: four places start a script with `process.versions.bun ? 'node' : process.execPath`, as the OpenCode plugin already did.
- **Vibe reader** (`.skilled/hooks/shared/session-readers/vibe.mjs`): emits each tool call with its result as one pair. The result text comes from `content`, then `structured_content`, then the reason or error.
- **Lookup offer** (`.skilled/hooks/session-handover/lib/relaunch-core.cjs`): uses the receiver's folder when the note names none. The mint still checks the folder the sender's own log records.
- **Codex session id** (`.skilled/hooks/session-handover/bin/session-handover.cjs`): reads `CODEX_THREAD_ID`, which Codex sets for every command, and refuses another id.
- **Codex reader** (`.skilled/hooks/shared/session-readers/codex.mjs`): matches the heading and block tag of the injected instruction file.

### Data Flow
The sender reads a fact from a file and hands over. The file is removed. The receiver claims the note, runs the printed lookup and reports the fact.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: harness, repairs, then verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Live | One handover per run, three counted runs per runtime | `scratch/hop.sh`, `scratch/score.mjs` |
| Unit and integration | Readers, handover, goal, history engine, Pi session start, advisor fallback | `node --test` and Vitest in a Linux container on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The five runtimes with a signed-in account, and tmux for the live runs.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a runtime no longer relaunches or its lookup fails.
- **Procedure**: revert this phase's one commit. Pi then opens endless processes again, so do not start Pi in this repository after a revert.
<!-- /ANCHOR:rollback -->

---
