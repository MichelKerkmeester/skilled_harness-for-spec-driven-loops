---
title: "mcp-bladebro scripts"
description: "Operator helper scripts for the Bladebro CLI and MCP surfaces: a pinned, digest-checked install wrapper, read-only diagnostics and a checked automatic update. Never invoked implicitly by a workflow."
trigger_phrases:
  - "bladebro install script"
  - "bladebro doctor script"
  - "bladebro scripts"
  - "bladebro auto update script"
version: 1.0.3.0
---

# mcp-bladebro scripts

## 1. OVERVIEW

`scripts/` holds three operator-facing shell helpers for installing, diagnosing or updating the Bladebro CLI and its MCP server.

Current state:

- The scripts are safe to read, and no workflow calls one on its own.
- `install.sh` changes the machine only when an operator runs it on purpose.
- `auto-update.sh` is a thin caller of the shared updater in `../../shared/scripts/browser-auto-update.sh`. It changes an existing install. Its job runs without a person once an operator installed it.
- `doctor.sh` is read-only. It runs every `bladebro` call with `BLADE_NO_UPDATE_CHECK=1`, so nothing reaches the release registry, and it closes the MCP process after its stdio probe.

---

## 2. ARCHITECTURE

The scripts are separate operator entrypoints with different side effects.

```text
operator
  |-- explicit install decision --> install.sh --> npm install -g --ignore-scripts bladebro@4.8.2 --> launcher and binary digest checks --> version check
  |-- update, by hand or job ---> auto-update.sh --> shared updater browser-auto-update.sh --> work folder --> digest, signatures, local page --> swap --> local page again
  `-- health inspection ---------> doctor.sh  --> version, digests, bladebro doctor, MCP stdio probe, manual check
```

`install.sh` and `doctor.sh` carry the v4.8.2 digests that `../references/install-and-verify.md` records: the two macOS native binaries and the two JS launcher files, `bin.js` and `binary.cjs`. A new pin changes all three files together. After an automatic update `doctor.sh` takes the digests from the record in `~/.local/share/bladebro-auto-update/installed`, and only when that record names the installed version.

---

## 3. DIRECTORY TREE

```text
scripts/
+-- install.sh    # Pinned install, digest check, version check
+-- doctor.sh     # Read-only CLI and MCP diagnostics
+-- auto-update.sh  # Checked update, way back and job
`-- README.md     # Entrypoints and exit codes
```

---

## 4. KEY FILES

| File | Responsibility | Mutation posture |
|---|---|---|
| `install.sh` | Refuses platforms with no recorded digest, does nothing when `bladebro` is already on PATH, installs the pinned release, checks the native binary digest and removes the install on a mismatch. | Changes the machine when the install runs. |
| `doctor.sh` | Reports the package version against the pin, the launcher and native binary digests, the `bladebro doctor` summary, a JSON-RPC `initialize` plus `tools/list` handshake over stdio and the registered manual. | Read-only. |
| `auto-update.sh` | Thin caller of the shared updater. It names Bladebro for `../../shared/scripts/browser-auto-update.sh`, which stages a new release, checks and tests it, swaps it in, keeps the old version and goes back when the new one fails. | Changes an existing install, and the launch agent of the user with `install-job` and `remove-job`. |

The mutation-class guard, `.skilled/commands/doctor/scripts/check-mcp-mutation-class.sh`, holds `doctor.sh` to its read-only label through the row in `.skilled/commands/doctor/assets/mcp-mutation-class-manifest.yaml`.

---

## 5. ENTRYPOINTS

Run from the packet root.

### Install

```bash
bash scripts/install.sh
```

Non-interactive. It never runs `npm update` or `bladebro -u`, and it never replaces an existing install, whatever its version. Exit 0 means installed and verified, or an existing install was left alone. Exit 1 means an invalid option, an unsupported platform, a missing prerequisite, a failed install, a digest mismatch or a failed version check.

### Update

```bash
bash scripts/auto-update.sh update --check   # name a newer release, change nothing
bash scripts/auto-update.sh update           # check, test and move it in
bash scripts/auto-update.sh rollback         # bring the previous version back
bash scripts/auto-update.sh status
bash scripts/auto-update.sh install-job      # macOS: at login and every six hours
bash scripts/auto-update.sh remove-job
```

Exit 0 means updated, already current, held or waiting for a daemon to end. The printed line says which. Exit 1 means an invalid argument or platform. Exit 2 means a check, a download or a test failed, another run is busy or there is nothing to go back to. The version that the message names stays in place. Exit 3 means the new version failed after the move and the old one is back. Exit 4 means the old version could not be put back, and the message names the command that repairs it.

The job runs a copy in `~/.local/share/bladebro-auto-update/`, so another branch in the checkout never changes it. The copy holds `auto-update.sh` and `browser-auto-update.sh` side by side and works without the checkout. Run `install-job` again after a change to the script.

The job finds `node` through a link when one lies on the PATH beside `npm`, and then it follows a change of the node version. Without such a link it is tied to one version. `install-job` prints a note about that, and you run it again after a change of the node version. `status` warns when the job updates another install than the one you use.

### Diagnose

```bash
bash scripts/doctor.sh
```

Changes nothing and installs nothing. A run on 2026-11-21 against an empty `BLADE_HOME` left that folder empty, both for the MCP probe and for `bladebro doctor`. The doctor confirms the server answers and lists its tools, but it does not freeze the tool inventory.

---

## 6. VALIDATION

A healthy doctor run reports a version and digest match, the `bladebro doctor` summary, an `initialize` response, the five tools `act`, `see`, `state`, `run` and `vision` and the registered manual. It exits 0 when the CLI is absent or a check only warns. It exits 1 when a digest on the pinned release does not match, and then runs no `bladebro` command at all, or when `.utcp_config.json` exists without the `bladebro` manual.

---

## 7. RELATED

- Install narrative: `../INSTALL-GUIDE.md`
- Pin, digests and probes: `../references/install-and-verify.md`
- The registered manual: `../assets/utcp-bladebro-manual.md`
