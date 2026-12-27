---
title: "Implementation Summary: Container disk warning"
description: "The state of the phase container disk warning: built and checked apart from the folder validation."
trigger_phrases:
  - "container disk warning implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/001-container-disk-warning"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    packet_purpose: "Purpose: The host check says no before data is lost, and says which volume to mount."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/014-bots-server-hosting/001-container-disk-warning/spec.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-container-disk-warning"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "c192fc19-c63d-4519-8d23-630c82b0c7ed"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T08:17:19Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-container-disk-warning |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The host check now refuses a state root on `overlay`. It refuses a state root on `fuse.fuse-overlayfs`. It refuses a state root on `fakeowner` at `/data`. It refuses a state root on the disk mounted at `/` in a container for any disk type. The failed row names a mounted volume as the fix in a container. A named volume in a container still passes. A server disk at `/` outside a container still passes. The row still only warns. It offers no command. It stops no run and no install. The readiness check uses the same probe and the same row. A btrfs root disk in a container now fails there too.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | The three disk types join `NON_LOCAL_FILESYSTEMS` at line 757. The container root rule stands at line 963. The mounted volume fix stands at line 952. |
| `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts` | The real container probe stands at line 694. |
| `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts` | The same real container probe stands at line 176. |
| `.skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts` | Cases for `overlay` and `fuse.fuse-overlayfs` and `fakeowner` and btrfs at `/` in a container and the mounted volume fix and a named volume and a server disk stand at lines 184 to 237. |
| `.skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts` | A case for a container root disk stands at line 494. |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | The state root row stands at line 537. Step 6 stands at line 564. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built tasks T001 to T007. A second model reviewed the build. The second review counted no P0 faults and no P1 faults in the order. A repair run fixed the `fakeowner` comment reason and the guide `overlayroot` sentence before that review. The lead landed the work as commit `d30b210516b`. That landing added the same probe to the readiness path. That landing made `isContainer` required in `HostProbes`. That landing added the readiness case at `readiness.vitest.ts:494`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Planned as its own phase | It can be built and tested and undone without the others |
| Refuse by type and by place at `/` in a container | Type alone misses a container root disk that shows as btrfs or zfs |
| Read the container mark from `/.dockerenv` or `/run/.containerenv` | Those marks name a Docker container or a Podman container |
| Make `isContainer` required in `HostProbes` | A caller cannot omit the probe and skip the container root rule in silence |
| Refuse `fakeowner` like `virtiofs` | A shared Mac folder is not a disk only this host writes |
| Warn only and offer no command on the row | Decision D1 in `goal.md` froze that behaviour |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Overlay and fakeowner count in `host-check.vitest.ts` | The count command in T001 printed 11 |
| Host check cases | Cases at `host-check.vitest.ts:184` and `:191` and `:198` and `:209` and `:216` and `:223` and `:233` cover each refusal and each pass case |
| Host check file on GitHub | Passed with 20 tests in `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1114` and in `Bots-runtime-vitest-suites--macos-latest--1-.log:1377` with no skipped count on that file |
| Whole bots suite on GitHub | Six shard summaries show passed files and tests and no failed line at `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486` and `Bots-runtime-vitest-suites--ubuntu-latest--2-.log:1269` and `Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1506` and `Bots-runtime-vitest-suites--macos-latest--1-.log:1771` and `Bots-runtime-vitest-suites--macos-latest--2-.log:1569` and `Bots-runtime-vitest-suites--macos-latest--3-.log:1825` |
| Typecheck | `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:330` runs typecheck and `:333` starts the next group under bash -e |
| Live container without a volume | `scratch/t006-no-volume.txt:22` prints `host:state-root failed` on overlay at `/` with the mounted volume fix |
| Live container with a named volume | `scratch/t007-named-volume.txt:22` prints `host:state-root done` with ext4 at the state root |
| Readiness container case | `readiness.vitest.ts:494` expects one host gap for btrfs at `/` in a container and `readiness.ts:176` holds the real probe |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A markerless container can pass the root rule.** A container with neither `/.dockerenv` nor `/run/.containerenv` and a btrfs root disk reads done. The overlay type still catches a plain container root disk there. The Risks section in `spec.md` accepts that gap.
2. **No live Podman run stands in `scratch/`.** The Docker mark has live proof in T006 and T007. The Podman mark rests on the probe code at `first-run-setup.ts:694` and at `readiness.ts:176`.
3. **Line numbers move.** Proof lines are lines in this copy and lines in the named GitHub logs.
<!-- /ANCHOR:limitations -->

---
