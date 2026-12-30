---
title: "Tasks: Phase 10: self-undoing-update"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "self undoing update tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-010-self-undoing-update"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: self-undoing-update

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Shell variables: `SU` is `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh`. `TEST` is `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the host verbs and the existing manual update path (`.skilled/bin/bots.cjs`). Verify: `rg -n "host needs status" .skilled/bin/bots.cjs` prints one line.
- [ ] T002 Confirm the health check, heartbeat, hold mark and restore staging lines (`backend/lib/serve.ts` and `backend/lib/state-root.ts`). Verify: `rg -n "DEFAULT_STALE_STATE_MS|updatedAt: new Date|HOST_HOLD_NAME_PATTERN" .skilled/skills/system-skilled-bots/backend/lib/serve.ts .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints four lines.
- [ ] T003 [P] Confirm no update timer code exists yet (`backend` and `docker`). Verify: `rg -n "server-update|host-update|rollback.*timer" .skilled/skills/system-skilled-bots/backend .skilled/skills/system-skilled-bots/docker` exits 1 with no lines.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the update file names and keep them out of backups and restore emptiness checks (`.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` and `.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts`). Verify: `rg -n "host-update|hostUpdate" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts .skilled/skills/system-skilled-bots/backend/lib/host-backup.ts` prints at least two lines.
- [ ] T005 Create the host update script with the typed yes and the pending update record (`SU`). The timer starts only from this command and the manual compose steps stay as they are and arm nothing. Verify: `bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 0 and `rg -n "update-not-confirmed|host-update.lock" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints two lines.
- [ ] T006 Add the persistent systemd service and timer units, the boot resume, the default 600 second window and the 30 second check (`SU`). Verify: `rg -n "OnBootSec|OnUnitActiveSec|WantedBy=timers.target" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints three lines.
- [ ] T007 Add the three proof checks for version, health and heartbeat and fail the version proof when the `bots` container is absent (`SU`). Verify: `rg -n "host serve --check|updatedAt|serve-state.json|absent" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least four lines.
- [ ] T008 Add the pauses and the deadline extension for backup, restore, standby, locked vault, planned stop pause file and a `bots` container in state `exited` (`SU`). Verify: `rg -n "host-backup|restore-|standby|locked|host-update-pause|exited" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least six lines.
- [ ] T009 Add the 24 hour pause cap that stops the timer, changes nothing and writes that the update was never proved (`SU`). Verify: `rg -n "24|never proved" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least two lines.
- [ ] T010 Add the rollback and the report that names why and leaves state data untouched without putting it back by itself, and names the way by hand (`SU`). Verify: `rg -n "before-upgrade|host-update-report.json|up -d --no-build|manual" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least four lines.
- [ ] T011 [P] Add the script tests for the typed yes, proof matrix including the absent container, pauses including the exited container, 24 hour pause cap, reboot case, rollback report, corrupt record and untouched state data (`TEST`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0 on macOS.
- [ ] T012 [P] Add a Linux run check for the same script tests with stand-in docker and systemctl commands (`TEST`). Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0 on Linux.
- [ ] T013 [P] Add the user guide section for the self-undoing update (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n "self-undoing update" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints one line.
- [ ] T014 [P] Add the update command and timer to the Docker guide, install guide and scripts readme (`.skilled/skills/system-skilled-bots/docker/README.md`, `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `.skilled/skills/system-skilled-bots/backend/scripts/README.md`). Verify: `rg -n "server-update|self-undoing update" .skilled/skills/system-skilled-bots/docker/README.md .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/backend/scripts/README.md` prints at least one line in each file.
- [ ] T015 [P] Add the feature catalog entry and link it from the catalog (`.skilled/skills/system-skilled-bots/feature-catalog/scheduling/self-undoing-update.md` and `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md`). Verify: `rg -n "self-undoing-update" .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` prints one line.
- [ ] T016 [P] Add the manual testing playbook scenario with the next free BOT number and the index row (`.skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/self-undoing-update.md` and `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -l "self-undoing|self undoing" .skilled/skills/system-skilled-bots/manual-testing-playbook` prints at least two paths.
- [ ] T017 [P] Add the changelog entry in the changelog file of the next version (`.skilled/skills/system-skilled-bots/changelog/`). Verify: `rg -l "self-undoing|self undoing" .skilled/skills/system-skilled-bots/changelog` prints at least one path.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T018 Run the new suite with the related host, backup and server suites on macOS. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts tests/host-backup.vitest.ts tests/host-deploy.vitest.ts tests/host-nightly-backup.vitest.ts tests/server-vault.vitest.ts tests/disk-space.vitest.ts` exits 0.
- [ ] T019 Run the same suites on Linux and confirm the platform-neutral stand-ins need no Docker daemon. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0 on Linux with no Docker socket.
- [ ] T020 Run the shell syntax check and the doc checks from T013 to T017. Verify: `bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 0 and all five `rg` checks print at least one line.
- [ ] T021 Run strict validation on the packet. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0 on macOS and Linux and the report in the playbook scenario names the missing proof or the 24 hour pause end.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -n "REQ-00[1-9]" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update/spec.md` prints nine lines.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n "server-update.sh|host-update.lock" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update/plan.md` prints at least two lines.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `rg -n "Docker|systemd" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update/plan.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The host script passes the shell syntax check. Verify: `bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 0.
- [ ] CHK-011 [P0] The new TypeScript test file typechecks with the backend config. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` exits 0.
- [ ] CHK-012 [P1] The report writer contains no secret value fields. Verify: `rg -n "SKILLED_BOT_SECRET|secretValue|token" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 1.
- [ ] CHK-013 [P1] The script follows the existing host script error style. Verify: `rg -n "say\\(|refuse\\(|wrong_use\\(" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least three lines.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update --strict` prints `RESULT: PASSED` after the build.
- [ ] CHK-021 [P0] The script test suite passes on macOS. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0.
- [ ] CHK-022 [P1] The script test suite passes on Linux. Verify: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/server-update.vitest.ts` exits 0 on Linux.
- [ ] CHK-023 [P1] The rollback, corrupt record, absent container and pause cap paths are covered. Verify: `rg -n "corrupt|rollback|old-image-missing|absent|never proved|24" .skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` prints at least five lines.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase is a feature build and not a fix of a reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets in the new script or report. Verify: `rg -n "age1|sk-|ghp_|password=" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 1.
- [ ] CHK-031 [P0] Input validation rejects a missing tty and a record path outside the state root. Verify: `rg -n "update-not-confirmed|outside" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints at least two lines.
- [ ] CHK-032 [P1] The new timer opens no port and adds no Docker socket. Verify: `rg -n "ports:|docker.sock" .skilled/skills/system-skilled-bots/docker/compose.yaml .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` prints no new port or socket line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan, tasks and acceptance criteria stay synchronized. Verify: `rg -n "self-undoing|host-update" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update/*.md` prints lines in all five files.
- [ ] CHK-041 [P1] User guide, feature catalog, manual testing playbook and changelog name the feature. Verify: `rg -l "self-undoing|self undoing" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/scheduling/self-undoing-update.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` prints at least four paths.
- [ ] CHK-042 [P2] The Docker guide and install guide mention the vault form and plain form. Verify: `rg -n "server-update" .skilled/skills/system-skilled-bots/docker/README.md .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints at least two lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp test worlds stay under the test temp folder. Verify: `rg -n "mkdtempSync|tmpdir" .skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` prints at least one line.
- [ ] CHK-051 [P1] No temporary output is left in the repo after tests. Verify: `git status --porcelain` prints only the intended changed files.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | [ ]/8 |
| P1 Items | 10 | [ ]/10 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->
