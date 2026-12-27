---
title: "Implementation Summary: Factory pictures on Linux"
description: "The state of the phase linux pictures: built on main with named limits left open."
trigger_phrases:
  - "linux pictures implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/007-linux-pictures"
    last_updated_at: "2026-12-25T10:40:08Z"
    last_updated_by: "template-author"
    recent_action: "Initialized Level 2 template"
    next_safe_action: "Replace continuity placeholders"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-linux-pictures"
      parent_session_id: null
    completion_pct: 0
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
| **Spec Folder** | 007-linux-pictures |
| **Completed** | Not yet |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A capture on Linux now runs under bubblewrap.
The preview and the browser each run in a network space with nothing but loopback in it.
A normal user cannot enter the network space of another process.
Wrappers inside the two locks forward bytes over a unix socket in a bridge folder.
Only those two locks bind the bridge folder.
The browser keeps its own sandbox on Linux.
A snap browser is refused by name.
A host without bubblewrap is refused with the bubblewrap package named.
A host without a browser outside snap is refused with an install path named.
The self-test runs before a build.
The self-test tries folder listings and outside files and sockets and ports.
A planted opening ends the capture before a build.
Leftover processes in the capture box are ended in a final sweep.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts` | The bubblewrap lock and the tool finders and the process list for Linux |
| `.skilled/skills/system-skilled-bots/runtime/factory/capture.ts` | The capture uses the lock of the host through one confined start call |
| `.skilled/skills/system-skilled-bots/runtime/factory/host-check.ts` | A Linux host without the lock tools is refused as capture-unavailable |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-capture.vitest.ts` | Break out cases and planted opening cases and equal capture cases on both systems |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-host-check.vitest.ts` | Missing bubblewrap and snap browser cases for the Linux lock |
| `.github/workflows/bots-runtime.yml` | A Linux picture job with bubblewrap and fonts and a no skipped check |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Bubblewrap and chromium and fonts in the image |
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Shared memory for Chromium in the shipped container settings |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Linux packages and the one system limit for picture comparison |
| `.skilled/skills/system-skilled-bots/runtime/factory/README.md` | The Linux lock and the container limit and the font stand-ins |
| `.skilled/skills/system-skilled-bots/docker/README.md` | A design check refuses pictures in the shipped container |
| `scratch/linux-capture.sh` | The capture suites in a fresh Linux container with no skipped case |
| `scratch/lock-trial.md` | Trial rows for container settings and a font list for the trial image |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work landed on main in commit bb196d2b96e.
A second model reviewed the work in two rounds.
Faults from the first review were repaired before the second review.
GitHub jobs on commit dd2a3cf713b ran the same bots code.
The picture job ran on an Ubuntu runner with Google Chrome and bubblewrap.
The six vitest shard jobs ran on Ubuntu and on macOS.
The image jobs built the shipped image on amd64 and on arm64.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One closed network space per run with a bridge socket | A normal user cannot enter the network space of another process |
| No unlocked fallback run | Code of a branch never runs without a lock |
| A snap browser is refused by name | The snap build cannot run inside the lock |
| Pictures compare within one system only | Fonts are drawn differently on macOS and on Linux |
| The shipped container keeps its hardened settings | The nested lock does not start there and the capture refuses with the cause named |
| Liberation fonts stand in for four named families on Linux only | The same page name maps to a Liberation family on a Linux host |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Linux picture job | Bots-design-pictures-on-Linux.log:503-504 shows 119 tests passed and :373-377 shows the job fails on a skipped case |
| Break out case on Linux | Bots-design-pictures-on-Linux.log:473 shows the hostile preview case passed |
| Planted opening case on Linux | Bots-design-pictures-on-Linux.log:476 shows the planted opening case passed |
| Equal captures case on Linux | Bots-design-pictures-on-Linux.log:477 shows the equal captures case passed |
| Missing bubblewrap case | Bots-design-pictures-on-Linux.log:407 shows the exact package case passed |
| Snap browser case | Bots-design-pictures-on-Linux.log:408 shows the snap refusal case passed |
| No process left on signals | Bots-design-pictures-on-Linux.log:488-490 shows the three signal cases passed |
| Capture file on macOS | Bots-runtime-vitest-suites--macos-latest--3-.log:1162 shows 27 capture tests passed |
| Capture file on Ubuntu | Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1082 shows 27 capture tests passed |
| Whole bots suite | The six shard logs show passed totals with no failed count in the totals lines |
| Typecheck | Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325-346 shows the typecheck step ran and the test step started after it under bash -e |
| Image build | Image-on-amd64.log:362 shows bubblewrap and chromium and fonts in the install step |
| macOS count before and after | 15 capture tests passed before and 27 after, with all 15 older cases among them, `scratch/macos-count.txt` |
| validate.sh on this folder | Not run in this closing and the box stays open for the lead |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A real Ubuntu LTS trial is not run.** scratch/lock-trial.md:14 says NOT TRIED for a real Ubuntu LTS machine and scratch/ubuntu-apparmor-trial.sh is ready for that machine.
2. **A project font picture is not proven.** scratch/lock-trial.md:70 says the shipped font case copies a host font file and proves loading inside the lock only.
3. **No hostile build script case stands in the suite.** factory-capture.vitest.ts:270 runs the hostile preview with build null.
4. **The shipped container settings do not start the nested lock.** docker/README.md:177 says a design check refuses its pictures in this container.
5. **A real home install of node is not run inside the lock.** factory-capture.vitest.ts:571-592 covers the node prefix bind with fixture files.
6. **A real Chrome install under /opt is not run inside the lock.** factory-capture.vitest.ts:611-629 covers the browser prefix bind with fixture files.
7. **The trial image row has stale test counts.** scratch/lock-trial.md:15 records 23 capture tests and the shard logs record 27 capture tests.
<!-- /ANCHOR:limitations -->

---
