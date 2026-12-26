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
| AC-001 | REQ-001 | Given the finished phase, When the check in the next cell runs, Then this holds: `docker compose build` and `docker compose up -d` give a healthy container on Intel and ARM | The CI job on both processors | Unmet | - | - |
| AC-002 | REQ-002 | Given the finished phase, When the check in the next cell runs, Then this holds: The container runs without root, drops every capability and sets `no-new-privileges`. It has no `privileged`, no Docker socket, no open port, no `sudo` and no program that starts with root rights. Its call filter is never switched off | `docker inspect` of the running container | Unmet | - | - |
| AC-003 | REQ-003 | Given the finished phase, When the check in the next cell runs, Then this holds: All five tools print the version from `versions.env`. None can update itself, because its files belong to root and its own update setting is off | The version step of the CI job | Unmet | - | - |
| AC-004 | REQ-004 | Given the finished phase, When the check in the next cell runs, Then this holds: The sandbox of each tool that has one starts inside. If it cannot, the run is refused and never goes on without it | `scratch/sandbox-trial.md` and one refused run | Unmet | - | - |
| AC-005 | REQ-005 | Given the finished phase, When the check in the next cell runs, Then this holds: Removing and recreating the container keeps questions, secrets, logins and schedules | The recreate step of the CI job | Unmet | - | - |
| AC-006 | REQ-006 | Given the finished phase, When the check in the next cell runs, Then this holds: A scheduled bot runs with the stub executor, and an answer from `bots answer` reaches it | The stub bot step of the CI job | Unmet | - | - |
| AC-007 | REQ-007 | Given the finished phase, When the check in the next cell runs, Then this holds: No secret and no login is in the image or its history. In a fresh container the status command of every tool that has one says it is not logged in | A search of `docker history` and all layers | Unmet | - | - |
| AC-008 | REQ-008 | Given the finished phase, When the check in the next cell runs, Then this holds: The guide leads from an empty server to a first run in at most ten steps | The steps counted in the README | Unmet | - | - |
| AC-009 | REQ-009 | Given the finished phase, When the check in the next cell runs, Then this holds: A scheduled run of each of the five tools finds its login inside the image. Vibe needs `MISTRAL_API_KEY` from the host settings file and `metered: true`, since it has no other login on Linux | The login table in `scratch/`, five rows | Unmet | - | - |
| AC-010 | REQ-010 | Given the finished phase, When the check in the next cell runs, Then this holds: The start file sets a time zone that reaches every job, and the README has the operator choose it before the first schedule | The time zone run in `scratch/` | Unmet | - | - |
| AC-011 | REQ-011 | Given the finished phase, When the check in the next cell runs, Then this holds: The container comes back after a crash and a reboot of the host, and a stop leaves jobs enough time to end | A kill, a stop and a restart of Docker | Unmet | - | - |
| AC-012 | REQ-012 | Given the finished phase, When the check in the next cell runs, Then this holds: `bots ui` opens the app built into the image, through a supported setting. When the checkout needs another version it says so and names the build command | `bots ui --version` in the container, with a matching and an older app | Unmet | - | - |
| AC-013 | REQ-013 | Given the finished phase, When the check in the next cell runs, Then this holds: The image holds `age` for backups, `cloudflared` for the WhatsApp and webhook tunnels and `ps` for the run locks | The version step of the CI job | Unmet | - | - |
| AC-014 | REQ-014 | Given the finished phase, When the check in the next cell runs, Then this holds: At the start the container checks that the npm packages of the checkout load with its Node version, and names the `npm ci` commands when they do not | The start with a removed package | Unmet | - | - |
| AC-015 | REQ-015 | Given the finished phase, When the check in the next cell runs, Then this holds: Every volume belongs to the bot user from the first start. The start writes a test file to each, and a volume it cannot write stops the start with the folder and the fix | The start with a volume owned by root | Unmet | - | - |
| AC-016 | REQ-016 | Given the finished phase, When the check in the next cell runs, Then this holds: A rebuild with newer versions on the old volumes gives the newer tools and keeps every login | The rebuild step of the CI job | Unmet | - | - |
| AC-017 | REQ-017 | Given the finished phase, When the check in the next cell runs, Then this holds: After a tool changed its version, the login check no longer counts as done until the login is proven again | The version case of the login step in vitest | Unmet | - | - |
| AC-018 | REQ-018 | Given the finished phase, When the check in the next cell runs, Then this holds: The README has one way to bring a login in that leaves it owned by the bot user and writable, since Codex renews its file | A login brought in, then read and written by the bot user | Unmet | - | - |
| AC-019 | REQ-019 | Given the finished phase, When the check in the next cell runs, Then this holds: Container logs have a size limit, so they cannot fill the disk | The log settings in `docker inspect` | Unmet | - | - |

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

**Closeable:** No

The build has not started.
<!-- /ANCHOR:closure -->
