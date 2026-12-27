---
title: "Feature Specification: Browser for bots"
description: "A bot on Linux gets a browser it can steer by command and by eye and hand. The browser reaches only the sites of that bot, keeps its own sandbox and shows no window."
trigger_phrases:
  - "browser for bots"
  - "agent-browser for bots"
  - "bot browser on linux"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Browser for bots

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 12 |
| **Predecessor** | 011-bladebro-auto-update |
| **Successor** | None |
| **Handoff Criteria** | A bot in the shipped image opens an allowed page, clicks a target it found in a picture and is refused every other site |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the Bots server hosting specification.

**Scope Boundary**: The browser of a bot on Linux, inside the bots image and on a plain Linux host. The skill that teaches the work is the mode `mcp-browser-use/mcp-agent-browser`, and its own packet builds it.

**Dependencies**:
- `specs/mcp/mcp-browser-use/004-agent-browser-mode`, which writes the mode and its updater
- Phase 005 for the image and phase 007 for the Chromium that lies in it

**Deliverables**:
- A browser that a bot asks for in its `BOT.md`, closed to everything but its list of sites
- Proof on arm64 and amd64, with the call filter that ships
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot on a Linux server can read a page only as text. It cannot sign in, press a button or look at a picture of the page. Aside does that on a Mac, but it has no Linux version, and a browser started by hand in the bots container runs without its own sandbox and can reach services on the same machine.

### Purpose
A bot uses a browser as an agent uses Aside, by command and by finding and clicking targets by eye, while it reaches only the sites its owner allowed.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Measured on arm64 in throwaway containers with `agent-browser` 0.45.1 and `chroot` allowed. Lines from `../scratch/browser-for-bots/`, first with the settings of the runtime (`px.txt`), then with the browser in a network space of its own (`net.txt`):
```text
allowed site             | exit 0 | Example Domain
open refused site        | exit 1 | Navigation failed: net::ERR_TUNNEL_CONNECTION_FAILED
page asks local service  | exit 0 | "REACHED"
open local file          | exit 0 | file:///tmp/w/s/index.html
state after restart      | exit 0 | "1"

title from outside       | exit 0 | Example Domain
hits on the own machine  | none
control port from outside| exit 7 | Failed to connect to 127.0.0.1 port 46855
no-sandbox flags: 0
```
A policy file of Chromium closed `file://` afterwards (`pol.txt`), and the client works from the shell of Codex only with `sandbox_workspace_write.network_access=true` (`codex.txt`).
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Put `agent-browser` into the image at a fixed version with a checksum, next to the Chromium of phase 007.
- Start Chromium with its own sandbox, and refuse to start when that sandbox is off.
- Allow the call `chroot` in the shipped call filter, because the sandbox of Chromium needs it.
- Close the network of the browser to one way out, the proxy that already holds the list of allowed sites.
- Let a bot ask for the browser in `BOT.md`, and give it the skill of the mode.
- Reach the browser from each of the five AI tools, or name the tool that cannot.
- Serve a plain Linux host as well as the image.

### Out of Scope
- The skill text, the place in the order of browsers and the updates on the Mac - `004-agent-browser-mode` owns them
- A looser setting than `chroot` - no `privileged`, no added capability and no open `/proc`
- Bladebro for bots - it switches the sandbox of Chromium off by itself in the shipped setting, phase 010 measured it. Where it is installed, `auto-update.sh` of its skill keeps it current
- Solving a CAPTCHA or passing a wall against bots - a bot stops there and asks a person
- A wall between two bots on one host - all bots run as one user today

### Files to Change

Paths without a leading folder are under `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `docker/seccomp.json` | Modify | Allows `chroot` |
| `docker/versions.env`, `docker/Dockerfile` | Modify | `agent-browser` at a fixed version, for both processors |
| `docker/chromium-policy.json` | Create | Closes `file://` and `chrome://`. Without it a page of a bot can show files of the host |
| `runtime/browser/start-chromium.sh` | Create | Takes `--no-sandbox` out of the start and ends with an error when the sandbox is off. `agent-browser` adds the flag in a container |
| `runtime/lib/browser.ts` | Create | Starts and ends the browser of one run in its closed network, with the forwarder to the proxy |
| `runtime/lib/definition.ts` | Modify | The field `browser: true` in `BOT.md`, off by default |
| `runtime/lib/dispatch.ts` | Modify | Hands the browser to the AI tool of the run |
| `runtime/lib/setup-steps.ts` | Modify | A row that says whether this host can run the browser |
| `docker/check-image.sh`, `.github/workflows/bots-image.yml` | Modify | The proof of the browser on both processors |
| `INSTALL-GUIDE.md`, `docker/README.md`, `sk-bots-create/` | Modify | How to switch it on, what it may reach and its limits |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Chromium of a bot runs with its own sandbox, and the start fails with a named reason when it cannot |
| REQ-002 | The browser reaches only the sites on the list of the bot. The own machine, its services and every way around the proxy are closed |
| REQ-003 | A page cannot open `file://` or `chrome://` |
| REQ-004 | `chroot` is the only call that the shipped filter gains |
| REQ-005 | A bot without `browser: true` gets no browser and no skill for it |
| REQ-006 | The browser and its helpers end with the run, also when the run is killed |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | A bot finds a target without a label in a picture and clicks it |
| REQ-008 | A login that a bot keeps survives the next run and a new container, and no other bot gets it from the runtime |
| REQ-009 | Each of the five AI tools reaches the browser, or setup refuses the pair with a named reason |
| REQ-010 | The image holds one fixed version, and a plain host can keep its version current with the updater of the mode |
| REQ-011 | The proof passes on arm64 and on a real amd64 machine |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `docker/check-image.sh` exits 0 with the browser part in it, on both processors.
- **SC-002**: The proxy log of a test run names each refused site, and a test service on the own machine saw no request.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A page tells the bot what to do | High | The list of sites is short, page text is marked as foreign with `--content-boundaries` when its test passes, and actions that need a yes today still need it |
| Risk | All bots run as one user, so a program of one bot can use the browser socket of another | High | The guide says it plainly. Bots that must not share go on separate hosts |
| Risk | `chroot` widens the call filter for all bots in the image | Med | It still needs a user space of its own to work, and the check compares the filter with the approved list |
| Risk | An AI tool starts the browser outside the sandbox of its shell | Med | The first task measures it, and the browser has a closed network of its own in any case |
| Risk | Real amd64 behaves differently from emulation | Med | The CI job and later the server of phase 008 prove it |
| Dependency | `004-agent-browser-mode` | No skill for the bot | The runtime part can be built first |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `browser: true` with an empty list of sites is refused at setup, because the browser could open nothing.
- Maximum input: One browser per run. A second run of the same bot waits, as it does today.
- Failure path: Without `chroot` or user spaces the run ends before the AI tool starts and names the missing setting.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- The build waits for a yes of the operator. The yes of 2026-12-26 covers this plan, and the yes to `chroot` holds only once this browser is built.
- Does each AI tool start `agent-browser mcp` outside the sandbox of its shell? The first task measures it, and the answer picks the way in `plan.md`.
<!-- /ANCHOR:questions -->
