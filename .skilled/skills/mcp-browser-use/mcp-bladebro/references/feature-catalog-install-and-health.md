---
title: "mcp-bladebro: INSTALL AND HEALTH"
description: "Feature catalog for the INSTALL AND HEALTH category of the mcp-bladebro skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "pinned install and digest check"
  - "install bladebro"
  - "bladebro sha256"
  - "bladebro install.sh"
  - "health diagnostics"
  - "bladebro doctor"
  - "bladebro version"
  - "bladebro doctor.sh"
  - "bladebro automatic update"
  - "bladebro auto-update.sh"
  - "bladebro update job"
  - "bladebro held version"
  - "teardown and rollback"
  - "bladebro stop"
  - "bladebro rb forget"
  - "uninstall bladebro"
---

# mcp-bladebro: INSTALL AND HEALTH

## Pinned install and digest check

**Pinned install and digest check (npm install -g --ignore-scripts bladebro@4.8.2)**

An operator-approved `npm install -g --ignore-scripts bladebro@4.8.2` adds the native binary through optional dependencies with no lifecycle script, and the SHA-256 of the native binary and of the two JS launcher files is checked against recorded digests before first use.

An operator-approved `npm install -g --ignore-scripts bladebro@4.8.2` adds the native binary through optional dependencies with no lifecycle script, and the SHA-256 of the native binary and of the two JS launcher files is checked against recorded digests before first use.

Installing Bladebro changes the host, so it is an operator stop-for-yes every time. Without that yes, the agent reports the command and stops. The pin and the digest keep the binary the packet was written against.

### How It Works

#### Preflight

`command -v bladebro || echo absent` shows whether Bladebro is already present. `node --version` must report Node 14 or later for the npm launcher, and a Chromium-family browser must be on the host.

#### Install and Digest

`npm install -g --ignore-scripts bladebro@4.8.2` adds the package plus the native `bladebro-darwin-arm64` or `bladebro-darwin-x64` package through optional dependencies, and no lifecycle script runs. Before anything installed first runs, the native binary's SHA-256 is compared with the v4.8.2 release `.sha256` sidecar through `shasum -a 256 -c`. The two JS files the npm launcher runs first, `bin.js` and `binary.cjs`, are compared with the digests recorded from the 4.8.2 package. The standalone prebuilt binary plus its digest is the higher-assurance alternative to npm.

#### Wrapper Script

`scripts/install.sh` refuses a platform with no recorded digest, does nothing when `bladebro` is already on PATH, installs the pinned release with lifecycle scripts off, checks the launcher and native binary digests before the version, and removes the install again on a mismatch. It never runs `npm update` or `bladebro -u`. The native binary and launcher digests live in that script, in `scripts/doctor.sh` and in `references/install-and-verify.md`, so a new pin changes all three.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Shared | Preflight, install steps, digests and rollback |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/install.sh` | Script | Pinned install with the digest and version checks |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/INSTALL-GUIDE.md` | Shared | Operator install walk-through |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/mcp-servers/bladebro-cli/README.md` | Shared | Install pointer for the binary |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/host-preflight.md` | Manual playbook | Host readiness before the install |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/npm-install.md` | Manual playbook | The pinned npm install |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/native-binary-digest.md` | Manual playbook | The digest against the release sidecar |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded install output and matching digests |

### Related

