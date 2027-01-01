---
title: "mcp-bladebro: Install and safety"
description: "Feature catalog for install and health and limits and safety."
version: 1.0.7.0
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
  - "capability gaps and handoffs"
  - "bladebro har"
  - "bladebro lighthouse"
  - "bladebro limits"
  - "consent gates and blocked verdicts"
  - "bladebro blocked verdict"
  - "bladebro stealth consent"
  - "bladebro safety rules"
---

# mcp-bladebro: Install and safety

[All features](feature-catalog.md) · [Pinned install and digest check](#pinned-install-and-digest-check) · [Health diagnostics](#health-diagnostics) · [Automatic update](#automatic-update) · [Teardown and rollback](#teardown-and-rollback) · [Capability gaps and handoffs](#capability-gaps-and-handoffs) · [Consent gates and blocked verdicts](#consent-gates-and-blocked-verdicts)

---

## Pinned install and digest check

Use this to install Bladebro at the pinned release and to verify the install before first use. The pin and the digest keep the binary the packet was written against.

**Example:** `npm install -g --ignore-scripts bladebro@4.8.2`

### How it works

#### Preflight

- `command -v bladebro || echo absent` shows whether Bladebro is already present.
- `node --version` must report Node 14 or later for the npm launcher.
- A Chromium-family browser must be on the host.

#### Install and digest

- `npm install -g --ignore-scripts bladebro@4.8.2` adds the package plus the native `bladebro-darwin-arm64` or `bladebro-darwin-x64` package through optional dependencies. No lifecycle script runs.
- Before anything installed first runs, the native binary's SHA-256 is compared with the v4.8.2 release `.sha256` sidecar through `shasum -a 256 -c`.
- The two JS files the npm launcher runs first, `bin.js` and `binary.cjs`, are compared with the digests recorded from the 4.8.2 package.
- The standalone prebuilt binary plus its digest is the higher-assurance alternative to npm.
- The pinned install passed live on macOS arm64, and the installed native binary matched the v4.8.2 sidecar digest.

#### Wrapper script

- `scripts/install.sh` installs the pinned release with lifecycle scripts off.
- It checks the launcher and native binary digests before the version, and removes the install again on a mismatch.
- The native binary and launcher digests live in that script, in `scripts/doctor.sh` and in `references/install-and-verify.md`, so a new pin changes all three.

### Limits

- Nothing installs Bladebro without an operator yes. Installing changes the host, so it is an operator stop-for-yes every time. Without that yes the agent reports the command and stops.
- `scripts/install.sh` refuses a platform with no recorded digest and does nothing when `bladebro` is already on PATH.
- The wrapper never runs `npm update` or `bladebro -u`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Document | Preflight, install steps, digests and rollback |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/install.sh` | Code | Pinned install with the digest and version checks |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/INSTALL-GUIDE.md` | Document | Operator install walk-through |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/mcp-servers/bladebro-cli/README.md` | Document | Install pointer for the binary |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/host-preflight.md` | Playbook | Host readiness before the install |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/npm-install.md` | Playbook | The pinned npm install |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/native-binary-digest.md` | Playbook | The digest against the release sidecar |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded install output and matching digests |

### Related

- [Health diagnostics](#health-diagnostics) - The checks after the install
- [Teardown and rollback](#teardown-and-rollback) - Undoing the install

---

## Health diagnostics

Use this to check the health of a Bladebro install. The doctor is the second step of the detection order, so it runs before the first Bladebro action in a session.

**Example:** `bladebro doctor`

### How it works

#### The CLI

- `bladebro --version` prints the version, the build, the platform, the install method and whether an update is available.
- `bladebro doctor` reports the data root, the browser and the release state.
- It prints a dossier of environment, browser and display checks, vault and hygiene checks and network and release checks, then a pass count and a verdict.
- On the live host it called Bladebro operational, with two advisories: the profile folder that is created on first run, and an available update. The run stayed on 4.8.2.

#### The packet doctor

- `scripts/doctor.sh` runs every `bladebro` call with `BLADE_NO_UPDATE_CHECK=1`, so nothing reaches the release registry.
- It reports the version against the pin, the native binary digest and the `bladebro doctor` summary.
- It sends an `initialize` and `tools/list` handshake to `bladebro mcp` over stdio, closes the process and checks the registered `bladebro` manual.
- After an automatic update it takes the digests from the record of that update.

#### Exit codes

- `scripts/doctor.sh` exits 0 when everything passes, when only warnings remain, or when the CLI is absent.
- It exits 1 when the pinned binary's digest does not match, or when `.utcp_config.json` exists without the `bladebro` manual.

### Limits

- Neither check installs, updates or changes anything.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Code | Read-only pin, digest, doctor, handshake and manual checks |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/README.md` | Document | Doctor entrypoint, mutation posture and exit codes |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Document | Version and doctor steps with expected output |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/preflight-and-install/version-and-doctor.md` | Playbook | Version and doctor health check |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded version and doctor dossier |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The install the doctor checks
- [Teardown and rollback](#teardown-and-rollback) - The data root the doctor reports

---

## Automatic update

Use `scripts/auto-update.sh` to move an existing npm install of Bladebro to the newest release. An operator says yes once, when the job is installed. After that the job looks for a release at login and every six hours.

**Example:** `auto-update.sh update`

### How it works

#### Checks before the move

- The new version goes into a work folder with lifecycle scripts off.
- Its native program has to match the digest file of the release. `npm audit signatures` has to pass.
- Only then it runs for the first time: it opens a local page, presses the button, reads the changed title and takes a picture.

#### Move and way back

- Two renames put the new version in place. The old one stays beside it as `.bladebro-previous`.
- The same test runs again through the installed command.
- When it fails, the old version returns and the new one is held until a newer one appears.
- `rollback` does the same by hand.

#### Killed and parallel runs

- A mark beside the install stands from before the first rename until the new version is tested and recorded. The next `update` reads it.
- A run killed between the renames gets its old version back.
- A version that was moved in but not tested to the end is tested again.
- A rollback that was killed is finished.
- A lock keeps two runs apart. The second one ends with exit 2 and changes nothing.

#### Waiting

- A Bladebro daemon keeps a browser open for a session, so an update waits while one runs.
- The log line starts with `waiting:` and the next run tries again.

#### Recorded runs

- Twelve cases passed on macOS arm64 in throwaway copies of the 4.8.2 install, with 4.11.0 as the new release.
- They cover a good update with a rollback, a wrong digest, a failed test before and after the move, a daemon in use and two runs at once.
- They also cover a missing install and five states that a killed or an older run left.
- Six of them passed in a Linux arm64 container too.
- The macOS watch showed no browser window.

### Limits

- The digest file, the signatures and the program come from the same publisher, so a harmful release can pass.
- `remove-job` stops the updates.
- The job exists for macOS only and runs through launchd. Linux has no job of its own. On Linux the scheduler of the host runs `auto-update.sh update`.
- It never makes a first install and it never shows a browser window.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/auto-update.sh` | Code | The update, the way back, the status and the job |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Code | Compares an updated install with the record of the update |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Document | The steps of a run and what the checks do not prove |
| `specs/system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update/scratch/trial.sh` | Test | Twelve cases in throwaway copies of an install, six of them on Linux as well |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The first install this moves forward
- [Health diagnostics](#health-diagnostics) - The check that reads the update record
- [Teardown and rollback](#teardown-and-rollback) - Removing Bladebro altogether

---

## Teardown and rollback

Use `rb off`, `rb forget` and `bladebro stop` to return to the agent browser, wipe a clone and stop the daemon. Use `npm uninstall -g bladebro` to roll the install back after an operator yes. Teardown has two halves: the lane reset and the uninstall.

**Example:** `bladebro rb off`

### How it works

#### Lane reset

- The lane reset is routine and runs after every real-browser session.
- `bladebro rb off` returns to the agent browser. `bladebro rb forget` wipes the imported clone.
- `bladebro rb use --binary auto`, `bladebro rb profile auto` and `bladebro rb mode auto` clear the overrides.
- `bladebro stop` shuts down the owned daemon.
- The final `bladebro rb status` reads `STANDBY` with no override. This passed live in both runs that turned the real-browser lane on.

#### Uninstall

- `npm uninstall -g bladebro` removes the package and, separately, the data root. Both wait for the operator.
- The data root that `bladebro doctor` reported is removed only after the operator confirms no needed named session remains in it.
- The uninstall was skipped in the recorded run while it waits for operator approval, so Bladebro stays installed on the test host.

#### Updates by hand

- An update by hand is also an operator decision: `npm update -g bladebro` for npm installs, or `bladebro -u` for the standalone binary, with `bladebro --rollback` to restore the previous standalone binary.
- An update replaces the pinned version, so it is treated as a new install with a fresh digest check and a flag re-check.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Document | Teardown, rollback and update steps |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | `rb off` and `rb forget` |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/lane-off-and-stop.md` | Playbook | Lane off, clone wiped, overrides reset and daemon stopped |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/uninstall-and-data-root.md` | Playbook | Package and data root removal after approval |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded teardown output and the uninstall skip |

### Related

- [Pinned install and digest check](#pinned-install-and-digest-check) - The install this undoes
- [Health diagnostics](#health-diagnostics) - Where the data root path comes from
- [Automatic update](#automatic-update) - The update job and its own way back

---

## Capability gaps and handoffs

Bladebro has no HAR export, heap snapshot, performance trace, Lighthouse audit, raw CDP passthrough or cross-origin iframe content. When a task meets one of these, the agent routes it to the covering mode of the `mcp-browser-use` hub instead of improvising a substitute. The packet never claims these from Bladebro.

### How it works

| Gap in Bladebro | Covering mode |
|---|---|
| HAR export | `mcp-chrome-devtools`, through `bdg network har` |
| Heap snapshot or performance trace | `mcp-chrome-devtools` |
| Lighthouse audit | `mcp-chrome-devtools`, MCP `lighthouse_audit` only |
| Raw CDP passthrough | `mcp-chrome-devtools` |
| Cross-origin iframe content | `mcp-chrome-devtools` CDP frame methods, or `mcp-aside-devtools` Playwright frames |
| Deterministic signed-in proof, REPL replay or evidence capture | `mcp-aside-devtools` |

- Extensions and session video recording are outside the upstream tool surface.
- Interactive challenges can end a task with a `blocked:` verdict, which is a stop rather than a gap to route around.
- Switching transport never closes a gap, because the CLI and MCP share the same handlers.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The limits table and the never-claim rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` | Document | The hand-off summary for the mode |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | Rule set that forbids claiming these capabilities |
| `../../../mcp-chrome-devtools/references/feature-catalog/feature-catalog.md` | Document | The covering mode's capability inventory |

No test.

### Related

- [Consent gates and blocked verdicts](#consent-gates-and-blocked-verdicts) - The stop rules that sit beside these gaps

---

## Consent gates and blocked verdicts

Use this before a real-browser lane or stealth run and when a run ends in a `blocked:` verdict. Real-browser lanes and stealth runs need an explicit operator request, a chosen profile and a confirmed site. The packet's three safety rules R-SEC-1, R-SEC-2 and R-SEC-3 bind every lane and both transports and decide which actions an agent refuses, regardless of what the binary would accept.

### How it works

#### Consent checklist

Before control passes to an `rb` lane, five things hold:

1. The operator asked for a real-browser lane in this request.
2. The operator chose the profile and the account.
3. For a stealth run, the operator confirmed the target site's terms of service and access rules.
4. Only one writer acts on that account or profile.
5. Detection output is captured fresh, with cookie and credential values redacted.

#### Blocked verdicts

- A `blocked:` verdict is terminal. The agent reports it and stops.
- It never re-issues the action, swaps fingerprints or otherwise routes around the challenge.
- A pause on MFA, a CAPTCHA or an approval goes back to the operator.

#### Install gate

- Installing, updating or rolling back Bladebro needs an operator yes.
- The first install is pinned to 4.8.2 with a digest check against the release sidecars.
- The update job needs that yes once, when it is installed, and moves only to releases that pass its checks.

#### Recorded results

- The playbook's global preconditions put these gates in front of every real-browser scenario.
- The two 2026-11-21 records document the operator's approval of the browser, the profile and the target before the real-browser steps ran.
- The 14-step record states that `profile` mode was never used.

### Limits

- The 2026-11-22 record keeps verdicts only, so it neither confirms nor contradicts the gates.
- No recorded run met a `blocked:` verdict, so the stop rule is binding packet guidance rather than observed behavior.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The verbatim safety rules and the escalation list |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | The consent checklist before an `rb` lane |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/manual-testing-playbook.md` | Playbook | Global preconditions that gate the real-browser scenarios |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Records the operator approvals behind the run |

### Related

- [Capability gaps and handoffs](#capability-gaps-and-handoffs) - Requests Bladebro routes away
