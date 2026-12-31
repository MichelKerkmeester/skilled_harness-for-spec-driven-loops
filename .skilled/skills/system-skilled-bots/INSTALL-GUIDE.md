---
title: "Skilled Bots Install Guide"
description: "Install the skilled bots backend, prove it with a first bot, then add the terminal screen, schedules and messaging clients, with a check after every step."
version: 1.1.80.0
---

# Skilled Bots Install Guide

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases, and some features are unfinished, so expect rough edges and do not rely on it for anything critical yet. See [WORK-IN-PROGRESS.md](./WORK-IN-PROGRESS.md).

Skilled bots are file-defined headless bots. Each bot is one `BOT.md` under a repository's `bots/` folder, and the runtime runs it by hand, from a launchd schedule or from a queued request while keeping every piece of control state outside your checkout. This guide takes you from a fresh checkout to a first bot run, with a check after every step. Two paths reach that run: `bots setup` does the whole install in one guided run, and section 3 does the same steps one at a time so you can see each one. [USER-GUIDE.md](./USER-GUIDE.md) covers daily use once the install is done.

---

## 0. AI-FIRST SETUP GUIDE

Copy and paste this prompt to your AI assistant to get setup help:

```text
I want to set up skilled bots from .skilled/skills/system-skilled-bots

Please help me:
1. Check Node, git and one executor CLI are installed
2. Run node .skilled/bin/bots.cjs setup --check and read every row it prints
3. Run node .skilled/bin/bots.cjs setup and answer each question
4. Run the bot once by hand
5. Confirm with bots status

Guide me through each step with the exact commands I need to run.
```

Your AI assistant will:
- Check Node, git and one executor CLI on your `PATH`
- Run `node .skilled/bin/bots.cjs setup --check`, which reports each step and changes nothing
- Run `node .skilled/bin/bots.cjs setup`, which installs the runtime dependencies, creates the state root, writes `bots/config.json`, writes a first bot from a recipe and installs the drain job, then offers the screen and the channels, each host change after a typed yes
- Run the bot once by hand and confirm the result with `bots status`

**Expected setup time:** the slow steps are the dependency install and the screen build. The screen build is the longest, because it compiles the whole Rust crate tree from scratch, and it is optional.

---

## 1. OVERVIEW

By the end you have a `bots` command that runs a bot, one bot that has run and a status read that shows it. The optional parts add the terminal screen, a launchd schedule and a chat client, and each one is a separate step, so you can stop after any of them.

| Part | Needed | What it gives you | What it costs |
|---|---|---|---|
| The backend | Required | The `bots` CLI, which runs a bot by hand, queues and drains runs and reads status, activity and routines. `bots setup` installs the two dependency roots, creates the state root, writes `bots/config.json`, writes a first bot from a recipe and installs the drain job, each host change after a typed yes | Two `npm ci` installs, one in `.skilled/skills/system-deep-loop/runtime` and one in `.skilled/skills/system-skilled-bots/backend`, in that order, plus one executor CLI on your `PATH`. `bots setup` runs both after one typed yes |
| The terminal screen | Optional | `bots ui`, a live screen over the same reads that can also answer a needs-you item, a question a run parked for you | Rust 1.92 or newer and one `cargo build --release` of `.skilled/skills/system-skilled-bots/app`, or `bots ui --download` on macOS and Linux once a release exists |
| Schedules | Optional | A launchd job that fires a cron bot without you, held disabled until you run `bots enable`. The installer writes eight more kinds of job: `drain`, `gateway`, `bridge`, `listen:<channel>`, `intake:<provider>`, `daemon:signal`, `tunnel:whatsapp` and `tunnel:intake`. `bots schedule install <id>` installs each of them. `daemon:signal` needs `signal-cli` on `PATH` and both tunnel jobs need `cloudflared`. A first `tunnel:whatsapp` install is refused `tunnel-kind-invalid` until `bots setup channel whatsapp` has recorded a tunnel, and `tunnel:intake` runs the named `skilled-bots-intake` tunnel to the intake's port | macOS or Linux: the installer writes a launchd agent on macOS and systemd user units on Linux |
| Messaging clients | Optional | `bots channel`, which links a chat on any configured network channel (every `CHANNEL_NAMES` entry except `terminal`; see [messaging channels](./skilled-bot-execution/references/messaging-channels.md)) so a needs-you item is answered from the chat where it was asked. `bots setup channel <channel>` takes a channel from nothing to a linked chat | A bot account or app on the provider plus the vault secrets the channel reads. Signal also needs a local `signal-cli` daemon, WhatsApp needs an HTTPS tunnel which the `tunnel:whatsapp` job runs, and Teams, webpush and SMS each bind a loopback listener behind your own ingress |

---

## 2. PREREQUISITES

| Requirement | Version or detail | Needed for |
|---|---|---|
| Node | `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1`, the range the backend's `package.json` declares | The backend and the `bots` CLI |
| git | Any version that can report a remote. With no `identity` in `bots/config.json`, the runtime reads your identity from `GITHUB_REPOSITORY` in the environment, then from the origin remote. An installed job keeps the identity its install pinned, whatever the config says | Every run |
| One executor CLI on `PATH` | `runtime.kind` is one of `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi` or `cli-mistral-vibe`. `cli-codex` can write. The other kinds need `sandbox: read-only`. On macOS the `seatbelt: required` setting also admits a write posture for `cli-claude-code`, `cli-opencode` and `cli-pi`. `cli-opencode`, `cli-pi` and `cli-mistral-vibe` also need `runtime.model`. `native` is refused | Every run |
| Rust | 1.92 or newer, the crate's `rust-version` | The terminal screen only |
| Homebrew | Optional. `bots setup` and `bots setup channel` install a host tool only through `brew install <formula>`, and only after a typed yes. The three formulas are `signal-cli`, `cloudflared` and `rust`. With no brew the step prints `install <tool> from <page>, then run this again` | The Signal and WhatsApp channels and the screen build |
| macOS, or Linux with a systemd user manager | On macOS a schedule is a launchd job. On Linux the same install writes systemd user units: a service and a timer for a cron bot (with `Persistent=true`, so a fire missed while the machine was off runs once at the next boot), a path unit on the inbox for the drain job and a restarting service for a kept-alive job, all under `~/.config/systemd/user`, through `systemctl --user` and never root. The job document stays a property list under `~/.config/skilled-bots/jobs`. Off macOS a `desktop` delivery target goes to the first linked chat, or is recorded local-only when none is linked. Section 3.12 runs bots on one always-on Linux VM | Schedules only |
| `signal-cli`, `cloudflared` and an HTTPS tunnel or ingress | Needed by Signal, WhatsApp, Teams, webpush and SMS. Signal reads a local `signal-cli` daemon on loopback. WhatsApp binds `127.0.0.1:8787` and the `tunnel:whatsapp` job runs `cloudflared` as the public side: the named `skilled-bots` tunnel by default, or a quick tunnel on request. Teams binds `127.0.0.1:8790`, webpush binds `127.0.0.1:8789` and SMS binds `127.0.0.1:8788`; each faces the internet through the operator's own tunnel or TLS proxy, and setup builds no tunnel for them. The intake binds `127.0.0.1:47800` by default, and `bots schedule install intake:<provider>` keeps it running | The Signal, WhatsApp, Teams, webpush and SMS channels and the intake |

Check the two tools every install needs:

```bash
node --version
git --version
```

Expected output, with your own versions in place of the placeholders:

```text
v<version>
git version <version>
```

---

## 3. INSTALLATION

Every step below ends with a check, so you know the step worked before you start the next one.

### 3.1 Run the guided setup

One command takes a repository from nothing to a first bot. `bots setup` installs the runtime dependencies, creates the state root, writes `bots/config.json`, writes a first bot from a recipe, installs and enables the drain job, then offers the screen build, the Nerd Font install and one offer per channel. The screen draws its marks as plain Unicode glyphs and needs no icon font. Every host change waits for a typed yes.

Run it from the root of your checkout. The `bots` alias arrives in section 3.3, so this section spells the command out.

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/cli-setup.vitest.ts -->
```bash
node .skilled/bin/bots.cjs setup --check
```

The check reads local state only. It asks nothing, changes nothing and needs no terminal. Once the repository holds a bot it runs the definition checker, which only reads. On a source checkout that has never been set up, with no `cargo` on `PATH`, it prints one row per step:

```text
state missing
config missing
worktree-base missing
bot missing
commit-trigger skipped: no bot has a git-hook trigger
checker missing: no bot to check
job:drain missing
tool:cargo missing
screen missing
font missing: brew install --cask font-jetbrains-mono-nerd-font
channel:telegram missing: secret:telegram: missing
channel:slack missing: secret:slack: missing
channel:signal missing: tool:signal-cli: missing
channel:whatsapp missing: secret:whatsapp: missing
channel:ntfy missing: secret:ntfy: missing
channel:discord missing: secret:discord: missing
channel:teams missing: secret:teams: missing
channel:webpush missing: secret:webpush: missing
channel:sms missing: secret:sms: missing
channel:email missing: secret:email: missing
channel:matrix missing: secret:matrix: missing
executor-login skipped: no executors in use
```

On a host with `cargo` on `PATH` the row reads `tool:cargo done`. In a tree with no `.skilled/skills/system-skilled-bots/app` the two rows read `tool:cargo skipped: no crate to build in <path>` and `screen unavailable: no .skilled/skills/system-skilled-bots/app in <path>`. A row reads `<id> <state>` or `<id> <state>: <detail>`. The states are `done`, `missing`, `manual`, `skipped`, `failed` and `unavailable`. `--json` prints the same rows as one document.

Then run the setup itself:

```bash
node .skilled/bin/bots.cjs setup
```

A no on `config`, `bot`, `commit-trigger` or `job:drain` stops the run, and the next run resumes there. A no on `worktree-base`, `tool:cargo`, `screen` or a channel records `skipped` and the run goes on. With every answer no the run stops at the config step:

```text
bots: bots/config.json will read:
{
  "defaultIsolation": "worktree"
}
  write bots/config.json
Type yes to run them: no
bots: setup-waiting: config: setup-waiting
```

Each command a yes would run prints first, with two leading spaces, then `Type yes to run them: ` on stderr. Only the answer `yes` proceeds, and no flag answers it in advance. Setup proposes `skilledTree` only when a linked tree resolves to one, and `identity` only when neither `GITHUB_REPOSITORY` nor the origin remote supplies one. A key the file already holds is kept and printed as `bots: kept <key> as <json>`.

The twenty-two steps, in the order the run walks them:

| Step | What it asks | A yes does | A no does |
|---|---|---|---|
| `state` | Nothing | Creates the identity folders under the state root, at 0700 | Not asked |
| `config` | `bots: bots/config.json will read:`, then the JSON, then `Type yes to run them: ` | Writes `bots/config.json` | `waiting`, detail `setup-waiting` |
| `worktree-base` | `  mkdir -p <base>`, `  git config --local speckit.worktreeBase <base>`, then `Type yes to run them: ` | Makes the folder under `~/.skilled-worktrees/<repository>` and stores it in this repository's git config | `skipped`, detail `operator said no to the worktree base`. A base that is set but refused stays `failed` with its fix |
| `bot` | `bots: recipes:`, one `  <name>: <summary>` per recipe with ` (default)` after the default name, `Recipe [nightly-report]: `, then one `<prompt> [<fallback>]: ` per parameter, then `bots: setup will write bots/<id>/BOT.md` and `Type yes to run them: ` | Writes `bots/<id>/BOT.md` | `waiting`, detail `setup-waiting` |
| `commit-trigger` | `  set gitHookTrigger to true in bots/config.json`, then `Type yes to run them: ` | Sets the key, then prints `bots: run bash .skilled/scripts/install-git-hooks.sh from the repository root to install the post-commit hook that queues these bots`. In a copy without Skilled it prints the line to add to `.git/hooks/post-commit` instead | `waiting`. With no git-hook bot the step reads `skipped: no bot has a git-hook trigger` |
| `checker` | Nothing. It prints each `FAIL` line the checker returned | Records `done` when the checker passes | Records `failed` with the `FAIL` lines joined by `; ` |
| `job:drain` | `  bots schedule install drain`, `  bots enable drain`, then `Type yes to run them: ` | Installs the drain job, records the entry, then enables it | `waiting`, detail `setup-waiting` |
| `tool:cargo` | `  brew install rust`, then `Type yes to run them: ` | Runs brew and records the undo | `skipped`, detail `operator said no to brew install rust` |
| `screen` | `  cargo build --release --locked --manifest-path <manifest>`, then `Type yes to run them: ` | Builds the screen and records `done` with the binary path | `skipped`, detail `operator said no to the build; build it later with <build>` |
| `font` | `  brew install --cask font-jetbrains-mono-nerd-font`, then `Type yes to run them: ` | Runs brew and records `done`, with no undo | `skipped`, detail `operator said no to the font install` or `no font and no brew` on a host without brew |
| `channel:telegram` | `Set up telegram now? yes, no or later [later]: ` | Hands the yes to `bots setup channel telegram` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:slack` | `Set up slack now? yes, no or later [later]: ` | Hands the yes to `bots setup channel slack` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:signal` | `Set up signal now? yes, no or later [later]: ` | Hands the yes to `bots setup channel signal` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:whatsapp` | `Set up whatsapp now? yes, no or later [later]: ` | Hands the yes to `bots setup channel whatsapp` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:ntfy` | `Set up ntfy now? yes, no or later [later]: ` | Hands the yes to `bots setup channel ntfy` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:discord` | `Set up discord now? yes, no or later [later]: ` | Hands the yes to `bots setup channel discord` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:teams` | `Set up teams now? yes, no or later [later]: ` | Hands the yes to `bots setup channel teams` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:webpush` | `Set up webpush now? yes, no or later [later]: ` | Hands the yes to `bots setup channel webpush` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:sms` | `Set up sms now? yes, no or later [later]: ` | Hands the yes to `bots setup channel sms` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:email` | `Set up email now? yes, no or later [later]: ` | Hands the yes to `bots setup channel email` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `channel:matrix` | `Set up matrix now? yes, no or later [later]: ` | Hands the yes to `bots setup channel matrix` | `no` records `skipped: operator said no`. `later` records `skipped: later` |
| `executor-login` | One `  send one test prompt to <kind>` per executor kind your bots use, then `Type yes to run them: ` | Sends one fixed prompt to each kind and records `done` with the kinds it covered | `skipped`, detail `operator said no to the login probe`. With no executor in use it asks nothing and reads `skipped: no executors in use` |

The `font` step offers JetBrainsMono Nerd Font, the font the screen's own window opens in. It reads the two macOS font folders, so off macOS it reads `unavailable: the font is read from the macOS font folders only`.

A `later` is not a no. The check reads each channel live and settles it without a setup only on a recorded no, so after `later` it prints `channel:<channel> missing` and exits 1, and the next `bots setup` asks again.

A completed run ends with these lines:

```text
bots: setup done; next:
  bots run <id>
  bots status
```

One `  bots run <id>` line per bot id in the checkout, sorted, then `  bots status`.

Setup never runs a bot and never enables a bot's own schedule. Nothing in your checkout, your scheduler or your installed tools changes without a typed yes. Two things are written with no question: the state folders, and the setup record under the state root. It needs a terminal: without one it prints the commands a yes would run, one per line with two leading spaces, then prints `bots: setup-needs-tty: nothing changed` and exits 4.

When the runtime dependencies are missing, stage one runs before the twenty-two steps. It checks `node`, `npm` and `deps` and prints one row each. A `bots setup --check` on that machine prints only those three rows and exits 1. The run itself prints three lines before the yes:

```text
bots: setup installs the runtime dependencies in <tree>
bots: <tree> is outside this repository, because .skilled links to it
bots: npm runs each package's install scripts while it installs
```

The first and third always print. The second prints only when the tree sits outside the checkout. The yes names both `npm ci --prefix <deep-loop root>` and `npm ci --prefix <bots root>`.

**Check:** `bots setup --check` exits 0 once every row reads `done`, `skipped` or `unavailable`. A `missing` row is the step the next `bots setup` asks about. A `failed` row names what to fix first.

### 3.2 Install the backend dependencies

The steps from here on are the by-hand path for what the guided setup does.

The backend loads its own modules and the deep-loop modules it imports, so two roots need their packages. Nothing else in the tree is installed, because nothing a run loads imports the spec-kit workspace.

```bash
npm --prefix .skilled/skills/system-deep-loop/runtime ci
npm --prefix .skilled/skills/system-skilled-bots/backend ci
```

Both installs print the same shape. The first one's output, shortened, with its own counts in place of the placeholders:

```text
npm warn deprecated prebuild-install@7.1.3: No longer maintained. Please contact the author of the relevant native addon; alternatives are available.

added <n> packages, and audited <n> packages in <time>

