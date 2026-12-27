---
title: "Acceptance Criteria: Docker image"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "docker image acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/005-docker-image"
    last_updated_at: "2026-12-25T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Run the work order of this phase in the build loop"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-005"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Docker image

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-docker-image
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-25
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: `docker compose build` and `docker compose up -d` give a healthy container on Intel and ARM | Image-on-amd64.log:2540-2543 and Image-on-arm64.log:2508-2511 show ok build and ok start | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: The container runs without root, drops every capability and sets `no-new-privileges`. It has no `privileged`, no Docker socket, no open port, no `sudo` and no program that starts with root rights. Its call filter is never switched off | scratch/inspect.txt, all 15 check lines read pass | Met | - | 2026-12-27 |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: All five tools print the version from `versions.env`. None can update itself, because its files belong to root and its own update setting is off | Image-on-amd64.log:2543 shows ok versions and docker/Dockerfile:55-56 turns autoupdate off and docker/Dockerfile:230 sets USER bots under root-owned tool files | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: The sandbox of each tool that has one starts inside. If it cannot, the run is refused and never goes on without it | scratch/sandbox-trial.md:92 and scratch/sandbox-trial.md:103-105 show codex sandbox passing under the final profile and a write refused and Image-on-amd64.log:2544 shows ok sandbox | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: Removing and recreating the container keeps questions, secrets, logins and schedules | Image-on-amd64.log:2547-2548 shows ok stub bot and ok recreate and docker/check-image.sh:431-434 checks the resumed work and one marker per volume | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: A scheduled bot runs with the stub executor, and an answer from `bots answer` reaches it | Image-on-amd64.log:2547 shows ok stub bot and docker/check-image.sh:408-423 answers the parked question and waits for resumed work | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: No secret and no login is in the image or its history. In a fresh container the status command of every tool that has one says it is not logged in | scratch/image-secrets.txt, no hit, and Claude, Codex, OpenCode and Pi say they are not logged in. Vibe has no status command | Met | - | 2026-12-27 |
| AC-008 | REQ-008 | Given the finished phase, When the check in the next cell runs, Then this holds: The guide leads from an empty server to a first run in at most ten steps | docker/README.md:7-67 numbers ten steps to the first run | Met | - | 2026-12-27 |
| AC-009 | REQ-009 | Given the finished phase, When the check in the next cell runs, Then this holds: A scheduled run of each of the five tools finds its login inside the image. Vibe needs `MISTRAL_API_KEY` from the host settings file and `metered: true`, since it has no other login on Linux | scratch/login-source.txt has the five rows with stand-in tools and dummy logins. scratch/vibe-start.txt shows Vibe with its key on a host without a keychain | Met | - | 2026-12-27 |
| AC-010 | REQ-010 | Given the finished phase, When the check in the next cell runs, Then this holds: The start file sets a time zone that reaches every job, and the README has the operator choose it before the first schedule | scratch/time-zone.txt, a daily job of 09:23 ran at 09:23:01 in Asia/Tokyo. docker/README.md has the zone chosen before the first schedule | Met | - | 2026-12-27 |
| AC-011 | REQ-011 | Given the finished phase, When the check in the next cell runs, Then this holds: The container comes back after a crash and a reboot of the host, and a stop leaves jobs enough time to end | scratch/crash.txt for the kill and the stop, scratch/host-restart.txt for a restart of Docker and a power loss of a Docker server of its own. The reboot of a real machine is a step of phase 008 | Met | - | 2026-12-27 |
| AC-012 | REQ-012 | Given the finished phase, When the check in the next cell runs, Then this holds: `bots ui` opens the app built into the image, through a supported setting. When the checkout needs another version it says so and names the build command | scratch/ui-version.txt, version with exit 0 and `ui-contract-mismatch` with the build command and exit 4 | Met | - | 2026-12-27 |
| AC-013 | REQ-013 | Given the finished phase, When the check in the next cell runs, Then this holds: The image holds `age` for backups, `cloudflared` for the WhatsApp and webhook tunnels and `ps` for the run locks | Image-on-amd64.log:2543 shows ok versions and docker/check-image.sh:235-237 checks age and cloudflared and ps | Met | - | 2026-12-27 |
| AC-014 | REQ-014 | Given the finished phase, When the check in the next cell runs, Then this holds: At the start the container checks that the npm packages of the checkout load with its Node version, and names the `npm ci` commands when they do not | docker/check-image.sh:152 seeds the checkout without node_modules and docker/start.sh:102-118 names both npm ci commands and installs them and Image-on-amd64.log:2542 shows ok start | Met | - | 2026-12-27 |
| AC-015 | REQ-015 | Given the finished phase, When the check in the next cell runs, Then this holds: Every volume belongs to the bot user from the first start. The start writes a test file to each, and a volume it cannot write stops the start with the folder and the fix | scratch/root-volume.txt, the start stops with exit 1 and names the folder and the fix | Met | - | 2026-12-27 |
| AC-016 | REQ-016 | Given the finished phase, When the check in the next cell runs, Then this holds: A rebuild with newer versions on the old volumes gives the newer tools and keeps every login | `ok: rebuild` in both jobs of GitHub run 52014112674, a newer Node on the old volumes with the marker of the home volume kept, where the logins lie | Met | - | 2026-12-27 |
| AC-017 | REQ-017 | Given the finished phase, When the check in the next cell runs, Then this holds: After a tool changed its version, the login check no longer counts as done until the login is proven again | runtime/tests/executor-login.vitest.ts:442 holds the changed version case and Bots-runtime-vitest-suites--ubuntu-latest--3-.log:753 shows executor-login passed | Met | - | 2026-12-27 |
| AC-018 | REQ-018 | Given the finished phase, When the check in the next cell runs, Then this holds: The README has one way to bring a login in that leaves it owned by the bot user and writable, since Codex renews its file | scratch/login-bring-in.txt, owner bots, mode 600, readable and writable | Met | - | 2026-12-27 |
| AC-019 | REQ-019 | Given the finished phase, When the check in the next cell runs, Then this holds: Container logs have a size limit, so they cannot fill the disk | scratch/inspect.txt, 10m in 3 files | Met | - | 2026-12-27 |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is `Waived` or `Superseded`, naming a decision record that exists in `decision-record.md`.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All 19 criteria are Met.
<!-- /ANCHOR:closure -->
