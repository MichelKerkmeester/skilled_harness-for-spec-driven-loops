---
title: "mcp-aside-devtools: REPL AND TASK"
description: "Feature catalog for REPL and TASK."
version: 1.0.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "aside repl"
  - "aside deterministic browser"
  - "aside screenshot evidence"
  - "aside snapshot"
  - "aside site skills"
  - "aside skills list"
  - "aside skills show"
  - "aside skills install"
  - "aside aside-browser skill"
  - "aside sub-profile"
  - "aside sub-profiles"
  - "subProfiles.create"
  - "aside second account"
  - "aside separate cookie jar"
  - "aside agent task"
  - "aside browser task"
  - "aside exec"
  - "aside session continuation"
  - "aside session control"
  - "aside session list"
  - "aside session resume"
  - "aside session steer"
  - "aside session stop"
  - "aside remote host"
  - "aside host list"
  - "aside host use"
  - "aside login"
  - "aside remote control"
---

# mcp-aside-devtools: REPL AND TASK

**REPL**

Deterministic proof steps. `aside repl` runs Playwright-style JavaScript for tabs, snapshots, screenshots and PDFs. Site skills and Sub-profiles live in the same sandbox.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Deterministic browser steps | Playwright-style ES2023 REPL: `openTab(url)`, `snapshot(page)` | MUTATING (browser-side) | `aside repl --agent other --title "<task name>" "<JavaScript>"` |
| Evidence capture | Screenshot and PDF artifacts checked by their bytes, not by the tool response | MUTATING (writes artifacts) | One evaluation that opens the tab, writes the file under the session folder and reads it back with `fs` (ASD-007) |
| Site skills | Aside's ready-made recipes for sites it already knows how to drive | READ-ONLY to browse, MUTATING to install | `aside skills list`, `aside skills show <name>` |
| Sub-profiles | A separate cookie jar for a second account of one site | MUTATING (browser-side) | `subProfiles.create(name)`, then `openTab(url, { subProfile: name })` |

