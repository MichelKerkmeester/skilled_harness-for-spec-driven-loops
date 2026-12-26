---
title: "Feature Specification: Docker image"
description: "Setting up a server takes many manual steps. This phase adds a Dockerfile and one start file that anyone builds themselves, with all five AI tools at fixed versions and safe settings."
trigger_phrases:
  - "docker image"
  - "docker image spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Docker image

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 9 |
| **Predecessor** | 004-jobs-without-systemd |
| **Successor** | 006-upgrade-and-rollback-test |
| **Handoff Criteria** | The image builds on Intel and ARM, a bot runs in it on schedule and its data outlives the container |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Bots server hosting specification.

**Scope Boundary**: An image that people build from this repository. Nothing is published.

**Dependencies**:
- Phase 001, the disk check
- Phase 004, jobs without systemd
- Phase 003 before the guide tells people to move to it

**Deliverables**:
- A Dockerfile, a compose file and one file with all versions
- A guide part from an empty server to a running bot
- A CI job that builds and tries it
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A Linux server needs Node, git, the AI tools, two dependency installs, linger, a login per tool and the terminal app before the first bot runs. Each step can go wrong in its own way, and the versions differ per server, so an update of one tool can break bots on one host only.

### Purpose
One build and one start command give the same working bots host on every Linux server, without wider rights than bots have today.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ versions on this Mac today, each installed its own way
claude 2.1.358, codex 0.180.0, opencode 2.6.7, pi 1.11.0, vibe 3.2.8

$ the lock that Codex and our own screenshots need, in a container
plain Docker:              bwrap: No permissions to create a new namespace
HolyCode's call filter:    bwrap: Failed to make / slave: Operation not permitted
no call filter, open proc: ok, and the browser with its own sandbox prints the page
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Build one image with Claude Code, Codex, OpenCode, Pi and Mistral Vibe, each at a fixed version from one file.
- Build the terminal app into it, so nobody needs Rust.
- Start `bots host serve` as a normal user under a tiny first process, with a health check.
- Keep bot data, logins and the checkout on named volumes, and every tool of the image outside them. The npm packages of the checkout do run from its volume, so the start checks them.
- Find the smallest container settings in which the sandbox of each tool starts, and ship those.
- Build and try the image in CI on Intel and ARM when its files change.
- Give every scheduled run its login and its time zone, and bring the container back after a crash or a reboot.

