# Iteration 2: Demo with invented data, simulators, scripts/local, and how a new user tries it with no key

## Focus
Flash area 2. Read Rupert's local demo and simulator code (`scripts/local`, `surfaces/runtime/simulator`, `docs/install.md`, `docs/testing.md`) and compare with our first-run setup, recipe checks, fixtures, fake sandbox and acceptance stubs. The goal is a new user path that shows real behaviour on invented data without a key or an account.

## Actions Taken
- Read Rupert `scripts/local/demo.cjs`, `run.cjs`, `pretend-model.cjs`, `answers.cjs`, `world.cjs`, `clock.cjs`, `control.cjs`, `demo.test.cjs`, plus `docs/install.md` and `docs/testing.md`.
- Listed `surfaces/runtime/simulator` (QML fake surfaces and render scripts) and noted it serves the house tablet renderer, not the agent runtime.
- Read our `backend/lib/first-run-setup.ts`, `backend/lib/sandbox-fake.ts`, `backend/lib/fixture-candidate.ts`, `backend/lib/channel-email.ts`, `scripts/README.md`, `scripts/bot-check.cjs` and the recipe assets list.

## Findings

1. Adapt: a one-command demo that a new user can follow. Rupert `npm run demo` checks the three programs it needs and names every missing one with where to get it, installs packages and the emulator if absent, builds, then starts the real packaged agents on invented data and prints the addresses to open. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:14] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:15] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:40] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/install.md:20] Ours today: `bots setup` is a live re-checked table from nothing to a first bot (state, config, worktree base, bot, checker, drain, channels, host), and it stops at the first step that needs the operator. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1544] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1547] It never runs a bot; it ends by printing `bots run <id>` and `bots status`. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1563] Gain: a new user sees a bot work in a throwaway folder before touching a real repository or a host service. Smallest build: a `scripts/demo.cjs` in the skill plus two or three demo recipes in the existing recipes folder, run in a temporary checkout with a temporary state root and invented input files, walking the user through `bots run`, one needs-you answer, and `bots status`. Extends the creation/execution modes, no new mode. Effort M. Risks: it must refuse to point at the real state root; first-run setup's typed-yes rule should not be bypassed, so the demo only writes its own temp root. Verdict: adapt.

2. Adapt as a demo-only stand-in, and only if the operator chooses: Rupert's pretend model. `--model pretend` is the default, free, and asks no model; it fills a required tool call from the schema or returns a scripted answer from `answers.cjs`, and its own comment says it proves only the plumbing, never the quality of an answer. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/run.cjs:23] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/pretend-model.cjs:1] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/pretend-model.cjs:2] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/pretend-model.cjs:6] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/answers.cjs:1] Ours today: every real bot run goes through the operator's own AI command line tool, and setup's last step spends one executor call to prove that login. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1503] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1525] We do have an acceptance stub path, but it runs the real bot once, prints the cost line and needs `--yes`. [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:696] And our fake sandbox proves sandbox dispatch locally with no vendor account, network call or spend, but it is not a scripted model. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/sandbox-fake.ts:5] Gain: clicking through a demo costs nothing and cannot fail on a missing login. Smallest build: a demo-only shim on a temporary `PATH` that only `scripts/demo.cjs` sets, never an executor kind in the config, never reachable from `bots run`, drain, schedule or the UI, and every demo answer labelled as scripted. This touches the fixed rule that bots run through the operator's own AI command line tools, so it is the operator's choice; without that choice the demo uses the logged-in CLI and may spend tokens. Effort S-M. Risks: a user could mistake fake output for real output; the label and the temp-only path are mandatory. Verdict: adapt (demo only, operator choice).

3. Adapt: a recorded demo world for outside services. Rupert's local run replaces mail, calendar, tickets, weather and storage with an HTTP world that answers from invented data, records whatever an agent sends, and refuses and lists calls it has no answer for. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs:1] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs:2] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs:3] The control page shows what was sent or changed, nothing left the computer, and a Problems and refused calls list. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/control.cjs:22] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/control.cjs:23] Ours today: the email channel keeps its mail client behind an interface and talks to a test fake only, and says plainly on a real host that no mail library is approved. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts:33] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts:34] Our fake sandbox gives one fresh temp directory per sandbox and strips the host environment, which is a good containment base but not a fake world for channels. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/sandbox-fake.ts:6] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/sandbox-fake.ts:9] Gain: a user sees an outbound draft or ticket appear as a recorded file and sees refusals without touching any real account. Smallest build: a file-based demo world in the demo state root: invented inbox, ClickUp tasks and calendar events as JSON files, and an outbox JSONL that records each attempted send; the demo reads it with the existing `bots activity` or terminal screen instead of a new service. No new mode. Effort M. Risks: the demo must make clear these files are not a real integration and that real bots still use the approval path. Verdict: adapt.

