<div align="center">

# Skilled - Spec-Driven Agent Loops

[![GitHub Stars](https://img.shields.io/github/stars/MichelKerkmeester/skilled-agent-harness_spec-driven-loops?style=for-the-badge&logo=github&color=fce566&labelColor=222222)](https://github.com/MichelKerkmeester/skilled-agent-harness_spec-driven-loops/stargazers)
[![License](https://img.shields.io/github/license/MichelKerkmeester/skilled-agent-harness_spec-driven-loops?style=for-the-badge&color=7bd88f&labelColor=222222)](LICENSE)
[![Latest Release](https://img.shields.io/github/v/release/MichelKerkmeester/skilled-agent-harness_spec-driven-loops?style=for-the-badge&color=5ad4e6&labelColor=222222)](https://github.com/MichelKerkmeester/skilled-agent-harness_spec-driven-loops/releases)

<a href="https://www.buymeacoffee.com/michelkerkmeester"><img src="https://raw.githubusercontent.com/MichelKerkmeester/skilled-agent-harness_spec-driven-loops/main/.github/buy-me-a-coffee.png" alt="Buy me a coffee" width="184" /></a>

**[Quick Start](#2--quick-start)** · [Overview](#overview) · [How It Works](#4--how-it-works) · [Workflows](#5--everyday-workflows) · [Skills](#6--skills) · [Hooks](#7--hooks-plugins-and-extensions) · [Agents](#8--agents) · [Commands](#9--commands) · [Runtimes](#10--runtimes-and-cli-bridges) · [Doctor](#11--doctor-commands) · [FAQ](#15--faq)

</div>

&nbsp;

## 1. 📝 SUMMARY

Your AI coding agent forgets everything when a session ends. It guesses which tool to use, claims work is done without proof and leaves no record of why it changed your code.

Skilled fixes that. It gives the agent a memory, a paper trail and a team of specialists, and it all lives inside your own repository as plain files you can read and diff.

It runs in Claude Code, Codex, OpenCode, Pi Agent and Mistral Vibe, so you keep the tools and subscriptions you already pay for.

**What's inside**

- **Skill Advisor** - describe the task in plain words and the right skill and workflow load for you. No commands to memorize
- **Autonomous Deep Loops** - build your own loop on demand, from a quick debug loop to a self-improvement graph that runs until a test says it is better
- **Spec Kit Framework** - each piece of work gets a folder with its plan, tasks and outcome. Weeks later you can still find out what changed and why
- **Session Handover** - long sessions without the cliff. Near the context limit, the work moves to a fresh session in the same terminal and keeps going
- **CLI Orchestration** - hand a task to another AI CLI and bill it to that tool's plan, with any provider and model you have set up
- **Gate System** - the agent checks five things before it acts, so it starts from what you already know and asks where the record of a change belongs
- **14 On-Demand Skills** - eight parent hubs with 45 modes, plus standalone skills for specs, git and prompts
- **12 Specialized Agents** - focused roles for building, reviewing, research, docs, design and orchestration
- **26 Shared Hooks** - guards for secrets, git and quality, written once and shared by all five runtimes
- **18 Doctor Commands** - install Skilled in your own project, check that it works and keep it current
- **Code Mode MCP** - outside tools such as Figma, GitHub and Notion through one interface, without filling the context window

&nbsp;

## 2. 🚀 QUICK START

### Install

You need Node.js, npm, git and a POSIX shell. Node 24.22.1 or newer on the 24 line runs every part, and Code Mode needs it. The rest also runs on Node 22.23.4 and 26.12.1 or newer on those lines. The [install guide](INSTALL-SKILLED.md#2-install-a-skilled-checkout) walks through every step.

Clone the repository and build the Spec Kit and the Skill Advisor:

```bash
git clone https://github.com/MichelKerkmeester/skilled-agent-harness_spec-driven-loops.git
cd skilled-agent-harness_spec-driven-loops

npm --prefix .skilled/skills/system-spec-kit install
npm --prefix .skilled/skills/system-spec-kit run build

npm --prefix .skilled/skills/system-skilled-advisor/runtime install
npm --prefix .skilled/skills/system-skilled-advisor/runtime run build
node .skilled/bin/skill-advisor.cjs list-tools --format json
```

Build the Spec Kit first. The session hooks and the advisor build both depend on it.

&nbsp;

### Check The Setup

Open the repository in any of the five runtimes and run:

```
/doctor:setup
```

It checks the install without changing anything. Every failing check tells you the one command that repairs it. To add outside tools through Code Mode, run `/doctor:mcp install`.

&nbsp;

### First Task

Describe what you want in plain words, or start the full workflow yourself:

```
/speckit:complete Build a user authentication system
```

One run gives you a spec folder, a plan, the build and a saved record of the session. Add `:with-research` to research before planning. Tomorrow, `/speckit:resume` picks up exactly where you stopped. The [Runtimes](#10--runtimes-and-cli-bridges) table shows how each runtime spells the command.

&nbsp;

### Use It In Your Own Project

Each project can share one Skilled install. Pick the setup that fits your team:

**Link it** when you work alone or want every project on the latest version. One Skilled checkout links into each project, and one `git pull` updates them all. See [Link It Into Your Project](INSTALL-SKILLED.md#3-link-it-into-your-project).

**Copy it** when a team needs one pinned version that everyone shares. Your own changes live in overlay files beside the copy, and an update puts them back on top, so your customizations survive each update. `/doctor:overlay` checks and restores them. See [Copy It Into Your Project](INSTALL-SKILLED.md#4-copy-it-into-your-project) and the [overlay guide](.skilled/skills/system-skilled-doctor/references/overlays.md).

The easiest way in: say "add Skilled to my project repo", or run `/doctor:install` for the ordered steps. Each step shows its plan before it writes anything and prints how to undo it.

&nbsp;

### Git Hooks

The repository ships git hooks that keep your history clean in this checkout and its worktrees:

- **pre-commit** stops code comments that cite spec ids, and keeps generated files in step with what you stage
- **commit-msg** keeps every message in a clean conventional format, following the [commit template](.skilled/skills/sk-git/assets/commit-message-template.md)
- **pre-push** stops a push that would delete more than 100 tracked files, and asks before you push to a branch outside the allowed list

A [session-start check](#git-hooks-check) installs a missing hook for you. `/doctor:git setup` checks the hooks and their settings. The [git hooks README](.skilled/scripts/git-hooks/README.md) explains each gate and how to trust a second clone.

&nbsp;

<a id="overview"></a>

## 3. 🗺️ OVERVIEW

Three building blocks carry the whole system:

1. **A record of every change**

   Work that changes files gets a spec folder that records what changed, why and how. You can hand the project to a teammate, or come back after a month, and the reasoning is still there.

2. **Memory that survives resets**

   The agent saves its progress into the folder the work belongs to. After a reset, a compaction or a new day, it finds that progress again in seconds, with plain keyword search over your own files.

3. **The right specialist for each job**

   Twelve agents and fourteen skills, loaded only when a task needs them. You describe the work and the gates pick who does it.

From request to documented result:

```
                         YOUR REQUEST
                              │
                              ▼
         ┌──────────────────────────────────────────┐
         │       GATE SYSTEM (5 mandatory gates)    │
         │                                          │
         │  Gate 1: Context     Gate 2: Skills      │
         │  What do we already  Which expert fits   │
         │  know about this?    this task?          │
         │                                          │
         │  Gate 3: Spec Folder                     │
         │  Where does the record of this go?       │
         │                                          │
         │  Gate 4: Workflow tiebreakers            │
         │  Gate 6: Reply rules                     │
         └──────────────────────┬───────────────────┘
                                │
                                ▼
         ┌──────────────────────────────────────────┐
         │    HOOKS, PLUGINS + EXTENSIONS           │
         │  26 shared hooks in all 5 runtimes       │
         │                                          │
         │  Enforce the gates, guard secrets and    │
         │  git, carry the session across resets    │
         └──────────────────────┬───────────────────┘
                                │
                 ┌──────────────┴──────────────┐
                 ▼                             ▼
         ┌───────────────┐          ┌──────────────────┐
         │ AGENT NETWORK │          │  SKILLS LIBRARY  │
         │ 12 specialized│◄────────►│ 14 domain skills │
         │ agents        │          │ loaded on demand │
         └───────┬───────┘          └────────┬─────────┘
                 │                           │
                 ▼                           ▼
         ┌──────────────────────────────────────────┐
         │       ROUTING + OUTSIDE TOOLS            │
         │  skill advisor     picks the skill       │
         │  Code Mode         calls outside tools   │
         └──────────────────────┬───────────────────┘
                                │
                                ▼
         ┌──────────────────────────────────────────┐
         │     SPEC KIT (the paper trail)           │
         │  specs/<track>/###-feature/              │
         │  plans, tasks, decisions, saved progress │
         └──────────────────────────────────────────┘
```

&nbsp;

## 4. 🧭 HOW IT WORKS

### Gates

Before the agent acts, it runs five quick checks. They live in [AGENTS.md](AGENTS.md). Codex, OpenCode, Pi and Vibe read it directly, and Claude Code reads it once your `CLAUDE.md` points to it, as the [Claude Code README](.claude/README.md) shows.

Gate 1 pulls up what you already know about the topic, so the agent does not start from zero. Gate 2 picks the skill that fits the task. Gate 3 asks once where the record of the work should go, before the first file changes. You can skip it, and that work then leaves no record. Gate 4 settles which workflow wins when two could apply. Gate 6 keeps replies clear and honest. There is no Gate 5.

After the work, the agent has to prove it is done with fresh evidence, not a hopeful "should work now". That one rule removes a whole class of false finishes.

&nbsp;

### Skill Routing

You never pick a skill by hand. On every prompt, the skill advisor reads your request and tells the agent which skill fits and which workflow to run. A confident match must be loaded, so the agent cannot skip the expert that knows the job.

The advisor keeps working when its background service is down. A local fallback answers instead and says its answer may be out of date. The [Skill Advisor README](.skilled/skills/system-skilled-advisor/README.md) explains the scoring.

&nbsp;

### Spec Folders

Every conversation that changes files gets a numbered folder in the `specs/` tree. A small fix gets a short spec, a plan, a task list and a summary. A large feature adds acceptance criteria, design notes and a decision record. The paper trail grows with the work, and no further.

Big work splits into phases, one folder each, under a parent that maps the whole plan. A validator checks every folder, so a missing plan or an unmet acceptance criterion shows up before you call the work done.

The [Spec Kit README](.skilled/skills/system-spec-kit/README.md) shows the folder layout, the templates and the validator.

&nbsp;

### Continuity

Close the laptop on Friday and pick up on Monday with one command. The agent keeps its progress, decisions and next steps in the spec folder. `/speckit:save` shows a save plan, its full-auto mode writes the session record, and `/speckit:resume` reads it back.

Search stays plain on purpose. It runs over your own files with no database and no background service. A phrase nobody wrote returns nothing, never a confident wrong guess.

The answers you pick in the agent's question tool are saved too, so six weeks from now you can still see why a choice was made.

&nbsp;

### Handing Over A Long Session

Long sessions usually end badly: the context fills, the agent compacts and half the detail disappears. Skilled hands the work to a fresh session first. Near the limit, the session writes a handoff note, and a fresh session starts in the same terminal and claims it. The goal, the running command and the session name carry over, and so does the model on every runtime except Vibe.

Handover is on by default for Claude Code, Codex, OpenCode and Vibe, and off for Pi. A subagent that fills up can hand over too, through the session that started it. The [Session Handover](#session-handover) hook shows how to set it up.

&nbsp;

## 5. 🔄 EVERYDAY WORKFLOWS

### You Just Ask

Say what you want, the way you would to a colleague. "Review this diff." "Research how other tools handle retries." "Fix the flaky login test." The [skill advisor](#skill-advisor) picks the skill, and when a full workflow fits, it starts it, starts it with a few setup questions or offers it to you first.

The rest happens on its own. The [spec gate](#spec-gate) asks once where the record goes. The [session lifecycle](#session-lifecycle) hooks load your context at the start and save it at the end. [Session handover](#session-handover) moves the work to a fresh session before the context runs out.

The commands below are what runs underneath. Type one yourself when you want a specific workflow.

&nbsp;

### Spec Kit Commands

Use these to carry a feature from idea to shipped work with a full record.

- `/speckit:complete` runs the whole path in one go: plan, build, verify and save, with research first when you add `:with-research`. Use it when you want the feature done.
- `/speckit:plan` stops after the plan, so you or a teammate can review it before any code is written. Use it for risky or expensive changes.
- `/speckit:implement` builds from a plan you already approved.
- `/speckit:save` and `/speckit:resume` carry the work across sessions and days.
- `/speckit:search` finds past work by keyword, across every spec and skill doc.
- `/speckit:handoff` moves the work to a fresh session now, instead of waiting for the context limit.

Add `:auto` to run without stopping, or `:confirm` to approve each step.

&nbsp;

### Deep Loops

Some work does not finish in one pass. A flaky test needs try, check, try again. A refactor needs fix, re-test, fix the next thing. A prompt or a scoring script gets better one measured change at a time. Deep loops run that kind of work for you, unattended, and stop when the evidence says done.

**Build any loop you need.** `/deep:loop` turns a plain description into a loop that fits the job. You describe the situation, and it drafts the steps, the order between them and the check that proves each step worked. A step counts as done only when its check passes. When the loop will run unattended, a second AI reviews the checks before work starts, to see whether each one can really fail. A first failed review is repaired once and reviewed again, and after two failures the runner refuses a third and you decide. Every loop has a round limit and a no-progress exit, so it always stops on its own: done, blocked, out of rounds or stuck.

Three shapes cover most work:

- **A list** runs steps once, in order. Fits a migration checklist or a release prep run.
- **A rotation** repeats the same steps over several areas, round after round, until a full round leaves no serious finding or the round limit is reached. Fits "inspect and repair every module until it is clean".
- **A graph** runs steps that depend on each other, with independent steps free to go first. Fits "define the contract, build the checker, then review the result against the contract".

Some loops you can build with it:

- **A debug loop.** Reproduce the bug, try a fix, run the failing test, repeat. The loop stops when the test passes, or after three failures on the same step with the evidence of each attempt saved.
- **A clean-up rotation.** Inspect, repair and re-check each folder in turn until a full round finds nothing serious, or the round limit says stop.
- **A self-improvement graph.** Benchmark a skill, prompt or scorer, diagnose its weak cases, edit it, benchmark again and compare. To keep the loop honest, the change is graded on held-out cases the diagnosis never saw, and the scorer is locked so the loop cannot edit its own grader. For a noisy check, a step can run its test up to 20 times before and after the change, and it passes only when the gain clears a statistical bar, so one lucky run cannot decide it.
- **Loops inside loops.** When one step hides its own repeating cycle, turn that cycle into a child loop. The parent step finishes only when the child loop reports done, so you can stack an improvement cycle inside a larger plan.

Safety comes built in. Only one step that changes files runs at a time. When a check runs too long or you stop the loop, everything that check started stops too. A risky step can work in a throwaway copy, and its changes land in your tree only after its check passes. Before a loop that edits files runs unattended, a second AI CLI checks that each editing step's test proves what it claims. You can opt out, and the run records that you did. Every result is written to disk, so a loop survives a crash or a new session. A loop can also run detached, led by a Claude Code process of its own, so it goes on after the chat that started it closes.

**Research and review loops.** Two ready-made loops cover the most common deep work:

- `/deep:research` investigates a question one focused pass at a time, and each pass shapes the next. Results grow in one research document. Use it to compare libraries, map an unfamiliar codebase or answer a question that spans many sources.
- `/deep:review` audits code in passes, ranks every finding by severity and never edits the code it reviews. It ends with a PASS, CONDITIONAL or FAIL verdict. Use it before a release or after a big merge.

Each pass runs in a fresh context, and a script, not the agent, decides when to stop. So a review cannot declare itself clean early. Opt-in flags let a run dig further into open questions or extend a finished run with more passes.

**Spread the work across models.** One research or review run can split its passes across several AI CLIs at once, so you hear from more than one model. For a review, the strictest verdict wins. An opt-in watchdog stops and requeues a lane that stalls. You can also run a loop on a schedule through the [bots hub](#parent-hubs), for example a nightly review sweep.

The [Deep Loop README](.skilled/skills/system-deep-loop/README.md) covers all three modes. The [behavior benchmark README](.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md) shows how live research, review and loop runs are scored across eight executor routes.

&nbsp;

### CLI Orchestration

Your main AI CLI can share the work. Hand a task to another CLI on the same machine, and your main agent stays in charge: it writes the brief, waits for the answer and checks it before using it.

The payoff is your own subscriptions working together. Work in Claude Code and send bulk research to OpenCode on its own plan. Ask Codex for a second opinion on a diff. Each CLI runs whatever providers and models you set up in it.

Ask in plain words, for example "use cli-opencode to review this diff". The advisor routes it to the right bridge, which checks the CLI is installed and the request is safe to send. [Runtimes And CLI Bridges](#10--runtimes-and-cli-bridges) lists all five.

Have more than one OpenCode Go account? When one hits its usage limit, calls move to the next account with quota left, so a long run keeps going. The [fallback router](.skilled/skills/system-deep-loop/runtime/references/feature-catalog/features--executor.md#fallback-router) explains the setup.

&nbsp;

### Create And Update Skills, Agents And Commands

Extend Skilled the same way it was built. Ask for a new skill, agent or command in plain words, and the [sk-doc](.skilled/skills/sk-doc/README.md) hub loads the right template and standards, so the result fits the rest of the repository on the first try.

Each kind also has a `/create` command for when you want the workflow directly, such as `/create:sk-skill`, `/create:agent`, `/create:command` and `/create:readme`. Updates work the same way: name the component and the change, and the workflow edits it, checks it against its template and validates it. A new skill needs no registration. The advisor finds it on its own.

&nbsp;

## 6. 🧰 SKILLS

Fourteen skills ship with Skilled, and each one loads only when a task needs it. Eight are parent hubs that hold several modes each, 45 modes in all. The other six work on their own.

### Parent Hubs

**[sk-code](.skilled/skills/sk-code/README.md)** writes, reviews and verifies code in the stack you are in. Use it when you want code that is checked before it is called done, a findings-first code review, a GitHub Actions fix or frontend work in CSS, HTML and the browser. It finishes the code first and runs the test suites once at the end, and suites from all your sessions take turns on one machine.

**[system-deep-loop](.skilled/skills/system-deep-loop/README.md)** runs the loops described in [Deep Loops](#deep-loops). Use it for any job that needs many rounds and a clear finish line: custom loops, deep research and deep review.

**[sk-doc](.skilled/skills/sk-doc/README.md)** writes documentation that follows one set of standards. Use it for READMEs, changelogs, feature catalogs, testing playbooks, new skills, agents and commands. It also scores and rewrites prose so it reads like a person wrote it.

**[system-cli-orchestration](.skilled/skills/system-cli-orchestration/README.md)** hands work to another AI CLI. Use it to spread work across the subscriptions you already pay for, through bridges to OpenCode, Claude Code, Codex, Pi and Mistral Vibe.

**[mcp-browser-use](.skilled/skills/mcp-browser-use/README.md)** drives a browser for you. Use it to test a signed-in flow, read a page with its console and network traffic, browse a site that blocks bots or run a Lighthouse and performance check. It picks between Aside, agent-browser, Bladebro and Chrome DevTools for you.

**[system-skilled-bots](.skilled/skills/system-skilled-bots/README.md)** runs AI bots on a schedule, each defined in one file. Use it for work that should happen without you: a nightly review, a morning summary or a recurring clean-up. Bots keep their own memory, ask you when they need a decision and can chat with you through a messaging channel: `bots channel` links a chat on any configured network through `bots channel link <channel>` ([messaging channels](.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md)). `bots list` shows at a glance which bots need you, which are working and which are done.

**[sk-design](.skilled/skills/sk-design/SKILL.md)** turns one visual identity into finished work. Use it to measure the style of a live site into a reusable reference, draw a diagram, build a chart or follow a loop or packet on a progress board.

**[mcp-tooling](.skilled/skills/mcp-tooling/README.md)** connects outside tools. Use it to work with ClickUp and Notion, or to pull design references from Figma, Refero and Mobbin.

&nbsp;

### Standalone Skills

**[system-spec-kit](.skilled/skills/system-spec-kit/README.md)** owns the spec folders, the validator, saved progress and search. Every file change goes through it, which is why every change leaves a record.

**[system-skilled-advisor](.skilled/skills/system-skilled-advisor/README.md)** reads each prompt and picks the skill and command that fit, so you never have to.

**[sk-git](.skilled/skills/sk-git/README.md)** handles worktrees, clean commits, pull requests and finishing a branch, so parallel sessions never trip over each other. When it finishes a branch, it runs the tests once on the code that will land and pushes nothing until they pass.

**[system-skilled-doctor](.skilled/skills/system-skilled-doctor/README.md)** gets Skilled into your own project and keeps it healthy there, through seventeen doctor commands for installing, linking, updating and checking.

**[sk-prompt](.skilled/skills/sk-prompt/README.md)** turns a rough request into a structured, checked prompt. Use it before you hand a high-stakes task to another model.

**[mcp-code-mode](.skilled/skills/mcp-code-mode/README.md)** calls outside tools through one TypeScript interface, so a tool costs no context until a call needs it.

Adapting Skilled to your own stack? Start with `sk-code`, the only skill with stack-specific patterns. The [sk-code README](.skilled/skills/sk-code/README.md#4-adapting-to-your-stack) walks through it, and `/doctor:sk-code setup` checks the result.

&nbsp;

## 7. 🧩 HOOKS, PLUGINS AND EXTENSIONS

Hooks are the reason the rules hold. Each runtime calls them at fixed moments: when a session starts, on every prompt, around every tool call and when the session ends. Each hook is written once in a shared library, and each runtime reaches it through a thin adapter.

Each runtime exposes different events, so a few hooks skip a runtime that lacks the event. The [hooks README](.skilled/hooks/README.md) has the full coverage matrix. Almost every hook has its own off switch, and one master switch turns them all off except the git message gate. [Off Switches](#off-switches) names the few you are likely to set.

&nbsp;

### Sessions And Continuity

These hooks keep your work from one session to the next.

#### Session Handover

Never lose a long session to a full context window again. Near the limit, this hook asks the session to write a handoff note, and a fresh session in the same terminal picks it up. The goal, what is left, the running command, the model, the launch flags and the session name all carry over. Vibe is the one runtime that keeps no model.

Handover is on by default for Claude Code, Codex, OpenCode and Vibe, and off for Pi. You can switch it per runtime. To start every runtime ready for handover, add `source <checkout>/.skilled/bin/skilled-loop-shell.sh` to your shell profile. Without the wrapper, Claude Code keeps the note and returns to it after its own compaction.

You choose when the request comes. One setting moves it for every runtime, and each runtime can have a point of its own, given as a share of the window or as a number of tokens.

Subagents have their own switch, which is on by default for OpenCode only. `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1` turns it on for Claude Code, Codex and Vibe too. A nearly full subagent then ends with a note, and the session that started it continues the task in a fresh subagent.

Read more in the [session handover README](.skilled/hooks/session-handover/README.md).

#### Goal

Keep the agent pointed at the finish line. A spec folder can hold a goal file with the target and the criteria that decide when the work is done. This hook reminds the agent of it after every reset. `/create:goal` writes the file. Claude Code and Codex use their own `/goal` command, OpenCode uses `/goal-opencode` and Pi uses `/goal-pi`.

Read more in the [goal hook README](.skilled/hooks/goal/README.md).

#### Session Lifecycle

Start every session with the context already loaded. This hook primes a new session with the saved progress of its spec folder, saves a checkpoint when you stop and restores what a compaction dropped.

Read more in the [session lifecycle README](.skilled/hooks/session-lifecycle/README.md).

#### Decision Capture

Never wonder why a choice was made. Each answer you pick in the agent's question tool is queued, and the next full-auto save writes it word for word into the folder's decision record, with the question and the options you had. Process questions, such as which spec folder to use, are left out.

Read more in the [decision capture README](.skilled/hooks/decision-capture/README.md).

#### Session Cleanup

Keep your machine tidy. This hook cleans up at the end of a session and stops only the helper processes it can prove that session started.

Read more in the [session cleanup README](.skilled/hooks/session-cleanup/README.md).

&nbsp;

### Quality And Evidence

These hooks hold the agent to its proof.

#### Spec Gate

Gives every change a home for its record. Before the first file change, it asks once which spec folder the work belongs to and remembers your answer. The question is on by default. It advises, and on Mistral Vibe it always enforces. You can turn it into a hard stop, or switch the question off:

- **`SYSTEM_SPEC_GATE_COMMAND_ONLY=1`** stops the question in ordinary work. Only the spec commands still ask, in their own setup
- **`SYSTEM_SPEC_GATE_DISABLED=1`** turns the whole spec gate off

Put the line in `.skilled/hooks/hook-flags.env` or export it in your shell, then restart your runtime. On OpenCode use the file, because an exported value does not reach its background service.

Read more in the [spec gate README](.skilled/hooks/spec-gate/README.md).

#### Completion Evidence

Stops false finishes. When the agent says a task is done, this hook looks for the proof and names what is missing. It advises and never blocks.

Read more in the [completion evidence README](.skilled/hooks/completion-evidence/README.md).

#### Post-Edit Quality

Checks every edited file right after the edit and reports problems next to it, while the fix is still cheap.

Read more in the [post-edit quality README](.skilled/hooks/post-edit-quality/README.md).

#### Retry Loop Stall

Stops the agent from hammering a broken tool. After three failures in a row, it tells the agent to stop retrying and ask for help. Codex has no adapter for this one.

Read more in the [retry loop stall README](.skilled/hooks/retry-loop-stall/README.md).

#### Dist Freshness

Rebuilds compiled hook scripts when their sources changed, so a hook never runs old code.

Read more in the [dist freshness README](.skilled/hooks/dist-freshness/README.md).

#### Codex Global Hooks Check

Warns when a stale copy of these hooks sits in Codex's global hook file, which would run every hook twice.

Read more in the [Codex global hooks check README](.skilled/hooks/codex-global-hooks-check/README.md).

&nbsp;

### Safety And Secrets

These hooks keep your secrets and your customizations safe.

#### Env Secret Guard

Keeps your API keys away from the model. The agent may not read or write a dotenv file, because every secret in it would go to the model provider. The guard refuses the call, undoes a dotenv write a shell command made anyway and watches command output for leaked values. In place of the file, the agent sees the key names, any parse errors and a fingerprint of a value.

Read more in the [env secret guard README](.skilled/hooks/env-secret-guard/README.md).

#### Overlay Guard

Protects your customizations in a copied Skilled. It refuses an edit that the next update would wipe and points to the overlay file to edit instead.

Read more in the [overlay guard README](.skilled/hooks/overlay-guard/README.md).

&nbsp;

### Routing And Dispatch

These hooks send each request down the right path.

#### Skill Advisor

Puts the skill advisor's routing hint in front of the agent on every prompt, so the right expert loads without you asking. It only advises. When the advisor cannot answer, your prompt goes through anyway.

Read more in the [skill advisor README](.skilled/hooks/skill-advisor/README.md).

#### Ask Surface Guard

When the agent ends a turn with a typed menu of options, this hook sends it back once to ask through the runtime's question tool instead, so you can answer with a click. On Codex it warns instead.

Read more in the [ask surface guard README](.skilled/hooks/ask-surface-guard/README.md).

#### CLI Dispatch

Checks every hand-off to another AI CLI before it runs and stops one that breaks the bridge's safety rules. Every call is logged afterwards, so you can see what was sent where.

Read more in the [CLI dispatch README](.skilled/hooks/cli-dispatch/README.md).

#### Subagent Dispatch Guard

Catches a loop that keeps handing the same task to subagents, before it burns through your budget. On Claude Code it also applies the model policy for subagents.

Read more in the [subagent dispatch guard README](.skilled/hooks/subagent-dispatch-guard/README.md).

#### MCP Route Guard

Reminds the agent to call outside tools through Code Mode, which keeps tool definitions out of your context window.

Read more in the [MCP route guard README](.skilled/hooks/mcp-route-guard/README.md).

#### Native MCP Advisory

Finds MCP servers registered straight in a runtime and offers to move them into Code Mode, where they cost less context. It never changes a config on its own, and it remembers the servers you said no to.

Read more in the [native MCP advisory README](.skilled/hooks/native-mcp-advisory/README.md).

#### Directive Lifecycle

Keeps repeated reminders from cluttering every turn. Each fixed directive appears once per session start or compaction.

Read more in the [directive lifecycle README](.skilled/hooks/directive-lifecycle/README.md).

&nbsp;

### Git

These hooks keep your git history clean and your main checkout current, even with several sessions at work.

#### Git Worktree Guard

Warns when a session works on the shared checkout instead of its own worktree, before two sessions step on each other's changes.

Read more in the [git worktree guard README](.skilled/hooks/git-worktree-guard/README.md).

#### Git Message Gate

Keeps every commit message, pull request and branch name in one consistent format. It refuses one that breaks the templates, and it has no off switch. To change a rule, use `/doctor:git standards`.

Read more in the [git message gate README](.skilled/hooks/git-message-gate/README.md).

#### Git Preflight

Prints a one-line heads-up before a git command that tends to surprise people. It never blocks.

Read more in the [git preflight README](.skilled/hooks/git-preflight/README.md).

#### Git Live Follow

Your editor always shows the combined work of every session. This hook fast-forwards your main checkout as new commits land on the shared live branch. It is one half of [live sync](#13--git-worktrees-and-live-sync).

Read more in the [git live follow README](.skilled/hooks/git-live-follow/README.md).

#### Git Primary Reconcile

Brings the main checkout back onto its live branch at session start, catching up when it is behind and publishing local commits when it is ahead. It is the other half of live sync.

Read more in the [git primary reconcile README](.skilled/hooks/git-primary-reconcile/README.md).

#### Git Hooks Check

Confirms the repository's git hooks are installed and current at session start. In the main checkout with live sync on, it installs a missing one itself. It warns and never blocks.

Read more in the [git hooks check README](.skilled/hooks/git-hooks-check/README.md).

&nbsp;

### Runtime-Only Hooks

A few hooks exist for one runtime only, because they answer an event the others lack.

#### Fable Subagent Guard (Claude Code)

When the main session runs on a Fable model, this guard stops subagents from inheriting it unless you pick Opus or Sonnet for them. It is part of the [subagent dispatch guard](.skilled/hooks/subagent-dispatch-guard/README.md).

#### Session Prime (Claude Code)

Loads the active spec folder's saved progress into a new Claude Code session. Mistral Vibe reuses it. It is part of [system-spec-kit](.skilled/skills/system-spec-kit/README.md).

#### Handover Subagent Guard (Claude Code)

Stops a subagent from acting on its parent's handoff note, so a hand-over always belongs to the session that started it. It is part of the [session handover hook](.skilled/hooks/session-handover/README.md).

#### Handover Prompt Seed (Codex)

Gives Codex the hand-over instructions at the right moment, since Codex has no other hook for them. It is part of the [session handover hook](.skilled/hooks/session-handover/README.md).

&nbsp;

### Pi Extension Packages

Pi loads two extension packages from this repository and eight from outside it. They add features, not rules.

#### Pi Cache Optimizer

Raises provider prompt-cache hit rates, which can lower your Pi token spend, and shows the cache numbers and estimated savings in the footer. It also stops a paid retry loop when a batch of tool calls keeps failing. It is an MIT-licensed fork of the upstream pi-cache-optimizer project.

Read more in the [Pi cache optimizer README](.pi/extensions/pi-cache-optimizer/README.md).

#### Fast Mode With Subagent Support

Adds a Fast Mode toggle for OpenAI GPT-5.4 through GPT-6 models, and subagents follow the same setting. `/fast` switches it.

Read more in the [Pi fast mode README](.pi/extensions/pi-fast-mode-w-subagent-support/README.md).

#### Community Packages

Pi also loads eight community packages, among them a question tool, a todo list, a status line, web access and a plan and build mode. [PLUGINS.md](.pi/PLUGINS.md) lists them all.

&nbsp;

## 8. 🤖 AGENTS

Twelve agents each own one job. The agent you talk to calls them when a task fits, and you can call one by name.

- **`@orchestrate`** splits big work into parts, hands each part to a specialist and merges the results. Call it for a multi-step feature
- **`@code`** writes and fixes code and proves it works before it says done
- **`@review`** reviews code without touching it and ranks findings by severity. Call it before a merge
- **`@review-design`** reviews a design without touching it and ranks findings by severity against the design sources
- **`@debug`** takes a fresh look at a bug after three failed attempts, starting from a clean handoff
- **`@context`** finds what is already known before anyone starts over
- **`@deep-research`** runs one pass of a `/deep:research` loop
- **`@deep-review`** runs one pass of a `/deep:review` loop
- **`@ai-council`** gathers several AI viewpoints into one vetted plan and never writes code. Call it for a big decision
- **`@design`** picks visual values and builds style references, charts and diagrams
- **`@markdown`** writes docs from templates
- **`@prompt-improver`** turns a high-stakes prompt into a checked, structured package

&nbsp;

## 9. 💻 COMMANDS

Fifty-three commands ship in eight groups. You rarely need to type one, because the advisor starts the right workflow from plain words. They are here for when you want a specific one.

**Spec Kit (8).** `/speckit:complete`, `/speckit:plan`, `/speckit:implement`, `/speckit:resume`, `/speckit:save`, `/speckit:search`, `/speckit:handoff` and `/speckit:ai-council`. Carry a feature from idea to shipped, with a record, as [Everyday Workflows](#5--everyday-workflows) describes.

**Create (12).** `/create:sk-skill`, `/create:skill-parent`, `/create:agent`, `/create:command`, `/create:readme`, `/create:changelog`, `/create:feature-catalog`, `/create:manual-testing-playbook`, `/create:goal`, `/create:benchmark`, `/create:repo-rule` and `/create:with-human-voice`. Each one builds or revises one kind of document to the repository's standards.

**Deep (3).** `/deep:loop` builds any loop you describe. `/deep:research` and `/deep:review` run the ready-made research and review loops.

**Design (4).** `/design:extract` measures a live site into a style reference. `/design:chart` builds a chart. `/design:diagram` draws a diagram. `/design:board` puts a progress board online.

**Review (2).** `/review:design` runs a single-pass read-only design review. `/review:code` runs a single-pass read-only code review.

**Prompt (1).** `/prompt:improve` turns a rough prompt into a structured one.

**Bots (5).** `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` and `/bots:cloud` write, run, schedule, report on and run normal work for your bots.

**Doctor (18).** Health checks and repairs, listed under [Doctor Commands](#11--doctor-commands).

Four runtimes add a goal command of their own, listed under the [Goal](#goal) hook.

&nbsp;

## 10. 🔌 RUNTIMES AND CLI BRIDGES

Skilled runs in five AI runtimes. Use whichever you already pay for, and hand work between them:

| Runtime | Folder | Commands look like | Hooks load through |
| --- | --- | --- | --- |
| Claude Code | `.claude/` | `/speckit:complete` | its settings file |
| Codex | `.codex/` | `/speckit-complete` | its hooks file |
| OpenCode | `.opencode/` | `/speckit:complete` | one plugin per hook |
| Pi | `.pi/` | `/speckit-complete` | one extension per hook |
| Mistral Vibe | `.vibe/` | `/speckit-complete` | its hooks file |

You maintain one source tree. Skills, agents, commands and hooks live there once, and each runtime reaches them through links or generated copies, so a fix lands everywhere. `/doctor:runtime-mirrors` checks that every copy still matches. Each runtime's README lists what is generated: [Claude Code](.claude/README.md), [Codex](.codex/README.md), [OpenCode](.opencode/README.md), [Pi](.pi/README.md) and the Mistral Vibe [sync notes](.vibe/SYNC.md).

A few runtimes need one step of their own. In Codex, open `/hooks` after an update and approve each entry. Mistral Vibe loads hooks only in a trusted checkout. OpenCode needs version 2.

Every runtime also has a bridge for [CLI Orchestration](#cli-orchestration). A bridge refuses to call the runtime it runs in, with two deliberate exceptions: Pi may call Pi, and OpenCode may start a separate detached session. No bridge dispatches itself from inside a fan-out run, so delegation never loops back on itself. The Mistral Vibe bridge is experimental.

&nbsp;

## 11. 🩺 DOCTOR COMMANDS

Something broken, or setting Skilled up somewhere new? Describe the problem in chat, or run `/doctor:helper`, and the doctor command that fits comes back. Every doctor command that writes shows its plan first and waits for your yes. Seventeen belong to the doctor skill, and `/doctor:bots` sits with the bots skill. The [system-skilled-doctor README](.skilled/skills/system-skilled-doctor/README.md) has the details.

| Command | Use it to |
| --- | --- |
| `/doctor:setup` | Check the whole install and see one repair per failing check |
| `/doctor:helper` | Find the right doctor command for a problem in your own words |
| `/doctor:install` | Print the ordered steps to install Skilled in your own project |
| `/doctor:symlink` | Link or unlink a Skilled checkout in another project |
| `/doctor:overlay` | Check or restore your customizations in a copied Skilled, or move it to a newer version |
| `/doctor:update` | Check, apply or roll back a new Skilled release |
| `/doctor:agents-md` | Check your AGENTS.md against the shipped template and restore it |
| `/doctor:runtime-mirrors` | Check that each runtime folder still matches the shared source |
| `/doctor:env` | See every setting and where it is set, then change one safely |
| `/doctor:mcp` | Install, register or debug Code Mode |
| `/doctor:git` | Check the git hooks, switch gates and edit the commit rules |
| `/doctor:ci` | List, scaffold or switch GitHub Actions workflows |
| `/doctor:speckit` | Check that spec search works |
| `/doctor:skill-advisor` | Tune and rebuild the skill advisor |
| `/doctor:sk-skill` | Check a skill against the Skilled format, or convert one |
| `/doctor:sk-code` | Check the sk-code setup and the quality config |
| `/doctor:deep-loop` | Inspect how research and review runs converged |
| `/doctor:bots` | Check every bot definition in a repository, read-only |

&nbsp;

## 12. 🔗 CODE MODE MCP

Connect your agent to Figma, GitHub, Chrome DevTools, ClickUp, Notion and more, without paying for every tool definition in your context window. Code Mode loads a tool's definition only when a call needs it, and one call can chain several tools in a single round trip.

It is the only MCP server Skilled registers. A provider config file declares 14 outside providers, and their keys stay in a dotenv file that only Code Mode reads.

`/doctor:mcp install` builds Code Mode and registers it for OpenCode, Claude Code, Codex and Pi, asking before each write. Mistral Vibe has no Code Mode registration. `/doctor:mcp debug` checks each part and guides the repair. The [Code Mode README](.skilled/skills/mcp-code-mode/README.md) shows example calls.

&nbsp;

## 13. 🌿 GIT WORKTREES AND LIVE SYNC

Run several sessions at once without conflicts. Each session can work in its own git worktree, so no two sessions edit the same files. sk-git creates numbered worktrees and sets them up, so dependencies are installed before the first task.

Live sync keeps your main checkout current while they work. A worktree session started through the launch wrapper publishes each commit to a shared live branch, and the [live-follow](#git-live-follow) and [primary-reconcile](#git-primary-reconcile) hooks keep your main checkout on it. Open your editor and you see everyone's work.

Live sync is on by default in the main checkout, and one switch turns it off. [Off Switches](#off-switches) names it. The [continuous integration reference](.skilled/skills/sk-git/references/continuous-integration.md) describes the full model.

&nbsp;

## 14. 🔧 CONFIGURATION AND PRIVACY

### Core Files

[AGENTS.md](AGENTS.md) holds the gates and behavior rules for every runtime. Codex reads it directly, and Claude Code reads it through a pointer in your `CLAUDE.md`. OpenCode keeps its permissions and its Code Mode setup in its own config file. Code Mode reads its providers from one provider config file.

### Environment Settings

You can start without setting anything. Every setting has a default, and the [environment example](.env.example) lists them all with their purpose. The [hook switch example](.skilled/hooks/hook-flags.env.example) lists the switches that can also live in a file.

The easiest way to change a setting is to ask, for example "change session handover threshold to 0.70". That routes to `/doctor:env`, which shows each setting by name, never by value, and saves a change only after you approve the exact line. You can also export a value in your shell profile, which wins over everything else.

&nbsp;

### Off Switches

The AI hooks, the validators, the git hooks and the CI workflows all have off switches. Most people only ever set these:

- **`SYSTEM_HOOKS_DISABLED=1`** turns off every AI hook except the git message gate
- **`SYSTEM_SPEC_GATE_COMMAND_ONLY=1`** stops the spec folder question in ordinary work, so only the spec commands ask
- **`SYSTEM_SESSION_HANDOVER_DISABLED=1`** turns session handover off for every runtime
- **`SYSTEM_SUBAGENT_HANDOVER_DISABLED=1`** does the same for subagent handover, which has its own switch
- **`SYSTEM_LIVE_SYNC_DISABLED=1`** turns off live sync
- **`SPECKIT_SKIP_VALIDATION=1`** switches off spec folder validation. A skipped run says so, so it proves nothing about a document

The [hooks README](.skilled/hooks/README.md) lists every per-hook switch with its default. `/doctor:ci report` shows the CI switches. A blocking git hook that has a one-time bypass names it in its message, and the [git hooks README](.skilled/scripts/git-hooks/README.md) shows how to remove the git hooks entirely.

&nbsp;

### What Stays On Your Machine

Your project memory stays local. Spec folders, the saved progress and the committed trigger index are files in your own repository, searched with ripgrep, and no service reads them.

That promise covers memory, not every feature. Your AI runtime sends your prompts and the files it reads to its model provider. A CLI bridge sends the task to the CLI it calls. A Code Mode tool talks to its outside service. Check each provider's terms before you use it on private code.

&nbsp;

## 15. ❓ FAQ

### Must all 14 skills be installed?

No. A skill loads only when a task needs it. The MCP and CLI skills need their own tools or keys before they can run.

### What happens if I skip the spec folder?

You can, by picking option D when the gate asks. That work then leaves no record, so `/speckit:resume` and `/speckit:search` cannot find it later. A fix of a few characters in one file never triggers the question.

### What happens when a session runs out of context?

Started under the wrapper, Claude Code, Codex, OpenCode and Vibe hand over to a fresh session and keep going. Pi compacts instead, until you switch its handover on. Without the wrapper, Claude Code keeps a handoff note and returns to it after compaction. A full subagent hands over on OpenCode. On the other runtimes it uses their own compaction until you turn subagent handover on. [Session Handover](#session-handover) has the detail.

### Can I use Skilled without the continuity features?

Yes. Spec folders, the gates, the agents and the skills all work without `/speckit:save`. You lose the ability to pick up across sessions.

### How can I keep Skilled current after a new release?

Run `/doctor:update check` to see what a release changes, then `/doctor:update apply` to bring it in. It can roll the update back. A project with a copied Skilled uses `/doctor:overlay repin` instead, which puts your customizations back on the new version. Afterwards, `/doctor:setup` runs the full health check.

### Why is the skill advisor not an MCP server?

It runs as a small background service behind one command, so every runtime can call it the same way from a hook. Code Mode is the only MCP server Skilled registers.

&nbsp;

## 16. 📚 RELATED DOCUMENTS

**Start here**

- **[AGENTS.md](AGENTS.md)** - the gates, behavior rules and agent routing every runtime reads
- **[Install Guide](INSTALL-SKILLED.md)** - install a checkout, then link or copy Skilled into your own project
- **[Contributing](CONTRIBUTING.md)** - how to propose a change
- **[Security](SECURITY.md)** - how to report a problem and what the guards cover

**Core systems**

- **[Spec Kit README](.skilled/skills/system-spec-kit/README.md)** - spec folders, templates, the validator and continuity
- **[Skill Advisor README](.skilled/skills/system-skilled-advisor/README.md)** - how routing scores a prompt
- **[Deep Loop README](.skilled/skills/system-deep-loop/README.md)** - custom loops with `/deep:loop`, deep research and deep review
- **[Doctor README](.skilled/skills/system-skilled-doctor/README.md)** - the setup commands and overlays for a copied Skilled
- **[Code Mode README](.skilled/skills/mcp-code-mode/README.md)** - outside tools through one TypeScript interface

**Hooks and runtimes**

- **[Hooks README](.skilled/hooks/README.md)** - every hook, which runtimes run it and its off switch
- **[Session Handover README](.skilled/hooks/session-handover/README.md)** - the handoff note, the wrapper and the shell shim
- **[Git Hooks README](.skilled/scripts/git-hooks/README.md)** - each git hook gate and its bypass
- **[OpenCode Plugins README](.opencode/plugins/README.md)** - the OpenCode plugins and the hooks they call
- **[Pi Extensions README](.pi/extensions/README.md)** - the Pi extension entries and their real files

**Reference**

- **[Release Notes](.skilled/changelog/skilled/)** - every Skilled release, one file per version
- **[Skills Index](.skilled/skills/README.txt)** - the skill library at a glance
- **[Spec Kit Feature Catalog](.skilled/skills/system-spec-kit/references/feature-catalog/feature-catalog.md)** - the Spec Kit's shipped features by area

<!-- readme-check
allow-ref CLAUDE.md | the instruction file Claude Code reads, which this repository does not ship
-->
