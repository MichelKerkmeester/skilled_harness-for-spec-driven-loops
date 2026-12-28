# Build contract for phase 020

Written by the lead on 2026-12-28 after reading the code. It freezes the names that the parts share, so they can be built side by side. Nothing here is built yet.

## Names every part uses

- Compose service `agents`, same image as `bots`. Home `/home/bots`, work folder `/srv/agents`. In the encrypted form they bind to `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` under `/srv/bots-vault`.
- In the container: `/srv/agents/repos/<project>.git` is the bare repository, `/srv/agents/jobs/<job>/` the copy of one job, `/srv/agents/records/<job>.json` its record with task title, base commit, session id and start time.
- A job id is lowercase letters, digits and hyphens, and matches the safe segment rule of the backend.
- On the Mac: `refs/cloud/<job>` for fetched commits, and one owner-only settings file with the ssh target. No address stands in a tracked file.

## Verbs

`bots cloud setup [--check]`, `start [--name <job>]` with the task from standard input or a file, `list [--json]`, `show <job>`, `tell <job>`, `open <job>`, `stop <job>`, `fetch <job>`, `remove <job> [--yes]`, `app on|off|status`. Every form is refused inside a bot run. `setup` also takes `--server <user@host>` and `--key <file>`, because the target has to come from somewhere.

## Parts

1. **Container**: `docker/compose.yaml`, `docker/compose.vault.yaml`, `docker/start-agents.sh`, `docker/Dockerfile` (copy that file in), `docker/check-image.sh`, `backend/scripts/server-vault.sh`, their tests.
2. **Module and verb**: `backend/lib/cloud.ts`, `backend/scripts/cloud-server.cjs`, `backend/tests/cloud.vitest.ts`, `.skilled/bin/bots.cjs`.
3. **Mode, command and routing**: the eleven surfaces of section 7 of `parent-skills-nested-packets.md`.
4. **Guides and changelog**, after 1 to 3 are joined.

## Facts found while reading

- `start_bots` in `server-vault.sh` puts all lines of `compose config --images` into one variable and hands it to one `docker image inspect`. Read what it prints with two services before relying on it.
- `FOLDERS` in that script makes the folders at every mount, so a new name there also reaches an existing vault.
- `check-image.sh` calls `compose up -d` without a service name, so a second service starts there too. Its cleanup names three volumes by hand.
- `mem_limit` of `bots` is 2 GB. `agents` gets 12 GB.
- `bots.cjs` keeps the verb table, the known options and the list of verbs a bot run may not use as separate lists. The setup verb runs before the runtime loads.
- `mac-unlock.sh` has the ssh options to follow: a fixed host key, no agent forwarding, no password question, a connection limit of 10 seconds. Its key can only ask for status or unlock, so it cannot drive this.
- `claude agents --json --all` prints `id`, `state`, `status`, `waitingFor`, `sessionId` and `name`. A permission question reads `state: "blocked"`.
- `claude --bg` in a folder that was never trusted ends with `Workspace not trusted`. The switch for the Claude app needs a full claude.ai login, a `setup-token` login does not do.

## Facts from the documentation of Claude Code and the help of 2.1.358, read on 2026-12-28

- `claude --bg` moves a session into its own worktree under `.claude/worktrees/` before the first edit. Its commits would then not stand in the copy that `fetch` reads. Every start and every resume passes `--settings '{"worktree":{"bgIsolation":"none"}}'`. Each job already has its own copy.
- Trust of a parent folder does not reach a git repository inside it, so each job folder is trusted by itself: `projects["<folder>"].hasTrustDialogAccepted = true` in `~/.claude.json`. That is the documented way by hand.
- A session pushes its branch when the copy has a remote. The copy therefore gets no remote.
- The task is a positional argument, `--bg` with `-p` is refused. One argument on Linux ends at 128 KB, so a task above 100 KB goes into a file and the argument names that file.
- `claude --bg --resume <full session id> "<text>"` continues in place, or starts a copy when the session still runs. `tell` therefore refuses while the state is working or blocked, and stops a finished session that still has a process first.
- `claude agents --json --all` gives `cwd`, `kind`, `startedAt`, `id`, `state` (`working`, `blocked`, `done`, `failed`, `stopped`), `pid`, `status`, `waitingFor`, `sessionId` and `name`.
- After a restart of the machine a session that was at work reads `failed` for 48 hours, and `stopped` after that. `list` calls it stopped when it was last started or told before the container started.
- `claude remote-control` is the server of the Claude app. It needs a trusted folder and a full login, runs in the foreground and opens no port. `--spawn session` serves one session.

