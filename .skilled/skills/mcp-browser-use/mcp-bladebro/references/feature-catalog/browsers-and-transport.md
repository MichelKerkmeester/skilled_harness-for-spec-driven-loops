---
title: "mcp-bladebro: BROWSERS AND TRANSPORT"
description: "Feature catalog for REAL BROWSER, AGENT BROWSER and TRANSPORT."
version: 1.0.4.0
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
  - "agent-browser isolation"
  - "bladebro agent browser"
  - "blade_home"
  - "blade_fresh"
  - "page reads"
  - "bladebro see"
  - "bladebro see content"
  - "bladebro see model"
  - "page actions"
  - "bladebro act"
  - "bladebro act click"
  - "bladebro act eval"
  - "step plans"
  - "bladebro run"
  - "bladebro run plan"
  - "bladebro act batch"
  - "marked screenshots"
  - "bladebro vision"
  - "bladebro vision marks"
  - "bladebro screenshot"
  - "tabs, cookies and sessions"
  - "bladebro state"
  - "bladebro state tabs"
  - "bladebro named sessions"
  - "cli lane and output envelope"
  - "bladebro cli"
  - "bladebro json output"
  - "bladebro exit codes"
  - "mcp lane through code mode"
  - "bladebro mcp"
  - "bladebro code mode"
  - "bladebro call_tool_chain"
---

# mcp-bladebro: BROWSERS AND TRANSPORT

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

## Agent-browser isolation

**Agent-browser isolation (BLADE_HOME, BLADE_FRESH)**

The Bladebro-owned agent-browser profile is the default lane, and `BLADE_HOME` or `BLADE_FRESH=1` isolates a task from ordinary Bladebro data.

The Bladebro-owned agent-browser profile is the default lane, and `BLADE_HOME` or `BLADE_FRESH=1` isolates a task from ordinary Bladebro data.

The agent browser needs no request and touches no personal profile, so it is the lane wherever stealth or a signed-in session is not required. Isolation keeps one task's cookies, sessions and artifacts apart from another's.

### How It Works

#### Core Behavior

Bladebro owns the agent browser and its dedicated profile, and state can persist across orderly shutdowns. The default data root on macOS and Linux is `~/.local/state/blade`, or a previously used `~/.blade`. `bladebro doctor` prints the root that resolved. That folder can hold cookies, session snapshots and page artifacts, so it stays private.

#### Configuration

`BLADE_HOME` moves the whole data root, including the daemon state, artifacts, sessions and profiles, into another folder. `BLADE_FRESH=1` requests an ephemeral profile. `BLADE_LANE=agent` forces the agent lane for one process. The installed 4.8.2 help lists `BLADE_HOME` and `BLADE_LANE`. `BLADE_FRESH` comes from the upstream configuration documentation.

#### Edge Cases

These settings are read when the process starts. For the CLI they are set before the daemon starts, and a running daemon keeps its launch settings until `bladebro stop`. For MCP they go in the server entry's `env`. A diagnostics run against an empty `BLADE_HOME` left that folder empty.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | The agent-browser default and its isolation settings |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | The environment settings table and the data root |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Script | Runs reads under a scratch `BLADE_HOME` and stops that daemon |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Manual playbook | First read on the isolated agent browser |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/README.md` | Reference | Records the empty-`BLADE_HOME` diagnostics run |

### Related

