---
title: "Tasks: Phase 22: bots-tool-updates"
description: "The ordered tasks and checks of the daily tool update in the bots container, each with the command or record that proves it."
trigger_phrases:
  - "bots tool updates tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 22: bots-tool-updates

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`K` is `.skilled/skills/system-skilled-bots`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read how a schedule finds its tool (`spec.md`). Verify: the Measured Behavior block names the search path and the pin.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Give the updater tool names and the two days (`K/docker/update-agent-tools.cjs`). Verify: `npx vitest run tests/agent-tools-update.vitest.ts` in `K/backend` prints 0 failed. [VERIFIED_AT:a24b05d234a]
- [x] T003 Add the service, its volume and the read only mount (`K/docker/compose.yaml`). Verify: the cases of "docker compose tools service" pass. [VERIFIED_AT:a24b05d234a]
- [x] T004 Install the starter for the three tools (`K/docker/start-tool.sh`, `K/docker/Dockerfile`). Verify: `K/docker/check-image.sh` prints `ok: newer tools`. [VERIFIED_AT:08b555de761]
- [x] T005 Update the guides, the changelog and the version of the bots skill. Verify: `rg -l 'bots-tools|tools service|`tools`' K` lists the Docker guide and the new changelog. [VERIFIED_AT:a24b05d234a]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole image check. Verify: `K/docker/check-image.sh` exits 0. [VERIFIED_AT:08b555de761]
- [x] T007 Try real downloads in throwaway containers (`scratch/trial.txt`). Verify: the file shows the newest versions in `bots`, a refused write and the Codex sandbox. [VERIFIED_AT:08b555de761]
- [x] T008 Have a second model review the change (`scratch/review.md`). Verify: the last line names 0 open P0 and 0 open P1. [VERIFIED_AT:a24b05d234a]
- [x] T009 Run the whole Mac suite and the whole Linux suite on the final commit. Verify: both print 0 failed. [VERIFIED_AT:a24b05d234a]
- [ ] T010 Bring it to the server (`scratch/server.txt`). Verify: the three tools in `bots` print their newest release and a scheduled bot still completes.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `scratch/server.txt` shows the server
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: `spec.md` section 4]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: `plan.md` section 3]
- [x] CHK-003 [P1] Dependencies identified and available [EVIDENCE: `plan.md` section 6]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npx tsc --noEmit`, `node --check`, `sh -n` and `shellcheck` accept the changed files [EVIDENCE: `npx tsc --noEmit`, `node --check`, `sh -n` and `shellcheck` exit 0 on 08b555de761]
- [x] CHK-011 [P1] Both compose forms pass `docker compose config -q` [EVIDENCE: the cases of "docker compose tools service" in the whole suites]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] A real update in throwaway containers is recorded [EVIDENCE: `scratch/trial.txt`]
- [x] CHK-022 [P1] An empty volume leaves each tool of the image in use [EVIDENCE: `ok: newer tools` in `scratch/image-check.txt`]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `bots` cannot write the volume of the tools [EVIDENCE: the refused write in `scratch/trial.txt`]
- [x] CHK-031 [P0] The service holds no login and no bot data [EVIDENCE: one volume and no other mount, the cases of "docker compose tools service"]
- [x] CHK-032 [P1] The service has no added capability and no open port [EVIDENCE: the same cases]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files and limits [EVIDENCE: read side by side on 2026-12-29]
- [x] CHK-041 [P1] No guide still says that `bots` keeps its versions until a build [EVIDENCE: `docker/README.md`, the part on daily tool updates]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] The trial containers, volumes and images are removed
- [ ] CHK-051 [P1] scratch/ holds only the records the criteria name
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 2/7 |
| P1 Items | 8 | 1/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Open
<!-- /ANCHOR:summary -->

---



