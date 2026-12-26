---
title: "Tasks: Agent browser mode"
description: "The ordered tasks of the new browser mode, each with the check that proves it."
trigger_phrases:
  - "agent browser mode tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Agent browser mode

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Try `agent-browser` from a throwaway folder on this Mac, without a window (`scratch/trial-mac.txt`). Verify: open, read, click, picture and a kept login after a restart each print exit 0, and the window watch names no Chrome window. Evidence: `scratch/trial-mac.txt`.
- [x] T002 Measure its flags for Chromium on macOS, its MCP server and its own update command (`scratch/trial-mac.txt`). Verify: the file says whether `--no-sandbox` is there and whether anything updates by itself. Evidence: the summary of `scratch/trial-mac.txt`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the packet with `sk-doc` (`mcp-agent-browser/`). Verify: `wc -c` of its `SKILL.md` prints less than 16384.
- [ ] T004 Write the reference for work by eye and hand (`mcp-agent-browser/references/`). Verify: a model that follows it hits a drawn button without a label.
- [ ] T005 Wire the hub on each surface that applies to a `metadata` mode (`mode-registry.json`, `hub-router.json`, `ROUTER.md` and the metadata). Verify: `parent-skill-check.cjs .skilled/skills/mcp-browser-use` exits 0.
- [ ] T006 Change the order in every file that states it. Verify: a search for the old order outside changelogs and specs prints nothing.
- [ ] T007 Generate the compiled route again and add its cases. Verify: the three requests of the measured behavior print the new mode, Aside and Bladebro.
- [ ] T008 Make the updater serve both browsers (`shared/scripts/browser-auto-update.sh`). Verify: `bash -n` and `shellcheck` print nothing.
- [ ] T009 Write install and health scripts (`mcp-agent-browser/scripts/`). Verify: the health check exits 1 on a changed file.
- [ ] T010 Have a second model review the scripts (`scratch/review.md`). Verify: it ends with `COUNTS p0=0 p1=0`, at most 3 rounds.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Run all update cases for both browsers in throwaway folders (`scratch/`). Verify: each file shows the exit code and version its case expects.
- [ ] T012 Replay the routing, both stages and a near miss. Verify: the outputs match REQ-001 to REQ-003.
- [ ] T013 Install the program and both jobs on this Mac. Verify: `agent-browser --version` prints the newest release and `launchctl print` shows `last exit code = 0` for each job.
- [ ] T014 Point phase 012 of `014-bots-server-hosting` at this mode. Verify: its plan names `mcp-browser-use/mcp-agent-browser`.
- [ ] T015 Validate this folder. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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

- [x] CHK-001 [P0] The operator asked for the mode, its order and the updates. Evidence: the quotes in `goal.md`
- [ ] CHK-002 [P0] No trial touches an install in use
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `bash -n` and `shellcheck` are clean for each script
- [ ] CHK-011 [P1] The scripts run on Bash 3.2 and on the short PATH of launchd
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The committed updater is the one that made the trial files
- [ ] CHK-022 [P1] A near miss such as "write a browser agent" does not land on this mode by its name
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No program of a new version runs before its signatures and its attestation passed
- [ ] CHK-031 [P0] Chromium runs with its sandbox on
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The skill says how to go back and how to stop the updates
- [ ] CHK-041 [P1] The hub has a release note that names the new order
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trials and notes lie in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 1/7 |
| P1 Items | 5 | 0/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Open
<!-- /ANCHOR:summary -->