- [Health diagnostics](#health-diagnostics) - The checks after the install
- [Teardown and rollback](#teardown-and-rollback) - Undoing the install

## Health diagnostics

**Health diagnostics (bladebro doctor, scripts/doctor.sh)**

`bladebro doctor` reports the data root, the browser and the release state, and `scripts/doctor.sh` adds the pin, digest, MCP handshake and manual checks, all read-only.

`bladebro doctor` reports the data root, the browser and the release state, and `scripts/doctor.sh` adds the pin, digest, MCP handshake and manual checks, all read-only.

The doctor is the second step of the detection order, so it runs before the first Bladebro action in a session. Neither check installs, updates or changes anything.

### How It Works

#### Core Behavior

`bladebro --version` prints the version, the build, the platform, the install method and whether an update is available. `bladebro doctor` prints a dossier of environment, browser and display, vault and hygiene, and network and release checks, then a pass count and a verdict. On the live host it called Bladebro operational, with two advisories: the profile folder that is created on first run, and an available update. The run stayed on 4.8.2.

#### Packet Doctor

`scripts/doctor.sh` runs every `bladebro` call with `BLADE_NO_UPDATE_CHECK=1`, so nothing reaches the release registry. It reports the version against the pin, the native binary digest and the `bladebro doctor` summary. It sends an `initialize` and `tools/list` handshake to `bladebro mcp` over stdio, closes the process and checks the registered `bladebro` manual.

#### Exit Codes

`scripts/doctor.sh` exits 0 when everything passes, when only warnings remain, or when the CLI is absent. It exits 1 when the pinned binary's digest does not match, or when `.utcp_config.json` exists without the `bladebro` manual.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Script | Read-only pin, digest, doctor, handshake and manual checks |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/README.md` | Shared | Doctor entrypoint, mutation posture and exit codes |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Shared | Version and doctor steps with expected output |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/version-and-doctor.md` | Manual playbook | Version and doctor health check |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded version and doctor dossier |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The install the doctor checks
- [Teardown and rollback](#teardown-and-rollback) - The data root the doctor reports

## Automatic update

**Automatic update (scripts/auto-update.sh)**

`scripts/auto-update.sh` moves an existing npm install of Bladebro to the newest release after a digest check, a signature check and a test on a local page, and puts the old version back when the new one fails.

`scripts/auto-update.sh` moves an existing npm install of Bladebro to the newest release after a digest check, a signature check and a test on a local page, and puts the old version back when the new one fails.

An operator says yes once, when the job is installed. After that the job looks for a release at login and every six hours. It never makes a first install and it never shows a browser window.

### How It Works

#### Checks Before the Move

The new version goes into a work folder with lifecycle scripts off. Its native program has to match the digest file of the release, and `npm audit signatures` has to pass. Only then it runs for the first time: it opens a local page, presses the button, reads the changed title and takes a picture.

#### Move and Way Back

Two renames put the new version in place, and the old one stays beside it as `.bladebro-previous`. The same test runs again through the installed command. When it fails, the old version returns and the new one is held until a newer one appears. `rollback` does the same by hand.

#### Killed and Parallel Runs

A mark beside the install stands from before the first rename until the new version is tested and recorded. The next `update` reads it:

- A run killed between the renames gets its old version back.
- A version that was moved in but not tested to the end is tested again.
- A rollback that was killed is finished.

A lock keeps two runs apart. The second one ends with exit 2 and changes nothing.

#### Waiting

A Bladebro daemon keeps a browser open for a session, so an update waits while one runs. The log line starts with `waiting:` and the next run tries again.

#### Limits

The digest file, the signatures and the program come from the same publisher, so a harmful release can pass. `remove-job` stops the updates. The job exists for macOS only. On Linux the scheduler of the host runs `auto-update.sh update`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/auto-update.sh` | Script | The update, the way back, the status and the job |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Script | Compares an updated install with the record of the update |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Shared | The steps of a run and what the checks do not prove |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `specs/system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update/scratch/trial.sh` | Test harness | Twelve cases in throwaway copies of an install, six of them on Linux as well |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The first install this moves forward
- [Health diagnostics](#health-diagnostics) - The check that reads the update record
- [Teardown and rollback](#teardown-and-rollback) - Removing Bladebro altogether

## Teardown and rollback

**Teardown and rollback (bladebro stop, npm uninstall -g bladebro)**

`rb off`, `rb forget` and `bladebro stop` return to the agent browser, wipe a clone and stop the daemon, and `npm uninstall -g bladebro` rolls the install back after an operator yes.

`rb off`, `rb forget` and `bladebro stop` return to the agent browser, wipe a clone and stop the daemon, and `npm uninstall -g bladebro` rolls the install back after an operator yes.

Teardown has two halves. The lane reset is routine and runs after every real-browser session. The uninstall removes the package and, separately, the data root, and both wait for the operator.

### How It Works

#### Lane Reset

`bladebro rb off` returns to the agent browser, and `bladebro rb forget` wipes the imported clone. `bladebro rb use --binary auto`, `bladebro rb profile auto` and `bladebro rb mode auto` clear the overrides. `bladebro stop` shuts down the owned daemon. The final `bladebro rb status` reads `STANDBY` with no override. This passed live in both runs that turned the real-browser lane on.

#### Uninstall

`npm uninstall -g bladebro` removes the package. The data root that `bladebro doctor` reported is removed only after the operator confirms no needed named session remains in it. The uninstall was skipped in the recorded run while it waits for operator approval, so Bladebro stays installed on the test host.

#### Updates

An update by hand is also an operator decision: `npm update -g bladebro` for npm installs, or `bladebro -u` for the standalone binary, with `bladebro --rollback` to restore the previous standalone binary. An update replaces the pinned version, so it is treated as a new install with a fresh digest check and a flag re-check. The update job has its own way back, see [Automatic update](#automatic-update).

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Shared | Teardown, rollback and update steps |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | `rb off` and `rb forget` |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/lane-off-and-stop.md` | Manual playbook | Lane off, clone wiped, overrides reset and daemon stopped |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/uninstall-and-data-root.md` | Manual playbook | Package and data root removal after approval |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded teardown output and the uninstall skip |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The install this undoes
- [Health diagnostics](#health-diagnostics) - Where the data root path comes from