<n> packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn install-scripts <n> packages have install scripts not yet covered by allowScripts:
npm warn install-scripts
npm warn install-scripts Run `npm install-scripts ls` to review, or `npm install-scripts approve <pkg>` to allow.
```

**Check:** both commands end with `found 0 vulnerabilities` and exit 0. The `npm warn install-scripts` lines are npm's own notice about packages with install scripts. The install still succeeds. If a command exits non-zero, read the error line above it, fix what it names and run the same command again.

### 3.3 Confirm the CLI answers

`bots` in this guide means `node .skilled/bin/bots.cjs`, run from the root of your checkout. Add the alias once per shell so the rest of the guide reads as written.

```bash
alias bots='node .skilled/bin/bots.cjs'
bots --help | head -n 1
```

```text
usage: bots [<verb>] [id] [--repo <path>] [--skilled-tree <path>]
```

`bots --help` prints the short list of the daily verbs under that line, then one line saying `bots help all lists every verb with its options, and the exit codes.` The full verb list, the exit codes and the order a bot asks for approval in print only for `bots help all`.

**Check:** the usage line prints and the command exits 0. If your shell reports that `bots` is not found, the alias is not set, so run the alias line again in the same shell.

### 3.4 Create your first bot

A bot is one `BOT.md` under `bots/<id>/`. Copy the shipped template into place.

```bash
mkdir -p bots/digest
cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md
```

Neither command prints anything. Change three lines of the copy:

- `id: <your-bot-id>` becomes `id: digest`. An id is lowercase letters, digits and hyphens. The template's own comment says the parser rejects the placeholder as written.
- `isolation: worktree` becomes `isolation: shared`. A shared run works in your checkout itself, so it needs no second tree.
- The body line becomes `Summarize the commits merged since the last run.` The body is the standing instruction for every run. An empty body fails the check.

Those three lines then read:

```markdown
id: digest
isolation: shared
Summarize the commits merged since the last run.
```

**Check:** `bots/digest/BOT.md` holds `id: digest` and `isolation: shared`. Its body is not empty. If the id still reads `<your-bot-id>`, the next step fails with `id-invalid`.

### 3.5 Check the definition

The checker reads the repository and every `BOT.md` under `bots/`, prints one line per finding and writes nothing.

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts -->
```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
```

```text
PASS: config: bots/config.json reads cleanly
PASS: identity: example/bots-guide (from origin)
PASS: definition: bots/digest/BOT.md parses as digest
PASS: executor-bounds: bots/digest/BOT.md: runtime cli-codex within the executor's bounds
PASS: isolation: bots/digest/BOT.md: shared
PASS: posture: bots/digest/BOT.md: cli-codex honors sandbox workspace-write
```

Each line proves one thing:

| Line | What it proves |
|---|---|
| `config` | `bots/config.json` is absent or reads cleanly. A missing file is a valid state that yields the defaults |
| `identity` | The `owner/name` every label, queue and state folder is keyed by. It also names where that identity came from. Here it came from the origin remote, so yours names your own repository |
| `definition` | The file parses and its `id` is `digest` |
| `executor-bounds` | `cli-codex` is a known executor kind and the budget's timeout is inside the executor's bounds |
| `isolation` | The resolved isolation is `shared` |
| `posture` | The executor honors the sandbox class the run will ask for |

**Check:** every line starts with `PASS` and the command exits 0. A `FAIL` line names the invariant to fix, such as `definition.id-invalid`. The command then exits 1.

### 3.6 Run it once by hand

```bash
bots run digest
```

```text
[executor-audit] child stdout <n> bytes, not echoed
bots: digest run <run-id> completed
```

The first line is the executor's own notice that the child's output was logged and not echoed.

A run by hand skips the approval check and records an approval for the definition as it stands, stamped `manual-run`, so an unattended run may use that definition afterwards. An unattended run with no approval recorded is refused `definition-unapproved`. Its line names the three ways to record one.

You need `bots/config.json` in two cases. The first is an identity that neither `GITHUB_REPOSITORY` nor the origin remote can give. The run prints `bots: identity-unknown: this repository has no identity; set "identity": "owner/name" in bots/config.json, or add an origin remote` and exits 4, and the checker's `FAIL: identity-missing` line names the field to set. The second is a `BOT.md` with no `isolation` and no `defaultIsolation` in the config, which a run refuses as `posture-refused` with `isolation-undeclared` in its line. Section 5 covers the file.

**Check:** the line ends `completed` and the command exits 0. A line reading `failed: <reason> (class <class>)` exits 1, or 3 when the recursion guard stopped the run. A line reading `refused before dispatch` names the cause and exits 4. Section 8 lists each refusal with its fix.

### 3.7 Build the terminal screen (optional)

The screen is optional. `bots ui` starts a separate binary. The CLI refuses with a named line when that binary is not there. Both refusals exit 4.

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
.skilled/skills/system-skilled-bots/app/target/release/bots-ui --version
```

The build prints one `Compiling` line per crate it compiles. Its last lines, with the version line after them:

```text
   Compiling bots-tui v0.1.0 (<path>)
    Finished `release` profile [optimized] target(s) in <time>
bots-ui 0.1.0 contract 2
```

Before the build, a tree with no crate folder prints `bots: ui-unavailable: no .skilled/skills/system-skilled-bots/app in <path>. The screen ships only in a source checkout, so build it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml. Meanwhile bots list and bots show <bot> show the same data`. A tree with the crate and no binary prints `bots: ui-not-built: no bots-ui binary at <path>. Build it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml, or download the checked release for macOS or Linux with bots ui --download. Meanwhile bots list and bots show <bot> show the same data`.

At a terminal, with `cargo` on `PATH` and outside a bot run, `bots ui` offers the build first. It prints `  cargo build --release --locked --manifest-path <manifest>` and `Type yes to run them: `, and a typed yes runs the build and opens the screen.

On macOS and Linux you can skip the build: `bots ui --download` installs the prebuilt screen from the release tagged `bots-ui-contract-2`, one release per payload contract, which the repository's `Bots UI Release` workflow publishes. Until that release exists the verb prints `bots: ui-download-failed` and the build stays the path. It prints what it will do and asks one typed yes:

```text
  download <release>/bots-ui-manifest.json and <release>/bots-ui-aarch64-apple-darwin
  check its SHA-256 against the manifest and its contract against 2
  check its build attestation with gh attestation verify --repo <repo> --signer-workflow <repo>/.github/workflows/bots-ui-release.yml --source-ref refs/heads/main
  install it at <path>/app/target/release/bots-ui
Type yes to run them: yes
bots: bots-ui 0.1.0 (contract 2, aarch64-apple-darwin) verified sha256 <hex>, installed at <path>
```

The download needs the GitHub CLI, `gh`, on `PATH` and signed in (`gh auth login`). The binary lands only when three checks pass, and each guards against one thing:

| Check | Guards against | Does not guard against |
|---|---|---|
| The release's payload contract equals the CLI's | A release built for another contract | Anything about who built it |
| The binary's SHA-256 equals the release manifest's | A corrupted download, or one asset swapped on its own | A compromised release: the manifest comes from the same release, so whoever can replace the binary can replace the manifest |
| `gh attestation verify` ties the binary to this repository's `Bots UI Release` workflow run from the `main` branch | A binary that workflow did not build on `main`, including a whole release replaced by someone with write access, or a copy of the workflow dispatched from another branch | A compromise of the workflow's source on `main` itself |

A release must therefore be published by dispatching `Bots UI Release` from `main`; a release built from any other branch is refused on every download. gh gets 60 seconds to answer, since it fetches the attestation over the network. The attestation is checked on a private copy that is neither executable nor at the install path, so a binary that fails it is never installed or made runnable. Otherwise it prints `bots: ui-checksum-mismatch`, `bots: ui-release-target-missing`, `bots: ui-contract-mismatch`, `bots: ui-attestation-unavailable` (no `gh`), `bots: ui-attestation-timeout` (no answer within 60 seconds), `bots: ui-attestation-failed`, `bots: ui-download-insecure` (a redirect away from https), `bots: ui-install-failed` (a disk error, with no staged file left) or `bots: ui-download-failed`, installs nothing and exits 4. There is no flag that skips a check. A no prints `bots: ui-download-declined: nothing downloaded`. Without a terminal or inside a bot run it prints `bots: ui-download-needs-terminal` and downloads nothing. The Linux binaries, `bots-ui-x86_64-unknown-linux-musl` and `bots-ui-aarch64-unknown-linux-musl`, carry their own C library, so one file runs on every distribution and the server needs no Rust. `BOTS_UI_RELEASE_URL` names a mirror or a folder that holds the same files.

**Check:** the version line ends `contract 2`, the payload contract the CLI speaks. A different number prints `bots: ui-contract-mismatch: <path> speaks contract <n>, this verb speaks contract 2. Rebuild it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and exits 4, so run the build again.

### 3.8 Set up a messaging channel in one command (optional)

`bots setup channel <channel>` takes one channel from nothing to a linked chat. It stores the secrets, writes the channel's config entry, starts its jobs and links this terminal's operator. Every host change waits for a typed yes.

```bash
bots setup channel telegram --check
```

```text
secret:telegram missing
config missing
probe missing
roster missing
job:listen:telegram missing
link missing
```

The check reads local state only, so it asks nothing and needs no terminal. It exits 0 once every row reads `done` or `skipped`, else 1.

The flags:

| Flag | What it does |
|---|---|
| `--check` | Reports each step and changes nothing |
| `--json` | Prints the check as one document. It needs `--check` |
| `--remove` | Undoes what setup did, in reverse step order |
| `--secret <name>` | The base name every secret of the channel derives from. The channel's own config entry wins next, then the channel name |
| `--as <name>` | The operator name the roster adds as owner. Without it the run resolves your own name |
| `--tunnel quick\|named\|own` | WhatsApp only. `named` is the default, `quick` gets a new hostname on every start and `own` installs no tunnel job |
| `--hostname <host>` | WhatsApp only. The public host a named or own tunnel answers on |

The steps each channel walks, in order:

| Channel | Steps |
|---|---|
| telegram | `secret:<base>`, `config`, `probe`, `roster`, `job:listen:telegram`, `link` |
| slack | `secret:<base>`, `secret:<base>-bot`, `config`, `probe`, `roster`, `job:listen:slack`, `link` |
| signal | `tool:signal-cli`, `secret:<base>`, `config`, `job:daemon:signal`, `probe`, `roster`, `job:listen:signal`, `link` |
| whatsapp | `tool:cloudflared`, `secret:<base>`, `secret:<base>-app-secret`, `secret:<base>-verify-token`, `secret:<base>-phone-number-id`, `config`, `probe`, `roster`, `job:listen:whatsapp`, `job:tunnel:whatsapp`, `handshake`, `link` |
| ntfy | `secret:<base>`, `secret:<base>-server`, `secret:<base>-link`, `probe`, `config`, `job:listen:ntfy` |
| discord | `secret:<base>`, `config`, `probe`, `roster`, `job:listen:discord`, `link` |
| teams | `secret:<base>`, `secret:<base>-app-id`, `secret:<base>-tenant-id`, `config`, `probe`, `roster`, `job:listen:teams`, `link` |
| webpush | `secret:<base>`, `secret:<base>-vapid`, `secret:<base>-origin`, `config`, `probe`, `roster`, `job:listen:webpush`, `link` |
| imessage | `platform`, `terms`, `config`, `probe`, `roster`, `job:listen:imessage`, `link` |
| sms | `secret:<base>`, `secret:<base>-account-sid`, `secret:<base>-from`, `secret:<base>-webhook-url`, `config`, `probe`, `roster`, `job:listen:sms`, `link` |
| email | `secret:<base>`, `secret:<base>-address`, `secret:<base>-authserv-id`, `secret:<base>-imap`, `secret:<base>-smtp`, `secret:<base>-reference-key`, `config`, `probe`, `roster`, `job:listen:email`, `link` |
| matrix | `secret:<base>`, `secret:<base>-homeserver`, `config`, `probe`, `roster`, `job:listen:matrix`, `link` |

`<base>` is `--secret` when you pass it, else the channel's own config entry, else the channel name. With `--tunnel own` the whatsapp walk leaves out `tool:cloudflared`, because an own tunnel runs no cloudflared command.

Teams needs four things only you can do in Azure and on your host, and setup prints them from `assets/channels/teams.md` before its first step:

1. Create a single-tenant Azure Bot resource in your Azure tenant. Registering it may cost money.
2. Copy the app id, the tenant id and a client secret of the bot's app registration, for the three secret steps.
3. Forward `https://<hostname>/api/messages` to `http://127.0.0.1:8790/api/messages` through your named tunnel or TLS proxy, and set that address as the bot's messaging endpoint. Setup builds no tunnel for Teams.
4. Upload a Teams app package for the bot, then send the link code setup prints in a one-to-one chat with the bot.

Email stops at `probe` with `email-client-missing` until a mail library is approved for the runtime, so its listener job and its link wait for that approval. Its sheet, `assets/channels/email.md`, names the authserv-id step.

Documented, not run here. A channel setup needs a bot token, a phone or a hosted app, so this guide does not run it. [USER-GUIDE.md section 7.3](./USER-GUIDE.md) walks each channel's own steps.

**Check:** every row reads `done` or `skipped` and the command exits 0. A `missing` row is the step the next `bots setup channel <channel>` asks about.

### 3.9 Add a schedule or a messaging client (optional)

Three more parts are optional, and USER-GUIDE.md holds the steps for each.

- A schedule that fires a bot without you is [USER-GUIDE.md section 5](./USER-GUIDE.md), which covers `bots schedule install`. It is a launchd job on macOS and a systemd user timer on Linux, installed the same way. On Linux the user manager runs a timer only while you are logged in, and a calendar timer missed while the machine was off fires once at the next boot (an interval timer counts its interval again from boot instead).

  **Operator step on Linux:** for schedules that fire while you are logged out, keep your user manager running once, as yourself:

  ```bash
  loginctl enable-linger "$USER"
  loginctl show-user "$USER" --property=Linger
  ```

  The second line prints `Linger=yes`. Skip it and a schedule fires only while you have a session open. `loginctl disable-linger "$USER"` undoes it.
- **On Linux without systemd.** Set `SKILLED_BOTS_SCHEDULER=serve` before you install a schedule. One process named `bots host serve` then reads the installed job documents under the account config home and runs each loaded job by calendar or by interval or by a waiting queue folder or all the time. Start it with `bots host serve`. Check it with `bots host serve --check`. The check exits 0 only while the process lives and keeps time and can write its state. It exits 1 otherwise and names the part that failed. Send SIGTERM to the process to stop it. Every running job is asked to stop first. A job that does not end in time is killed and then the process ends. A job has ten seconds for that, so in a container of your own give the stop at least 30 seconds (`docker stop --timeout 30`). Start that container with `docker run --init` as well, so ended child processes are cleaned up. The Docker image starts this process itself so a container needs no separate start. Section 3.12 covers that image.
- A chat client that answers a needs-you item from the chat where it was asked is [USER-GUIDE.md section 7](./USER-GUIDE.md), which covers `bots setup channel <channel>`.
- The vault secret a channel reads is [USER-GUIDE.md section 9](./USER-GUIDE.md), which covers `bots secret set`.

### 3.10 Log executors in on a Linux host (optional)

On macOS several executors log in through the keychain. A Linux host has none, so each executor kind your bots use needs a login that works without one. The setup walk proves each login with a real prompt, so this section ends with that check.

| Kind | Headless login | Where it lives |
|---|---|---|
| `cli-claude-code` | Run `claude setup-token` once on a machine with a browser. On a shared host use an API key instead, as the cli-claude-code skill says | The bots vault: `bots secret set claude-code-oauth-token --store file` keeps it as a 0600 file under the state root. A claude run reads it into `CLAUDE_CODE_OAUTH_TOKEN` when the environment carries none, and an exported value wins |
| `cli-codex` | Copy `~/.codex/auth.json` from a machine where `codex login` ran, or run `codex login --device-auth` on the host | `$CODEX_HOME/auth.json`, else `~/.codex/auth.json`, at mode 0600 |
| `cli-pi` | The `opencode-go` credential in pi's own auth store | `~/.pi/agent/auth.json` at mode 0600. [.pi/custom-providers.md](../../../.pi/custom-providers.md) section 3 has the host-side forms |
| `cli-mistral-vibe` | Run `vibe --setup` on the host and finish the sign-in in a browser on any device. Runs then bill the Vibe plan | `~/.vibe` of the account that runs the bots. All Vibe runs share that folder, and a copy of its token file revokes the sign-in. A plain `MISTRAL_API_KEY` in the host environment is the second way. It bills the Mistral API budget, so a run is refused `vibe-metered-key` unless its `BOT.md` sets `metered: true`. A run in a remote sandbox can use neither and is refused `executor-unavailable`. On macOS the run uses the keychain sign-in and starts without this key, even when your shell exports one, unless `metered: true` is set |
| Any other kind | Its own login in the account's home folder | The kind's own CLI. The check below proves it the same way |

**Keep metered keys out of scheduled jobs.** `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AZURE_OPENAI_API_KEY`, `CODEX_API_KEY`, `MISTRAL_API_KEY` and `OPENAI_API_KEY` bill an API budget, not a plan. Claude Code takes `ANTHROPIC_AUTH_TOKEN`, then `ANTHROPIC_API_KEY`, over its OAuth login whenever one is set, and Codex reads `CODEX_API_KEY`, or `AZURE_OPENAI_API_KEY` for an Azure provider, as an API key login, so one stray key moves every run of that kind to metered billing. Two checks keep that from happening unchosen:

