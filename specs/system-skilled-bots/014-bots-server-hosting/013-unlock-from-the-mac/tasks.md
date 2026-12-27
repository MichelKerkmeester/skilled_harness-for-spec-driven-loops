---
title: "Tasks: Unlock from the Mac"
description: "The ordered tasks of the phase that unlocks the bots data of a server from the Mac, each with the check that proves it."
trigger_phrases:
  - "unlock from the mac tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Unlock from the Mac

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. Other paths without a leading folder are under `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Ask the operator for the build (`goal.md`). Verify: `goal.md` quotes the answer. Evidence: the row "Yes to the build".
- [x] T002 [P] Try the narrow SSH door in a container (`scratch/door-trial.txt`). Verify: the file shows `status` and `unlock` answered, and a shell, a file copy and a port forward each refused. Evidence: `scratch/door-trial.txt`, every try refused for the narrow key while a plain key got through. The home of the user belongs to root, else it could replace its own key.
- [x] T003 [P] Start a copy of a locked test host beside the first (`scratch/copy-trial.txt`). Verify: the file says whether the Mac would send its key to the copy and by which sign it could tell. Evidence: `scratch/copy-trial.txt`. The copy got the key with the right host key and the right Tailscale address. Only the public address that Tailscale reports on the Mac differs.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Write the server part (`scripts/server-vault.sh`). Verify: `bash -n scripts/server-vault.sh` exits 0, and its cases pass for an empty key, a wrong key, open swap and two unlocks at once.
- [ ] T005 Write the compose file (`docker/compose.vault.yaml`). Verify: `docker compose config` with both files lists state, logins, checkout and temporary files below the encrypted folder.
- [ ] T006 Write the Mac part with its job (`scripts/mac-unlock.sh`). Verify: `bash -n scripts/mac-unlock.sh` exits 0, and its cases pass for another host key, another public address, a sleeping server and a removed job.
- [ ] T007 Write the cases (`runtime/tests/server-vault.vitest.ts`, `runtime/tests/mac-unlock.vitest.ts`). Verify: `npx vitest run tests/server-vault.vitest.ts tests/mac-unlock.vitest.ts` prints no failed test.
- [ ] T008 Add the job on real Ubuntu (`.github/workflows/bots-runtime.yml`). Verify: the job is green on GitHub after an approved push.
- [ ] T009 Write the guide (`INSTALL-GUIDE.md`, `docker/README.md`). Verify: it names setup, recovery key, lost Mac, lost server and what the lock does not stop.
- [ ] T010 Have a second model review the build (`scratch/review.md`). Verify: it ends with `COUNTS p0=0 p1=0`, at most 3 rounds.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Plant markers as login, secret, log line and temporary file, lock and search the whole disk of the test host (`scratch/marker-search.txt`). Verify: each marker has 0 hits.
- [ ] T012 Run lock, unlock and catch-up with the real image and a stand-in bot (`scratch/unlock-trial.txt`). Verify: the missed job ran once and nothing was typed.
- [ ] T013 Take the key of the Mac away and open with the recovery key (`scratch/unlock-trial.txt`). Verify: the first is refused and the second opens.
- [ ] T014 Run the whole bots suite on macOS and Linux (`runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T015 Prove three real restarts and one with the Mac asleep on the OVH server (`../008-ovh-server-test/scratch/server-report.md`). Verify: its unlock row says passed.
- [ ] T016 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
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

- [x] CHK-001 [P0] `goal.md` quotes the yes of the operator to the build. Evidence: the row "Yes to the build".
- [x] CHK-002 [P0] `scratch/copy-trial.txt` answers whether a copied server gets the key. Evidence: it does with SSH alone, and the public address tells the two apart.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `bash -n` exits 0 on both scripts
- [ ] CHK-011 [P1] Each refusal names its cause and the next step
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole bots suite has no failed test on macOS and Linux
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No key stands in the repository, in a log or in a process list
- [ ] CHK-031 [P0] The SSH key of the job opens no shell
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guide says what the lock does not stop
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trial files stand in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 2/7 |
| P1 Items | 3 | 0/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not verified yet
<!-- /ANCHOR:summary -->
