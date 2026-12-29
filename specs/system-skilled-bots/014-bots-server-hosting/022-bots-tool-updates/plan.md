---
title: "Implementation Plan: Phase 22: bots-tool-updates"
description: "A small service writes the newest releases into a volume that the bots container can only read, and a starter at the old path picks the release."
trigger_phrases:
  - "bots tool updates plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 22: bots-tool-updates

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Docker Compose, sh, Node 24 |
| **Framework** | None |
| **Storage** | One named volume, `tools` |
| **Testing** | Vitest, `docker/check-image.sh` and the server |

### Overview
The updater of the `agents` container also runs in a service of its own and writes into a volume. `bots` mounts that volume read only. A starter at `/usr/local/bin/<tool>` runs the release in the volume, or the one of the image.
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
- [ ] `docker/check-image.sh` exits 0 and both whole suites print no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One writer, one reader.

### Key Components
- **The `tools` service**: the home of `bots` is writable for a bot with full access, so an updater inside `bots` would let one bot replace the program of the next
- **`docker/start-tool.sh`**: an installed schedule keeps `/usr/local/bin` first on its `PATH`, so a new folder would not reach it

### Data Flow
1. `tools` runs `update-agent-tools.cjs claude codex opencode` at its start, then each day, and after an hour when one failed.
2. A release is checked, unpacked into a folder of its own and one rename moves the link.
3. A bot run starts `/usr/local/bin/codex`. The starter runs the release behind the link, or the one of the image.
4. A replaced release goes after two days. A bot run lasts at most an hour.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads how a schedule finds its tool. Implementation adds the service, the starter and the two days. Verification runs the cases, the image check, a real update in throwaway containers and the server.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Tool names, the two days, the mounts of the service | Vitest, `agent-tools-update.vitest.ts` and `docker-agents.vitest.ts` |
| Integration | A newer release answers, `bots` cannot write it | `docker/check-image.sh` |
| Live | Real downloads, then the server | Throwaway containers and the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `update-agent-tools.cjs` of phase 020 | Internal | Green | No updater |
| The release pages on GitHub | External | Green | The old release stays |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A new release breaks a bot, or a tool does not start in `bots`
- **Procedure**: Stop the `tools` service and empty its volume, as `docker/README.md` shows. Each tool then answers from the image. The change itself goes back with a revert of its commit and a build
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The updater of phase 020 | The design |
| Implementation | The design | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

---

