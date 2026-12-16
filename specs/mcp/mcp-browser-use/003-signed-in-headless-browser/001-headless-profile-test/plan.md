---
title: "Implementation Plan: Phase 1: headless-profile-test"
description: "Probe each route that could keep agent browsing off the user's screens, then write one Bash script for the route that works. Shellcheck and a live start, status, stop and wipe cycle prove it."
trigger_phrases:
  - "headless profile test plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: headless-profile-test

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash |
| **Framework** | Chromium `--headless=new` with `--remote-debugging-port` |
| **Storage** | A `700` state folder under `${XDG_STATE_HOME:-~/.local/state}/skilled/headless-browser` |
| **Testing** | `shellcheck` and a live command cycle |

### Overview
Try every route that could keep an agent browser off the user's screens. Keep the one that works, a headless browser on a loopback port, and wrap it in `headless-profile.sh`. Prove it with shellcheck and a live start, status, stop and wipe cycle.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `shellcheck .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` exits 0 and `start --browser aside --json` prints `"state":"running"`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Single helper script

### Key Components
- **`headless-profile.sh`**: resolves the browser, prepares the profile folder, launches it headless on a loopback port and records `pid port` in a pid file.

### Data Flow
`start --browser aside` takes an instant APFS copy of the Aside profile and launches it. `start --browser chrome` launches a persistent agent profile. Either way the script prints `browserUrl`, and a DevTools client connects to it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
<!-- FILL: Name each surface the change touches. Write `not a consumer` when it does not read the change. Write `N/A` or delete the whole addendum when no fix surface applies. GOOD: `scripts/rotate-logs.sh`: owns the deletion. Action: update. WEAK: Various files. -->

N/A: this phase adds one new script and fixes no reported finding. No existing surface reads it yet. Phase 2 documents it.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup records what each window route does on this Mac. Implementation writes `headless-profile.sh`. Verification runs shellcheck and a live start, status, stop and wipe cycle. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Static | The script | `shellcheck` |
| Integration | Start, status, a busy-port start, stop and wipe | The script with `--json`, `curl /json/version` |
| Manual | A signed-in ClickUp read with no window | CDP and `chrome-devtools-mcp@0.26.0 --browserUrl` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Aside app and profile | External | Green | No Aside clone |
| Google Chrome | External | Green | No Chrome agent profile |
| `chrome-devtools-mcp@0.26.0` | External | Green | No MCP proof of the session |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

- **Trigger**: the script starts a visible window, or touches the real Aside profile.
- **Procedure**: run `headless-profile.sh stop` and `wipe` for each browser, then delete the script before commit.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
<!-- FILL: Draw the phase order in the fence, then fill the table with depends-on and blocks. Write `N/A` with one reason, or delete the whole section. GOOD: Setup to Implementation to Verification. Verification blocks close. WEAK: Phases depend on each other. -->

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---

