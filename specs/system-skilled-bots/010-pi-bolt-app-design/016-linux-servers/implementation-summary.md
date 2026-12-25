---
title: "Implementation Summary"
description: "The bots app and runtime pass their whole suites on Linux, and a static Linux app is ready to be released."
trigger_phrases:
  - "linux servers implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/016-linux-servers"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 016, both suites pass on Linux"
    next_safe_action: "Push after a yes, then read the Linux jobs"
    packet_purpose: "Purpose: The operator runs bots on a Linux server with the same certainty as on a Mac."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/host-support.ts"
      - ".skilled/skills/system-skilled-bots/scripts/bots-ui-release.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
      parent_session_id: null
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
| **Spec Folder** | 016-linux-servers |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A Linux server now has the same proof behind it as a Mac:

- Both suites pass on Linux as a plain user, and CI runs them there on every change.
- Two messages queued for one chat in the same millisecond keep their order. Before, the second could be sent first.
- `bots ui --download` knows a build for Intel, AMD and ARM on Linux. Each is one static file, so the server needs no Rust and no matching C library.

The order stands in `lib/channel-queue.ts`, the targets in `scripts/bots-ui-release.cjs` and the build in `.github/workflows/bots-ui-release.yml`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The main session wrote it without a worker, since the weekly limit of Vibe had run out. A Debian container ran the branch, and each group of failures was traced before anything changed. Most came from tests that assumed a Mac: its property list tool, its temp folder, its desktop notice and its job folder.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The place inside a millisecond is stored on the entry | A place kept in memory would be gone after a restart, and an entry queued alone keeps its old form |
| The test temp folder on Linux is `/var/tmp` | A Skilled tree in `/tmp` is refused on purpose, since a bot may write there |
| Command tests write their job where the CLI of that system looks | They now test the systemd route instead of skipping it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Linux, runtime suite | 6,088 passed, 0 failed, 44 skipped, against 399 failed before |
| Linux, app suite | 1,961 passed, 0 failed, 2 ignored |
| macOS, runtime suite | 6,121 passed, 0 failed, 11 skipped, against 6,119 passed before |
| macOS, app suite | 1,961 passed, 0 failed, 2 ignored, the same as before |
| Typecheck, `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check` | All exit 0, typecheck and clippy also on Linux |
| Linux, runtime suite with a clock that moves every 20 milliseconds | 6,088 passed, 0 failed. With the old code the same clock fails 3 tests in 3 of 3 runs |
| Static app | The ARM file prints `bots-ui 0.1.0 contract 2` in Alpine, and the Intel file does so in Debian |
| Scenario BOT-182 on Linux | The build installs after a typed yes. A changed file, a failed attestation and a missing `gh` are each refused with exit 4 |
| Acceptance criteria | 6 of 6 `Met`. None is waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The prebuilt Linux app is not released.** The workflow is ready, and a release waits for a yes. Until then a server builds the app with cargo.
2. **The Intel file ran under emulation here.** This Mac has an ARM processor. The workflow builds and starts it on a real Intel runner for the first time.
3. **Two parts stay on macOS.** The picture capture of the factory and the `seatbelt` setting need the macOS sandbox, and both refuse on Linux with that reason.
4. **No run with a real model was made on Linux.** The suites use a stand-in.
5. **One Linux job in CI is not green yet.** Run 51762433237 passed the app, the systemd check and two of the three runtime parts on Linux. The third failed one test, repaired in commit `eb9029dd0ee`.
<!-- /ANCHOR:limitations -->
