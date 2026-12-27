---
title: "Implementation Plan: Browser for bots"
description: "Measure how each AI tool reaches the browser, then build the closed browser, the field in BOT.md and the image part, and prove it on both processors."
trigger_phrases:
  - "browser for bots plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Browser for bots

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript in the bots runtime, Bash for the start script, Docker |
| **Framework** | None. `agent-browser` drives Chromium, `bwrap` makes the closed network |
| **Storage** | One browser profile per bot below the state folder of the bots |
| **Testing** | Vitest, `docker/check-image.sh`, trials in throwaway containers |

### Overview
The browser runs in a network space of its own whose only way out is the proxy of the bots runtime. That one wall closes the control port, the own machine and every way around the list of sites. The AI tool talks to the browser over a local socket or over the MCP server of `agent-browser`, whichever its sandbox allows.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build Evidence: approved on 2026-12-26 and quoted in `goal.md`.

### Definition of Done
- [x] All acceptance criteria met Evidence: all rows of `acceptance-criteria.md` say Met.
- [x] A second model found no P0 and no P1, at most 3 rounds Evidence: `scratch/review.md` ends with `COUNTS p0=0 p1=0`, with three rounds for the browser part and at most two for each other part.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan and tasks say the same status.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One closed browser per run.

### Key Components
- **The start script**: every start of Chromium goes through it. It drops `--no-sandbox`, adds the switch for no window and the policy, and ends with an error when the sandbox is off
- **The closed network**: `bwrap` with a network space of its own around the browser and its daemon, and a small forwarder over a unix socket to the proxy. `AGENT_BROWSER_PROXY_BYPASS` is set to `<-loopback>`, because the runtime exempts the own machine by default
- **The list of sites**: `egress.allow` of the bot, which the proxy holds already. The browser gets no list of its own
- **The way in**: `agent-browser mcp` with its `core` profile and one trusted config for an AI tool without network in its shell. The command line for a tool whose shell reaches the socket
- **The skill**: the bot gets `{ref: mcp-browser-use/mcp-agent-browser}`, read by path. The whole text is no choice when a second skill is listed, because all bodies together may hold 20,480 bytes
- **The version**: fixed in `docker/versions.env` with a checksum for each processor. It moves with a rebuild of the image, as the five AI tools do. On a plain host the updater of the mode moves it

### Data Flow
A run with `browser: true` starts the forwarder and the closed browser, then the AI tool. Each page request goes from the browser through the forwarder to the proxy, which checks the list of the bot. The end of the run stops all three and keeps the profile.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup measures the way in for each AI tool and picks it. Implementation builds the browser, the field, the image part and the documents. Verification runs the attacks and the proofs on both processors.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The field, the start arguments, the refusals | `npx vitest run` in `runtime` |
| Attack | Other site, own machine, `file://`, control port, WebRTC, killed run | The scripts of `../scratch/browser-for-bots/` made into cases |
| By eye | A drawn button without a label at a random place | A stub that reads the position, then one model run after a yes of the operator |
| Image | All of it in the shipped setting | `docker/check-image.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `004-agent-browser-mode` | Internal | Yellow | No skill, the runtime part goes on |
| The image and Chromium of phases 005 and 007 | Internal | Green | No image part |
| `agent-browser` on npm, Apache 2.0, arm64 and x64 | External | Green | No browser |
| A push for the CI job on real amd64 | External | Red | REQ-011 stays open |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The browser reaches something outside its list, or the image check fails
- **Procedure**: Remove `browser: true` from the bot to switch it off at once. `git revert` of the build commits takes `chroot`, the package and the field out, then build the image again
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | A yes of the operator | Implementation |
| Implementation | Setup, and the mode for the skill part | Verification |
| Verification | Implementation | The browser part of the server test |
<!-- /ANCHOR:phase-deps -->