- [Page reads](#page-reads) - Reads on the agent browser
- [Tabs, cookies and sessions](#tabs-cookies-and-sessions) - The state that isolation keeps apart

## Page reads

**Page reads (see)**

`see` reads a page without acting, returning the page model with refs, the main text, headings, text search, a scoped subtree, structured extraction or console and network logs.

`see` reads a page without acting, returning the page model with refs, the main text, headings, text search, a scoped subtree, structured extraction or console and network logs.

`see` is the cheapest way to learn what a page holds, and the refs it returns are what `act` targets next. Every result is untrusted page data.

### How It Works

#### Modes

`see model`, the default, lists the interactive elements with refs such as `e5`. `see content` returns the page text as markdown, and `see outline` returns only the heading hierarchy. `--find <text>` searches by text and returns refs, and `--scope <ref>` reads one element's subtree. `see extract` takes `auto`, `links`, `forms` or `json`, and `--logs` takes `console`, `network` or `xhr`. A URL passed with the mode, or through `--url`, navigates first.

#### Large Reads

A large result comes back as an artifact path plus a paging receipt. The caller pages with `--artifact <path>`, and for JSON arrays `--items` pages whole rows until `next_offset` is null.

#### Refs

A ref is valid for the page it came from. After a navigation or a tab switch the agent takes a fresh model before acting.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | The `see` modes, targeting and large-read paging |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Script | Reads content and the model on an isolated agent browser |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Manual playbook | Reads example.com as text |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-model-and-click.md` | Manual playbook | Reads the page model before a click |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded content and model output |

### Related

- [Agent-browser isolation](#agent-browser-isolation) - The default lane these reads run on
- [Page actions](#page-actions) - Acting on the refs a read returns

## Page actions

**Page actions (act)**

`act` targets a control by ref, selector, label, text or coordinates and runs one action, such as click, type, fill, press, eval or download.

`act` targets a control by ref, selector, label, text or coordinates and runs one action, such as click, type, fill, press, eval or download.

`act` is the tool that changes browser state. A click navigates, a fill submits and a download writes a file, so each action is judged by its exit code and its `ok` field before the next one runs.

### How It Works

#### Targeting

A control is targeted by ref (such as `e5`), selector, label, text or coordinates. When several controls match equally, Bladebro returns the candidates, and the caller picks by ref, a unique selector or a one-based `nth`. Selector matching covers open shadow roots. `act click "Learn more"` and `act click --text 'Learn more'` both work in 4.8.2.

#### Actions

The actions include navigate, click, type, fill, select, press, read, hover, scroll, wait, upload, download, pdf, eval, `collect`, `paginate` and `batch`. `act eval` returns one `result:` line with the compact JSON of the returned value.

#### Async & Safety

An accepted click or submit dispatches once. If a disconnect leaves a mutation's outcome unknown, the agent inspects the destination before sending another action. On a signed-in profile, mutations sit behind `rb pause` and `rb resume`, and consent-sensitive actions stay with a human.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | The `act` actions, targeting and dispatch rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The rule to inspect before resending after a disconnect |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-model-and-click.md` | Manual playbook | One click by text on example.com |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded click by positional text and by `--text` |

### Related

- [Page reads](#page-reads) - The reads that supply refs
- [Step plans](#step-plans) - Several actions in one call

## Step plans

**Step plans (run)**

`run` executes a plan of reads, actions, branches and bounded loops in one call, and `act batch` runs a straight sequence.

`run` executes a plan of reads, actions, branches and bounded loops in one call, and `act batch` runs a straight sequence.

Plans are how Bladebro handles goal-driven, branching work in one round trip. `act batch` fits a fixed sequence, and `run` fits a sequence with conditions or loops.

### How It Works

#### Core Behavior

A plan is an array of action objects, with the same fields as `act`, plus `if` and `while` steps and inline `see` reads. It comes inline, from a file through `@steps.json` or from stdin through `-`. For MCP, the array sits in a `steps` field. With `--format json` the result carries `status` (`completed` or `stopped`) and one result per top-level step.

#### Quality Gates

A plan validates every static step before the first effect, including branches that are not taken. It accepts up to 1,000 static steps and 32 nesting levels. A `while` needs a test and a step array and runs at most 100 iterations. A malformed step exits 1 with a usage error that names the valid actions.

#### Edge Cases

A plan stops on the first error and returns the step number plus the page state. Actions that completed before the stop stay in effect.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | Plan validation, limits and the `steps` field for MCP |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/run-step-plan.sh` | Script | Runs a two-step navigate and read plan and checks its status |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/tabs-and-run-plan.md` | Manual playbook | A two-step plan after a tab list |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded malformed and corrected plan runs |

### Related

- [Page actions](#page-actions) - The single actions a plan strings together
- [Marked screenshots](#marked-screenshots) - Visual capture after a plan

## Marked screenshots

**Marked screenshots (vision)**

`vision` saves a PNG and returns its `image_path`, optionally overlaid with numbered ref badges through `--marks`.

`vision` saves a PNG and returns its `image_path`, optionally overlaid with numbered ref badges through `--marks`.

The badges match the structural model's refs, so an agent can look at the image and then click by ref. The PNG lands in the data root's artifacts folder, which can hold page content and stays private.

### How It Works

`bladebro vision` always writes a PNG to a file and prints its path, and with `--json` the path sits in `image_path`. `--marks` overlays numbered ref badges in the Set-of-Marks style and reports how many elements it marked. The structural model from `see` is cheaper and gives actionable refs, so vision is the last resort. The artifact is checked on disk, by existence, size and file type, rather than trusted from the response.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | The `vision` tool and the `image_path` field |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Script | Captures a marked PNG and checks its magic bytes |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/vision-marks.md` | Manual playbook | One marked screenshot of the current page |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded `image_path` and mark count |

### Related

- [Page reads](#page-reads) - The cheaper structural read
- [Tabs, cookies and sessions](#tabs-cookies-and-sessions) - Tab state around a capture

## Tabs, cookies and sessions

**Tabs, cookies and sessions (state)**

`state` lists and switches tabs, reads and sets cookies and web storage, saves and loads named sessions, and sets resource blocking.

`state` lists and switches tabs, reads and sets cookies and web storage, saves and loads named sessions, and sets resource blocking.

`state` reads are sensitive. Cookie values, storage contents and saved sessions stay out of the repository and out of replies, and a capture redacts them.

### How It Works

#### Tabs

`state tabs` lists the open tabs and marks the current one with `*`. `open-tab`, `switch-tab <id>` and `close-tab <id>` change the tab set, and the ids come from `state tabs`. A ref taken before a tab switch is stale afterwards.

#### Cookies and Storage

`state cookies` lists cookies for a URL or the current page, and `set-cookie` and `del-cookie` change them. `ls` and `ss` list local and session storage, with matching set, remove and clear operations.

#### Sessions and Control

`state save <name>` and `state load <name>` persist and restore cookies and storage as a named session in the data root. `state block` sets resource blocking for images, fonts, media and trackers, and `state compress` controls output compression. A named session is checked for before the data root is removed.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | The `state` tool and its operations |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The rule to keep cookies, storage and sessions out of replies |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/tabs-and-run-plan.md` | Manual playbook | Lists tabs before a step plan |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded tab list with the current tab marked |

### Related

- [Agent-browser isolation](#agent-browser-isolation) - Keeping one task's state apart
- [Step plans](#step-plans) - State operations as plan steps

## CLI lane and output envelope

**CLI lane and output envelope (bladebro)**

The `bladebro` CLI is the default transport, with a persistent daemon, a `--json` envelope carrying `ok`, `is_error` and `text`, and exit codes 0, 1 and 2.

The `bladebro` CLI is the default transport, with a persistent daemon, a `--json` envelope carrying `ok`, `is_error` and `text`, and exit codes 0, 1 and 2.

The CLI and the MCP server call the same five handlers, so picking the CLI never adds or removes a browser capability. The choice is about transport only: the CLI fits standalone work, and Code Mode fits composition with other tools.

### How It Works

#### Lane Rule

The agent runs `command -v bladebro`, then `bladebro doctor`, then `bladebro --version` before the first action in a session. When the binary is present and the doctor passes, the CLI is the transport. When the binary is missing, or the task needs composition, parallel isolated sessions or an MCP-only capability, the MCP lane takes over. When neither works, the agent reports the install command and stops.

#### Daemon Lifetime

The first command starts a background daemon that keeps one browser for every later command. `--no-daemon` runs one command with its own browser. `bladebro stop` shuts down the owned daemon and browser. A running daemon keeps its launch settings, so it is stopped after a configuration change.

#### Output Envelope

With `--json`, stdout holds one object with `ok`, `is_error` and `text`, plus `image_path` for a saved screenshot. Logs go to stderr. Exit code 0 is success, 1 is a command that ran and failed, and 2 is a usage error such as an unknown flag. A failed command's text carries the page state for recovery.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | Lane rule, detection order and the exit-code rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | CLI results, daemon lifetime and configuration |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Manual playbook | Checks the JSON envelope and exit code on a live read |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded envelopes and exit codes from the macOS run |

### Related

- [MCP lane through Code Mode](#mcp-lane-through-code-mode) - The fallback transport through Code Mode

## MCP lane through Code Mode

**MCP lane through Code Mode (bladebro mcp)**

`bladebro mcp` is a local stdio server with the same five tools, reached from Code Mode through the registered `bladebro` manual with synchronous calls.

`bladebro mcp` is a local stdio server with the same five tools, reached from Code Mode through the registered `bladebro` manual with synchronous calls.

The MCP lane changes the transport, not the capability. It is the route when the binary is unavailable to the caller, or when browser work has to chain with other Code Mode tools or run in parallel isolated sessions.

### How It Works

#### The Manual

`.utcp_config.json` carries one manual named `bladebro`: a stdio server that runs `bladebro mcp` with an empty `env`, because the server needs no credential. The packet states the exact JSON once, in `assets/utcp-bladebro-manual.md`, and checks it with `jq` instead of adding it again. Launching through `npx -y bladebro@4.8.2 mcp` pulls the package at launch, which counts as an install and needs an operator yes.

#### Discovery Before Invocation

A Code Mode session that loaded the manual runs `list_tools()` or `search_tools("bladebro")`, then `tool_info()` on the match, and calls the `Access as:` form it prints. The live macOS run found `bladebro.bladebro_{act,see,state,run,vision}`. Names can change with the installed version, so they are confirmed in every session rather than hardcoded.

#### Synchronous Calls

A tool call returns its result directly, so a call is written as `return bladebro.bladebro_see({...})`. On an earlier Code Mode server build a call written with `await` failed with `await is only valid in async functions`. `@utcp/code-mode` 1.2.12 wraps the code in an async function and accepts it. Browser work sits in `try/finally` so the stdio process closes.

#### Parallel Isolated Sessions

Each MCP server process owns one Bladebro data root. Parallel isolated sessions need one process per `BLADE_HOME` or `BLADE_FRESH=1`. A second manual for that purpose is an operator-approved configuration change, and none is registered.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/mcp-wiring.md` | Shared | The manual, discovery steps and parallel sessions |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/assets/utcp-bladebro-manual.md` | Shared | The registered manual JSON, stated once |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Script | Read-only stdio handshake and manual check |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/mcp-lane/mcp-tools-and-code-mode.md` | Manual playbook | Stdio tool list, Code Mode discovery and one live call |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded discovery output and the synchronous-call finding |

### Related

- [CLI lane and output envelope](#cli-lane-and-output-envelope) - The default CLI transport
