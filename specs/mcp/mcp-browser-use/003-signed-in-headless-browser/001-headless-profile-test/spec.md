---
title: "Feature Specification: Phase 1: headless-profile-test"
description: "Agent browsing ran in a visible Aside or Chrome window that could land on a screen the user is looking at. This phase proved which signed-in route shows no window and wrote the script that starts it."
trigger_phrases:
  - "headless profile test"
  - "phase 1 headless profile test"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: headless-profile-test

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-hub-and-mode-rules |
| **Handoff Criteria** | `headless-profile.sh` passes shellcheck and a live start, status, stop and wipe cycle |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Signed-in headless browser for the browser-use hub and its three modes specification.

**Scope Boundary**: Live probes on this Mac and one new file, `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`.

**Dependencies**:
- The Aside app and its profile under `~/Library/Application Support/Aside`, Google Chrome, Bladebro and Peekaboo installed locally.

**Deliverables**:
- A tested script that starts a signed-in browser with no window, plus the recorded result of each route that was tried.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
Aside's agent, its REPL and Chrome's live instance all work in a visible window, and that window can open on a screen the user is looking at. The operator ruled that "no screen im looking at is affected". Moving the window to another Desktop does not work, because macOS 27.2.1 with System Integrity Protection on refuses a silent cross-Space window move.

### Purpose
One script starts a signed-in browser with no window on a loopback port that a DevTools client can drive.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->

```text
$ bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh status --browser aside --json
{"state":"stopped","browser":"aside","profileModel":"clone","port":9333,...,"message":"no headless aside is running"}
status EXIT=3
$ bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json
{"state":"running","browser":"aside","profileModel":"clone","port":9333,"browserUrl":"http://127.0.0.1:9333",...,"message":"started as pid 35769"}
start EXIT=0 secs=6
$ curl -s http://127.0.0.1:9333/json/version
"Browser": "Chrome/159.0.8154.59", "Protocol-Version": "1.3"
$ bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser chrome --json
ERROR: port 9333 is already in use by another process; pass --port
second-start EXIT=1
$ bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh stop --browser aside --json
{"state":"stopped",...,"message":"stopped; the profile folder is kept"}
$ bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh wipe --browser aside --json
{"state":"wiped",...,"message":"profile folder deleted"}
$ stat -f '%Lp %N' ~/.local/state/skilled/headless-browser
700 /Users/michelkerkmeester/.local/state/skilled/headless-browser
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Test whether another Desktop can hide an agent window, with Peekaboo's `space move-window` and `space switch` and the Ctrl+Fn+Arrow shortcut.
- Prove that a headless copy of the Aside profile opens a signed-in page with no window.
- Measure whether a copied Chrome profile keeps its logins, and Bladebro's `rb` clone lane with `rb visible off`.
- Write `headless-profile.sh` with the commands `start`, `status`, `stop`, `refresh`, `login` and `wipe`.

### Out of Scope
- Editing the ClickUp task used as the probe - a signed-in read already proves the session.
- A live run of `login` - it opens a window, so only the user runs it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Create | Starts, checks, stops, refreshes and wipes a headless signed-in browser |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `start --browser aside --json` exits 0 and prints `"state":"running"` with `browserUrl` `http://127.0.0.1:9333`. `status` exits 0 while it runs and 3 when nothing runs. |
| REQ-002 | A headless Aside copy opens a signed-in page and no window reaches any screen. |
| REQ-003 | A second `start` on a busy port exits 1 and leaves the running browser alone. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `stop` keeps the profile folder, `wipe` deletes it, and the state root is mode `700`. |
| REQ-005 | `shellcheck` exits 0 on the script, `--help` exits 0 as the first or a later argument, and an unknown command exits 2. |
| REQ-006 | The Desktop-switching route is recorded as dropped, with the evidence that ruled it out. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `start --browser aside` reaches `running` within 10 seconds. The measured run took 6 seconds.
- **SC-002**: The headless copy reads ClickUp task DEV-4976 signed in, with no window on any screen.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Aside app binary and its profile folder | No Aside clone can start | `--binary` and `--source-dir` override both paths |
| Risk | The profile copy holds live session cookies | High | The state root is `700`, sits outside every repository, and `wipe` deletes the copy |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- FILL: Name one measurable limit per line. Write `N/A` and one reason when the packet runs no service, or delete the whole section. GOOD: The option adds under 5 ms to a run. WEAK: Performance is good. -->
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `start` reaches `running` within 10 seconds on this Mac.

### Security
- **NFR-S01**: The browser listens on `127.0.0.1` only.
- **NFR-S02**: Profile folders live under a `700` state root outside every repository.

### Reliability
N/A: the script runs one local browser per call and keeps no service.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES
<!-- FILL: Name the empty input, the maximum input and the failure path. One line each. Write `N/A` with one reason, or delete the whole section. GOOD: Empty input: an empty `logs/archive/` deletes nothing and exits 0. Maximum: `--keep 3` over 10,000 archives keeps the newest 3. Failure path: a missing `--keep` value exits 2 with usage. WEAK: Handle edge cases. -->

- Empty input: `status` with nothing running prints `"state":"stopped"` and exits 3.
- Maximum input: a second `start` on busy port 9333 exits 1 with `port 9333 is already in use by another process; pass --port`.
- Failure path: an unknown command exits 2 with `ERROR: unknown command: <name>`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT
<!-- FILL: Score each row with the number the change earns. The total must match the level. Write `N/A` with one reason, or delete the whole section. GOOD: Scope 6/25: one option in `scripts/rotate-logs.sh`. Total 18/100. WEAK: Complexity is medium. -->

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | One new script of 308 lines |
| Risk | 12/25 | Copies live session cookies |
| Research | 14/20 | Five live routes tried on macOS 27.2.1 |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- Where does Bladebro's default agent lane place its window on macOS? UNKNOWN. The Bladebro mode says so and tells agents not to rely on it.
- Does the Chrome agent profile keep a login across restarts? Not run live, because `login` opens a window that only the user runs.
<!-- /ANCHOR:questions -->

---


