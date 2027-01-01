---
title: "mcp-bladebro: Browsers and transport"
description: "Feature catalog for real browser, agent browser and transport."
version: 1.0.5.0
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

# mcp-bladebro: Browsers and transport

[All features](feature-catalog.md) · [Lane selection and status](#lane-selection-and-status) · [Clone mode](#clone-mode) · [Attach mode](#attach-mode) · [Pause, resume and switch back](#pause-resume-and-switch-back) · [Agent-browser isolation](#agent-browser-isolation) · [Page reads](#page-reads) · [Page actions](#page-actions) · [Step plans](#step-plans) · [Marked screenshots](#marked-screenshots) · [Tabs, cookies and sessions](#tabs-cookies-and-sessions) · [CLI lane and output envelope](#cli-lane-and-output-envelope) · [MCP lane through Code Mode](#mcp-lane-through-code-mode)

---

## Lane selection and status

Choose the browser, the profile and the mechanism of the real-browser lane with `rb use`, `rb profile` and `rb mode`. Read the selection with `rb status`. The lane drives the operator's own browser and runs only on an explicit operator request.

**Example:** `rb status`

### How it works

#### The lane

- The real-browser lane drives the operator's own Chromium-family browser and profile on the operator's display, with Bladebro's page injection layer switched off.
- Page perception, refs and actions stay available.

#### Selection

- `rb use` lists the browser installs and `rb use <id>` picks one.
- `rb use --binary <path>` sets a custom binary and `--binary auto` clears it.
- `rb profile` lists profiles and `rb profile <key>` picks one. An absolute profile path also works and `auto` resets to the most recently used profile.
- `rb mode` takes `auto`, `clone`, `profile` or `attach`.
- `rb on` switches the lane on and the CLI restarts its daemon on a lane change.

#### Mechanisms

- `auto`, the default, attaches to a live debug endpoint when one is reachable and otherwise clones.
- `clone` works from a Bladebro-owned copy of the profile.
- `profile` launches on the live profile and needs the browser closed. It is never used on a live branded Chrome 136 or later, which refuses remote debugging on its default data directory.
- `attach` drives a running browser that already exposes a debug endpoint.

#### Status

- `rb status` prints the lane state, such as `STANDBY` before the lane turns on and `ACTIVE` after, plus the binary, profile and mechanism. `--json` gives the same as one object.
- The recorded runs selected the Aside binary, a staged profile copy and `clone`, and that selection passed live, with the status reading `STANDBY` before the lane turned on.
- In the recorded run the status labeled the browser `Google Chrome (Chrome)` even while an Aside binary override was set.

### Limits

- Because the profile can be signed in, nothing in this lane runs until the operator asks for it and picks the browser and profile.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | The `rb` commands, mechanisms and macOS guidance |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The lane table and the explicit-request rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/lane-status-and-selection.md` | Playbook | Selects binary, profile and `clone`, then reads the status |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded selection commands and status output |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Playbook | Second recorded selection on a signed-in target |

### Related

- [Clone mode](#clone-mode) - The mechanism selected in the recorded runs
- [Attach mode](#attach-mode) - The mechanism that passed on macOS

---

## Clone mode

Use `rb mode clone` to work from a Bladebro-owned copy of the selected profile. The copy refreshes from the real browser, which can stay open and is never written to.

**Example:** `rb mode clone`

### How it works

- The packet names `clone` as the preferred macOS mechanism and `auto` falls back to it when no debug endpoint is live.
- On the first launch after `rb on`, Bladebro imports the selected profile into its own copy and reports the lane `ON`. `rb status` then reads `ACTIVE` with the clone up to date.
- The copy refreshes automatically when the real browser writes newer logins, cookies or storage.
- `rb refresh` forces a re-import and `rb forget` wipes the imported copy.
- `bladebro rb visible off` launches the clone as `--headless=new`, so a signed-in task leaves the user's screens alone.
- A run on 2026-12-16 with a Chrome profile opened no window on any screen, and the clone kept the profile's cookies, which a plain copy of a branded Chrome profile loses.
- Whether a site stays signed in still depends on the source profile holding a live session for it.
- Put the lane back afterwards with `rb visible on`, `rb off` and `rb forget`, unless the operator wants the clone kept. It is still an `rb` lane, so it runs only on an explicit operator request.

### Limits

- Both recorded runs used the Aside browser binary and a staged, cookie-only copy of a signed-in Aside profile. The import and the lane switch passed.
- Every read on the lane then exited 1 with `Chrome launch failed: no page target available`, first on example.com and later on a signed-in site, and neither run retried. On that binary this mechanism is not a working route today.
- The first run's launch log showed DevTools listening while Aside's built-in extensions failed to reach Aside's local service.
- The 2026-12-16 Chrome-profile run points to an Aside binary limit behind the recorded read failures rather than a Bladebro defect, though no read on a stock Chromium binary has been recorded to confirm it.
- Bladebro cannot drive Aside's binary and headless Aside runs through the hub script `shared/scripts/headless-profile.sh` instead.
- `BLADE_RB_DEBUG=1` surfaces the browser's own stderr on a launch failure.
- Attach mode is the route that worked against a signed-in Aside.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | The `clone` mechanism, `rb refresh` and `rb forget` |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The macOS lane guidance |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/lane-on-clone.md` | Playbook | Turns the lane on in clone mode |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/real-mode-reads.md` | Playbook | Reads and an eval on the cloned lane |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/no-window-clone-run.md` | Playbook | A signed-in read on the clone lane with `rb visible off` |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded import, failed reads and the launch log |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Playbook | The same failure on a signed-in target |

### Related

- [Lane selection and status](#lane-selection-and-status) - Choosing the mechanism
- [Attach mode](#attach-mode) - The mechanism that passed where this one failed

---

## Attach mode

Drive a browser the caller already runs on a fixed debug port with the per-command `--port <N>` flag. The browser stays open and caller-owned, so this is the mechanism to use whenever the browser must stay open.

**Example:** `curl -s http://127.0.0.1:9333/json/version`

### How it works

- Attach uses the running browser's live cookies and sessions. Nothing is copied and no password store is read, and the browser stays caller-owned when Bladebro detaches.
- The operator starts the browser with a fixed debug port after quitting it fully, for example `open -a <browser app> --args --remote-debugging-port=9333`.
- `curl -s http://127.0.0.1:9333/json/version` confirms the port answers.
- Each Bladebro command then takes `--port 9333`, which drives that running browser and skips Bladebro's own daemon. The installed help lists `--host` beside `--port` for the same purpose.
- `rb mode attach` selects the same mechanism for the `rb` lane.
- Attaching to a running Aside on port 9333 passed in both recorded runs. The first visited example.com only and the second read a signed-in site the operator confirmed.
- In each run `see content`, `see model` and one `act eval` returned `ok: true` and exit 0. The first run's eval checked the browser identity and the second run's eval checked that the title was not a sign-in page.
- Aside opened the port on its normal profile, which branded Chrome 136 and later refuses.

### Limits

- A fixed port reported `navigator.webdriver` as `false`, that is `webdriver=false`, while an ephemeral `--remote-debugging-port=0` port makes Chrome report it as `true`.
- While the port is open, any local process can drive the signed-in browser, so the operator closes it as soon as the reads finish.
- The reads stay read-only unless the operator asks for more.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | The `attach` mechanism and its guidance |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/attach-read.sh` | Code | Read-only probe and reads against a running browser's port |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/real-browser/attach-mode-reads.md` | Playbook | Attach, read the confirmed site and evaluate its title |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--attach-probe--aside-browser/README.md` | Playbook | Attach reads on example.com and the `webdriver` check |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-22--manual-testing-playbook--clickup-real-browser/README.md` | Playbook | Attach reads on a signed-in target |

### Related

- [Clone mode](#clone-mode) - The copy-based mechanism that failed on the same browser
- [Pause, resume and switch back](#pause-resume-and-switch-back) - Handing control back to the operator

---

## Pause, resume and switch back

Take over a signed-in browser mid-task while the agent keeps observing. `rb pause` blocks input while reads continue, `rb resume` hands the browser back and `rb off` returns to the agent browser.

**Example:** `rb pause`

### How it works

- While paused, input, navigation, history, downloads, collecting and tab operations refuse, and reads, waits and eval stay available.
- `rb resume` re-enables input and hands the browser back.
- `rb off` switches the lane off and the isolated agent browser becomes the default again.
- The CLI restarts its daemon on a lane change and a running MCP session relaunches its browser on its next call.
- `rb off` passed live in both teardown runs.
- The packet gates every mutation in a signed-in profile behind this pair.

### Limits

- `rb pause` and `rb resume` appear in the upstream documentation and in the installed `bladebro help rb`, and no recorded run exercised them.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | Pause, resume and switch-back behavior |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The rule to gate mutations behind pause and resume |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/teardown/lane-off-and-stop.md` | Playbook | Turns the lane off during teardown |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | Documents the pause and resume semantics no run has exercised |

### Related

- [Attach mode](#attach-mode) - The working route to a signed-in browser
- [Lane selection and status](#lane-selection-and-status) - Turning the lane on

---

## Agent-browser isolation

Run a task on the Bladebro-owned agent browser, the default lane. Isolate it from ordinary Bladebro data with `BLADE_HOME` or `BLADE_FRESH=1`.

### How it works

#### The default lane

- The agent browser needs no request and touches no personal profile, so it is the lane wherever stealth or a signed-in session is not required.
- Isolation keeps one task's cookies, sessions and artifacts apart from another's.
- Bladebro owns the agent browser and its dedicated profile, and state can persist across orderly shutdowns.
- The default data root on macOS and Linux is `~/.local/state/blade` or a previously used `~/.blade`. `bladebro doctor` prints the root that resolved.
- That folder can hold cookies, session snapshots and page artifacts, so it stays private.
- Every agent-browser probe ran on the owned profile on macOS arm64 and passed.

#### Isolation settings

- `BLADE_HOME` moves the whole data root, including the daemon state, artifacts, sessions and profiles, into another folder.
- `BLADE_FRESH=1` requests an ephemeral profile and `BLADE_LANE=agent` forces the agent lane for one process.
- The installed 4.8.2 help lists `BLADE_HOME` and `BLADE_LANE`. `BLADE_FRESH` comes from the upstream configuration documentation.
- A diagnostics run against an empty `BLADE_HOME` left that folder empty.

### Limits

- These settings are read when the process starts. For the CLI they are set before the daemon starts, and a running daemon keeps its launch settings until `bladebro stop`.
- For MCP they go in the server entry's `env`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Document | The agent-browser default and its isolation settings |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | The environment settings table and the data root |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Code | Runs reads under a scratch `BLADE_HOME` and stops that daemon |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Playbook | First read on the isolated agent browser |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/README.md` | Document | Records the empty-`BLADE_HOME` diagnostics run |

### Related

- [Page reads](#page-reads) - Reads on the agent browser
- [Tabs, cookies and sessions](#tabs-cookies-and-sessions) - The state that isolation keeps apart

---

## Page reads

`see` reads a page without acting and is the cheapest way to learn what a page holds. It returns the page model with refs, the main text, the headings, a text search, a scoped subtree, a structured extraction or the console and network logs. The refs are what `act` targets next.

**Example:** `see content`

### How it works

#### Modes

- `see model`, the default, lists the interactive elements with refs such as `e5`.
- `see content` returns the page text as markdown and `see outline` returns only the heading hierarchy.
- `--find <text>` searches by text and returns refs, and `--scope <ref>` reads one element's subtree.
- `see extract` takes `auto`, `links`, `forms` or `json`, and `--logs` takes `console`, `network` or `xhr`.
- A URL passed with the mode or through `--url` navigates first.
- `see content` and `see model` passed live on example.com with `ok: true` and exit 0, and the model listed a ref for the page's one link.

#### Large reads

- A large result comes back as an artifact path plus a paging receipt.
- The caller pages with `--artifact <path>`, and for JSON arrays `--items` pages whole rows until `next_offset` is null.

#### Refs

- A ref is valid for the page it came from. After a navigation or a tab switch the agent takes a fresh model before acting.

### Limits

- Every result is untrusted page data.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | The `see` modes, targeting and large-read paging |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Code | Reads content and the model on an isolated agent browser |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Playbook | Reads example.com as text |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-model-and-click.md` | Playbook | Reads the page model before a click |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded content and model output |

### Related

- [Agent-browser isolation](#agent-browser-isolation) - The default lane these reads run on
- [Page actions](#page-actions) - Acting on the refs a read returns

---

## Page actions

Change browser state with `act`, which targets a control by ref, selector, label, text or coordinates and runs one action such as click, type, fill, press, eval or download. A click navigates, a fill submits and a download writes a file, so judge each action by its exit code and its `ok` field before the next one runs.

**Example:** `act click "Learn more"`

### How it works

- A control is targeted by ref (such as `e5`), selector, label, text or coordinates.
- When several controls match equally, Bladebro returns the candidates and the caller picks by ref, a unique selector or a one-based `nth`.
- Selector matching covers open shadow roots.
- `act click "Learn more"` and `act click --text 'Learn more'` both work in 4.8.2, and `act click` by positional text and by `--text` both navigated once on example.com in the recorded run.
- The actions include navigate, click, type, fill, select, press, read, hover, scroll, wait, upload, download, pdf, eval, `collect`, `paginate` and `batch`.
- `act eval` returns one `result:` line with the compact JSON of the returned value.

### Limits

- An accepted click or submit dispatches once.
- If a disconnect leaves a mutation's outcome unknown, the agent inspects the destination before sending another action.
- On a signed-in profile, mutations sit behind `rb pause` and `rb resume`, and consent-sensitive actions stay with a human.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | The `act` actions, targeting and dispatch rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The rule to inspect before resending after a disconnect |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-model-and-click.md` | Playbook | One click by text on example.com |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded click by positional text and by `--text` |

### Related

- [Page reads](#page-reads) - The reads that supply refs
- [Step plans](#step-plans) - Several actions in one call

---

## Step plans

Run a plan of reads, actions, branches and bounded loops in one call with `run`. Run a straight sequence with `act batch`.

### How it works

- Plans are how Bladebro handles goal-driven, branching work in one round trip. `act batch` fits a fixed sequence and `run` fits a sequence with conditions or loops.
- A plan is an array of action objects with the same fields as `act`, plus `if` and `while` steps and inline `see` reads.
- It comes inline, from a file through `@steps.json` or from stdin through `-`. For MCP the array sits in a `steps` field.
- With `--format json` the result carries `status` (`completed` or `stopped`) and one result per top-level step.
- A two-step plan that navigates and reads returned `"status":"completed"` with each step `ok` in the recorded run.

### Limits

- A plan validates every static step before the first effect, including branches that are not taken.
- It accepts up to 1,000 static steps and 32 nesting levels.
- A `while` needs a test and a step array and runs at most 100 iterations.
- A malformed step exits 1 with a usage error that names the valid actions.
- A plan stops on the first error and returns the step number plus the page state. Actions that completed before the stop stay in effect.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | Plan validation, limits and the `steps` field for MCP |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/run-step-plan.sh` | Code | Runs a two-step navigate and read plan and checks its status |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/tabs-and-run-plan.md` | Playbook | A two-step plan after a tab list |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded malformed and corrected plan runs |

### Related

- [Page actions](#page-actions) - The single actions a plan strings together
- [Marked screenshots](#marked-screenshots) - Visual capture after a plan

---

## Marked screenshots

Save a PNG of the page with `vision` and get its `image_path`, optionally overlaid with numbered ref badges through `--marks`.

**Example:** `vision --marks --json`

### How it works

- `bladebro vision` always writes a PNG to a file and prints its path, and with `--json` the path sits in `image_path`.
- `--marks` overlays numbered ref badges in the Set-of-Marks style and reports how many elements it marked.
- The badges match the structural model's refs, so an agent can look at the image and then click by ref.
- The PNG lands in the data root's artifacts folder, which can hold page content and stays private.
- `vision --marks --json` passed live with an `image_path` to a PNG and a count of marked elements.

### Limits

- The structural model from `see` is cheaper and gives actionable refs, so vision is the last resort.
- The artifact is checked on disk, by existence, size and file type, rather than trusted from the response.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | The `vision` tool and the `image_path` field |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/examples/agent-browser-read.sh` | Code | Captures a marked PNG and checks its magic bytes |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/vision-marks.md` | Playbook | One marked screenshot of the current page |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded `image_path` and mark count |

### Related

- [Page reads](#page-reads) - The cheaper structural read
- [Tabs, cookies and sessions](#tabs-cookies-and-sessions) - Tab state around a capture

---

## Tabs, cookies and sessions

List and switch tabs, read and set cookies and web storage, save and load named sessions and set resource blocking with `state`.

**Example:** `state tabs`

### How it works

- `state tabs` lists the open tabs and marks the current one with `*`. It passed live with the current tab marked.
- `open-tab`, `switch-tab <id>` and `close-tab <id>` change the tab set, and the ids come from `state tabs`.
- `state cookies` lists cookies for a URL or the current page, and `set-cookie` and `del-cookie` change them.
- `ls` and `ss` list local and session storage, with matching set, remove and clear operations.
- `state save <name>` and `state load <name>` persist and restore cookies and storage as a named session in the data root.
- `state block` sets resource blocking for images, fonts, media and trackers, and `state compress` controls output compression.

### Limits

- A ref taken before a tab switch is stale afterwards.
- A named session is checked for before the data root is removed.
- `state` reads are sensitive. Cookie values, storage contents and saved sessions stay out of the repository and out of replies, and a capture redacts them.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | The `state` tool and its operations |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | The rule to keep cookies, storage and sessions out of replies |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/tabs-and-run-plan.md` | Playbook | Lists tabs before a step plan |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded tab list with the current tab marked |

### Related

- [Agent-browser isolation](#agent-browser-isolation) - Keeping one task's state apart
- [Step plans](#step-plans) - State operations as plan steps

---

## CLI lane and output envelope

Run Bladebro through the `bladebro` CLI, the default transport, with a persistent daemon, a `--json` envelope and exit codes for success, failure and usage errors.

**Example:** `command -v bladebro`

### How it works

#### Lane rule

- The CLI and the MCP server call the same five handlers, so picking the CLI never adds or removes a browser capability. The choice is about transport only: the CLI fits standalone work and Code Mode fits composition with other tools.
- The agent runs `command -v bladebro`, then `bladebro doctor`, then `bladebro --version` before the first action in a session.
- When the binary is present and the doctor passes, the CLI is the transport.
- When the binary is missing or the task needs composition, parallel isolated sessions or an MCP-only capability, the MCP lane takes over.
- When neither works, the agent reports the install command and stops.

#### Daemon lifetime

- The first command starts a background daemon that keeps one browser for every later command.
- `--no-daemon` runs one command with its own browser and `bladebro stop` shuts down the owned daemon and browser.
- A running daemon keeps its launch settings, so it is stopped after a configuration change.

#### Output envelope

- With `--json`, stdout holds one object with `ok`, `is_error` and `text`, plus `image_path` for a saved screenshot. Logs go to stderr.
- Exit code 0 is success. Exit code 1 is a command that ran and failed. Exit code 2 is a usage error such as an unknown flag.
- A failed command's text carries the page state for recovery.
- The live macOS runs judged every CLI result by its exit code and its `ok` field.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Document | Lane rule, detection order and the exit-code rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Document | CLI results, daemon lifetime and configuration |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Playbook | Checks the JSON envelope and exit code on a live read |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded envelopes and exit codes from the macOS run |

### Related

- [MCP lane through Code Mode](#mcp-lane-through-code-mode) - The fallback transport through Code Mode

---

## MCP lane through Code Mode

Reach the same five tools through `bladebro mcp`, a local stdio server, from Code Mode through the registered `bladebro` manual with synchronous calls. It changes the transport, not the capability. It is the route when the binary is unavailable to the caller or when browser work has to chain with other Code Mode tools or run in parallel isolated sessions.

**Example:** `search_tools("bladebro")`

### How it works

#### The manual

- `.utcp_config.json` carries one manual named `bladebro`: a stdio server that runs `bladebro mcp` with an empty `env`, because the server needs no credential.
- The packet states the exact JSON once, in `assets/utcp-bladebro-manual.md`, and checks it with `jq` instead of adding it again.
- Over stdio, `tools/list` names act, see, state, run and vision.

#### Discovery before invocation

1. Run `list_tools()` or `search_tools("bladebro")` in a Code Mode session that loaded the manual.
2. Run `tool_info()` on the match.
3. Call the `Access as:` form it prints.

- The live macOS run found `bladebro.bladebro_{act,see,state,run,vision}`, and a live `bladebro_see` call returned the example.com text.

#### Synchronous calls

- A tool call returns its result directly, so a call is written as `return bladebro.bladebro_see({...})`.
- On an earlier Code Mode server build a call written with `await` failed with `await is only valid in async functions`. `@utcp/code-mode` 1.2.12 wraps the code in an async function and accepts it.
- Browser work sits in `try/finally` so the stdio process closes.

#### Parallel isolated sessions

- Each MCP server process owns one Bladebro data root.
- Parallel isolated sessions need one process per `BLADE_HOME` or `BLADE_FRESH=1`.

### Limits

- Names can change with the installed version, so they are confirmed in every session rather than hardcoded.
- Launching through `npx -y bladebro@4.8.2 mcp` pulls the package at launch, which counts as an install and needs an operator yes.
- A second manual for parallel isolated sessions is an operator-approved configuration change, and none is registered.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/mcp-wiring.md` | Document | The manual, discovery steps and parallel sessions |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/assets/utcp-bladebro-manual.md` | Document | The registered manual JSON, stated once |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Code | Read-only stdio handshake and manual check |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/mcp-lane/mcp-tools-and-code-mode.md` | Playbook | Stdio tool list, Code Mode discovery and one live call |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Playbook | Recorded discovery output and the synchronous-call finding |

### Related

- [CLI lane and output envelope](#cli-lane-and-output-envelope) - The default CLI transport
