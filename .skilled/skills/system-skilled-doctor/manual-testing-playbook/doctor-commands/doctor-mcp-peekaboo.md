---
title: "DOC-413 -- Doctor mcp Peekaboo check"
description: "Manual scenario validating that /doctor:mcp debug reports the optional Peekaboo manual as PASS when registered, WARN when it cannot launch and SKIP when it is not registered, without changing any exit code for a SKIP."
version: 1.0.0.0
id: doctor-commands-doctor-mcp-peekaboo
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
---

# DOC-413 -- Doctor mcp Peekaboo check

## 1. OVERVIEW

This scenario validates the Peekaboo block of `/doctor:mcp debug`. Peekaboo is an optional macOS manual, so the diagnostic reports it under server `peekaboo`, check `manual`, with one of three statuses. A registered entry with a `call_template_type` and a launcher command is PASS, and the detail names the permission check. A registered entry missing either is WARN. An absent entry is SKIP, which is not a finding and changes no exit code.

The scenario runs the diagnostic three times in the current-code doctor environment: as shipped, with the entry's launcher command removed and with the entry removed. It restores the environment at the end.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the Peekaboo row reads PASS for the shipped entry, WARN for an entry that cannot launch and SKIP for no entry, and that the SKIP leaves the exit code where the other checks put it.
- Playbook ID: DOC-413.
- Real user request: `Check whether Peekaboo is set up in Code Mode.`
- Prompt: `Check whether Peekaboo is set up in Code Mode.`
- Preconditions: The current-code doctor environment at `.worktrees/.doctor-test-environment` on macOS, fast-forwarded to `origin/main` with an empty `git status --porcelain`, with Node.js available. A runtime that can execute `/doctor:mcp` with Bash access. Off macOS the row is always SKIP, so record the scenario as `SKIP` with that blocker.
- Expected execution process: Run the diagnostic on the shipped config, then on a copy with the Peekaboo launcher command removed, then on a copy with the Peekaboo entry removed. Capture the `peekaboo` check and the exit code each time, then restore the environment.
- Expected signals: Run 1 shows `{"status":"PASS","server":"peekaboo","check":"manual"}` with a detail naming `peekaboo permissions --no-remote`. Run 2 shows `WARN` with a detail naming what is missing. Run 3 shows `SKIP` with a detail that points to the Peekaboo section of the mcp-code-mode INSTALL-GUIDE. The exit codes of run 1 and run 3 are equal, because a SKIP changes no exit code. The presentation shows the Peekaboo row next to Code Mode and calls a SKIP optional, not a finding to repair.
- Desired user-visible outcome: A Peekaboo row whose status matches the config each time, and no repair offered for a SKIP.
- Pass/fail: PASS if the three statuses match, the run 1 and run 3 exit codes are equal and the environment is clean afterwards.
- Classification: Manual scenario. Valid verdicts are `PASS`, `FAIL`, or `SKIP`. Record `SKIP` only when a named environment prerequisite, credential, or command binary is unavailable. A scenario that cannot be run for any other reason is a `FAIL`.

---

## 3. TEST EXECUTION

### Prompt

```
Check whether Peekaboo is set up in Code Mode.
```

### Commands

1. `cd .worktrees/.doctor-test-environment`, run `git fetch origin` and `git merge --ff-only origin/main`, and confirm `git status --porcelain` prints nothing.
2. Run `bash .skilled/commands/doctor/scripts/mcp-doctor.sh --json`, record the `peekaboo` check and the exit code, then run `/doctor:mcp debug` and capture the Peekaboo row.
3. Remove the `command` field from the launcher under the `peekaboo` entry in `.utcp_config.json`, and run the diagnostic again.
4. Restore `.utcp_config.json` with `git checkout -- .utcp_config.json`, remove the whole `peekaboo` entry and run the diagnostic again.
5. Restore every file with `git checkout -- <path>` and confirm `git status --porcelain` prints nothing.

### Expected

Run 1 is PASS with the permission command in its detail. Run 2 is WARN naming the missing launcher command. Run 3 is SKIP pointing to the install guide. The exit codes of run 1 and run 3 match.

### Evidence

- The `peekaboo` check object and the exit code from each of the three runs.
- The Peekaboo row from the `/doctor:mcp debug` presentation in run 1.
- The final `git status --porcelain` output.

### Pass / Fail

- **Pass**: PASS, WARN and SKIP appear in that order, the run 1 and run 3 exit codes match and the tree is clean.
- **Fail**: a status does not match its config, a SKIP raises the exit code, the presentation offers a repair for a SKIP or the tree is left dirty.

### Failure Triage

If run 1 is SKIP, check that the environment's `.utcp_config.json` carries the shipped `peekaboo` entry and that the machine is macOS. If run 3 raises the exit code, inspect `record_skip` in `mcp-doctor.sh`. The automated twin is the PEEKABOO section of `.skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh`.

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Command entrypoint: [.skilled/commands/doctor/mcp.md](../../../../commands/doctor/mcp.md)
- Matching YAML asset: [.skilled/commands/doctor/assets/doctor-mcp-debug.yaml](../../../../commands/doctor/assets/doctor-mcp-debug.yaml)
- Presentation contract: [.skilled/commands/doctor/assets/doctor-mcp-presentation.txt](../../../../commands/doctor/assets/doctor-mcp-presentation.txt)
- Health script: [.skilled/commands/doctor/scripts/mcp-doctor.sh](../../../../commands/doctor/scripts/mcp-doctor.sh)
- Automated test: [.skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh](../../../../commands/doctor/scripts/tests/mcp-doctor.test.sh)
- Install guide: [.skilled/skills/mcp-code-mode/INSTALL-GUIDE.md](../../../mcp-code-mode/INSTALL-GUIDE.md)
- Environment guide: [doctor-commands README](README.md)

Provenance: manual only - /doctor:mcp debug

---

## 5. SOURCE METADATA

- Group: Doctor commands
- Playbook ID: DOC-413
- Feature name: Doctor mcp Peekaboo check
- Command mode: `/doctor:mcp debug`
- YAML asset: `doctor-mcp-debug.yaml`
- Mutation boundary: writes only `.utcp_config.json` inside the doctor environment, and restores it.
- Feature file path: `doctor-commands/doctor-mcp-peekaboo.md`