### Out of Scope
- Publishing the image - the operator chose that people build it themselves
- A choice of tools - the operator chose all five, always
- A web page, an SSH server or a browser desktop in the image - HolyClaude has them. Ours needs none, because `docker compose exec` and the chats are the way in
- `signal-cli` - it needs Java. The guide says how to run it beside the image
- Kubernetes - nobody asked, and one always-on host is what our research advises

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Create | The image, in stages |
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Create | Volumes, limits, health check and safe settings |
| `.skilled/skills/system-skilled-bots/docker/versions.env` | Create | Every version and checksum in one place |
| `.skilled/skills/system-skilled-bots/docker/seccomp.json` | Create | The call filter that the sandboxes need, if the trial shows one is needed |
| `.skilled/skills/system-skilled-bots/docker/apparmor-profile` | Create | The AppArmor profile `skilled-bots`: Docker's own with mounts allowed, because the sandboxes need them on Ubuntu |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Create | Build, start, log in, update and remove |
| `.github/workflows/bots-image.yml` | Create | Build and try it on both processors |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | The image as the short way in section 3.12 |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Modify | HolyCode's MIT notice, when its filter is the base of ours |
| `.skilled/skills/system-skilled-bots/docker/start.sh` | Create | Check the checkout, its packages and the disk, then start the process |
| `.skilled/bin/bots.cjs` | Modify | A supported setting for where the terminal app lies |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Modify | Bind the login proof to the version of each tool |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile.dockerignore` | Create | Keep secrets, state and git history out of the build |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `docker compose build` and `docker compose up -d` give a healthy container on Intel and ARM |
| REQ-002 | The container runs without root, drops every capability and sets `no-new-privileges`. It has no `privileged`, no Docker socket, no open port, no `sudo` and no program that starts with root rights. Its call filter is never switched off |
| REQ-003 | All five tools print the version from `versions.env`. None can update itself, because its files belong to root and its own update setting is off |
| REQ-004 | The sandbox of each tool that has one starts inside. If it cannot, the run is refused and never goes on without it |
| REQ-005 | Removing and recreating the container keeps questions, secrets, logins and schedules |
| REQ-006 | A scheduled bot runs with the stub executor, and an answer from `bots answer` reaches it |
| REQ-009 | A scheduled run of each of the five tools finds its login inside the image. Vibe needs `MISTRAL_API_KEY` from the host settings file and `metered: true`, since it has no other login on Linux |
| REQ-010 | The start file sets a time zone that reaches every job, and the README has the operator choose it before the first schedule |
| REQ-011 | The container comes back after a crash and a reboot of the host, and a stop leaves jobs enough time to end |
| REQ-012 | `bots ui` opens the app built into the image, through a supported setting. When the checkout needs another version it says so and names the build command |
| REQ-013 | The image holds `age` for backups, `cloudflared` for the WhatsApp and webhook tunnels and `ps` for the run locks |
| REQ-015 | Every volume belongs to the bot user from the first start. The start writes a test file to each, and a volume it cannot write stops the start with the folder and the fix |
| REQ-016 | A rebuild with newer versions on the old volumes gives the newer tools and keeps every login |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | No secret and no login is in the image or its history. In a fresh container the status command of every tool that has one says it is not logged in |
| REQ-008 | The guide leads from an empty server to a first run in at most ten steps |
| REQ-014 | At the start the container checks that the npm packages of the checkout load with its Node version, and names the `npm ci` commands when they do not |
| REQ-017 | After a tool changed its version, the login check no longer counts as done until the login is proven again |
| REQ-018 | The README has one way to bring a login in that leaves it owned by the bot user and writable, since Codex renews its file |
| REQ-019 | Container logs have a size limit, so they cannot fill the disk |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A person who follows only the README on a fresh Linux machine has a scheduled bot running.
- **SC-002**: `docker history` and a search for planted secrets show nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The sandbox of Codex needs more rights than plain Docker gives | High | The first task is a trial. The wider filter is written per call with its reason, and `privileged` is never the answer |
| Risk | An open `/proc` is needed and shows more of the host | Med | The trial also looks for a way without it. If there is none, the README says what it opens |
| Risk | Vibe bills an API budget on Linux | Med | The existing refusal `vibe-metered-key` stays, and the README says it |
| Risk | Fixed versions grow old and miss security fixes | Med | Once a month someone updates `versions.env` by hand, and CI tries the result. Dependabot cannot read this file |
| Dependency | The installers of five tools | One is gone or changes | Checksums make it a clear build error |
| Risk | The sandbox works on the Mac and not on the server, because AppArmor on Ubuntu can block it | High | The trial runs on Ubuntu LTS too, and its result counts |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: Without a checkout the container stays up, unhealthy, and prints the next step.
- Maximum input: On a full disk the process cannot write its state, so the health check fails and names the disk.
- Failure path: With a folder of the Mac as state root the start stops with the row of phase 001, which names a volume.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which container settings let every sandbox start? The trial in T001 answers it. The first try worked only with the call filter off, which REQ-002 rules out, so a narrow filter must be found. A tool without a safe answer is refused in the image. For AppArmor the operator decided on 2026-12-26: the image ships a profile of its own that allows mounts and keeps the other denials of Docker's profile (`scratch/apparmor-trial.txt`, Q006 in `../decision-record.md`). The full profile still has to pass on Ubuntu, which needs an approved push.
- Can Vibe on Linux sign in with a plan and a token file instead of a metered key? UNKNOWN. T003 tries it, and our own rule against the token file would need the operator's yes to change.
<!-- /ANCHOR:questions -->
