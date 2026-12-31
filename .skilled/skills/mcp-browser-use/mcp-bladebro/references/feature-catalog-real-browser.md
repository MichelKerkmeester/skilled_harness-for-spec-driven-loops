---
title: "mcp-bladebro: REAL BROWSER"
description: "Feature catalog for the REAL BROWSER category of the mcp-bladebro skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "lane selection and status"
  - "bladebro rb status"
  - "bladebro rb use"
  - "bladebro rb mode"
  - "clone mode"
  - "bladebro rb mode clone"
  - "bladebro rb on clone"
  - "bladebro rb refresh"
  - "bladebro rb visible off"
  - "attach mode"
  - "bladebro attach"
  - "bladebro --port"
  - "bladebro rb attach"
  - "pause, resume and switch back"
  - "bladebro rb pause"
  - "bladebro rb resume"
  - "bladebro rb off"
---

# mcp-bladebro: REAL BROWSER

## Lane selection and status

**Lane selection and status (rb use, rb profile, rb mode, rb status)**

`rb use`, `rb profile` and `rb mode` choose the browser, the profile and the mechanism, and `rb status` shows the selection, all on explicit operator request only.

`rb use`, `rb profile` and `rb mode` choose the browser, the profile and the mechanism, and `rb status` shows the selection, all on explicit operator request only.

The real-browser lane drives the operator's own Chromium-family browser and profile on the operator's display, with Bladebro's page injection layer switched off. Page perception, refs and actions stay available. Because the profile can be signed in, nothing in this lane runs until the operator asks for it and picks the browser and profile.

### How It Works

#### Selection

`rb use` lists the browser installs and `rb use <id>` picks one. `rb use --binary <path>` sets a custom binary, and `--binary auto` clears it. `rb profile` lists profiles, `rb profile <key>` picks one, an absolute profile path also works, and `auto` resets to the most recently used profile. `rb mode` takes `auto`, `clone`, `profile` or `attach`. `rb on` switches the lane on, and the CLI restarts its daemon on a lane change.

#### Mechanisms

`auto`, the default, attaches to a live debug endpoint when one is reachable and otherwise clones. `clone` works from a Bladebro-owned copy of the profile. `profile` launches on the live profile, needs the browser closed, and is never used on a live branded Chrome 136 or later, which refuses remote debugging on its default data directory. `attach` drives a running browser that already exposes a debug endpoint.

#### Status

`rb status` prints the lane state, such as `STANDBY` before the lane turns on and `ACTIVE` after, plus the binary, profile and mechanism, and `--json` gives the same as one object. In the recorded run the status labeled the browser `Google Chrome (Chrome)` even while an Aside binary override was set.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | The `rb` commands, mechanisms and macOS guidance |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The lane table and the explicit-request rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/lane-status-and-selection.md` | Manual playbook | Selects binary, profile and `clone`, then reads the status |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded selection commands and status output |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Benchmark | Second recorded selection on a signed-in target |

### Related

- [Clone mode](#clone-mode) - The mechanism selected in the recorded runs
- [Attach mode](#attach-mode) - The mechanism that passed on macOS

## Clone mode

**Clone mode (rb mode clone)**

`clone` imports the selected profile into a Bladebro-owned copy that refreshes from the real browser, which can stay open and is never written to.

`clone` imports the selected profile into a Bladebro-owned copy that refreshes from the real browser, which can stay open and is never written to.

The packet names `clone` as the preferred macOS mechanism, and `auto` falls back to it when no debug endpoint is live. The recorded runs show the import working and the reads failing with the Aside browser binary, so on that binary this mechanism is not a working route today. With a Chrome profile, `rb visible off` turns the same lane into a no-window run.

### How It Works

#### Core Behavior

On the first launch after `rb on`, Bladebro imports the selected profile into its own copy and reports the lane `ON`. `rb status` then reads `ACTIVE` with the clone up to date. The copy refreshes automatically when the real browser writes newer logins, cookies or storage. `rb refresh` forces a re-import, and `rb forget` wipes the imported copy.

#### Recorded Results

Both recorded runs used the Aside browser binary and a staged, cookie-only copy of a signed-in Aside profile. The import and the lane switch passed. Every read on the lane then exited 1 with `Chrome launch failed: no page target available`, first on example.com and later on a signed-in site, and neither run retried. The first run's launch log showed DevTools listening while Aside's built-in extensions failed to reach Aside's local service.

#### No-Window Runs

`bladebro rb visible off` launches the clone as `--headless=new`, so a signed-in task leaves the user's screens alone. A run on 2026-12-16 with a Chrome profile opened no window on any screen, and the clone kept the profile's cookies, which a plain copy of a branded Chrome profile loses. Whether a site stays signed in still depends on the source profile holding a live session for it. Put the lane back afterwards with `rb visible on`, `rb off` and `rb forget`, unless the operator wants the clone kept. It is still an `rb` lane, so it runs only on an explicit operator request.

#### Edge Cases

The 2026-12-16 Chrome-profile run launched the clone with no window and kept its cookies. That points to an Aside binary limit behind the recorded read failures rather than a Bladebro defect, though no read on a stock Chromium binary has been recorded to confirm it. Bladebro cannot drive Aside's binary, and headless Aside runs through the hub script `shared/scripts/headless-profile.sh` instead. `BLADE_RB_DEBUG=1` surfaces the browser's own stderr on a launch failure. Attach mode is the route that worked against a signed-in Aside.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | The `clone` mechanism, `rb refresh` and `rb forget` |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The macOS lane guidance |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/lane-on-clone.md` | Manual playbook | Turns the lane on in clone mode |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/real-mode-reads.md` | Manual playbook | Reads and an eval on the cloned lane |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/no-window-clone-run.md` | Manual playbook | A signed-in read on the clone lane with `rb visible off` |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded import, failed reads and the launch log |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Benchmark | The same failure on a signed-in target |

