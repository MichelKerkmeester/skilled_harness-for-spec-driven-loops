---
title: "mcp-bladebro: AGENT BROWSER"
description: "Feature catalog for the AGENT BROWSER category of the mcp-bladebro skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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
---

# mcp-bladebro: AGENT BROWSER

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
