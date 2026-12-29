---
title: "Tasks: Phase 25: pi-bolt-for-bots"
description: "The ordered tasks and checks for Pi-Bolt in the bots image, each with the command or record that proves it."
trigger_phrases:
  - "pi bolt for bots tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 25: pi-bolt-for-bots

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

- [x] T001 Try the release of Pi-Bolt under the name `pi` in a container (`spec.md`). Verify: the Measured Behavior block holds the output.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Install Pi-Bolt in the image behind the starter and remove plain Pi (`K/docker/versions.env`, `K/docker/Dockerfile`, `K/docker/compose.yaml`). Verify: `rg -n 'earendil-works/pi' K/docker` finds nothing.
- [ ] T003 Give the updater the row `pi` and the link in `agents` (`K/docker/update-agent-tools.cjs`). Verify: `npx vitest run tests/agent-tools-update.vitest.ts` in `K/backend` prints 0 failed.
- [ ] T004 Check in the image that `pi` is Pi-Bolt (`K/docker/check-image.sh`). Verify: `shellcheck` exits 0.
- [ ] T005 Update the guides, the changelog and the version of the bots skill. Verify: `rg -n 'Pi and Vibe (keep|print)' K` finds nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Have a second model review the change (`scratch/review.md`). Verify: the last line names 0 open P0 and 0 open P1.
- [ ] T007 Run the whole image check. Verify: `K/docker/check-image.sh` exits 0.
- [ ] T008 Run the whole bots suite on Linux and on macOS on the final commit. Verify: each prints 0 failed.
- [ ] T009 Bring it to the server (`scratch/server.txt`). Verify: `pi --version` names Pi-Bolt in both containers and one `cli-pi` bot completes.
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

- [ ] CHK-010 [P0] `npx tsc --noEmit`, `node --check`, `sh -n` and `shellcheck` accept the changed files
- [ ] CHK-011 [P1] Both compose forms pass `docker compose config -q`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] `pi` of the image is Pi-Bolt and no file of plain Pi is left
- [ ] CHK-022 [P1] An empty volume leaves the Pi-Bolt of the image in use
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] `bots` cannot write the volume of the tools
- [ ] CHK-031 [P0] The build refuses a wrong checksum
- [ ] CHK-032 [P1] The service has no added capability and no open port
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files and limits
- [ ] CHK-041 [P1] No guide still sends a reader to plain Pi for the containers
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