### Related

- [Lane selection and status](#lane-selection-and-status) - Choosing the mechanism
- [Attach mode](#attach-mode) - The mechanism that passed where this one failed

## Attach mode

**Attach mode (--port, rb mode attach)**

Attach drives a browser the caller already runs on a fixed debug port, through the per-command `--port <N>` flag, and leaves that browser open.

Attach drives a browser the caller already runs on a fixed debug port, through the per-command `--port <N>` flag, and leaves that browser open.

Attach uses the running browser's live cookies and sessions. Nothing is copied and no password store is read, and the browser stays caller-owned when Bladebro detaches. It is the mechanism to use whenever the browser must stay open.

### How It Works

#### Core Behavior

The operator starts the browser with a fixed debug port, for example `open -a <browser app> --args --remote-debugging-port=9333`, after quitting it fully. `curl -s http://127.0.0.1:9333/json/version` confirms the port answers. Each Bladebro command then takes `--port 9333`, which drives that running browser and skips Bladebro's own daemon. The installed help lists `--host` beside `--port` for the same purpose. `rb mode attach` selects the same mechanism for the `rb` lane.

#### Recorded Results

Attaching to a running Aside on port 9333 passed in both recorded runs. The first visited example.com only. The second read a signed-in site the operator confirmed. In each run, `see content`, `see model` and one `act eval` returned `ok: true` and exit 0. The first run's eval checked the browser identity, and the second run's eval checked that the title was not a sign-in page. Aside opened the port on its normal profile, which branded Chrome 136 and later refuses.

#### Async & Safety

A fixed port reported `navigator.webdriver` as `false`, while an ephemeral `--remote-debugging-port=0` port makes Chrome report it as `true`. While the port is open, any local process can drive the signed-in browser, so the operator closes it as soon as the reads finish. The reads stay read-only unless the operator asks for more.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | The `attach` mechanism and its guidance |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/attach-read.sh` | Script | Read-only probe and reads against a running browser's port |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/attach-mode-reads.md` | Manual playbook | Attach, read the confirmed site and evaluate its title |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--attach-probe--aside-browser/README.md` | Benchmark | Attach reads on example.com and the `webdriver` check |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Benchmark | Attach reads on a signed-in target |

### Related

- [Clone mode](#clone-mode) - The copy-based mechanism that failed on the same browser
- [Pause, resume and switch back](#pause-resume-and-switch-back) - Handing control back to the operator

## Pause, resume and switch back

**Pause, resume and switch back (rb pause, rb resume, rb off)**

`rb pause` blocks input, navigation, downloads, collection and tab work while reads, waits and eval continue, `rb resume` re-enables input, and `rb off` returns to the agent browser.

`rb pause` blocks input, navigation, downloads, collection and tab work while reads, waits and eval continue, `rb resume` re-enables input, and `rb off` returns to the agent browser.

The pair is how an operator takes over a signed-in browser mid-task while the agent keeps observing. The packet gates every mutation in a signed-in profile behind it.

### How It Works

While paused, input, navigation, history, downloads, collecting and tab operations refuse, and reads, waits and eval stay available. `rb resume` hands the browser back. `rb off` switches the lane off, and the isolated agent browser becomes the default again. The CLI restarts its daemon on a lane change, and a running MCP session relaunches its browser on its next call. `rb off` passed live in both teardown runs. `rb pause` and `rb resume` appear in the upstream documentation and in the installed `bladebro help rb`, and no recorded run exercised them.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | Pause, resume and switch-back behavior |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The rule to gate mutations behind pause and resume |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/lane-off-and-stop.md` | Manual playbook | Turns the lane off during teardown |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Reference | Documents the pause and resume semantics no run has exercised |

### Related

- [Attach mode](#attach-mode) - The working route to a signed-in browser
- [Lane selection and status](#lane-selection-and-status) - Turning the lane on