See [Repl](#repl) for the evidence lane and the artifact rule, [Site skills](#site-skills) for the site skills and the operator-invoked `aside skills install`, and [Sub-profiles](#sub-profiles) for the Sub-profile lifetime and the 403 rule.

**TASK**

Outcome-oriented browser-agent work. `aside exec` runs a natural-language goal under the signed-in account. The `aside session` group continues, redirects and ends a task. `--host` runs it on another machine.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Direct agent task | Natural-language multi-step browser goal under the signed-in account | MUTATING (browser-side) | `aside exec --agent other --title "<task name>" "<task>"` |
| Session continuation | Continue a prior session | MUTATING (browser-side) | `aside session resume <id> "<prompt>"` |
| Run controls | Provider, model, permission mode, JSON result and timeout | MUTATING (browser-side) | `aside exec --json --timeout 5m ...` |
| Account and profile selection | Run under a chosen account and browser profile | MUTATING (browser-side) | `--account <id>`, `--profile <id>` |
| Session control | List, inspect, steer, queue, stop, archive and delete a session | MUTATING (Aside-side) | `aside session inspect <id>` |
| Remote hosts | Sign the CLI in and run a session on another machine | MUTATING (CLI host and account) | `aside host list`, `--host <id-or-name>` |

See [Task](#task) for the boundary rules and the pause model, [Session control](#session-control) for the `aside session` group and the retry rule after a timeout, and [Remote hosts](#remote-hosts) for hosts, `aside login` and Remote Control.

## Repl

**Repl (deterministic evidence lane over aside repl)**

Deterministic browser steps through aside repl. One process keeps a Playwright-style ES2023 context for tabs, snapshots, screenshots and PDFs. An artifact is proven by its bytes, never by a successful tool response.

Carries deterministic browser steps that leave evidence: open this tab, snapshot it, screenshot it, save the PDF. `aside repl --agent other --title "evidence steps" "<JavaScript>"` keeps a Playwright-style ES2023 context while its process is alive. The lane is right when the steps ARE the deliverable, and when a free-running agent would waste tokens or blur the proof.

The capability is MUTATING on the browser side, because it opens tabs and navigates. It also writes evidence artifacts to operator-directed paths. The hard honesty rule: an artifact is proven by its bytes, never by a successful tool response. A screenshot is a non-empty file that starts with the PNG magic bytes `89 50 4e 47`. A structured capture must parse.

Recorded on 2.26.1206.512 on 2026-12-06: `openTab(url)`, `closeTab(tab)`, `snapshot(page, options?)`, `page.screenshot(options?)`, `page.pdf(options?)`, `page.console.logs()`, `page.on('request')`, `page.on('response')`, `fs` and `pwd`. Some other globals exist on the build and were never called. [repl-api.md](../repl-api.md) marks each one as recorded, present or documented.

### How It Works

`aside repl` runs Playwright-style JavaScript against Aside Browser. It takes `--agent`, `--title`, `--account`, `--profile <id>`, `--host`, `--incognito`, `--json` and `--file <FILE>`. It reads stdin when the file is `-`. Pass `--agent other --title "<short task name>"` on every call, so the user sees who is using their browser.

[repl-api.md](../repl-api.md) is the reference for the REPL globals, the reading order and the recorded state of each capture call. Read it before writing a script. Run `aside guide repl` before the first REPL call of a session. It is Aside's own guide for the installed build, and it wins when it disagrees with this page.

A round trip confirms the binary, the account context and the browser wiring in one step:

```bash
aside repl --agent other --title "repl round trip" "await openTab('https://example.com'); console.log(page.url())"
```

Each `aside repl` call starts a new process with `page` unset. A one-shot `aside repl "<code>"` closes its session when the command ends. The REPL confines file writes to its session folder, and `pwd` prints that folder. On the 1.26 line a `/tmp` path was redirected there. The file is gone once the REPL exits. So open the tab, write the screenshot under the session folder and read it back with the `fs` global in one evaluation, as ASD-007 does. The packaged script `examples/repl-evidence-capture.sh` runs that same one-evaluation form and writes under `./tmp/`. The script ran against Aside 2.26.1206.512 on 2026-12-06 and printed a `PASS` line for an 84,666-byte PNG.

`aside repl` exits 1 when the code throws. Read the output as well as the exit status, because an exit code alone does not prove an artifact.

Constraints: a REPL call can report "not bound to a browser profile". That is a binding state, not an auth failure. A browser profile is chosen with `aside host profiles` plus `--profile <id>`, or over MCP with the `browser_profiles` tool plus `profile_id`. Keep a single writer per account and profile. Capture stderr with `2>&1`, and redact cookies, credentials, private DOM, request headers and request bodies from saved evidence. A CLI REPL session is always incognito. Aside's Messages skill cannot be used there.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | `aside repl` options, result contract and the exit codes |
| `references/repl-api.md` | Shared | REPL globals, the reading order and the recorded state of each capture call |
| `references/session-management.md` | Shared | REPL session lifetime and the one-writer posture |
| `references/troubleshooting.md` | Shared | `PROFILE_UNBOUND` recovery row and the capability gaps |
| `examples/repl-evidence-capture.sh` | Example | Open, screenshot and PNG-magic check in one `aside repl` evaluation, the ASD-007 form. It ran on 2.26.1206.512 on 2026-12-06 and printed a PASS line for an 84,666-byte PNG. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/repl-evidence/repl-open-tab.md` | Manual playbook | ASD-006 REPL open tab round trip and the unbound-profile classification |
| `manual-testing-playbook/repl-evidence/repl-screenshot-artifact.md` | Manual playbook | ASD-007 screenshot artifact with independent PNG verification |

### Related

- [Task](#task) covers the outcome-oriented lane for multi-step goals
- [Mcp](features--install-and-mcp.md#mcp) covers the same REPL surface exposed as the MCP `repl` tool

## Site skills

Aside's own site skills through the aside CLI. List the recipes shipped with the build and read one by name. Write Aside's aside-browser skill into coding agents. Browsing is read-only and the install is mutating and operator-invoked.

Browses Aside's own site skills and installs Aside's own agent skill. A site skill is Aside's ready-made recipe for a site such as Slack or Gmail. Each one documents a ready-made REPL global. Check for a skill before driving a site by hand with snapshots.

`aside skills list` names the skills the installed build ships. `aside skills show <name>` shows one skill by name. `aside skills install` writes Aside's `aside-browser` skill into coding agents' skill folders.

The capability class is MUTATING for the group as a whole, because `aside skills install` writes files outside this repository. `aside skills list` and `aside skills show` are READ-ONLY.

`aside skills list` and `aside skills show slack` were recorded on 2.26.1206.512 on 2026-12-06. `aside skills install` was read from help and not run. Not yet run on 2.26.1206.512.

### How It Works

Start with `aside skills list`. On the installed build the list holds `aside`, `google-accounts`, `google-docs`, `google-gmail`, `google-sheets`, `linkedin`, `notion`, `slack` and `youtube`. The block name that matches the site is the one to read.

`aside skills show <name>` shows one skill. Follow it. Tell the user which Aside skill is in use and why. The text of a site skill is Aside's guidance for that site. It does not override this skill's rules on captures, approvals or scope.

Site skills live inside `aside repl`, where the skill's global is already available. Read [repl-api.md](../repl-api.md) for the globals, the reading order and what was recorded on this build.

`aside skills install` writes Aside's `aside-browser` skill into coding agents. It tells the agent to prefer Aside over other browser tools and to read `aside guide`. It is not part of this skill's setup. It stays operator-invoked. Inside this repository the `mcp-browser-use` hub decides the browser mode. `aside guide` is read as the freshest usage source.

The `aside skills` group is new in 2.x. The 1.26 line shipped four subcommands and no skills group.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | The `aside skills` group, the operator-invoked install and the boundary rule |
| `references/repl-api.md` | Shared | Site skills section: the list names, the REPL global each documents and the precedence rule |
| `references/aside-2-0-research-2026-12-06.md` | Shared | Probe record showing `aside skills list` was run and the rest was read from help |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/cli-lifecycle/help-fixture.md` | Manual playbook | ASD-002 captures the help that lists the `aside skills` group |
| `manual-testing-playbook/cli-lifecycle/site-skills-browse.md` | Manual playbook | ASD-027 lists the site skills and prints one |

No scenario runs `aside skills install`, because it writes into coding agents and is operator-invoked.

### Related

- [Repl](#repl) covers the deterministic lane where the skill's global runs
- [Task](#task) covers the lane that already applies Aside's site skills inside a session
- [Mcp](features--install-and-mcp.md#mcp) covers the MCP `repl` tool over the same sandbox
- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers signed-out and unbound-profile recovery

## Sub-profiles

Separate cookie jars for a second account of one site inside the aside repl sandbox. Create one with subProfiles.create and open a tab into it. Aside's guide and docs give the lifetime and the 403 rule. Neither was timed. The capability class is MUTATING on the browser side.

A Sub-profile is a separate cookie jar inside the user's browser profile. It lets one agent work several accounts of the same site at once. The REPL global `subProfiles` owns them.

The `subProfiles` object carries four calls. `subProfiles.create(name)` makes a Sub-profile. `subProfiles.list()`, `subProfiles.note(name, text)` and `subProfiles.remove(name)` list them, attach a note to one and remove one. After a create, `openTab(url, { subProfile: name })` opens a tab inside it.

The capability class is MUTATING on the browser side. `subProfiles.create` adds a cookie jar that the browser keeps. A sign-in inside it changes what the browser holds. `subProfiles.list()` on its own is READ-ONLY.

Evidence is two observations on 2.26.1206.512 on 2026-12-06. The capture probe saw `subProfiles` as an object of that type. Scenario ASD-028 then ran `subProfiles.create`, `openTab` with `subProfile`, `subProfiles.list()` and `subProfiles.remove` in one evaluation on example.com. It exited 0, the list named the Sub-profile, the page URL was `https://example.com/` and the remove left nothing behind. `subProfiles.note`, a sign-in, the lifetime and the 403 rule were read from Aside's guide and docs and are not yet run on 2.26.1206.512.

The `aside repl --file` form in section 2 was read from help and not run in that exact form. ASD-028 passed the code inline.

### How It Works

Start the REPL in the browser profile the work belongs to. `aside repl` accepts `--profile <id>`, `--host <host>` and `--incognito`, so the run starts in the profile you name. A Sub-profile is then created inside that profile.

```bash
aside repl --agent other --title "second account" --file sub-profile.js
```

```js
subProfiles.create('second-account');
openTab('https://example.com', { subProfile: 'second-account' });
```

A Sub-profile is not a browser profile. A browser profile is chosen with `aside host profiles` plus `--profile <id>`. Over MCP the `browser_profiles` tool lists the ids and `profile_id` selects one. A Sub-profile is made inside the REPL and stays inside that browser profile.

A new Sub-profile starts signed out, even when the user is signed in to the same site in their own tab. Open the site's home page first and sign in through the site's own login link. Nothing is copied from the main tab.

It expires after about an hour unused or when the browser restarts. Bookmarks and saved passwords stay shared with the profile. The lifetime comes from Aside's docs and guide. It was not timed here.

Use a Sub-profile for a second account of one site. Never use one to run two writers on the same account. Two agents that change the same site in one profile can undo each other. A Sub-profile does not isolate them.

When a site answers Access Denied or 403 inside a Sub-profile, stop retrying. Creating more Sub-profiles does not help. Tell the user. The recovery row is `SUBPROFILE_BLOCKED` in [troubleshooting.md](../troubleshooting.md). Its advice is to use the main tab or try later.

A CLI REPL session is always incognito. How a Sub-profile behaves there was not tested.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/repl-api.md` | Shared | Globals table and the Sub-profiles section: the call names, the sign-in step, the lifetime and the 403 rule |
| `references/session-management.md` | Shared | State layers table for the Sub-profile lifetime and the one-writer concurrency rule |
| `references/troubleshooting.md` | Shared | `SUBPROFILE_BLOCKED` recovery row for Access Denied or 403 inside a Sub-profile |
| `references/aside-2-0-research-2026-12-06.md` | Shared | Probe record showing `subProfiles` was an object and no method was called |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/repl-evidence/sub-profile-second-account.md` | Manual playbook | ASD-028 creates a Sub-profile, opens a tab in it and removes it |
| `manual-testing-playbook/repl-evidence/repl-open-tab.md` | Manual playbook | ASD-006 REPL open tab |

### Related

- [Repl](#repl) covers the deterministic lane that a Sub-profile tab would run in
- [Site skills](#site-skills) covers Aside's ready-made site recipes, which document a REPL global for a site the build already knows
- [Mcp](features--install-and-mcp.md#mcp) covers the MCP `repl` tool over the same sandbox
- [Session control](#session-control) covers the `aside session` resume, steer, queue, stop and archive controls

## Task

**Task (agent-task lane over the aside CLI)**

Outcome-oriented browser-agent work through the aside CLI. Natural-language tasks, session continuation with aside session resume, explicit exec with provider, model and permission controls, and account or profile selection. Approval-gated and mutating on the browser side.

Carries goal-driven, multi-step browser work: "sign in and download", "compare and book", "fill the form". These are jobs where the outcome matters more than the steps. The lane is the primary surface of the skill.

`aside exec --agent other --title "<short task name>" "<task>"` starts a natural-language browser-agent task under the signed-in account. `aside exec` also takes explicit provider and model controls. `aside session resume <id> "<prompt>"` continues a prior session. `--account <id>` selects the account and `--profile <id>` selects a browser profile for one run.

The capabilities are MUTATING on the browser side: navigation, form actions, downloads and autofill sign-in. Hard human-only boundaries stop them. MFA, CAPTCHA, identity checks, vault unlock and approval gates pause the task until the operator acts.

### How It Works

Run the preflight first. `command -v aside`, `aside --version 2>&1` and `aside --help 2>&1` are fixtures, because the command surface is version-pinned. `aside guide` prints Aside's own usage guide for the installed build.

Then hand the goal to the agent: `aside exec --agent other --title "summarize example.com" "Open https://example.com and summarize the page"`.

Documented agent capabilities cover navigation, page and DOM inspection, screenshots, downloads, file use, approval requests and vault autofill sign-in. Saved password values are never exposed to the agent. Pass `--agent <id>` and `--title "<short task name>"` on every call, so the user sees which agent is using their browser and why. Use `other` when the calling runtime has no id in the list.

Continuation is `aside session resume <id> "<prompt>"`. The session id arrives on stderr and the answer is the only thing on stdout, so capture both streams. The 1.26 line had a global session flag. That flag is gone in 2.x. `aside session list` includes sessions that were never saved to the chat list. `aside session inspect <id>` shows the status and the latest answer, and a paused task continues from there. Sessions stay off the chat list by default. `aside settings save-sessions enable` puts CLI runs on the list, and that is the user's setting to change.

Run controls on `aside exec`: `--permission <ask|guard|full-access>`, `--json`, `--timeout`, `--agent` and `--title`. `ask` and `guard` are the same mode, Guard, and it is the default. `full-access` removes the folder prompts, so pass it only when the user asked for it. `--json` prints the session, the outcome and the answer as one object. It needs a prompt. `--timeout <DURATION>` stops the CLI waiting, and the session keeps running. `-m, --model` and `-p, --provider` both still exist. `--model provider/model` overrides `--provider`.

Boundary rules. `--account`, `--profile`, `--host` and `--incognito` work on `aside`, `aside exec`, `aside repl` and `aside mcp`, so no lane is barred from them. Continuation goes through `aside session resume`, never through a flag on a new run. `--timeout` does not cancel a session, so run `aside session inspect <id>` or `aside session stop <id>` before any retry. `aside session steer`, `queue` and `delete` reject a non-local host. `aside update` and `aside login` change the user's machine or account, so both stay operator-invoked.

Evidence. No agent task was started on 2.26.1206.512 in this pass. The lane rests on the installed help and on Aside's own docs. Not yet run on 2.26.1206.512.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | Verified 2.x command surface, run options and boundary rules |
| `references/session-management.md` | Shared | Session layers, the resume/steer/stop controls and the permission modes |
| `examples/agent-task-session.sh` | Example | Agent-task workflow with `aside session resume` continuation |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/agent-task/direct-task.md` | Manual playbook | ASD-004 direct natural-language task end-to-end |
| `manual-testing-playbook/agent-task/session-continuation.md` | Manual playbook | ASD-005 session continuation with prior context |

### Related

- [Repl](#repl) covers the deterministic lane when the steps ARE the deliverable
- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers signed-out, unbound-profile and pause-state recovery
- [Session control](#session-control) covers the `aside session` resume, steer, queue, stop and archive controls
- [Remote hosts](#remote-hosts) covers `aside host` and running a task on a remote machine

## Session control

Session control through the aside CLI: list, inspect, resume, stop, steer, queue, archive and delete a task session. Mutating on the Aside side. The steer, queue and delete commands work only on a local host.

Carries a task that is already running or paused: reading its state, continuing it, redirecting it and ending it. The `aside session` group has eight commands: `list`, `inspect`, `resume`, `stop`, `steer`, `queue`, `archive` and `delete`.

The capability class is MUTATING. `list` and `inspect` only read session state. The other six commands change it. `delete` cannot be undone, so it needs the user's approval each time.

Continuation is a command on 2.x, not a global option. The `resume` command does that job.

### How It Works

Capture `aside --version` first. The command surface is evidence for one build, so read the installed help before relying on a flag.

A run that may need steering starts with `aside exec --agent other --title "<short task name>" "<task>"`. The session id comes back on stderr.

`aside session list` prints every session, including ones that were never saved to the chat list. `aside session inspect <id>` shows a session's status and its latest answer. `aside session resume <id> "<prompt>"` continues an existing session.

`aside session steer <id> "<prompt>"` interrupts the current step with the new prompt. `aside session queue <id> "<prompt>"` waits for the current step and runs next. Both print a receipt and exit.

`aside session stop <id>` stops a running session. `aside session archive <id>` archives a session. `aside session delete <id> --yes` deletes it. That cannot be undone.

`steer`, `queue` and `delete` reject a non-local host. `list`, `inspect`, `stop`, `archive` and `resume` work on a remote host.

`--timeout` stops the CLI from waiting and leaves the session running. After a `timed_out` result, run `aside session inspect <id>` or `aside session stop <id>` before any retry. A retry without that step runs beside the first session. A paused task shows in `aside session inspect <id>`, so report what it waits on and hand control back to the operator.

`aside settings save-sessions` decides whether CLI runs show on the chat list. Sessions stay off that list by default. `aside settings save-sessions enable` puts them on it. The setting belongs to the user. Per Aside's docs, an unsaved session is deleted after 15 minutes idle.

`aside session list` was recorded on 2.26.1206.512 on 2026-12-06. `resume`, `steer`, `queue`, `stop`, `archive` and `delete` were read from the installed help and were not run. The `save-sessions` values were read from help too. None of these is yet run on 2.26.1206.512.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | The `aside session` commands, the result contract and the retry rule after a timeout |
| `references/session-management.md` | Shared | Session state layers, the save-sessions setting and the local-host limit on steer, queue and delete |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/agent-task/session-inspect-stop.md` | Manual playbook | ASD-022 inspect and stop a session after a timeout |
| `manual-testing-playbook/agent-task/session-continuation.md` | Manual playbook | ASD-005 session continuation with prior context |

### Related

- [Task](#task) covers starting the task that a session carries
- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers signed-out and pause-state recovery

## Remote hosts

Remote host selection and CLI sign-in through the aside CLI. Covers aside login and aside logout. Covers the aside host list, profiles, use and status commands and the --host flag. A CLI on one machine can drive the Aside app on another machine. Mutating on the CLI host and account side.

Carries the machine choice behind every run. A session runs on a host, the machine whose Aside app does the work. `local` is this machine. A remote host runs the same kinds of work through an Aside app on another machine.

`aside login` signs the CLI in by confirming a code in the app. `aside logout` signs it out. `aside host list` lists the hosts. `aside host profiles` lists the browser profiles on one host. `aside host use <host>` sets the default host. `aside host status` reports host state. `--host <HOST>` selects a host for one run on `aside`, `aside exec`, `aside repl` and `aside mcp`.

The capability class is MUTATING. `host list`, `host profiles` and `host status` only read host state. `host use` changes the default host of the CLI. `login` and `logout` change the user's account, so they stay operator-invoked.

Remote Control lets a CLI on one machine, for example a Linux host, drive the Aside app on another, for example the user's Mac. The plan it needs and the setting it needs are in [session-management.md](../session-management.md). Both come from Aside's docs. Turning remote sessions on is the user's decision. A Linux host has no local Aside app, so a remote host is the only way it runs Aside work.

### How It Works

Capture `aside --version` first, then read the installed `aside --help`. The command surface is evidence for one build, so read the installed help before relying on a flag.

Choose the host first, then name it on the run. `aside host use <host>` sets the default. `--host <id-or-name>` sets it for one run:

```bash
aside exec --agent other --title "check the docs" --host <id-or-name> "<task>"
```

`--host` takes `local`, `remote` for the one registered host, a remote host id or its full device name. `aside host status` reports host state and changes nothing.

A browser profile belongs to a host. Saved local profile ids do not apply to a remote host, so a remote run needs a profile picked from that host. List the ids with `aside host profiles --host <id-or-name>` and pass one with `--profile <id>`. Over MCP the `browser_profiles` tool lists the profiles and `profile_id` selects one.

Session commands differ by host. `aside session list`, `inspect`, `stop`, `archive` and `resume` work on a remote host. `aside session steer`, `queue` and `delete` reject a non-local host. `delete` also needs the user's approval each time.

The setup is the operator's. Per Aside's docs, a remote host needs a Pro or Max plan, the setting "Allow remote sessions on this machine" turned on in the Aside app on that machine, that app open and `aside login` run on the calling machine. A task cannot change any of it. `ASIDE_API_TOKEN` is an API token for remote hosts from Aside's developer docs. It overrides `aside login`. It has not been exercised here. Never print that token or the contents of the CLI credential file.

Two failures are easy to confuse. `REMOTE_HOST_OFFLINE` means `aside host list` does not show the device as online. Keep Aside open on that machine and confirm the plan and the setting with the user. A rejected session command on a remote host is the local-host limit. It is not a sign-out.

Evidence. `aside host status` was recorded on 2.26.1206.512 on 2026-12-06, read-only, and printed `local`. `aside host list --json` was recorded the same day on an account without Remote Control: it exited 1 with `Remote Control requires the Pro plan`. `aside host profiles`, `use`, `login` and `logout` were read from the installed help and were not run. Remote Control itself came from Aside's docs and was not run. Not yet run on 2.26.1206.512.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | The `aside host` and `aside login` commands, the `--host` values and the session commands that accept a remote host |
| `references/session-management.md` | Shared | The host state layer and the plan and setting Remote Control needs |
| `references/troubleshooting.md` | Shared | `REMOTE_HOST_OFFLINE`, the profile-binding rule and the Linux host with no local Aside app |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/agent-task/host-list-status.md` | Manual playbook | ASD-029 host status and host list, read-only |
| `manual-testing-playbook/cli-lifecycle/account-status.md` | Manual playbook | ASD-003 account status |

No scenario runs a session on a remote host, because the setup is the operator's.

### Related

- [Session control](#session-control) covers the session commands, including the three that reject a remote host
- [Task](#task) covers the task that a host runs
- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers the signed-out and unbound-profile recovery that sits beside the remote-host failures