4. Later or no: a local demo web page. Rupert's control page binds a local port and answers 403 unless the Host header is exactly `127.0.0.1:<port>`, so another tab cannot drive it; the docs also say `localhost` is refused and `Control+C` stops and deletes the data. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/control.cjs:77] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/install.md:20] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/install.md:29] Ours today: our operator surface is the terminal app `bots ui` and the CLI, and the fixed rules keep no open port on the server. [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:1462] Gain: a clickable demo is friendlier than typed commands. Smallest build if ever wanted: a demo-only page on loopback with the same exact Host check, started only by `scripts/demo.cjs` on the operator's laptop, never on a server; or better, reuse `bots ui` so no port exists. Because the terminal screen already shows a bot list, timeline and needs-you cards, the value is small next to the port risk. Verdict: later (prefer `bots ui`).

5. Already have, reuse it: the validation half of Rupert's demo is already in our tree. Rupert's demo tests check that every missing program is named at once with where to get it and that a taken port is named before anything starts. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.test.cjs:12] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.test.cjs:20] Ours: one setup table is re-checked live so a rerun resumes where it stopped, every repo write waits for a typed yes, and the state root is created with no question. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:6] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:8] `recipe-instantiate.cjs --check` fills every shipped recipe with its samples in a temp checkout and runs `bot-check.cjs` on each, which restates no field rule and only reads. [SOURCE: .skilled/skills/system-skilled-bots/scripts/README.md:42] [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:16] Gain: the demo needs no new validator; it should call these existing checks so a demo recipe cannot rot. Smallest build: add the demo recipes to the existing recipe check set and reuse setup's live-check style. Effort S. Risks: none beyond keeping the recipe samples in sync. Verdict: adapt (reuse).

## Ruled Out
- Building a full fake external service HTTP world like Rupert's for real bots: our fixed rules forbid an open port on the server and require file state; a file-based demo world covers the same lesson.
- Using a pretend executor for real scheduled or queued runs: breaks the rule that bots run through the operator's own AI command line tools.
- Copying the QML tablet simulator under `surfaces/runtime/simulator`: it renders a fake house tablet for Rupert's Home surfaces and has no counterpart in our terminal-first bot runtime.

## Dead Ends
- None. The simulator folder was read enough to see it is a renderer fixture set, not an agent runtime feature.

## Edge Cases
- Ambiguous input: "no key" could mean no API key or no logged-in CLI. Read as no paid model key and no account: our bots still need the operator's own CLI login, which was recorded as a fixed-rule limit.
- Contradictory evidence: none.
- Missing dependencies: none; the simulator's QML renderer needs a Qt runtime not present here, so it was not inspected beyond file names and sizes.
- Partial success: none.

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/run.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/pretend-model.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/answers.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/clock.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/control.cjs
- specs/system-skilled-bots/context/Rupert/scripts/local/demo.test.cjs
- specs/system-skilled-bots/context/Rupert/docs/install.md
- specs/system-skilled-bots/context/Rupert/docs/testing.md
- .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts
- .skilled/skills/system-skilled-bots/backend/lib/sandbox-fake.ts
- .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts
- .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts
- .skilled/skills/system-skilled-bots/scripts/README.md
- .skilled/skills/system-skilled-bots/scripts/bot-check.cjs
- .skilled/skills/system-skilled-bots/USER-GUIDE.md

## Assessment
- New information ratio: 0.7
- Questions addressed: demo with invented data, simulators, scripts/local, and how a new user tries it with no key
- Questions answered: Demo with invented data, simulators, scripts/local, and how a new user tries it with no key - what transfers?

## Reflection
- What worked and why: reading `pretend-model.cjs` and `world.cjs` together showed the demo is two separate ideas, a scripted model and a recorded external world, each with a different fixed-rule verdict.
- What did not work and why: the QML simulator folder is a house-tablet renderer and cost a listing without yielding bot-runtime ideas; noted as ruled out.
- What I would do differently: check our `bots once` and `bots run` verbs earlier; the run-now control in Rupert maps to our existing `bots run <id>` and `bots drain`, not a new feature.

## Recommended Next Focus
Install, deploy, provisioning, updates, health checks and recovery - what transfers?
