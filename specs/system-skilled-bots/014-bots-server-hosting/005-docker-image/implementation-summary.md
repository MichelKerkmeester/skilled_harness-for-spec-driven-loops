---
title: "Implementation Summary: Docker image"
description: "The state of the phase docker image: complete, with its limits named."
trigger_phrases:
  - "docker image implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/005-docker-image"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "generate-context"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    packet_purpose: "Purpose: One build and one start command give the same working bots host on every Linux server, without wider rights than bots have today."
    blockers:
      - "Ubuntu proof waits for push approval"
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-docker-image"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "1ab3b2e4-47be-4944-b882-6b23b0b86634"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T16:35:33Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-docker-image |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The image builds Node and the five AI tools and the terminal screen and age and cloudflared and ps and a browser stack into one image. It holds no checkout and no state and no login. The checkout and the state and the home folder live on named volumes.

A container starts tini and then the start file. The start file checks the folders and the disk and the time zone and the npm packages. It then starts bots host serve as the bots user. A healthy container answers the health check from compose.yaml.

The check script builds the image and seeds throwaway volumes and runs a stub bot on a schedule. It answers the parked question and recreates the container and rebuilds on the old volumes and stops with a running job. The CI job runs that script on amd64 and on arm64.

The runtime binds a login proof to the tool version that was proved. The ui verb reads BOTS_UI_BINARY first and prints the built-in app version with ui --version.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Staged image with pinned tools and the terminal screen |
| `.skilled/skills/system-skilled-bots/docker/versions.env` | Every tool version and checksum in one file |
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Volumes and limits and health check and safe settings |
| `.skilled/skills/system-skilled-bots/docker/start.sh` | Folder and disk and package checks before host serve |
| `.skilled/skills/system-skilled-bots/docker/check-image.sh` | Build and start and sandbox and stub bot and recreate and rebuild and stop |
| `.skilled/skills/system-skilled-bots/docker/seccomp.json` | Default filter plus the trial calls and chroot |
| `.skilled/skills/system-skilled-bots/docker/apparmor-profile` | Docker default profile with mounts allowed |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Ten steps to the first run and logins and update and backup |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Short way with the image in section 3.12 |
| `.skilled/bin/bots.cjs` | BOTS_UI_BINARY setting and ui --version |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Login proof bound to tool versions |
| `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts` | Versions reader for the login step |
| `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts` | Readiness counts only kinds proved at the present version |
| `.github/workflows/bots-image.yml` | Image check on amd64 and arm64 with pinned action and cache clean-up |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Moby notices for the seccomp filter and the AppArmor profile |
| `scratch/sandbox-trial.md` and `scratch/persistence.md` and `scratch/apparmor-trial.txt` | Sandbox rows and persistence list and Ubuntu AppArmor rows |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Three workers built the parts in parallel. One worker ran the sandbox trial and wrote the call filter. One worker wrote the image files and the start file and the CI job and the README. One worker added the ui setting and the version bound login proof. A second model reviewed each part and each final review counted no P0 and no P1. The lead landed the parts on main at commit 359c7b07da2 and the CI jobs ran on that code.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Own AppArmor profile ships with the image | The default Docker profile refuses mounts on Ubuntu and no tool sandbox starts under it |
| Call filter adds five sandbox calls and chroot | Each added call removes a named bwrap failure in the trial record and chroot serves the Chromium sandbox probe |
| Tools live in the image and data lives on volumes | A bot update stays a pull and a tool update stays a rebuild |
| Vibe uses a metered key on Linux | No token file login stands proven on Linux and the metered refusal stays in place |
| Login proof names the proved tool version | A changed tool version turns the proof back to open until a fresh proof lands |
| Rebuild check flips the Node version | The flip proves a rebuild on old volumes without inventing a future tool release |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Image check on amd64 | ok build and ok start and ok versions and ok sandbox and ok stub bot and ok recreate and ok rebuild and ok stop in Image-on-amd64.log:2540-2550 |
| Image check on arm64 | ok build and ok start and ok versions and ok sandbox and ok stub bot and ok recreate and ok rebuild and ok stop in Image-on-arm64.log:2508-2518 |
| Whole runtime suite | Six vitest shards passed with no failed tests in Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486-1487 and Bots-runtime-vitest-suites--macos-latest--1-.log:1771-1772 |
| Runtime typecheck | The typecheck step ran in Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325-331 and the job continued |
| Sandbox trial on the Mac | Five tool rows stand in scratch/sandbox-trial.md:91-95 and a codex sandbox write was refused at scratch/sandbox-trial.md:103-105 |
| AppArmor on Ubuntu | Bwrap under the own profile exited 0 in scratch/apparmor-trial.txt:11-12 and the image logs show ok apparmor |
| Login version case | The changed version case stands at runtime/tests/executor-login.vitest.ts:442 and executor-login passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:753 |
| UI version cases on the host | cli-ui.vitest.ts:693-714 holds the matching and mismatch cases and cli-ui passed in Bots-runtime-vitest-suites--ubuntu-latest--1-.log:924 |
| Container settings | All 15 checks of `docker inspect` pass, `scratch/inspect.txt` |
| Secrets in the image | A search of the history and the files finds none, `scratch/image-secrets.txt` |
| Logins of the five tools | A scheduled run of each stand-in tool finds its login, `scratch/login-source.txt`, and Vibe starts with its key alone, `scratch/vibe-start.txt` |
| Crash and restart | The container returns after a kill, a restart of Docker and a power loss, `scratch/crash.txt` and `scratch/host-restart.txt` |
| Older app in the container | `bots ui` refuses it and names the build command, `scratch/ui-version.txt` |
| Final batch | Commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The Vibe token file was not tried.** A trial needs a real sign-in of the operator. `scratch/vibe-login.md` says so, and Vibe uses `MISTRAL_API_KEY` on Linux.
2. **The rebuild check changes Node only.** It proves a rebuild on old volumes with the marker of the home volume kept. It does not prove a newer version of an AI tool.
3. **No real login ran in the image.** The login trials used stand-in tools and dummy logins, so no model was called.
4. **Per-tool Ubuntu rows still say not tried.** scratch/sandbox-trial.md:124-128 marks each Ubuntu row not tried. Ubuntu proof stands in scratch/apparmor-trial.txt:11-12 and in the image logs.
5. **No real machine was rebooted.** The restart trial used a Docker server in a container of its own. The reboot of a real server belongs to phase 008.
<!-- /ANCHOR:limitations -->

---