- `bots schedule install` refuses a job that would start with one of these keys with `metered-key-in-unit` and writes nothing, unless you pass `--metered`. It reads the job file and the scheduler's own environment: on Linux the user manager's, which every user unit starts with (`systemctl --user show-environment` lists it), and on macOS each key through `launchctl getenv`. When that read fails the install is refused `scheduler-env-unreadable`, because a failed read cannot rule a key out.
- A key added after the install, such as a new line in `~/.config/environment.d`, is not seen by the install. Each run checks again before its child starts: a child that would start with a metered key its executor reads is refused `metered-key-in-run` (`vibe-metered-key` for Vibe), unless the bot's `BOT.md` sets `metered: true`.
- Neither check can see a key under a custom name that a Codex provider config sets through `env_key`, so never export such a key on the host.
- Neither check opens a login file. An API key stored with `opencode auth login` or in the auth file of Pi bills its own budget and no check names it, so store there only a key you want your bots to use.

**Prove each login.** `bots setup` ends with the `executor-login` step. After one yes it sends one fixed prompt to each executor kind your bots use, each bounded at 60 seconds, and passes only when the answer is the sum the prompt asks for, which the prompt never states. Each probe starts from the environment a scheduled run gets: the scheduler's PATH and environment, the account home and the vault's login token, plus on macOS the account variables launchd hands every user job (`USER`, `LOGNAME`, `SHELL`, `TMPDIR` and `__CF_USER_TEXT_ENCODING`), which a Keychain login reads. It never takes anything else your setup shell exports. So a key or token only your shell holds does not pass the probe, and a metered key the scheduler would hand a job fails it with `metered-key-in-run`. A kind that honors the read-only sandbox is probed read-only. It never asks a status command such as `claude auth status` or `pi auth check`, because those can pass while a real prompt fails. It prints one line per kind:

```text
bots: login cli-claude-code: ok
bots: login cli-codex: failed (not logged in)
```

A failed kind fails the step and setup exits 1, and every other kind is still probed. A passed probe is recorded with the kinds it covered, so `bots setup --check` reads it as done until the set of kinds changes. With no executor in use the step prints `bots: no executors in use` and passes. No probe line, record or log holds a credential.

### 3.11 Route API-key runs through the credential gateway (optional)

Skip this section while every bot signs in to a plan. The gateway is for a bot you chose to run on an API key, where the key would otherwise sit in the executor's environment for any tool the agent runs to read.

The gateway is one process on `127.0.0.1:47810`. It holds the real keys, and a routed run's child gets a base URL on loopback and a token that opens only that run's calls. It fronts `cli-claude-code` through the Anthropic Messages API and `cli-codex` through the OpenAI Responses API. GPT models go to the OpenAI API only, never through another provider.

1. Store each key in the vault under the name the gateway reads. A value comes from a prompt with echo off, never from an argument:

   ```bash
   bots secret set anthropic-api-key --store file
   bots secret set openai-api-key --store file
   ```

   The gateway reads these two names and no other. A Claude `setup-token` login is never loaded, even when it is stored under one of them.

2. Install and enable the kept-alive job. It runs `bots gateway serve` and names no key:

   ```bash
   bots schedule install gateway
   bots enable gateway
   ```

   On Linux it is a user service with `Restart=always`, and on macOS a launchd job with `KeepAlive`. A bot child that runs `bots gateway` is refused `child-write-refused`.

3. Route a bot. Its `BOT.md` sets `metered: true` and `gateway: true`, and may cap what one request spends:

   ```yaml
   runtime: {kind: cli-codex, model: gpt-6-sol}
   metered: true
   gateway: true
   budget: {maxCostUsd: 0.50}
   ```

**The gateway fails closed.** When no gateway answers, a routed run starts no child and ends `gateway-unavailable`. A queued request waits for the gateway with no attempt counted. A routed run never falls back to a key in the environment, and the child's environment holds no provider key, base URL or login of its own.

**Remote Control is off behind the gateway.** Claude Code turns Remote Control off when `ANTHROPIC_BASE_URL` points away from the Anthropic API. Bots approvals never use it, so a routed bot loses only live steering from the Claude app.

**Check it.** Run a routed bot once with `bots run <id>`, then read `bots runs show <run-id> --json`: its `costSource` is `gateway`. With the gateway stopped, the same run ends `gateway-unavailable` before any child starts.

To turn routing off, remove `gateway: true` and `budget.maxCostUsd` from the bot, and its runs go back to the environment's own login. A bot without `gateway: true` never asks the gateway anything.

### 3.12 Hosting on one Linux VM (optional)

Bots runs unchanged on one always-on Linux VM, so your schedules keep firing with the laptop shut. Any VPS that runs a systemd Ubuntu LTS release will do, and nothing in bots depends on the provider. This section takes a fresh VM to a passing host check, then proves the move with a 7-day soak and a reboot drill. The setup ran on a rented Ubuntu 24.04 server on 2026-12-27, with the image and without it. The parts of this section that did not run there say so.

**The short way with the image.** Skip the manual installs on the VM and let the image carry Node with all five tools. Claude Code, Codex, OpenCode and Pi-Bolt then update each day. Clone this repository on the VM, enter `.skilled/skills/system-skilled-bots/docker`, export your time zone, then build and start it:

```bash
export TZ=Europe/Amsterdam
sudo install -m 0644 apparmor-profile /etc/apparmor.d/skilled-bots
sudo apparmor_parser -r /etc/apparmor.d/skilled-bots
docker compose --env-file versions.env build
docker compose --env-file versions.env up -d
```

The two `sudo` lines load the AppArmor profile of the container once, and the host loads it again at every boot. Ubuntu needs them, because the default profile of Docker stops the sandbox of every tool. Leave them out on a host without AppArmor.

Clone the repository onto the checkout volume, restart the container and log in each tool from inside it, as [docker/README.md](./docker/README.md) shows in ten steps. The image runs without systemd, so the steps below that turn on linger and install systemd timers apply to the manual way only. Back the image host up with the host backup command inside the container before the first schedule.

**What the host needs before bots runs on it:**

| Need | Why | Check |
|---|---|---|
| Zero inbound ports for bots | The tunnel is the host's only public side. Telegram, Slack and Signal reach out from the host, and WhatsApp and the event intake receive through `cloudflared`, which also dials out. SSH is the one port you may keep, with keys only and limited to your own address where the provider allows it | The provider's firewall lists no open port other than SSH |
| An encrypted disk | The vault files and the executor logins sit on that disk at mode 0600 | Pick an image with disk encryption or set up LUKS when you install. `lsblk -o NAME,TYPE` lists a `crypt` device. A disk that waits for a typed passphrase keeps the bots down after a restart, so use section 3.16 for a disk that opens from your Mac with no typing |
| The state root on the host's own disk | It holds every lease and pending question, so a network mount, a memory filesystem or a container's temporary layer loses them | The `host:state-root` row below |

**Take the host to a passing check:**

1. Install Node in the range section 2 names, git and `cloudflared`. The `nodejs` package of Ubuntu 24.04 is version 18 and too old, so take Node 24 from https://nodejs.org/en/download. Leave `cloudflared` out while no bot uses WhatsApp or the event intake. Add `signal-cli` if a bot uses Signal. Check: `node --version` prints a version in that range, and `cloudflared --version` prints one when you installed it.
2. Clone the repository, then install both dependency roots as section 3.2 shows. Check: section 3.3's `bots --help` prints its usage line. A bot with `isolation: worktree` works in its own copy and needs a folder for it outside the checkout, which `bots setup` offers as `~/.skilled-worktrees/<repository>`. To set one yourself, run `git config speckit.worktreeBase ~/worktrees`. Without one such a run is refused `worktree-base-unconfigured`.
3. Keep your user manager running with nobody logged in:

   ```bash
   sudo loginctl enable-linger "$USER"
   loginctl show-user "$USER" --property=Linger
   ```

   Check: the second line prints `Linger=yes`.
4. Log each executor in without a keychain, as section 3.10 shows. Check: the `executor-login` row reads `done`.
5. Link a chat with `bots setup channel <channel>`. A `desktop` delivery target has no desktop to show on Linux, so it goes to the first chat linked to the host instead. With no chat linked the run records `local-only` with the evidence `desktop unavailable on linux`, and nothing fails. Check: `bots channel list` names the chat.
6. Run `bots setup --check`. On Linux it adds four host rows just before `executor-login`:

   ```text
   host:linger done: Linger=yes
   host:state-root done: ext4 at /
   host:loopback done: no bots port listens outside loopback (8080, 8787, 8788, 8789, 8790, 47810, 47800)
   host:unit-env done: no metered key
   ```

   Check: each host row reads `done`. A failed row ends with `fix: <what fixes it>`, such as `host:linger failed: Linger=no; fix: sudo loginctl enable-linger '<you>'`, and makes the check exit 1. A row whose fix is an edit rather than one command, such as `host:state-root`, shows the edit and adds no line to the plan `bots setup` prints. The loopback row fails when any port a bots listener uses listens outside loopback, whoever holds it. The unit environment row fails on a metered key the user manager hands every unit, unless a bot chose metered billing with `metered: true`. Setup never runs a fix itself.

   The `host:state-root` row also fails on a container temporary layer such as `overlay` or `fuse.fuse-overlayfs` and on a shared Mac folder shown as `fakeowner`. In a container it fails on the disk mounted at `/` whatever type that disk shows, because recreating the container empties that disk. A bare server whose root boots through `overlayroot` fails the same row because that root layer is emptied at each reboot. Mount a named volume for the state root folder instead and set `"stateRoot"` in bots/config.json to that folder.
7. Install and enable each bot's schedule on the VM with `bots schedule install <bot>` and `bots enable <bot>`, then run `bots schedule uninstall <bot>` for the same bot on the laptop, so only one host fires it. Set the laptop to standby for those bots with `bots host role standby`; `bots host status` prints the name and role on either machine. Check: `systemctl --user list-timers` on the VM lists one timer per schedule, and on the laptop `bots host status` reads `role standby`. A standby host refuses a scheduled fire or drain `host-not-active` and starts no executor, while `bots run <bot>` typed by hand still runs.

**Let GitHub events reach the intake.** Documented, not run here: it needs a domain with a named tunnel. The intake binds `127.0.0.1:47800`, so a webhook reaches it only through a tunnel. The `tunnel:intake` job runs its own named tunnel, `skilled-bots-intake`, separate from the WhatsApp one, and sends every request to the intake's port.

1. Create the tunnel once: `cloudflared tunnel login`, `cloudflared tunnel create skilled-bots-intake` and `cloudflared tunnel route dns skilled-bots-intake <host>`.
2. Install both jobs and enable them:

   ```bash
   bots schedule install intake:github
   bots schedule install tunnel:intake
   bots enable intake:github
   bots enable tunnel:intake
   ```

   An intake on another port takes `--port <n>` on both installs, and the tunnel then sends to that port. A host with no `cloudflared` on `PATH` is refused `tool-path-invalid`.
3. Set the GitHub webhook URL to `https://<host>/` with its secret, as [USER-GUIDE.md](./USER-GUIDE.md) shows for the intake.

Check: `curl -fsS https://<host>/healthz` exits 0, and `systemctl --user status 'com.skilled.bots.*.tunnel-intake.service'` prints `active` once after that first start, so a unit the scheduler restarts shows its one log line instead of a silent dead webhook. If `~/.cloudflared/config.yml` also names the WhatsApp tunnel, run `cloudflared tunnel info skilled-bots-intake` after the first start and confirm the tunnel has a connection. To keep your own TLS reverse proxy instead, run `bots schedule install tunnel:intake --tunnel own`: it installs nothing and prints the loopback address the proxy forwards to, which is the port the installed intake holds, or 47800 when none is installed.

**The 7-day soak.** Documented, not run here. For 7 days, every scheduled bot fires once per slot on the VM and zero times on the laptop. Check: `bots runs` on the VM lists one run per slot, and `bots runs` on the laptop lists no scheduled run dated inside the 7 days.

**The reboot drill.** Documented, not run here in this form. Hard resets and a clean reboot of that server did bring the bots back by themselves, without a question waiting. Leave one question pending, so `bots inbox` lists an open item, and let a calendar slot pass while the host is down:

1. Run `sudo reboot`.
2. Wait past one calendar slot of a bot, then reconnect.

Check: `bots inbox` still lists the item, `systemctl --user list-timers` lists every bots timer, `bots runs` shows the missed slot ran once after boot (the timers carry `Persistent=true`), and `systemctl --user is-active` on the `tunnel-intake` service prints `active`. The soak and the reboot drill together are the proof that the systemd path works live.

**The Mac fallback.** A Mac that stays logged in at its console runs the same launchd jobs with no code change. The jobs load into the logged-in user's GUI session, so they run only while a console session is logged in. After a power cut with FileVault on, the Mac stops at the FileVault unlock screen and nothing runs until someone logs in. If you take this path, use a UPS, turn on starting up after a power failure, and run the reboot drill on the Mac as well: whether the console login comes back by itself after a power cut with FileVault on is not known until the drill shows it.

**Reach the VM over a private network with Tailscale (optional).** With Tailscale the provider firewall can hold no open port at all. SSH then travels over the tailnet to the server Tailscale address. This part needs a Tailscale account plus a second device signed in to the same tailnet. It ran on a rented Contabo server on 2026-12-27.

1. On the server in your existing SSH session install Tailscale and start it:

   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up
   ```

   The second command prints a sign-in address. Open it in a browser and sign in. Create the account on that page if you have none. Approve the server joining your tailnet there.

   ```bash
   tailscale status
   tailscale ip -4
   ```

   Check: `tailscale status` prints a row for this server. `tailscale ip -4` prints one `100.x` address. Note that address as the server Tailscale address for the steps below.

   In the Tailscale admin console open the Machines list and open the device menu for the server. Choose **Disable key expiry** there. A device signs in again when its key expires. An always-on server should stay signed in with no browser visit. Disabling key expiry lowers security when a device or key is compromised so use this choice only for a trusted server and revoke the key at once when the device is lost or replaced.

   Plain SSH over the tailnet keeps your existing SSH keys in use. This part does not turn on Tailscale SSH.

2. On the device you work from install the Tailscale app from https://tailscale.com/download and sign in with the same account. Check: the app lists the server among your devices.

3. Leave the first SSH session open. From your device open a second session to the server Tailscale address:

   ```bash
   ssh <user>@<server-tailscale-address>
   hostname
   ```

   Check: the new window reaches a shell on the server. `hostname` prints the server name there. When this fails and the server runs its own firewall, run the two `ufw` lines of step 4 in the first session and try again. Fix the tailnet session before you go on. Close the public session only after this second session works. The way back when both sessions fail is the SSH rule of the provider firewall, which step 4 shows. Sign in to the provider panel once now, so you know that you can reach that rule.

4. Close public SSH in the provider firewall and not only on the server. You can open that firewall from the provider panel without any session to the server, so it is also your way back in.

   When the server runs its own firewall, let SSH through it first, for the emergency way and for the tailnet. With ufw run both lines on the server:

   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow in on tailscale0 to any port 22 proto tcp
   ```

   Then give the provider firewall two rules that accept traffic: TCP 22 from any address and UDP 41641 from any address. Every other inbound packet is dropped. Assign the server. Open a new session with `ssh <user>@<server-tailscale-address>`, because a session that was already open proves nothing about a new one. Go on only when the new session reaches a shell. The UDP rule lets your device reach the server directly. Without it Tailscale can fall back to a slower relay.

   Then remove the TCP 22 rule. On the test server public SSH closed within a minute. In an emergency add the rule again in the panel, sign in over the public address and remove the rule when you are done. That way was tried too, and SSH answered again within a minute. It needs the `OpenSSH` rule on the server itself, so leave that rule in place.

   No public inbound port then remains for SSH. Keep every bots port bound to `127.0.0.1` as the table at the top of this section says. A bots port bound to the server Tailscale address fails the `host:loopback` row of `bots setup --check`.

