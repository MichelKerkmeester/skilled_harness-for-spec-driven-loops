---
title: "Implementation Summary: Browser for bots"
description: "The browser for bots is built and proven in part. Two criteria stay open."
trigger_phrases:
  - "browser for bots implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/012-browser-for-bots"
    last_updated_at: "2026-12-27T05:54:44Z"
    last_updated_by: "generate-context"
    recent_action: "Committed the closed client and made the Codex run"
    next_safe_action: "Execute one real Claude Code run with the browser"
    packet_purpose: "Purpose: A bot uses a browser as an agent uses Aside, by command and by finding and clicking targets by eye, while it reaches only the sites its owner allowed."
    blockers:
      - "A working Claude Code login for one real run"
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/browser.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/browser-run.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-012"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T05:54:44Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 95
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
| **Spec Folder** | 012-browser-for-bots |
| **Completed** | Not completed, planned on 2026-12-26 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot with `browser: true` gets a closed headless browser in its run.
The browser starts before the AI tool for the run.
It ends with the run.
Each page request goes through a forwarder to the egress proxy.
The proxy holds the site list of the bot.
No second site list exists for the browser.
The first exact listed site opens by default.
Page text comes back with boundary marks.
The bot gets the browser skill by reference.
The bot reads that skill by path.
A login kept in the profile folder survives the next run.
It also survives a new container on the same volumes.
A bot without the field gets no browser.
It also gets no browser skill.
Its tool arguments and its tool environment stay unchanged.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts` | Closed space with supervisor and forwarders and folds and the profile lock |
| `.skilled/skills/system-skilled-bots/runtime/browser/forward.mjs` | Outer and inner forwarders over unix sockets |
| `.skilled/skills/system-skilled-bots/runtime/lib/browser-run.ts` | Narrow browser token and hand-over files and tool splicing and pair refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Browser field and skill reference and site refusal |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Host browser row from probe facts |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Browser host check and start and stop in a run |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Hand-over in dispatch with refusals before a child starts |
| `.skilled/skills/system-skilled-bots/runtime/browser/start-chromium.sh` | Sandbox probe and switch drops and network check and policy compare |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Fixed agent-browser tarballs with checksums for both processors |
| `.skilled/skills/system-skilled-bots/docker/versions.env` | Fixed version and one checksum per tarball |
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | New build arguments for the image build |
| `.skilled/skills/system-skilled-bots/docker/seccomp.json` | chroot in the shipped call filter |
| `.skilled/skills/system-skilled-bots/docker/seccomp-allowlist.txt` | Approved content of the whole filter |
| `.skilled/skills/system-skilled-bots/docker/chromium-policy.json` | URL blocklist for file and chrome and view-source schemes |
| `.skilled/skills/system-skilled-bots/docker/check-image.sh` | Browser proof and seccomp compare and the no-chroot refusal |
| `.github/workflows/bots-image.yml` | Image jobs on both processors |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Switch on and site list and shared user limit and switch off |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Same browser facts for the image host |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Commented browser line with the site need |
| `.skilled/skills/system-skilled-bots/runtime/tests/browser.vitest.ts` | Unit and live cases for the closed browser |
| `.skilled/skills/system-skilled-bots/runtime/tests/browser-run.vitest.ts` | Cases for token and hand-over and runner wiring |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Measurements came first in throwaway containers.
The image part and the browser part and the field part were built in separate orders.
Each part then had review rounds by a second model.
The browser part took three rounds.
The field part took two rounds.
The image lead took two rounds.
Repairs landed for each fault from those rounds.
The wiring then joined the runner and dispatch to the browser in main.
The GitHub image jobs ran on commit dd2a3cf713b on both processors.
The Linux suite ran on commit 359c7b07da2 with 206 files passed and 6501 tests passed and 34 skipped.
A last trial found a profile lock fault after a hard kill.
The repair takes a profile lock with flock.
It clears the Chromium marks only after that lock is held.
The fresh trials after the repair pass the attacks and the login and the new container run.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One closed network space per run | One wall blocks the own machine and the control port and each road around the proxy |
| The browser token holds only the bot site list | The shared run list adds model hosts and GitHub hosts that the browser must not reach |
| Chromium keeps its sandbox or the start ends | A page must not reach host services from a browser with no sandbox |
| chroot only joins the shipped filter | Chromium needs that call in its user space and no wider right ships with it |
| Policy content is compared at each start | A replaced policy file must not reopen local files |
| Dormant tunnel names pass only while inert | A fresh network space lists dormant tunnels and a usable tunnel must fail the start |
| Pid space stays with a proc mask and a witness proof | A fresh proc mount fails in the shipped container and the bound proc must not open the runtime process |
| State and checkout folds are required | A missing fold would leave bot profiles and checkout files readable in the space |
| Profile lock with flock comes before mark removal | Chromium marks name the old computer and a new container counts as another computer |
| Unsupported tool pairs refuse by name | A tool that cannot call browser tools must not get a dead hand-over |
| Version stays fixed in the image file | Image builds move at rebuild time and a plain host moves with the updater of the mode |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Attacks in the shipped setting | Each attack row ends refused and the test service saw zero hits and the proxy logged the refusal in `scratch/attacks.txt` |
| Sandbox | Filters stand on each page process and no Chromium process carries the off switch in `scratch/browser-controls.txt` |
| Sandbox refusal | The no-chroot start names the sandbox probe failure in `scratch/image-refuse1.txt` |
| File schemes | File and chrome and view-source openings end refused in `scratch/attacks.txt` |
| Drawn buttons | Four buttons at random places are pressed by picture clicks in `scratch/browser-controls.txt` |
| Login over a new container | The signed-in cookie survives in `scratch/login.txt` after the profile lock repair |
| Ended and killed runs | Zero programs stay in `scratch/browser-controls.txt` at the end and after a hard kill |
| Profile marks after a hard kill | The fault stands in `scratch/profile-lock.txt` and the repair passes in `scratch/login.txt` |
| Call filter diff | Only the chroot name and its comment differ from the old filter |
| Image on both processors | ok: browser and ok: stop stand in `Image-on-amd64.log` and in `Image-on-arm64.log` |
| Suite on macOS and Linux | The macOS shards passed and `linux.log` ends with 206 files passed and 6501 tests passed |
| Reviews | The last round of each part counted no P0 and no P1 in `scratch/review.md` |
| Way in for the five tools | Hand-over forms stand named in `scratch/way-in.txt` and list starts are measured in `scratch/way-in-shipped.txt` |
| Version on a plain host | `agent-browser --version` prints 0.45.1 on the Mac, the version its updater names |
| Browser client of an AI tool | It runs without a network and ends with its helpers. The attacks and the real runs stand in `scratch/live-runs.txt`, the review in `scratch/review-client-space.txt` |
| Setup row | Setup and the readiness check start a real browser probe |
| Guide facts | Site list and shared user limit and switch off stand in the install guide and in the docker readme |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **All bots share one user.** A program of one bot can reach the browser socket of another bot. Separate hosts or separate containers keep them apart.
2. **One live run is open.** A Codex bot with a real model opened the listed page. OpenCode, Pi and Vibe are refused by name. A Claude Code bot passed against a stand-in model only, because the keychain of the operator held no usable login on 2026-12-27.
3. **The fresh proc form on a plain host is unproven.** The probe falls back to the bound proc form with the mask and witness proofs.
4. **Without flock the profile marks stay.** The shipped image trials pass with the lock. A host with no flock program keeps old marks and Chromium then refuses that profile.
5. **A down tunnel with one IPv4 address passes.** Such a device carries nothing until a rights holder adds a route. A route in that space fails the start.
6. **One agent layout binds one file only.** A plain host layout with no agent-browser folder can lose sibling files under a fold.
7. **A client that is killed hard can stay.** When an AI tool kills only the outer program of the client and keeps its input open, the client lives until that input closes. It still has no network.
<!-- /ANCHOR:limitations -->
