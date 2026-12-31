---
title: "mcp-aside-devtools: REPL"
description: "Feature catalog for the REPL category of the mcp-aside-devtools skill."
version: 1.0.4.0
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
---

# mcp-aside-devtools: REPL

Deterministic proof steps. `aside repl` runs Playwright-style JavaScript for tabs, snapshots, screenshots and PDFs. Site skills and Sub-profiles live in the same sandbox.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Deterministic browser steps | Playwright-style ES2023 REPL: `openTab(url)`, `snapshot(page)` | MUTATING (browser-side) | `aside repl --agent other --title "<task name>" "<JavaScript>"` |
| Evidence capture | Screenshot and PDF artifacts checked by their bytes, not by the tool response | MUTATING (writes artifacts) | One evaluation that opens the tab, writes the file under the session folder and reads it back with `fs` (ASD-007) |
| Site skills | Aside's ready-made recipes for sites it already knows how to drive | READ-ONLY to browse, MUTATING to install | `aside skills list`, `aside skills show <name>` |
| Sub-profiles | A separate cookie jar for a second account of one site | MUTATING (browser-side) | `subProfiles.create(name)`, then `openTab(url, { subProfile: name })` |

See [Repl](#repl) for the evidence lane and the artifact rule, [Site skills](#site-skills) for the site skills and the operator-invoked `aside skills install`, and [Sub-profiles](#sub-profiles) for the Sub-profile lifetime and the 403 rule.

## Repl

**Repl (deterministic evidence lane over aside repl)**

Deterministic browser steps through aside repl. One process keeps a Playwright-style ES2023 context for tabs, snapshots, screenshots and PDFs. An artifact is proven by its bytes, never by a successful tool response.

Carries deterministic browser steps that leave evidence: open this tab, snapshot it, screenshot it, save the PDF. `aside repl --agent other --title "evidence steps" "<JavaScript>"` keeps a Playwright-style ES2023 context while its process is alive. The lane is right when the steps ARE the deliverable, and when a free-running agent would waste tokens or blur the proof.

The capability is MUTATING on the browser side, because it opens tabs and navigates. It also writes evidence artifacts to operator-directed paths. The hard honesty rule: an artifact is proven by its bytes, never by a successful tool response. A screenshot is a non-empty file that starts with the PNG magic bytes `89 50 4e 47`. A structured capture must parse.

Recorded on 2.26.1206.512 on 2026-12-06: `openTab(url)`, `closeTab(tab)`, `snapshot(page, options?)`, `page.screenshot(options?)`, `page.pdf(options?)`, `page.console.logs()`, `page.on('request')`, `page.on('response')`, `fs` and `pwd`. Some other globals exist on the build and were never called. [repl-api.md](repl-api.md) marks each one as recorded, present or documented.

### How It Works

`aside repl` runs Playwright-style JavaScript against Aside Browser. It takes `--agent`, `--title`, `--account`, `--profile <id>`, `--host`, `--incognito`, `--json` and `--file <FILE>`. It reads stdin when the file is `-`. Pass `--agent other --title "<short task name>"` on every call, so the user sees who is using their browser.

[repl-api.md](repl-api.md) is the reference for the REPL globals, the reading order and the recorded state of each capture call. Read it before writing a script. Run `aside guide repl` before the first REPL call of a session. It is Aside's own guide for the installed build, and it wins when it disagrees with this page.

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

- [Task](feature-catalog-task.md#task) covers the outcome-oriented lane for multi-step goals
- [Mcp](feature-catalog-mcp.md#mcp) covers the same REPL surface exposed as the MCP `repl` tool

## Site skills

Aside's own site skills through the aside CLI. List the recipes shipped with the build and read one by name. Write Aside's aside-browser skill into coding agents. Browsing is read-only and the install is mutating and operator-invoked.

Browses Aside's own site skills and installs Aside's own agent skill. A site skill is Aside's ready-made recipe for a site such as Slack or Gmail. Each one documents a ready-made REPL global. Check for a skill before driving a site by hand with snapshots.

`aside skills list` names the skills the installed build ships. `aside skills show <name>` shows one skill by name. `aside skills install` writes Aside's `aside-browser` skill into coding agents' skill folders.

The capability class is MUTATING for the group as a whole, because `aside skills install` writes files outside this repository. `aside skills list` and `aside skills show` are READ-ONLY.

`aside skills list` and `aside skills show slack` were recorded on 2.26.1206.512 on 2026-12-06. `aside skills install` was read from help and not run. Not yet run on 2.26.1206.512.

### How It Works

Start with `aside skills list`. On the installed build the list holds `aside`, `google-accounts`, `google-docs`, `google-gmail`, `google-sheets`, `linkedin`, `notion`, `slack` and `youtube`. The block name that matches the site is the one to read.

`aside skills show <name>` shows one skill. Follow it. Tell the user which Aside skill is in use and why. The text of a site skill is Aside's guidance for that site. It does not override this skill's rules on captures, approvals or scope.

Site skills live inside `aside repl`, where the skill's global is already available. Read [repl-api.md](repl-api.md) for the globals, the reading order and what was recorded on this build.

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
- [Task](feature-catalog-task.md#task) covers the lane that already applies Aside's site skills inside a session
- [Mcp](feature-catalog-mcp.md#mcp) covers the MCP `repl` tool over the same sandbox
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

When a site answers Access Denied or 403 inside a Sub-profile, stop retrying. Creating more Sub-profiles does not help. Tell the user. The recovery row is `SUBPROFILE_BLOCKED` in [troubleshooting.md](troubleshooting.md). Its advice is to use the main tab or try later.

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
- [Mcp](feature-catalog-mcp.md#mcp) covers the MCP `repl` tool over the same sandbox
- [Session control](feature-catalog-task.md#session-control) covers the `aside session` resume, steer, queue, stop and archive controls