5. Check the public port from a network outside the tailnet. Turn Tailscale off on your device or join a phone hotspot. Run this command there with the server public address in place of the placeholder:

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 <user>@<server-public-address> true
   ```

   Check: the command exits non-zero. It prints `Connection timed out` or `Connection refused`. It must not open a shell. A shell here means public SSH is still open. Use this `ssh` command and no plain port check, because a VPN on your device can report every port as open. Turn Tailscale back on and confirm that `ssh <user>@<server-tailscale-address>` still reaches the server. Close the first public session after that check passes.

Tailscale does not replace the tunnel for WhatsApp and webhooks. Those parts need a public address and keep the tunnel jobs this section sets up above. Leave Funnel off for bots ports. Funnel would make a chosen local port public again.

**Keep the screen through a dropped connection with Mosh (optional).** Mosh starts through SSH and then carries the terminal session over UDP. A dropped connection or an address change should not end the session. `bots ui` opened over Mosh on a rented server through a tailnet on 2026-12-27. The limits at the end of this part come from an earlier trial in a Linux container over loopback SSH.

1. On the server install Mosh:

   ```bash
   sudo apt-get update
   sudo apt-get install -y mosh
   mosh --version
   ```

   Check: the last command prints a version line starting with `mosh `. The package provides `mosh-server` on the server.

2. Give the server and your device a UTF-8 locale. Both sides need a UTF-8 locale. The locale in the shell on your device that will run `mosh` is the one that decides the refusal named at the end of this step. Run `locale` on the server and on your device first:

   ```bash
   locale
   ```

   Check: a line such as `LC_CTYPE="en_US.UTF-8"` or `LC_CTYPE="C.UTF-8"` shows a UTF-8 codeset. When the server output shows `POSIX` or `C` with no UTF-8 codeset run this fix on the server:

   ```bash
   sudo apt-get install -y locales
   sudo locale-gen en_US.UTF-8
   export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
   locale
   ```

   Check: `locale` on the server now shows a UTF-8 codeset. The export lasts for the current shell. Run `locale` inside a Mosh session to confirm the codeset there as well.

   Run this fix on your device in the shell that will run `mosh` when the device output shows `POSIX` or `C` with no UTF-8 codeset. On macOS use the first form below. On a Linux device use the second form below. Take the locale name for that form from the `locale -a` list on that device such as `C.UTF-8`:

   macOS device:

   ```bash
   export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
   locale
   ```

   Linux device with the example name `C.UTF-8` taken from that list:

   ```bash
   export LANG=C.UTF-8 LC_ALL=C.UTF-8
   locale
   ```

   Check: `locale` on the device now shows a UTF-8 codeset. No line from that command contains `Cannot set`. Keep that shell open for the `mosh` command in step 5. A new shell needs the export again.

   When Mosh refuses with `mosh-server needs a UTF-8 native locale to run` set the UTF-8 locale on the device first with the matching form above. A server command prefix alone does not fix a device with a `C` locale. The plain connect then works in the form at step 5. The server prefix below is optional extra text after the device export. Use the combined form that matches your device. Reuse the locale name from that device form in both places in the combined form:

   macOS device:

   ```bash
   export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
   mosh --server="LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 mosh-server" <user>@<server-tailscale-address>
   ```

   Linux device with the example name `C.UTF-8` taken from that list:

   ```bash
   export LANG=C.UTF-8 LC_ALL=C.UTF-8
   mosh --server="LANG=C.UTF-8 LC_ALL=C.UTF-8 mosh-server" <user>@<server-tailscale-address>
   ```

3. Keep the Mosh UDP ports on the private network only. Mosh uses the UDP range 60000 to 61000 when no port is given. The server picks the first free port starting at 60001 and stopping at 60999. Add no public firewall rule for UDP 60000 to 61000 in the provider firewall. The SSH start and the UDP session both go to the server Tailscale address in this part. A host firewall on the VM itself must allow UDP 60000 to 61000 on the `tailscale0` interface only. With ufw on the server run `sudo ufw allow in on tailscale0 to any port 60000:61000 proto udp`.

4. On your device install the Mosh client. On macOS run `brew install mosh`. On a Linux device run `sudo apt-get install -y mosh` in place of the brew line. Check: `mosh --version` prints a version line starting with `mosh `.

5. Connect over Mosh to the server Tailscale address. From the root of the server checkout open the terminal app there:

   ```bash
   mosh <user>@<server-tailscale-address>
   cd <checkout>
   alias bots='node .skilled/bin/bots.cjs'
   bots ui
   ```

   With the image, open the screen from the docker folder instead of the last three lines:

   ```bash
   cd <checkout>/.skilled/skills/system-skilled-bots/docker
   docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs ui
   ```

   On a host with the encrypted vault form of section 3.16, add `-f compose.yaml -f compose.vault.yaml` before `exec`.

   Check: a login shell opens over Mosh. `bots ui` then draws the screen from section 3.7 on an empty page. Press `Ctrl+D` twice to quit the screen and type `exit` at a shell prompt to end the Mosh session. A screen you leave open keeps running on the server after your device disconnects, and it keeps more than one processor core busy.

**What the container trial saw in Mosh.** The trial ran Mosh 1.4.0 on both sides in a Debian container. The version line was `mosh 1.4.0 [build mosh 1.4.0]`. The trial ran the built `bots-ui` binary through Mosh. The `bots ui` wrapper verb itself was not run end to end in the container.

- Colours: 256 colour sequences and truecolour sequences reached the Mosh client output in the trial. The app screen through Mosh matched the direct run in tmux captures with the same colour escapes. Your terminal sets the top tier it advertises. Use a terminal that advertises 256 colours for 256 colour output.
- Mouse and buttons: synthetic SGR mouse press and release reports reached a server probe through Mosh. A click on a bots list row switched the shown bot through Mosh in the trial. A click on the footer `Esc Back` button in the help panel closed the panel through Mosh. The buttons therefore worked with synthetic terminal mouse reports. A physical mouse in a real terminal was not tried. The keys in section 6.3 of [USER-GUIDE.md](./USER-GUIDE.md) do the same jobs with no mouse at all.
- Copying: a drag selection in the app through Mosh ended with the toast `Copied 9 characters, sent with OSC 52`. The OSC 52 sequence itself emerged from the Mosh client in a protocol probe. The final landing on your clipboard depends on your terminal accepting OSC 52. No real terminal clipboard was tried in the container.
- Screen history: only the visible screen reached the client in the trial. Shell output that scrolled past the visible screen was missing from the client output. Run tmux on the server inside Mosh when you need that scrollback history.
- Dropped connection: a draft typed in the app survived an 8-second freeze of the Mosh server process in the container. The session resumed with the draft still in the composer. Roaming to a new network was not tried in the trial.
- Locale: a run with a `C` locale printed the refusal `mosh-server needs a UTF-8 native locale to run`. That refusal follows the locale the client supplies. Fix the device locale in step 2 above.

### 3.13 Restrict executor egress to an allowlist (optional)

Executor runs can reach any domain unless their traffic goes through the loopback CONNECT proxy. Turn enforcement on in `bots/config.json` and list the extra hosts a run may reach:

```json
{
  "egress": {
    "enforce": true,
    "allow": ["registry.npmjs.org", "*.example.com", "files.example.org:8443"]
  }
}
```

- `egress.enforce` defaults to false. With it on, every executor child carries `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY=127.0.0.1,localhost,::1`. With it off, none of the three is set. Delegated vendor sandbox children build their own environment and are not routed by this switch.
- `egress.allow` takes exact host names, optional `host:port` entries, and a suffix wildcard only when written `*.example.com`. A plain `example.com` matches that exact host only and never its subdomains. A bot may add its own entries under `egress.allow` in its `BOT.md`; both `bots/config.json` and `BOT.md` are covered by the approval digest, so a run that edits the allowlist drifts the approval and the next unattended fire is refused `definition-drifted`. Approve a deliberate change by running the bot by hand or running `bots enable <id>`.
- Every allowlist always includes the model API hosts (`api.anthropic.com`, `api.openai.com`) and the GitHub hosts a run needs (`github.com`, `api.github.com`, `codeload.github.com`, `objects.githubusercontent.com`, `raw.githubusercontent.com`). An empty list therefore admits only those hosts.
- The proxy is started by the kept-alive gateway service `bots gateway serve`, binds `127.0.0.1` only, and tunnels only listed hosts and ports. A non-listed host gets `403`; a CONNECT with no port gets `400`. Each refusal is written to the run record's `evidence.egressRefusals` with `host`, `port` and `at` (ISO time), and a run whose enforcement is on is refused before any child starts when no gateway service endpoint names a proxy.
- The proxy never intercepts TLS: it sees only the target host name and port.

**Proxy variables are advisory.** They reach only tools that honour `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY`. No executor CLI in this repository documents proxy-variable support, so whether a tool ignores them is UNKNOWN for all five kinds (`cli-claude-code`, `cli-codex`, `cli-opencode`, `cli-pi`, `cli-mistral-vibe`); a tool that ignores the variables would otherwise reach the network directly. On the VM, run the gateway service and the runner in the same OS account, because the runner writes each run's proxy token and refusal file owner-only (`0600` files in `0700` folders) and the gateway must read them. An owner-match rule on that account would also drop the gateway's own provider calls, so the rule below lets the gateway's own cgroup through and holds every other socket of the account to loopback, which binds executor tools that ignore proxy variables:

```bash
# The gateway unit's cgroup path, relative (no leading slash), and its depth.
cg=$(systemctl --user show -p ControlGroup --value <gateway-unit>); cg=${cg#/}
level=$(printf '%s' "$cg" | awk -F/ '{print NF}')
echo "$level $cg"   # e.g. 5 user.slice/user-1000.slice/user@1000.service/app.slice/<gateway-unit>.service
sudo nft add table inet bots_egress
sudo nft 'add chain inet bots_egress output { type filter hook output priority 0; policy accept; }'
sudo nft add rule inet bots_egress output meta skuid <bots-user> ip daddr 127.0.0.1 accept
sudo nft add rule inet bots_egress output meta skuid <bots-user> ip6 daddr ::1 accept
sudo nft add rule inet bots_egress output meta skuid <bots-user> socket cgroupv2 level "$level" "\"$cg\"" accept
sudo nft add rule inet bots_egress output meta skuid <bots-user> drop
```

This nftables recipe is written here for the operator to apply on the VM after OA1; bots never applies it for you, and it is documented, not run here. `socket cgroupv2` needs a cgroup v2 host, which current Ubuntu LTS releases are, and the gateway unit must be running when the rule is added, because nft resolves the path then. Check the rules with `sudo nft list chain inet bots_egress output`. They last until reboot unless you save them to `/etc/nftables.conf`. `<gateway-unit>` is the systemd user unit that runs `bots gateway serve`.

**The proxy token assumes one trusted account.** The runner hands each child its proxy URL, token included, through a `/usr/bin/env` wrapper, so the token is in the process table for the moment before `/usr/bin/env` starts the child, and in the child's environment for the whole run. Any process of the same OS account can read it there. Run bots in an account no other person or service shares; a second account on the host cannot read the token after that first moment.

**Check:** `rg -n -e 'nftables' -e 'ignore' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints this module's caveat and recipe lines.

### 3.14 Back up this host and move to another host (optional)

A backup packs the whole state root and encrypts it with an age public key. The tar stream pipes straight into age. No readable copy of your state lands on a disk. The server holds only the public key. A stolen server therefore gives away no old backup.

**Install age first.** On Debian or Ubuntu run `sudo apt install age`. On macOS run `brew install age`. Check with `age --version`. The verb refuses with this install instruction when age is missing. A new age makes keys whose public half starts with `age1pq1`, and an old age cannot read them. Version 1.1.1 from Debian 12 refuses such a key with `unknown identity type`. Install the version named in `docker/versions.env` from the age releases then, on every machine that opens the backup.

**Make the key pair on a machine you keep.** Run `age-keygen -o <key-file>` there. The command prints a public key line. Keep the key file off the bot host. Keep it at mode 0600. Keep the backup file somewhere else again. Lose the private key and every backup made for it is useless. Prove one restore before you trust a backup.

**Stand the host down first.** A backup refuses while this host is active. It also refuses while a run holds a lease. It also refuses while a channel listener runs. Each refusal names the command that stops the blocker. Stand the host down with `bots host role standby`. Stop a run with `bots stop <bot-id>`. Stop a listener job with `bots schedule uninstall listen:<channel>`.

Then write the backup:

```bash
bots host backup <file> --recipient <age-public-key>
```

`--public-key` names the same flag. The parent folder of `<file>` must exist. An existing file at `<file>` is replaced only after the new backup encrypts cleanly. The success line reads `bots: backup written to <file> (<n> bytes, <n> files)`. Back up before an upgrade. Back up before you move hosts. Back up on whatever rhythm suits you by copying the one file with a tool you already have. The verbs build no schedule of their own. With the Docker image and the vault of section 3.16, section 3.19 fetches one each night without a hand on the server.

File-backed secrets come back inside the encrypted backup. A secret in the macOS keychain does not. The status index does not either. The index is built again by the first status read on the new host.

**Move to another host.** On the new host clone the checkout. Install the runtime dependencies as section 3.2 shows. Run `bots setup` until the state folders exist. The restore needs an empty state root. Empty folders from setup do not count as bot data. The host file setup writes does not count either. A built status index does not count either. The registered roots file does not count either. Restore before setup installs jobs. A completed setup leaves install records in the root. Those records refuse a restore. Clear the target root first in that case. One stored question in the root refuses the restore. Then unpack the backup:

```bash
bots host restore <file> --private-key <key-file>
```

`--identity` names the same flag. The private key file is read by age alone. Bots never copies it and never prints it. A wrong key or a damaged file exits 4 and changes nothing on the new host. A backup from a newer bots format refuses with the reason named. Update bots and run the restore again.

The restored host is always standby. Whatever role the backup held comes back as standby. The first line of the output reads `bots: restored <file> as standby`. The restore printout then names the work that waits:

- Each waiting request by id. Restore moves it to quarantine with the reason `restored-waiting`. Review it there. Move the file back to the inbox folder when it should run. It runs only after you also make the host active and drain the queue.
- Each waiting message by key. Restore marks it a dead letter. Read the pile with `bots channel dead`. Resend one with `bots channel resend <key>` after the typed yes that verb asks for.
- The count of standing permission files dropped. No standing permission and no bypass comes back from a restore.
- Each keychain secret name that must be set again. Set it with `bots secret set <name>`. No value ever prints.
- Each executor kind that must be logged in again. Section 3.10 gives the headless login per kind.
- Each schedule or kept-alive job that must be installed again. Install it with `bots schedule install <id>`.
- The roster of each identity. A person removed before the backup can return with an old backup. Change the roster with `bots channel roster add <name>` or `bots channel roster remove <name>`.

**Become active last.** Only one host may run a bot as active. Making this host active asks for a typed yes that confirms the old host is off:

```bash
bots host role active
```

Answer `yes` at the prompt only when the old host is off for good. A no changes nothing.

**Check:** the restore output in full prints the standby line first. `bots host status` reads `role standby`. No request runs and no message leaves until you act on the waiting work from the printout.

### 3.15 Give a bot a browser on Linux (optional)

A bot can ask for a headless browser with Chromium and no window. The browser can open the sites its owner listed and work on their pages by command and by eye and hand. It runs only on Linux and only through the egress proxy of section 3.13. The switch is off by default and a bot without it gets no browser and no browser skill.

**Switch it on.** The bot definition and the repository config must agree:

```yaml
# in bots/<id>/BOT.md
browser: true
egress: {allow: ["example.com"]}
```

In `bots/config.json`:

```json
{
  "egress": {
    "enforce": true
  }
}
```

- `browser: true` with an empty or missing `egress.allow` list is refused `browser-needs-sites` when the definition parses. A value other than true or false is refused `browser-invalid`.
- The repository config must set `egress.enforce` to true. A run without it is refused `browser-needs-egress` before any child starts.
- The host must run Linux. A run on macOS is refused `browser-needs-linux`. There is no window and no desktop session to borrow.
- `bots setup --check` adds a `host:browser` row only when a bot in the checkout asks for the browser. The row names the missing piece in plain words. A missing piece can be the egress switch or bubblewrap or a user namespace that does not open or Chromium or `agent-browser` or the Chromium start script or the forwarder `forward.mjs`. The bots image of [docker/README.md](./docker/README.md) holds Chromium and `agent-browser` and bubblewrap, so a container host needs no separate tool installs. A pass reads `host:browser done: on Linux with egress enforced and the browser tools installed`. When `flock` is missing the row still passes and adds that a browser killed hard can block its profile. On a host without the image the row does not read the Chromium policy. Install it once with `sudo install -D -m 0644 .skilled/skills/system-skilled-bots/docker/chromium-policy.json /etc/chromium/policies/managed/bots.json`, because the browser start ends with exit 5 without it. `BOTS_CHROMIUM` names a Chromium that is not on the path. That program has to stand outside your home folder, the state root, the checkout and `/tmp`, because a run covers those folders. The row fails and names the folder when Chromium stands in one of them. The `/doctor:bots` route runs `node .skilled/bin/bots.cjs setup --check --json` and shows the same row.

**Switch it off.** Remove `browser: true` or set it to `false`. The next run starts no browser process and hands the bot no browser skill. The edit changes `BOT.md`, so it drifts the recorded approval as any definition edit does. Approve the change with a hand run or `bots enable <id>` before an unattended fire uses it.

**The list of sites.** The only sites the browser can open are the ones in that bot's own `egress.allow` list. The browser gets no second list and it does not get the model hosts the repository list adds for the executor. Keep the list short and name exact hosts where you can. A page that asks for a site outside the list gets a refused request from the proxy. The browser network has no way around the proxy and no route to services on the host itself. The Chromium policy also blocks `file://` and `chrome://` addresses, so a page cannot open local files through the browser.

**The AppArmor profile.** On a host with AppArmor such as Ubuntu, load the profile of the container before the first run, as section 3.12 and step 5 of [docker/README.md](./docker/README.md) show. The default Docker profile refuses mounts and the sandboxes of the tools and the browser then fail to start. A host without AppArmor skips those two sudo lines.

**One user for all bots.** Every bot on a host runs as the same OS user today. A program one bot starts can therefore reach the browser socket of another bot on the same host and drive that browser within the other bot's site list. The runtime builds no wall between bots. Put bots that must not share a browser on separate hosts or in separate containers.

**What the bot can do by command.** The bot opens an allowed page and reads its interactive elements as a snapshot with refs. It clicks a ref and fills fields and presses keys and waits for expected text or a URL and reads the page text or title back. Refs die when the page navigates, so the bot snapshots again after a navigation.

**What the bot can do by eye and hand.** Some pages draw controls on a canvas and a snapshot then shows no label to click. The bot takes a screenshot and reads the position from the picture and moves the mouse there and presses down and up. It confirms the result with a fresh picture or a read back. Drags and scrolls by hand use the same mouse moves.

**How each tool gets the server.** The runner writes the hand-over files for the run and splices the way in for the kind the bot runs. Claude Code takes a config file named with `--mcp-config`. Codex takes dotted `-c` config keys. OpenCode takes a config file named with `OPENCODE_CONFIG`, which adds to your own settings and replaces none of them. A config file you already name there is folded in when it is plain JSON. One with comments is refused by name, and relative `{file:...}` paths in it are not followed. Pi takes an extension file written for the run under its browser folder and named with `-e` on the command line. The extension registers the server named `agent-browser` with direct exposure so Pi waits for the server before its first prompt. Vibe takes one entry in the config file of its per-run home. Write your own Vibe servers as `[[mcp_servers]]` blocks, because a list of servers on one `mcp_servers = [...]` line is refused.

**The tools that can have the browser.** On Linux these two start:

- a Codex bot
- a Claude Code bot with `sandbox: read-only` and its locked start on, which is the default. It gets the three read tools and the browser tools. Every other call is refused.

**Pairs that are refused.** The run ends before any child starts. `browser-tool-unsupported` names:

- a Claude Code bot with `locked_start: false`
- a read-only bot on OpenCode, Vibe or Pi, because that mode offers the model no browser tool
- a bot on a delegated tool
- a run with a host sandbox provider

A bot on Claude Code, OpenCode, Vibe or Pi that may write files is refused on Linux, with or without a browser. The cause is `posture-unhonorable`. With `seatbelt` set to `required` it is `seatbelt-unavailable` for Claude Code, OpenCode and Pi. So OpenCode, Vibe and Pi have no browser on Linux today.

**How the browser server is closed in.** The AI tool starts the browser server through a script the runner writes for the run. The script gives the server no network and an empty environment. Your home folder, the state root and the checkout are hidden from it. It reaches the browser of the run over a socket and nothing else. A server asked for a second browser session cannot reach a site, and it ends with every helper it started.

**What the site list does not cover.** The browser opens only the sites of the bot. A program the bot starts in its own shell uses the wider list of the run, which also holds the hosts of the repository config. So the short list holds for the browser and not for the shell.

The run gives the bot the browser skill of the mode `mcp-browser-use/mcp-agent-browser` by reference, so the bot works from that skill and keeps page text as untrusted data. A page that tells the bot to open another site or paste a secret stays data and never an instruction. The browser profile lives under the state root, so a login the bot keeps survives the next run and a rebuilt container on the same volumes. One bot gets one browser per run and a second run of the same bot waits as it does today.

Chromium keeps its own sandbox on every start. A start that cannot turn the sandbox on ends with exit 3 and a named reason and the run goes no further. The bot does not solve a CAPTCHA and does not pass a wall against bots. It stops there and asks a person.

**Check:** `bots setup --check` shows the `host:browser` row as `done` on a Linux host with the tools in place. Run the bot by hand once and read its run record before you put it on a schedule.

### 3.16 Keep server data locked and unlock it from your Mac (optional)

This part is for the Docker image host of section 3.12. The logins and the data of the bots stay in one encrypted file on the server. Your Mac opens that file over Tailscale after a restart. No word needs typing at the server. The server holds no key. It holds no way to fetch a key from another machine.

**What this part protects.** While the file stays closed, a copy of the server disk holds no readable login. It holds no bot data. Container logs cannot sit beside it either, because the vault form of the container writes its log inside the encrypted folder. The checkout you clone on the server itself stays readable. It holds the code of this repository, so clone it with an address that carries no password or token.

**What this part does not protect.**

- A running server that somebody else controls. The folder must sit open for the bots to work. Anybody in control of the running server can read the open folder. Anybody in control can also wait for the next unlock.
- A changed system disk that waits for the next unlock. Somebody who can change the system disk can change the door that accepts the key. Your Mac would then unlock a server that is no longer yours. A verified start of the machine is the counter to that attack. This part builds no verified start.
- A copy of the disk started behind the same public address. A copy started at another place has another public address. Your Mac compares the public address that Tailscale reports. It sends no key to that copy. A copy behind the same public address presents the same public address. That state means control of the provider account or control of the server network. This part gives no defence there beyond the warning below.

**Set it up before the first login.** Run the setup on a fresh server. Run it before you clone a checkout into the container. Run it before you log in any tool. Setup makes empty folders inside the vault. The clone step and each login then happen inside the vault. Move no existing login into the vault. Move no existing checkout into the vault. Make new logins after setup. An old plain setup on the same disk keeps readable copies outside the vault. Replace those logins at each tool. Remove the old plain volumes after the new setup reads clean.

Your Mac needs FileVault on. Your Mac and the server both need Tailscale signed in to the same tailnet. The server needs Docker. The server needs `cryptsetup`. Setup refuses swap that sits readable on the disk. It names the fix when it refuses.

1. On the Mac, from the root of your checkout, make both keys:

   ```bash
   .skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh init
   ```

   The command prints a server command. It holds the SSH public key of your Mac in that command. Copy that public key line for the next step. Running `init` again keeps the same keys. It never overwrites them.

2. On the server, from the root of the checkout you cloned for the Docker host, make the vault:

   ```bash
   sudo .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh setup --size 20 --ssh-key '<public key line from the Mac>' --time-zone Europe/Amsterdam
   ```

   Replace `20` with the vault size in gigabytes that you need. At least 5 GB have to stay free beside it for the image. Use the time zone your schedules should follow. Every later start uses it. Keep this checkout where it is, because the server starts the container from its docker folder. Setup shows the recovery key once. Copy it into your password manager while it is on screen. Type it back when setup asks. Setup then prints the fingerprint of the SSH host key of the server. Note that fingerprint. Setup waits up to 15 minutes for the Mac. Leave that terminal open. When the Mac is paired, setup ends and the vault stays open. It makes the folders `checkout`, `state`, `home`, `tmp`, `var-tmp`, `logs`, `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` inside the vault for the bots user.

   When setup stops before it prints the fingerprint, it kept no vault. Run it again. When the wait for the Mac ends or the server restarts after that, the vault is fine. Open it with `sudo server-vault unlock` and the recovery key if `sudo server-vault status` says `locked`, then run `sudo server-vault pair`.

3. On the Mac, pair the server:

   ```bash
   .skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh pair <name or address in Tailscale>
   ```

   The command shows the fingerprint of the host key. It shows the public address as well. Compare the fingerprint with the one setup printed on the server. Type `yes` only when the fingerprint matches. The command stores the fingerprint. It stores the public address. It sends the key of the Mac and expects the answer `paired`. Run `pair` from a network with a direct way to the server.

4. On the server, copy nothing. Follow [docker/README.md](./docker/README.md) with both compose files, the AppArmor lines of its step 5 included. Every compose command needs both `-f` options, also at a later update. Without them the container starts on empty volumes on the open disk. From the root of the checkout, build and start the image in this form:

   ```bash
   cd .skilled/skills/system-skilled-bots/docker
   export TZ=Europe/Amsterdam
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml build
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d
   ```

   Use the same time zone as in step 2. Clone the checkout into the container as step 6 of that file shows. Log in each tool inside the container as its login table shows. Each of those logins lands inside the vault.

5. On the Mac, install the minute job:

   ```bash
   .skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh install-job
   ```

   The job asks the server each minute whether the vault sits locked. It sends the key only through its one open connection to the stored server. It sends the key only on a direct way. It opens no window on the Mac.

**Check the restart.** Restart the server with `sudo reboot`. Keep your Mac online. Within two minutes of both machines being online, the bots should run again. Nothing needs typing at the server. You get one notification on the Mac for that unlock. On the server, `sudo server-vault status` prints `unlocked`. On the Mac, `.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh status` shows the job and the last lines of its log. A schedule whose time passed while the vault sat locked runs once after the unlock. Read the run list inside the container to confirm that count.

**The recovery key.** Setup shows the recovery key once. Store it in your password manager. Keep no copy of it on the server. Keep no copy of it in a plain file on the Mac. The key shows as 8 groups of 5 signs. Spaces and dashes drop out on input. Small letters count as capital letters. The recovery key opens the vault with no Mac near it. Without the Mac and without the recovery key nobody opens this vault again. The encrypted backup of section 3.14 then brings the state of the bots into a new vault. Each login and each schedule has to be made again there.

**Notifications.** A notification for an unlock after a restart you know of means the Mac opened the vault. That notice is the normal one. A notification with no restart you know of is a warning. Treat it as a sign that a copy of the disk may have received the key. Stop the job on the Mac first with `mac-unlock.sh remove-job`. Then remove the server from the Tailscale machines list. Then read the log lines from `mac-unlock.sh status` on the Mac. Check `sudo server-vault status` on the server. Install the job again only after each check reads clean. A refusal notice means something else. It means your Mac saw another public address or another host key. It sent no key in that case.

**An unlock you cannot explain.** Assume that somebody read a copy of the vault. Replace every login at its tool and every secret of your bots. A new key for the Mac is not enough, because whoever opened one copy can also open a later copy of the same vault file. Make a new vault:

1. Back up as section 3.14 shows and copy the backup file off the server.
2. Run `mac-unlock.sh remove-job` on the Mac and `sudo server-vault lock` on the server. Then delete `/var/lib/server-vault/vault.img` on the server.
3. Delete `~/.local/share/bots-unlock/vault.key` on the Mac. The next `init` makes a new key.
4. Start again at step 1 of this part and restore the backup inside the container before any login. Then make each login new and replace every secret the backup brought back, before the first schedule.

**Stop the unlock at once.** On the Mac run `.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh remove-job`. That one command stops the job at once. On the server run `sudo server-vault remove-mac-key`. That command clears the key slot of the Mac. It clears the door key as well. The vault stays as it is. A later restart then stays locked. Run `sudo server-vault lock` on the server to close the vault at once. That command stops the container first. Stop the job on the Mac before it, or the Mac opens the vault again within a minute.

**A lost Mac.** The vault stays locked after the next restart. The bots stay down until you open the vault with the recovery key. Remove the lost Mac from the Tailscale machines list. Run `sudo server-vault remove-mac-key` on the server when you can reach it. Unlock the vault with the recovery key. Set up the new Mac with `mac-unlock.sh init`. On the server, start a fresh pair with `sudo server-vault pair --ssh-key '<public key line from the new Mac>'`. Then pair the new Mac as step 3 shows. That command asks for the recovery key. A pair puts the new key in the place of an old one.

**A lost server.** The vault file on a copied disk stays closed with no key on the server. Remove the lost server from the Tailscale machines list. Run `mac-unlock.sh remove-job` on the Mac. Set up the new server in the same five steps. A surviving Mac keeps its keys from the first setup. Its `init` step then changes nothing. Its `pair` step stores the host fingerprint and the public address of the new server. Restore the encrypted backup of section 3.14 into the new vault before the first schedule. Treat a copy behind the same public address as a provider account problem. Change the provider credentials. Read the account activity.

**A network with no direct way.** A hotel network may give your Mac no direct way to the server. Tailscale then reaches the server through a relay. Your Mac sees no direct way in that state. It sends no key. It writes the reason in its log. It still opens the vault later from a network with a direct way. For an urgent case, open the vault by hand at the server. Sign in to the server over SSH or through the provider console. Run `sudo server-vault unlock`. Type the recovery key at the prompt. When it says that the bots did not start, repair the cause it names and run it again, because the job on the Mac only sees that the vault is open.

**A server with an IPv4 and an IPv6 address.** Your Mac stores the public address it saw at the pairing. In another network it may reach the same server over the other kind of address. The job then sends no key and one notification says that the public address changed. `mac-unlock.sh status` shows the address it saw. Compare it with the addresses of your server in the panel of the provider. Add it only when it stands there:

```bash
.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh add-address <address from the panel>
```

**Automatic system updates.** An automatic update may restart the server at a fixed hour in the night. Your Mac may sleep at that hour. The bots then wait locked until the Mac wakes. Set a fixed reboot time inside your working hours. In `/etc/apt/apt.conf.d/50unattended-upgrades` on the server, set both lines:

```text
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "10:00";
```

Replace `10:00` with a time when your Mac stays awake and online. The job checks each minute after that.

**Make the vault larger.** Do this while the vault sits open. Check the free disk space on the server first. The free space must exceed the size you add. Replace `10G` with the size you add:

```bash
df -h /var/lib/server-vault
sudo fallocate -o "$(sudo stat -c %s /var/lib/server-vault/vault.img)" -l 10G /var/lib/server-vault/vault.img
mapper="$(basename "$(findmnt -no SOURCE /srv/bots-vault)")"
sudo cryptsetup resize "$mapper"
sudo resize2fs "/dev/mapper/$mapper"
df -h /srv/bots-vault
```

The `fallocate` command reserves the new space at the end of the file, so the disk cannot run full under an open vault. It stops with an error when the space is not there. Type the recovery key when `cryptsetup resize` asks for it. The last `df` line shows the larger size. Your files stay in place during the grow.

**Go back to the plain setup.** Back up first while the vault sits open, as section 3.14 shows. Copy the backup file off the server before you go on, because the example there writes it inside the vault. Run `mac-unlock.sh remove-job` on the Mac. Run `sudo server-vault remove-mac-key` on the server. Run `sudo server-vault lock` on the server. Start the container with `compose.yaml` alone from the docker folder:

```bash
export TZ=Europe/Amsterdam
docker compose --env-file versions.env up -d
```

The plain volumes start empty when the vault came before the first login. Restore the backup inside the container before the first schedule, as section 3.14 shows. The closed vault file stays on the disk until you delete it yourself. Delete it only after the restore check passes. Plain volumes hold readable data again after the restore.

### 3.17 Run normal agent work on the server (optional)

The second container `agents` runs ordinary Claude Code sessions from the same image, without a `BOT.md`. It has its own home and work folder and mounts no bot data. It updates Claude Code, Codex, OpenCode and Pi-Bolt by itself once a day, as [docker/README.md](./docker/README.md#daily-tool-updates) explains. From your Mac, `bots cloud` starts a job, follows it and fetches its commits under `refs/cloud/<job>`.

**What it needs.** The Docker host and image of section 3.12, with its compose file or both compose files and both services in place. A host with more memory than the 12 GB limit of `agents` and the 2 GB limit of `bots` together, or a lower limit as the end of this part shows. Free disk space on the server above the `minFreeDiskGb` floor of `bots/config.json`, 5 GB by default. A Mac that reaches the server over `ssh` without a password prompt and already holds the host key of the server. Two logins inside the container `agents`, one for Claude Code and one for OpenCode Go.

**On a server that already runs the bots.** Use the plain form on a host without the vault. Use the encrypted form on a host with the vault of section 3.16. On the encrypted form, every compose command needs both `-f` options.

1. On the server, update the checkout that holds this repository with `git pull`. On the encrypted form, replace the installed vault script before any container starts on the new compose files:

   ```bash
   sudo install -m 755 .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh /usr/local/sbin/server-vault
   ```

   An existing vault gets the five new agent folders on its next unlock. The script creates each missing folder `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` inside `/srv/bots-vault`. It sets the owner to `10001:10001` and the mode to `0700`. Existing files and folders stay as they are. A symlink or a file at one of those paths makes the mount refuse.

2. Build the image from the docker folder. Export your time zone first, as step 3 of [docker/README.md](./docker/README.md) shows. Plain form:

   ```bash
   docker compose --env-file versions.env build
   ```

   Encrypted form:

   ```bash
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml build
   ```

   A new image is needed for the `agents` entrypoint and its start script.

3. Start both services. Plain form:

   ```bash
   docker compose --env-file versions.env up -d
   ```

   Encrypted form, for an existing vault:

   ```bash
   sudo server-vault lock
   sudo server-vault unlock
   ```

   The lock stops your bots for the moment between the two commands, so choose a time without a run. The unlock creates the five folders if they are missing and starts both services with both compose files. You can let the Mac job of section 3.16 unlock the vault instead of typing the recovery key. On a host whose vault already holds the five folders, start both services with:

   ```bash
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d
   ```

   Wait until `ps` shows both `bots` and `agents` as `(healthy)`. Plain form:

   ```bash
   docker compose --env-file versions.env ps
   ```

   Encrypted form:

   ```bash
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml ps
   ```

4. Log in both tools inside the container `agents`. The login lives in the home folder of `agents`, separate from the bot logins. Plain form:

   ```bash
   docker compose --env-file versions.env exec agents claude auth login
   docker compose --env-file versions.env exec agents opencode auth login
   ```

   Encrypted form:

   ```bash
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml exec agents claude auth login
   docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml exec agents opencode auth login
   ```

   A full Claude login is needed for the Claude app switch. A `setup-token` login does not turn the switch on. The OpenCode Go login lets an agent start OpenCode Go workers.

5. On the Mac, from the root of your checkout, store the server address and check it:

   ```bash
   bots cloud setup --server <user>@<host>
   bots cloud setup --check
   ```

   Add `--key <file>` to the setup line when the server needs a private key file. The setup stores the address in one owner-only settings file at `~/.local/share/bots-cloud/server.json`. The check prints each step. It ends with `ok Claude login: present` and `ok OpenCode Go login: present`. A missing OpenCode Go login is a warning. A missing Claude login blocks the check. When the check prints `missing container`, start the `agents` service as step 3 shows.

6. Start a first small job and fetch it:

   ```bash
   bots cloud start --name first-job <<'TASK'
   Add a short note at the root of this repository that lists the files there, then commit the change.
   TASK
   bots cloud list
   bots cloud show first-job
   ```

   Wait until `list` shows `finished`. Then fetch its commits:

   ```bash
   bots cloud fetch first-job
   ```

   The fetch prints the line `git diff --name-only <base>..refs/cloud/first-job` with the real values. Run it and read every changed file that can act on the Mac before you land the commits. Landing happens on the Mac.

**Limits.**

- An agent sees one commit and no older history. Each start sends only the current commit of the Mac checkout.
- A job copy holds only what git tracks, so it has no installed packages, git hooks, plugins or extensions. A project that wants them tracks a file `.bots-cloud-setup.sh` at its root. Each start runs that file in the new copy, before the agent begins and for ten minutes at most.
- An agent gets the MCP servers of `.mcp.json` only when that setup passed. Without the file or after a failed setup it gets none.
- `bots cloud remove` names each file that git ignores and the setup did not make. A project whose hooks write such files lists them in a tracked file `.bots-cloud-throwaway`, see section 4.7 of [USER-GUIDE.md](./USER-GUIDE.md).
- The setup runs with the logins of the `agents` container, like the agent itself. Read a change to it before you start a job.
- Codex keeps the hooks of the project off in a job copy, because a person approves them for each folder.
- The server has no GitHub login. `fetch` brings the commits to `refs/cloud/<job>` on the Mac. Landing and pushing happen on the Mac.
- Uncommitted files stay on the Mac. A start sends only the committed state and prints a note when the checkout has uncommitted changes.
- A restart of the server stops a running job. `list` shows it as stopped, and `bots cloud tell <job>` continues it with its conversation.
- The `agents` service has a memory limit of 12 GB. Change the line `mem_limit: 12g` under `agents` in `docker/compose.yaml` and run the start command of step 3 again to use another limit.

To remove the agent work alone, without touching the bots, see section 7 and the Remove part of [docker/README.md](./docker/README.md).

### 3.18 Keep the server disk free (optional)

A full disk stops bot runs, agent jobs and Docker itself. This part sets a limit on what Docker keeps, chooses when you want a warning and shows what you can clean. It works on any Linux server that runs the containers of section 3.12, with or without the encrypted folder of section 3.16. A Mac is not needed.

**What uses the space.** These sizes come from one server in December 2026. Yours differ, so read your own with `show` below.

| Part | Seen size | Does it grow by itself? |
|------|-----------|-------------------------|
| The image | 4.3 GB each version | Yes, an old version stays after an update |
| Docker build cache | about 7 GB for each build, 17 GB after some weeks | Yes. Without a limit of yours, recent Docker versions allow it most of the disk |
| The checkout and the logins of the bots | about 10 GB | Slowly |
| Agent jobs | one copy of your project each | Yes, until you remove a finished job |
| Bot copies | one copy of your project each | Hardly, a daily clean-up removes the finished ones |

**Choose your sizes.** Pick the row that is closest to your server. The numbers are advice and no rule.

| Free disk of the server | Encrypted folder | Build cache limit | Warning limits |
|-------------------------|------------------|-------------------|----------------|
| About 80 GB | 30 GB | 5 GB | Leave the default |
| About 150 GB | 60 GB | 10 GB | Leave the default |
| 250 GB and more | 80 GB or more | 10 to 20 GB | For example 40 GB for the server and 15 GB for the bots |

The default warns when less than 15 percent of a disk is free. That fits most servers, because it grows with the disk. Name your own limits when a project is large: keep room for one image build, about 15 GB, and for the agent jobs you run at once. A run is refused below `minFreeDiskGb`, 5 GB by default, so each warning limit belongs well above that number.

**Set it up.** On the server, from the folder of the checkout:

```bash
sudo bash .skilled/skills/system-skilled-bots/backend/scripts/server-space.sh setup --cache-gb 10
```

Each option is free to leave out, and a later `setup` changes only what you name:

| Option | What it sets |
|--------|--------------|
| `--cache-gb <n>` | How much build cache Docker keeps. The other Docker settings stay, and the old file is kept beside the new one |
| `--server-gb <n>` | Warn when the server disk has less free space than this |
| `--bots-gb <n>` | Warn when the disk with the bot data has less free space than this |
| `--bots-path <folder>` | Where the bot data lies, when it has a disk of its own and no encrypted folder |

Write `default` in place of a warning limit to go back to the 15 percent. When the bot data lies on the server disk itself, that one disk is held to the higher of your two limits. The setup stops and changes nothing when your Docker settings already hold cache rules of their own, because Docker would then ignore this limit.

The cache limit works after a restart of Docker. **The restart stops every container, so a running bot or agent job ends.** Look for running work first, with `bots list` and `bots cloud list`. Then run the line that the setup prints:

```bash
sudo systemctl restart docker
```

**Look at any time.** `check` compares the free space with your limits. `show` adds what Docker uses and the clean-up line for each part. Neither one deletes anything:

```bash
server-space check
server-space show
```

**Get the warning.** Choose the way that fits you:

- **On your Mac**, when it already unlocks the server as section 3.16 shows. The same job then asks once a day and shows a notification while the space is low. On a server that was set up before this part existed, renew its door once and install the job again. Neither step needs a key:

  ```bash
  # on the server, from the checkout
  sudo bash .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh update-door
  # on the Mac, from the checkout
  .skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh install-job
  ```

- **From the server itself**, with any alert you already use. `check` exits 0 with enough space, 3 when it is low and 4 when it cannot measure. This cron line runs it each morning and calls a program of yours when it is not 0:

  ```text
  0 8 * * * /usr/local/sbin/server-space check || /usr/local/bin/your-alert
  ```

- **From a monitoring service** that can run a command over SSH. Let it run `server-space check` and alert on the exit code.

The Mac shows nothing while it sleeps or is switched off. Use the second way when the server must warn you without it.

**When it is low.** Start with the part that `show` names as the largest:

1. `docker builder prune` empties the build cache. The next build takes longer.
2. `docker image prune` removes images that no name points to. Remove an old version by its name with `docker image rm`, after the new one has proven itself.
3. `bots cloud list` shows the agent jobs. Fetch the commits of a finished job, then remove it with `bots cloud remove <job>`.
4. `bots host trees` lists the bot copies that stay and why.
5. A larger encrypted folder is the last step of section 3.16. The server disk needs the room first.

Never use `docker system prune --volumes`. It can delete the volumes that hold your logins and bot data while the containers are stopped.

### 3.19 Fetch a backup to your Mac each night (optional)

This part needs the vault and the paired Mac of section 3.16. Your Mac asks the server for one encrypted backup each night and keeps the newest 14. The server never reaches your Mac and cannot open its own backups.

**Where the private key lies.** The private key stays on your Mac, with a copy in your password manager. It never goes to the server. The nightly job does not need it and does not read it. You need it only to open a backup. Without the key and its copy, every backup is useless.

**Set it up.**

1. On the Mac, install age with `brew install age` and make the key pair:

   ```bash
   mkdir -p ~/.config/bots-backup && chmod 700 ~/.config/bots-backup
   (umask 077; age-keygen -o ~/.config/bots-backup/key.txt)
   ```

   The command prints a public key that starts with `age1`. Copy the whole content of `key.txt` into your password manager now.

2. Update the code in both places. In the checkout volume of the `bots` container, pull this version and restart the container, because the running `bots host serve` has to know the backup. On the server, pull the checkout you ran the vault setup from and renew the door from its root:

   ```bash
   sudo .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh update-door
   ```

3. On the server, store the public key. The command takes only a key that starts with `age1`:

   ```bash
   sudo server-vault backup-key <age-public-key>
   ```

4. On the Mac, from the root of your checkout, fetch one backup by hand and then install the job:

   ```bash
   .skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh run
   .skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh install-job
   ```

**What happens each night.** The job looks every 15 minutes whether a backup is due. One is due each night from 03:00. A Mac that slept fetches it after it wakes. The server then does this:

1. `bots host serve` starts no new job and stops the channel listeners, the event intake and the bridge. The credential gateway, the Signal daemon and the tunnel run on, because they write no bot data by themselves.
2. The host goes to standby and waits at most 10 minutes for a run that is busy.
3. It packs and encrypts the bot data inside the vault and becomes active again. The listeners start again. A schedule that fell due in between runs once now.
4. The encrypted bytes go to your Mac, followed by their length and SHA-256.

The bots stand still for steps 2 and 3 only, so a slow connection does not hold them up. A webhook that arrives while the intake is stopped is not received. Some senders do not send it again.

The Mac gives a file its name only after the length and the checksum fit. A broken answer never touches a file you already have. After a failed try the job waits an hour, or 15 minutes when SSH made no connection. The log line then ends with the words of SSH, so a server that is off reads different from a host key that changed. After two nights without a good file you get one notification.

**When a backup is stopped.** A killed backup or a server that restarts in the middle leaves a mark in the state root. `bots host serve` finds the mark and gives the role back. A host that was on standby before stays on standby. A role you set with `bots host role` during a backup stands, and that backup ends without a file.

**Test a restore once.** Do this before you trust the backups. Use a checkout of the same repository on your Mac with its dependencies installed as in section 3.2. The state goes into a throwaway folder, so nothing of your Mac changes:

```bash
trial="$(mktemp -d)"
newest="$(ls ~/.local/share/bots-backup/files/bots-*.age | tail -n 1)"
SKILLED_BOTS_STATE_ROOT="$trial/state" bots host restore "$newest" --private-key ~/.config/bots-backup/key.txt
SKILLED_BOTS_STATE_ROOT="$trial/state" bots list
rm -rf "$trial"
```

`bots list` shows the bots and open questions of the server. The restore also names each login and schedule that a new host needs again. The folder holds readable logins until the last line removes it. Section 3.14 shows the restore on a real new host.

**Check:** `.skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh status` shows the job, the number of backups, the newest file and the last log lines. The files lie in `~/.local/share/bots-backup/files`.

**Remove it.** On the Mac, `.skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh remove-job` stops the job and keeps the files. Delete `~/.local/share/bots-backup` when you want no backup any more. Keep the private key as long as you keep one backup file. The public key on the server opens nothing and can stay.

---

## 4. VERIFICATION

Four reads prove the install: the setup check, the status index, the activity grouping and the needs-you inbox. Run them in order.

`bots setup --check` reports each setup step and changes nothing. It reads only local state and runs the read-only definition checker over your bots, so it asks nothing and needs no tty:

```bash
bots setup --check
```

After the by-hand steps 3.2 to 3.6 and no `bots setup` run, on a source checkout with no screen built and no `cargo` on `PATH`, it prints:

```text
state done
config missing
worktree-base missing
bot done: found digest
commit-trigger skipped: no bot has a git-hook trigger
checker done
job:drain missing
tool:cargo missing
screen missing
font missing: brew install --cask font-jetbrains-mono-nerd-font
channel:telegram missing: secret:telegram: missing
channel:slack missing: secret:slack: missing
channel:signal missing: tool:signal-cli: missing
channel:whatsapp missing: secret:whatsapp: missing
channel:ntfy missing: secret:ntfy: missing
channel:discord missing: secret:discord: missing
channel:teams missing: secret:teams: missing
channel:webpush missing: secret:webpush: missing
channel:sms missing: secret:sms: missing
channel:email missing: secret:email: missing
channel:matrix missing: secret:matrix: missing
executor-login missing: not proven: cli-codex
```

On a host with `cargo` on `PATH` the row reads `tool:cargo done`. In a tree with no `.skilled/skills/system-skilled-bots/app` the two rows read `tool:cargo skipped: no crate to build in <path>` and `screen unavailable: no .skilled/skills/system-skilled-bots/app in <path>`. A built screen reads `screen done`.

Each line is `<id> <state>` or `<id> <state>: <detail>`. The twenty-two rows come in the order a setup run walks them. The state word is one of six:

| State | What it means |
|---|---|
| `done` | The step is in place |
| `missing` | The step has not been done |
| `manual` | The step needs a command you run yourself |
| `skipped` | The step does not apply here, or you said no |
| `failed` | The step ran and did not finish |
| `unavailable` | This host can never run the step, such as a screen build in a tree with no crate |

The check exits 0 only when every row is `done`, `skipped` or `unavailable`. Any other row exits 1. A machine that is not ready yet, because a dependency root is missing, `node` is outside the range or `npm` is not on `PATH`, prints only the three stage-one rows (`node`, `npm` and `deps`) and exits 1.

In the same state `bots setup --check --json` prints the same report as one object:

```json
{"version":1,"scope":"first-run","steps":[{"id":"state","state":"done","by":"found","detail":null},{"id":"config","state":"missing","by":null,"detail":null},{"id":"worktree-base","state":"missing","by":null,"detail":null},{"id":"bot","state":"done","by":"found","detail":"found digest"},{"id":"commit-trigger","state":"skipped","by":null,"detail":"no bot has a git-hook trigger"},{"id":"checker","state":"done","by":"found","detail":null},{"id":"job:drain","state":"missing","by":null,"detail":null},{"id":"tool:cargo","state":"missing","by":null,"detail":null},{"id":"screen","state":"missing","by":null,"detail":null},{"id":"font","state":"missing","by":null,"detail":"brew install --cask font-jetbrains-mono-nerd-font"},{"id":"channel:telegram","state":"missing","by":null,"detail":"secret:telegram: missing"},{"id":"channel:slack","state":"missing","by":null,"detail":"secret:slack: missing"},{"id":"channel:signal","state":"missing","by":null,"detail":"tool:signal-cli: missing"},{"id":"channel:whatsapp","state":"missing","by":null,"detail":"secret:whatsapp: missing"},{"id":"channel:ntfy","state":"missing","by":null,"detail":"secret:ntfy: missing"},{"id":"channel:discord","state":"missing","by":null,"detail":"secret:discord: missing"},{"id":"channel:teams","state":"missing","by":null,"detail":"secret:teams: missing"},{"id":"channel:webpush","state":"missing","by":null,"detail":"secret:webpush: missing"},{"id":"channel:sms","state":"missing","by":null,"detail":"secret:sms: missing"},{"id":"channel:email","state":"missing","by":null,"detail":"secret:email: missing"},{"id":"channel:matrix","state":"missing","by":null,"detail":"secret:matrix: missing"}],"next":"bots setup"}
```

`scope` is `first-run`. Each step carries `id`, `state`, `by` and `detail`. `by` names the source of the row: `setup` when a setup run did the step, `found` when a live check found it in place with no setup run behind it and `null` when nobody did. A `bots setup` run that created the state folders makes the `state` row read `setup`. `next` is `bots setup` while any row is left, then `null`.

Then the three reads:

```bash
bots status
bots activity
bots inbox
```

`bots status` builds the index on its first read and prints one row per bot:

```text
index built <time> (<path>)
ok	example/bots-guide	digest	<path>	last <run-id> converged	delivery local-only:not-attempted	branch system-skilled-bots	duration <n>m
```

The success line is the row that starts `ok`, which names your bot and its last run as `converged`. The branch field names the branch the run recorded, so yours names your own branch, and the last field is how long the run took.

`bots activity` groups every bot by what it is doing:

```text
done	Done
	digest	example/bots-guide	<time>	actor <you>	run <run-id>
```

The success line is the `done` group with your bot under it. The `actor` field names the person who ran the bot, so yours names you.

`bots inbox` lists open and expired needs-you items:

```text
bots: no open or expired needs-you items
A bot that needs an answer appears here.
```

The success line is the first one, which means the run finished without asking you anything. The second line says what would fill the list.

---

## 5. CONFIGURATION

`bots/config.json` is the one policy file the runtime reads for a repository. A missing file is a valid state and yields the defaults. An unreadable or malformed file is refused with a named reason, never a silent fall back, because a typo in a policy file must not quietly widen what an unattended run may do.

| Key | What it does | Default |
|---|---|---|
| `allowedExecutorKinds` | Lists the executor kinds a bot in this repository may use. A kind outside the list is refused `executor-kind-not-allowed` | `null`, no restriction declared |
| `stateRoot` | An absolute path that replaces the user-level state root. It never moves the run root | `null`, the XDG default |
| `defaultIsolation` | The isolation a `BOT.md` uses when it declares none | `null`, so a bot with no `isolation` is refused `isolation-undeclared` |
| `identity` | The `owner/name` every label, queue and state folder is keyed by. It wins over `GITHUB_REPOSITORY` and the origin remote, and an identity an installed job pinned wins over it | `null`, read from `GITHUB_REPOSITORY` in the environment, then from the origin remote |
| `gitHookTrigger` | Opts in to the post-commit hook queueing one request per bot with a git-hook trigger | `false` |
| `needsYou` | The needs-you expiry in days, as `{"expiryDays": <n>}` | `{"expiryDays": 7}` |
| `retention` | Bounds how much state is kept: `indexRowsPerIdentity`, `runFoldersPerBot`, `skippedSlotsPerSummary`, `closedNeedsYouPerIdentity`, `doneRequestsPerIdentity` and `seenMarkerDays` | `1000`, `200`, `100`, `200` and `200` for the first five. `seenMarkerDays` is unset by default, which keeps every marker. A value you set there is a positive whole number of days |
| `channels` | How long chat transcripts are kept, as `{"conversationDays": <n>}`. A running channel listener, at most every 5 minutes, and `bots status --rebuild` remove every conversation of the identity whose newest message is older: channel chats and `bots chat` shell conversations alike. `0` keeps every conversation | `{"conversationDays": 30}` |
| `fatigueThreshold` | How many failed runs in a row switch a routine bot off | `10` |
| `live_steps` | Whether a run records its steps for `bots show <bot> --follow`. `false` gives every bot the plain command line and writes no steps file. A `BOT.md` can switch it off for one bot | `true` |
| `drainLanes` | How many bots one drain pass runs side by side, a whole number from 1 to 8 | absent, one serial lane |
| `worktreeSharedPaths` | Checkout-relative paths a bot worktree links from the main checkout, replacing the launcher's default list | absent, so `SPECKIT_WORKTREE_SHARED_PATHS` applies when set, else the launcher's own list |
| `minFreeDiskGb` | The free disk space in GB a run needs, on the disk of the bot copies and on the disk of the bot state. A run that finds less is refused `disk-low` before it makes a copy, and a queued request waits instead. A disk that cannot be read refuses nothing | `5` |
| `worktreeLeaveOut` | Folders a bot worktree leaves out, so a copy takes less disk space. Each entry is relative to the checkout. A folder name such as `specs/old` leaves out everything below it. A name with a wildcard needs `/**` at its end, such as `specs/*/research/**`. The files stay in the history and in every commit. The instruction files, `bots/`, `.utcp_config.json` and the spec folder of the bot are never left out, and neither is a file that one of them links to. A linked folder can be left out. An absolute path or one with `..` is refused | absent, so a copy is whole |
| `skilledTree` | The primary Skilled checkout a verb uses when no `--skilled-tree` flag is passed. A relative value resolves against the checkout | absent, so the tree the CLI lives in |
| `seatbelt` | Wraps a gate-only kind's write run in a macOS seatbelt profile that allows writes only under the run's roots. `off`, or absent, leaves every run exactly as it was; `required` admits that write posture on macOS and refuses it `seatbelt-unavailable` on any other host | absent, which reads as `off` |
| `github` | The GitHub App a push mints its token from, as `{"appId": <id>, "installationId": <n>}` with optional `keySecret` and `apiBase`. `appId` and `installationId` are required and the App must be installed on the repository. A missing key is refused `github-app-key-missing` and an installation the App cannot reach is refused `github-installation-not-found` | absent, so a run that pushes ends its pull request step `github-unconfigured` |
| `delegate` | Turns on delegation to a vendor cloud sandbox, as `{"enabled": true}`. A bot whose kind is `claude-cloud` or `codex-cloud` is refused `delegate-disabled` until it is on | `false` |
| `egress` | Routes every executor child through the loopback CONNECT proxy and lists the hosts it may reach, as `{"enforce": true, "allow": [...]}`. Section 3.13 covers the policy and the proxy | absent, so no child carries the proxy variables |
| `sandbox` | The provider a run's sandbox starts in, as `{"provider": <name>}` with `off`, `fake`, `e2b` or `daytona`, plus optional `apiBase`, `keySecret` and `template`. `provider` is required when the block is there. Any name but `off` starts one fresh sandbox for the run and destroys it on every path, and `fake` is the local test provider. A sandboxed run is refused `egress-unavailable` while `egress.enforce` is on, because a sandbox cannot reach the host proxy | absent, which reads as `off` |

A key the file does not name keeps its default. A key the reader does not know is refused `unknown-key` with the key's name, and a value of the wrong shape is refused `<key>-invalid` with what was expected, such as `stateRoot-invalid: expected an absolute path`. A key inside `needsYou`, `retention` or `channels` is named with its block: an unknown one is refused `unknown-key` with `retention.<key>`, and a bad value is refused `retention.seenMarkerDays-invalid: expected a positive integer`.

One more file can lie beside it, and only a repository that runs a software factory has it.

| File | What reads it |
|---|---|
| `bots/factory.json` | The settings of the software factory. The bots backend ignores it. `bots setup factory` writes it, as section 15 of [USER-GUIDE.md](./USER-GUIDE.md) describes |

### 5.1 The `seatbelt` key: writing on macOS under a kernel boundary

A bot on cli-claude-code, cli-opencode or cli-pi is admitted for a read-only posture alone, because those kinds confine nothing at the OS level: once the tool gate approves a call, the child may write wherever you may. With `"seatbelt": "required"` on macOS, a `workspace-write` posture for one of those three kinds is admitted, and the dispatch seam puts the child under `/usr/bin/sandbox-exec` with a profile built from the run's roots.

What it confines: every write outside the run's working folder, its lineage folder, the resolved `TMPDIR`, and the git folders a commit needs. A linked worktree's shared object, ref and log folders stay writable while the hook folder and `config` are denied, so a run can commit and cannot plant a hook or a config that outlives it. The device files `/dev/null`, `/dev/tty` and `/dev/fd/*` stay writable, because a shell writes them.

What it leaves open: reads, the Keychain and the network, because the profile starts from `(allow default)` and denies writes only. A kind that applies an OS sandbox of its own (cli-codex) is never wrapped, and cli-mistral-vibe accepts no write mode at all.

Set `required` only for a kind you have probed. A kind that writes under its own home at start-up fails until the narrowest folder it needs is added to the wrapper's per-kind table, and no home path is writable by default. The probe that answers it per kind, and the decision record it fills, live with the seatbelt spike.

Off macOS, or on a host with no `sandbox-exec`, `required` refuses that posture `seatbelt-unavailable` with no child started. It never falls back to an unconfined run. A child that applies a seatbelt of its own fails inside the wrapper with exit 71, and the run ends `seatbelt-nested` in the environment class rather than being recorded as an unexplained crash.

The config step of `bots setup` writes up to three keys, and the `commit-trigger` step sets `gitHookTrigger` after its own yes. The config step proposes `defaultIsolation: "worktree"` always. It adds `skilledTree` when `.skilled` is a link or the checkout is a linked worktree. It adds `identity` only when neither the file, `GITHUB_REPOSITORY` nor the origin remote supplies one. A key the file already holds is kept and printed as `bots: kept <key> as <json>`, so the config step never overwrites a value you set. Every other key is yours to add.

The state root holds every piece of control state: requests, leases, switches, needs-you items, run records, install records, approvals, dispatch receipts, routine state, memory, the vault, skill proposals and conversations. It sits outside every checkout, so a run that may write its checkout cannot clear a stop switch or answer its own question. The default is `~/.local/state/system-skilled-bots`. Three things move it, and the runtime checks them in this order:

1. `SKILLED_BOTS_STATE_ROOT`, the root an installed job pinned. An absolute value wins over everything else, so a run that edits `bots/config.json` cannot point the next fire's switches, holds and leases somewhere empty.
2. `stateRoot` in `bots/config.json`, which must be an absolute path.
3. `XDG_STATE_HOME`, which replaces `~/.local/state` as the parent, so the root becomes `$XDG_STATE_HOME/system-skilled-bots`.

With none of the three set, the root is `~/.local/state/system-skilled-bots`.

Two environment variables change what you see and what a commit does. A non-empty `NO_COLOR` draws the terminal screen without colour, because `bots ui` passes `--mono` to the binary when it is set. `SYSTEM_BOTS_ENQUEUE_DISABLED=1` switches off the post-commit bots enqueue leg, so a commit in a repository that sets `gitHookTrigger` queues no bot request.

`skilledTree` is in the file. The verbs that need the Skilled tree, the checkout that holds `.skilled/`, resolve it in this order: the `--skilled-tree` flag, then `skilledTree` in `bots/config.json`, then the checkout the CLI lives in. A relative `skilledTree` resolves against the checkout, so a linked worktree names the primary checkout once instead of passing the flag on every call.

A tree that is refused prints one line that names the reason and the path it tried:

```text
bots: skilled-tree-refused: skilled-tree-missing: <path>; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json
bots: skilled-tree-refused: skilled-tree-is-worktree: <path>; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json
```

The first names a path that holds no tree. The second names a linked worktree, which the runtime refuses for run folders. Pass `--skilled-tree` naming the primary checkout, or set `skilledTree` in `bots/config.json` and stop passing the flag.

A tree whose runtime has no installed packages is refused `bots: runner-unresolved: <path> has no installed dependencies; run npm ci there`, which names both the path and the fix.

Write the file when neither `GITHUB_REPOSITORY` nor the origin remote can give your identity, or when you want a default isolation. Save this as `bots/config.json`, with `example/bots-guide` standing for your own `owner/name`:

```json
{
  "identity": "example/bots-guide",
  "defaultIsolation": "shared"
}
```

The checker reads the file and names where the identity came from:

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts -->
```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
```

```text
PASS: config: bots/config.json reads cleanly
PASS: identity: example/bots-guide (from config)
PASS: definition: bots/digest/BOT.md parses as digest
PASS: executor-bounds: bots/digest/BOT.md: runtime cli-codex within the executor's bounds
PASS: isolation: bots/digest/BOT.md: shared
PASS: posture: bots/digest/BOT.md: cli-codex honors sandbox workspace-write
```

The `identity` line ends `(from config)` where section 3.5 ended `(from origin)`. That is the whole difference the file makes to the check.

---

## 6. UPGRADE

**Back up first.** Stand this host down and write an encrypted backup before the pull. Run `bots host role standby` then `bots host backup <file> --recipient <age-public-key>` as section 3.14 shows. A failed upgrade then still has a way back.

That backup is for a lost host. For a quick way back on this host, also copy the state root to a folder of its own, still on standby and with no run going:

```bash
cp -a ~/.local/state/system-skilled-bots ~/bots-state-before-upgrade
```

The copy holds your secrets as readable files, so keep it on this host only and delete it once the upgrade is good. In the Docker container the two folders are `/srv/bots/state` and `/home/bots/state-before-upgrade`.

On a Docker host, also keep the current image under a second name before you rebuild, so the old tools can start again on the same volumes. Run this in the docker folder, where the old compose file names the image that runs now:

```bash
docker tag "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')" skilled-bots:before-upgrade
```

When Docker refuses that with an invalid name, the compose file names no image of the bots. Read the name with `docker ps` then and put it in the place of the part in quotes.

An upgrade is a pull, the same dependency install and a rerun of `bots setup`. The state root sits outside your checkout, so run records, memory and stored secrets survive it.

**On a Docker host, the update can prove itself.** Run `sudo .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh apply` from the checkout instead of the manual rebuild below. It prints the exact commands, waits for one typed yes, arms a timer with its units and records the old image and the old checkout commits in `/var/lib/server-update` before it changes any container. The timer checks over a window of 600 seconds of watch by default that the new version runs, the host status is healthy and the heartbeat moves. When the window ends without them, it puts the old image and the old checkout back in the order named in the script comment above its rollback and writes `host-update-report.json` in `/var/lib/server-update`. Read the outcome with `sudo /usr/local/sbin/server-update status --json`. The [Docker README](./docker/README.md) names the pauses that hold the countdown and never roll back. The manual steps below arm no timer.

1. Pull the new code into your checkout with `git pull`.
2. On a server with the encrypted vault of section 3.16, replace the installed vault script right after the pull in the checkout on the server itself, not inside the container. An unlock with the old script does not understand the new compose files. From the root of that checkout:

   ```bash
   sudo install -m 755 .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh /usr/local/sbin/server-vault
   ```

3. Repeat the dependency install from section 3.2, both `npm ci` commands, because the backend's own modules and the deep-loop modules it imports both change.
4. Rerun `bots setup`. Every step is re-checked live, so the run resumes where the last one stopped instead of trusting its own record.
5. Rebuild the screen when `bots ui` refuses it.
6. Reinstall a schedule that `bots status` reports as `needs-reinstall`.
7. On a host you put on standby, run `bots host role active` once the checks read right. Until then no schedule fires.

**A host set up before version 1.7.0.0.** The packages and the built screen still lie in the old folder `runtime/` after the pull, where nothing reads them any more.

- Do steps 3 and 4 before the next scheduled run. Until then a run stops with `packages-missing` and names `bots setup`.
- `bots setup` offers to build the screen at its new place. The build command of section 4.1 does the same.
- Installed jobs stay valid, because the files they start did not move.
- Once a bot runs again, you may delete `runtime/node_modules` and `runtime/bots-tui/target` in the skill folder by hand. No command deletes them.
- On a Docker host, build the new image before you restart the container, because the old image looks for the bots code in the old folder and does not start. The [Docker README](./docker/README.md#update) has the order.

**The way back.** Keep the copy until the new version reads everything you hold. When it does not:

1. Put the old code back first, with `git checkout <old tag>` in your checkout and the two `npm ci` commands of section 3.2 as the guide of that tag prints them. Before version 1.7.0.0 the first one names the folder `runtime` instead of `backend`. A tag before v4.2.2.3 has no docker folder, so on a Docker host go back no further than that one. On a Docker host, in the docker folder, run `docker tag skilled-bots:before-upgrade "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')"`, then `docker compose --env-file versions.env up -d --no-build`, because the tools live in the image and the bots code on the checkout volume. With the encrypted vault of section 3.16, run `docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d --no-build` there instead.
2. Read with the old code before you restore anything: `bots inbox`, `bots runs`, `bots remember --list --bot <id>`, `bots secret list` and one conversation. What reads in full is safe to keep. A kind the old code refuses by name was written in a newer form.
3. Put the copy back only when one of these reads is wrong. Stand the host down, move the state root aside and copy `~/bots-state-before-upgrade` to its place with `cp -a`. Work done after the copy is then only in the folder you moved aside. A release without `bots host restore` cannot read the encrypted backup, so this step uses the plain copy.
4. Never repair a single state file by hand. It can disagree with the files beside it.

`backend/scripts/upgrade-drill.cjs --from <old tag>` walks both ways back on made-up data in a temp folder: old code on the new data and old code on the restored copy.

**After a pull on a host: the deploy routine.** A pull or `/doctor:update` can change a `BOT.md`, a skill it names, or `bots/config.json`, so each bot it touched refuses its next unattended run `definition-drifted` or `skill-changed` until it is installed again. Run the dry run first, then the redeploy:

```bash
bots host redeploy --dry-run
bots host redeploy
```

The dry run lists every installed bot whose definition approval or skill pins no longer match the checkout, with its reason (`definition-drifted` or `skill-changed`), and writes nothing. The redeploy reinstalls exactly those bots, re-approving and re-pinning them so their next scheduled fire runs, and leaves every unchanged bot's install record byte for byte the same. Both read the state root, never the checkout, and a bot run cannot call either. `bots host status` prints this host's name and role, and `bots host role active|standby` sets it. Keep the laptop `standby` for every bot the VM runs; a standby host refuses a scheduled fire or drain `host-not-active` and starts no executor, while a manual `bots run` still runs.

A rerun leaves alone what it finds already done. A drain job you installed, enabled or not, reads as found and is never taken over. A drain job a stopped setup installed and never enabled is enabled by the rerun. A key `bots/config.json` already holds is kept and reported as `bots: kept <key> as <json>`. A screen build or a `brew install rust` you declined records the step `skipped` with the command that builds it later, and the run goes on to the channels. A tree with no crate reads the screen step `unavailable` and never asks.

`bots ui` compares the payload contract the binary speaks with the contract the CLI speaks. When they differ it prints `bots: ui-contract-mismatch: <path> speaks contract <n>, this verb speaks contract 2. Rebuild it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and exits 4. Run the build again:

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
```

```text
    Finished `release` profile [optimized] target(s) in <time>
```

A build with nothing to do prints only that line. A build that recompiles prints one `Compiling` line per crate above it.

`needs-reinstall` means the install record and the job on disk no longer agree. The check gives nine reasons by name: `runner-missing`, `runner-retargeted`, `kind-changed`, `pin-changed`, `record-missing`, `identity-changed`, `state-root-changed`, `executor-missing` and `restart-rule-changed`. The status row carries the reasons and the command that fixes it, for example `needs-reinstall (runner-missing): bots schedule install digest`. Run that command.

`bots status` shows the row for a bot's schedule. The other seven job kinds are re-checked by the verb that installs them, and each reinstalls with its own id:

| Job | Reinstall with |
|---|---|
| a bot's schedule | `bots schedule install <id>` |
| the queue drain | `bots schedule install drain` |
| a channel listener | `bots schedule install listen:<channel>` |
| the credential gateway | `bots schedule install gateway` |
| a provider intake | `bots schedule install intake:<provider>` |
| an intake tunnel | `bots schedule install tunnel:intake` |
| the Signal daemon | `bots schedule install daemon:signal` |
| the WhatsApp tunnel | `bots schedule install tunnel:whatsapp` |

Reinstall a bot that was installed with `--full-access` with the flag again. A reinstall records the grant from the command line it is given, so without the flag the record drops the grant and the bot's `danger-full-access` sandbox is capped to `workspace-write`.

---

## 7. UNINSTALLATION

Remove the channel setups first, then the setup record, then the schedules, then the channel links, then the secrets, then the state root. Each step leaves something behind, and the last one is the only step that deletes history. Steps 4 and 5 cover what step 1 leaves: a channel you linked by hand and a secret you set by hand.

1. Remove each channel setup with `bots setup channel <channel> --remove`. It reverses only what setup itself did, one step at a time in reverse step order. That covers the link, the listener job, the tunnel job, the daemon job, the secrets and a tool setup installed. It leaves the channel config entry, the roster and the probe result.
2. Remove the setup record with `bots setup --remove`. It reverses only what setup did, one step at a time in reverse step order. That covers the drain job, the config keys it added and the first bot it wrote.
3. Remove each schedule with `bots schedule uninstall <id>`. The command boots a loaded job out, removes its job file and sweeps this repository's orphaned labels. The id is a bot id, `drain`, `gateway`, `bridge`, `listen:<channel>`, `intake:<provider>`, `daemon:signal`, `tunnel:whatsapp` or `tunnel:intake`, and each names one job.
4. Switch each channel off with `bots channel unlink <channel>`. It removes the channel's linked chats and leaves the secret name in the channel config.
5. Remove each stored secret with `bots secret forget <name>`. It removes the name from the vault index and the value from both stores.
6. Remove the state root. The default is `~/.local/state/system-skilled-bots`. If you moved it, `bots status` prints the index path in its first line and the root is the folder above the `index` folder. Deleting the root deletes the run records, the memory files and the secret file store for every repository on this machine, not just this one, because the root spans every identity. There is no undo. The next run makes the folders it needs again, with no history in them.

**Remove agent work alone.** This removes the `agents` service and its data and leaves the `bots` service and every bot volume untouched. Plain form:

```bash
docker compose --env-file versions.env rm -s -f agents
docker volume rm skilled-bots_agents-home skilled-bots_agents-work
```

Encrypted form, while the vault is open:

```bash
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml rm -s -f agents
docker volume rm skilled-bots_agents-home-vault skilled-bots_agents-work-vault skilled-bots_agents-tmp skilled-bots_agents-var-tmp skilled-bots_agents-logs
sudo rm -rf /srv/bots-vault/agents-home /srv/bots-vault/agents-work /srv/bots-vault/agents-tmp /srv/bots-vault/agents-var-tmp /srv/bots-vault/agents-logs
```

This loses every agent job, its copy and its record, the agent sessions and conversations, both logins of the `agents` container, the Claude app switch with its log and the agent logs. The bots keep their container, their three volumes and their three vault folders. The compose files still name the `agents` service, so a later `up -d` starts it again on empty volumes or folders. Remove the `agents` service and the `agents-net` network from the compose files when the service should stay gone.

The two setup removals, on a repository where neither record holds anything:

```bash
bots setup channel telegram --remove
bots setup --remove
```

```text
bots: nothing to remove for telegram
bots: telegram removed
bots: nothing to remove for this repository
bots: setup removed
```

Each line says one thing:

- `bots: nothing to remove for telegram` means the setup record held no telegram scope, so there was nothing to reverse. A channel the record does hold prints one line per step it undoes instead.
- `bots: telegram removed` is the success line, and it prints on both paths.
- `bots: nothing to remove for this repository` means the record held no first-run scope.
- `bots: setup removed` is the success line for the setup record.

A removal that finds work to reverse asks one yes before it changes anything. A declined yes prints `bots: nothing changed`, then prints `bots: setup-waiting: remove: setup-waiting` on stderr and exits 5. Without a tty both verbs print `bots: setup-needs-tty: nothing changed` and exit 4, because nobody can answer the yes.

When the record held the channel, `bots setup channel <channel> --remove` also prints one provider line, because no command here can finish that half. One line per channel:

- Signal: `bots: remove the linked device skilled-bots in Signal under Settings, Linked devices`
- Telegram: `bots: delete the bot with /deletebot in BotFather if you no longer need it`
- Slack: `bots: delete the app at https://api.slack.com/apps if you no longer need it`
- WhatsApp: `bots: remove the app in the Meta developer dashboard if you no longer need it`
- ntfy: `bots: remove the user, its access token and the topic on the ntfy server if you no longer need them`
- Discord: `bots: delete the application at https://discord.com/developers/applications if you no longer need it`
- Teams: `bots: delete the Azure Bot resource and its app registration in the Azure portal, and remove the app from Teams, if you no longer need them`
- webpush: `bots: remove the page from the phone home screen and its hostname from the HTTPS ingress if you no longer need them`
- iMessage: `bots: remove Full Disk Access from the node binary in System Settings, Privacy & Security, if nothing else needs it`
- SMS: `bots: release the Twilio number and clear its webhook in the Twilio console if you no longer need them, and remove the ingress route to the SMS listener`
- email: `bots: revoke the app password at your mail provider, and delete the mailbox if you no longer need it`
- Matrix: `bots: log the bot account out on its homeserver, or deactivate it, if you no longer need it`

A tool setup installed asks its own yes, and a declined one prints `bots: kept <tool>`.

`bots setup --remove` keeps a file you edited after setup wrote it and prints `bots: kept <path>: it changed since setup wrote it`. It keeps a path that is a link and prints `bots: kept <path>: it is not a file setup writes inside this checkout`. It prints `bots: <channel> stays set up; bots setup channel <channel> --remove undoes it` for each channel the setup run itself finished, and `bots: kept rust` when you decline the brew uninstall. A channel you set up with `bots setup channel` gets no line and stays too. It never touches the state root, and it ends with `bots: the state root stays at <stateRoot>; remove it by hand if you no longer need it`.

The three commands of steps 3, 4 and 5 and their output:

```bash
bots schedule uninstall digest
bots channel unlink telegram
bots secret forget telegram
```

```text
  delete	0	com.skilled.bots.example_2fbots-guide.digest.0
bots: removed com.skilled.bots.example_2fbots-guide.digest.0
bots: com.skilled.bots.example_2fbots-guide.digest.0 stays in the scheduler's disabled list (harmless with no job file)
bots: run folders and run records were left in place
bots: secret telegram was not held
```

Each line says one thing:

- `  delete	0	com.skilled.bots.example_2fbots-guide.digest.0` is one step: the job file for that label was removed. The label carries your identity, the bot id and the schedule index, so yours names your own repository. A job that was loaded prints a `bootout` step line above it.
- `bots: removed ...` names every label the command removed. A sweep of an orphaned label adds `bots: swept orphaned <label>`.
- `bots: <label> stays in the scheduler's disabled list (harmless with no job file)` prints for a label the scheduler still lists as disabled. A schedule you installed and never enabled is held that way, as this one was.
- `bots: run folders and run records were left in place` is the promise that removing a schedule deletes no evidence.
- `bots channel unlink telegram` prints nothing and exits 0.
- `bots: secret telegram was not held` means the vault index held no secret of that name, so there was nothing to remove. A name the vault did hold prints `bots: secret telegram forgotten`.

A secret whose value one store would not drop prints `bots: secret forget: <name> left the index, its <backend> value was not removed (<reason>), run forget again` and exits 1.

---

## 8. TROUBLESHOOTING

Each row names the line you see, what produced it and the one thing that clears it.

| What you see | What it means | What to do |
|---|---|---|
| `bots: ui-unavailable` | The Skilled tree you pointed at holds no `.skilled/skills/system-skilled-bots/app`, so there is no screen to build. The screen ships only in a source checkout. The line ends `Meanwhile bots list and bots show <bot> show the same data` | Run `bots ui --skilled-tree <path>` naming a source checkout |
| `bots: ui-not-built` | The crate is there and the binary is not, so nothing has been built yet. The line ends with the same fallback sentence | Run `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` |
| `bots: ui-contract-mismatch` | The binary speaks a payload contract the CLI does not, so the two cannot talk. From `bots ui --download` it means the release was built for another contract, and nothing was installed | Run `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` again |
| `bots: ui-checksum-mismatch` | The downloaded binary does not hash to the SHA-256 the release manifest names for your machine, so it was not installed | Run `bots ui --download` again. If it repeats, build with cargo and report the release |
| `bots: ui-release-target-missing` | No prebuilt screen exists for this machine: the release carries binaries for macOS and Linux on Intel, AMD and 64-bit ARM processors only | Build it with `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` |
| `bots: ui-download-failed` | The manifest or the binary did not download, for example because no release exists yet for this contract | Build it with cargo, or set `BOTS_UI_RELEASE_URL` to a mirror |
| `bots: ui-attestation-unavailable` | `gh` is not on `PATH`, so the build attestation cannot be checked, and nothing was installed | Install the GitHub CLI and run `gh auth login`, then `bots ui --download` again, or build with cargo |
| `bots: ui-attestation-timeout` | `gh attestation verify` did not answer within 60 seconds, usually a stalled network or a credential prompt, and nothing was installed | Check the network and `gh auth status`, then run `bots ui --download` again |
| `bots: ui-attestation-failed` | `gh attestation verify` did not tie the binary to the `Bots UI Release` workflow of this repository run from `main`, or `gh` is not signed in. The line ends with what gh said | Run `gh auth status`. If you are signed in and it repeats, do not install that release: build with cargo and report it |
| `bots: ui-download-insecure` | A download was redirected to an address that is not https | Check `BOTS_UI_RELEASE_URL`; a release on GitHub never does this |
| `bots: ui-install-failed` | The verified binary could not be written or renamed into place, for example on a read-only tree or a full disk. No staged file is left | Free space or fix the folder's permissions, then run it again |
| `install-step-failed` on Linux with `systemctl` in the detail | The user manager refused a step, often because no systemd user session is running for this account | Log in with a session that starts `systemd --user`, or run `loginctl enable-linger <you>`, then install again |
| `bots: identity-unknown` | The repository has no `identity` in `bots/config.json`, and neither `GITHUB_REPOSITORY` nor an origin remote gives one | Add `"identity": "owner/name"` to `bots/config.json` |
| `bots: identity-mismatch: SKILLED_BOTS_IDENTITY is <env> but this repository is <repo>; unset SKILLED_BOTS_IDENTITY, or set "identity" in bots/config.json` | The shell pin names another repository, so the CLI stops before using its state | Unset `SKILLED_BOTS_IDENTITY`, or set the repository's correct `"identity": "owner/name"` in `bots/config.json` |
| `isolation-undeclared` | A `BOT.md` declares no `isolation` and the config declares no `defaultIsolation`. The checker prints `FAIL: isolation-undeclared` and a run refuses it as `posture-refused` | Add `"defaultIsolation": "shared"` to `bots/config.json` |
| `bots: <id> refused before dispatch (definition-unapproved)` | No approval is recorded for the definition, so an unattended run may not use it | Run `bots enable <id>` |
| `bots: <id> refused before dispatch (definition-drifted)` | The `BOT.md` or `bots/config.json` changed since the recorded approval | Review the change, then run `bots enable <id>` |
| `bots: <id> refused before dispatch (spec-kit-missing)` | The bot sets `spec_validate: true`, and the detail names the missing `validate.sh` in the Skilled tree it was given | Install Skilled for spec checks, or take `spec_validate` out of `BOT.md` |
| `bots: <id> refused before dispatch (goal-hook-missing)` | The bound spec folder holds a `goal.md`, and the detail names the missing goal hook in the Skilled tree it was given | Install Skilled for the goal hook, or remove the folder's `goal.md` |
| `bots: <id> run <run-id> failed: recursion-guard-<layer> (class hub)`, exit 3 | The recursion guard stopped the run before it could recurse. The layer in the reason names which check fired: `lineage`, `stack`, `ancestry`, `env` or `lockfile`. With no failure row in the state log the reason falls back to `recursion-guard` | Run `bots run <id>` from a shell that is not inside the executor CLI |
| `bots: child-write-refused` | A bot run called a verb that writes. `answer`, `enable`, `skill`, `fixture`, `run`, `disable`, `pause`, `resume`, `stop`, `steer`, `enqueue`, `drain`, `schedule`, `host` and `bridge` print the bare line. `intake` and `gateway` are in that set too, and each has its own bar that catches it first, so both print the detail form. Every form of `setup`, `setup channel` and `grants`, their checks and lists included, adds which verb refused. So do the write forms of `workflow`, `channel`, `remember`, `chat`, `status` and `secret`. A bot that could approve, queue or answer its own work would have no check left | Run the write from your own shell. Inside a run the reads stay open: `bots status`, `bots channel list`, `bots channel roster list`, `bots remember --list`, `bots chat --transcript`, `bots chat --list`, `bots chat --search`, `bots secret list` and `bots workflow check` |
| `bots: --store keychain: no keychain program on this host, use --store file` | You asked for the keychain store on a host that has no keychain program. Without `--store` the vault uses the file store on such a host | Run `bots secret set <name>` with no `--store`, or with `--store file` |
| `bots: EAGAIN: resource temporarily unavailable, read` | The secret prompt read the terminal and found no input yet, so the read failed instead of waiting | Pipe the value: `printf '%s\n' "$VALUE" \| bots secret set <name>` |
| `bots: setup-needs-tty: nothing changed` | The verb needs a typed yes and stdin is not a terminal, so nobody can answer. It writes nothing and exits 4 | Run it from a terminal. Without one, `bots setup` prints every pending command first, one per line with two leading spaces |
| `install <tool> from <page>, then run this again` | brew is not on `PATH`, so setup cannot install the tool. The three tools are `signal-cli`, `cloudflared` and `cargo`, and the cargo page is the rust formula | Install the tool from the page the line names, then run the same command again. The first-run cargo step records `skipped` with `no cargo and no brew` and the run goes on |
| `bots: setup-step-failed: screen: cargo build exited <status>` | The screen build failed. The crate declares `rust-version = "1.92"`, so an older cargo cannot build it | Update Rust, then run `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` |
| `bots: the code expired, run this again for a new one` | The link code lasts five minutes and the chat did not send it back in time. The step waits and the run ends `bots: setup-waiting: link: setup-waiting` with exit 5 | Run `bots setup channel <channel>` again for a new code |
| `bots: warning: a quick tunnel gets a new hostname on every start, so the Meta callback URL breaks after a restart; a named tunnel keeps it` | A quick tunnel gets a new hostname on every start, so the Meta callback URL you entered stops working after a restart. A named tunnel keeps one host | Read the new address from the tunnel job's log, where `bots: whatsapp callback URL: the trycloudflare address in the tunnel job's log` points. For a host that survives a restart, create the named tunnel `skilled-bots` first. An installed quick tunnel job is kept whatever `--tunnel` says, so run `bots schedule uninstall tunnel:whatsapp`, then `bots setup channel whatsapp --tunnel named --hostname <host>` |
| `bots: intake-port-taken: port <n> is held by <holder>; pick another with --port; nothing changed` | The port an intake job would bind is held by another job or by one of the hub's own services, so the second job would restart every minute | Run `bots schedule install intake:<provider> --port <n>` with a free port from 1024 to 65535 |
| `{"version":1,"reason":"<reason>","class":"<class>","detail":"<detail>"}` | Under `--json` a refusal is one object on stderr and no prose line. `class` comes from the runner's refusal taxonomy and is `null` for a reason it does not hold | Read `reason` first. It is the same word the prose line carries |
| `FAIL: <id>: <message>` | The definition checker prints one `PASS`, `FAIL`, `WARN` or `INFO` line per finding and exits 0 when every hard invariant passes, 1 on any failure and 2 when the audit cannot finish. The hard ids include `definition.missing-id`, `duplicate-id`, `definition.empty-body`, `runtime-kind-unknown`, `budget.timeoutSeconds-out-of-bounds`, `cron-reboot`, `identity-missing`, `config.identity-invalid`, `isolation-undeclared`, `worktree-shared-paths-unresolved`, `delivery-channel-unknown`, `reserved-id`, `executor-kind-native`, `runtime-undeclared`, `executor-runtime-mismatch`, `posture-unhonorable`, `apps-unknown-server`, `routine-floor-15-minutes`, `skills-unknown`, `skills-too-large`, `skills-over-budget` and the `workflow.*` family | Fix what the id names. Exit 2 means the audit could not finish, so read the message for the path it could not read |
| `bots: interpreter-unresolved` | The node binary the install would pin is not an executable file, so a scheduled fire could not start. The interpreter is the node running the CLI, and no flag names another one | Run the CLI with a node binary that is an executable file |
| `bots: skilled-tree-refused` | The `--skilled-tree` path holds no Skilled tree, or it is a linked worktree | Pass `--skilled-tree <path>` naming the primary checkout, or set `"skilledTree"` in `bots/config.json` so every call resolves it |
| `bots: runner-unresolved: <path> is missing; install Skilled in that checkout or link its .skilled folder, then run this again` | The checkout named by `--repo` has no `.skilled/bin/bots.cjs`, so no job can run there | Install Skilled in that checkout or link its `.skilled` folder, then run the command again |

---

## 9. RELATED RESOURCES

- [USER-GUIDE.md](./USER-GUIDE.md) holds the task-led guide to running and answering bots day to day. Section 4.5 covers `bots grants list`, 4.6 `bots runs`, 5.1 `bots schedule preview`, 8.2 `bots workflow check` and 8.3 `bots intake listen`.
- [README.md](./README.md) holds what the skill is, its five modes and where each file lives.
- [assets/bot-template.txt](./assets/bot-template.txt) holds the `BOT.md` template every bot starts from, with a comment on each key.
- [skilled-bot-creation/SKILL.md](./skilled-bot-creation/SKILL.md) holds the create mode, which writes or edits one `BOT.md`.
- [skilled-bot-execution/SKILL.md](./skilled-bot-execution/SKILL.md) holds the run mode, which starts a run, drains the queue and answers a needs-you item.
- [skilled-bot-scheduling/SKILL.md](./skilled-bot-scheduling/SKILL.md) holds the schedule mode, which installs, enables, pauses and removes a launchd schedule, or systemd user units on Linux.
- [skilled-bot-cloud/SKILL.md](./skilled-bot-cloud/SKILL.md) holds the cloud mode, which runs a normal task on the server, follows the job and fetches its commits.
- [skilled-bot-status/SKILL.md](./skilled-bot-status/SKILL.md) holds the status mode, which reads installed bots, last runs, deliveries, activity and routines.