## Decided by the lead on these facts

- The switch for the Claude app works on one reserved job named `app`, with a copy like any other, so `fetch app` and `remove app` work unchanged. The file `/srv/agents/app-on` is the switch. `start-agents.sh` starts `claude remote-control --name server --spawn session --permission-mode auto` in `/srv/agents/jobs/app` while the file exists, starts it again after 30 seconds when it ends and stops it when the file goes. Its output goes to `/srv/agents/app.log`.
- What runs in the container is one Node program, `backend/scripts/cloud-server.cjs`. The Mac sends its text along with each call, so the image needs no rebuild when it changes. Standard input stays free for the task or the package.

## Transfer, decided on 2026-12-28 after a trial on Skilled

- Every start sends one commit and no history, as a pack from `git pack-objects --revs --shallow --stdout --thin`. The first one was 694 MB in 30 seconds, one 40 commits later 0.6 MB in 1 second. The option `--shallow` has to stand on the command line too, or the second pack is full size again.
- The tree on the other side was the same, and `git fsck --connectivity-only` ended with 0.
- Git refuses a local clone of a shallow repository, so a job copy is made with `git init`, hard links to the packs, the file `shallow` and a checkout. That took 24 seconds on the Mac.
- A bundle of the new commits from such a copy verifies in the full checkout.
- An agent on the server therefore sees no older history. The guide has to say so.

## Proven with the real Claude Code 2.1.358 in our image, without a login, on 2026-12-28

These rows outrank everything above that says otherwise.

- A session outlives the `docker exec` that started it. A later `docker exec` sees and stops it.
- A start prints `backgrounded · <short id> · <name>` and exits 0. The short id is the first part of the full session id. A task after `--` that begins with a dash arrives as text.
- An untrusted folder ends with exit 1 and `Workspace not trusted`. Trust per folder in `~/.claude.json` works.
- A follow-up passes NO flags: `claude --bg --resume <full id> -- "<text>"`. It wakes the same session with its saved options, the permission mode, the settings and the added text among them. The same call with flags starts a copy under a new id. So does a call while the session has a process, and that copy has no saved options and so no automatic check. `tell` therefore stops the session first, waits until its row has no `pid`, resumes without flags and tests that the id stayed the same. A copy is stopped and removed at once and reported as a failure.
- `claude stop` and `claude rm` take the short id and exit 0, a second stop too.
- After a restart of the container a row stays and has no `pid` and no `status`. A session that waited for a login still read `blocked`. A row without `pid` has no process, whatever its state says.
- `claude logs` gives the raw screen with cursor movements, so it is no readable text. The conversation stands in `~/.claude/projects/<folder with hyphens>/<full id>.jsonl`, one JSON object per line, and `show` reads the last answers from there.
- `~/.claude/jobs/<short id>/state.json` holds `needs`, such as `login required`.
- Claude Code guards `~/.claude.json` with the folder `~/.claude.json.lock`. Our write takes the same lock.

- A job of Skilled stops at once on `approve 1 new project MCP server`, and its row then has no `pid`. Every start therefore passes `--strict-mcp-config`, which leaves out the MCP servers of a project. They are not installed on the server anyway. The option is among the saved ones, so a follow-up keeps it.
- The hooks of Skilled print one line that they cannot resolve in a fresh copy, and the session goes on.
- The program that the Mac sends runs under `node -e`. Node refuses an interpreter line there and `require.main === module` is false, so the program always calls its main function and the first line is cut off.

## Not known until the logins exist

What a session that was at work reads after a restart, and whether the automatic check stops anything a normal job needs.
