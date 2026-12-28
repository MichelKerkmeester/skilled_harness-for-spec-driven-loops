# Part 2, second round: what the real trial showed

The lead ran `bots cloud` of the repaired copy against a local container with the real Claude Code and the whole Skilled repository, on 2026-12-28. A stand-in for `ssh` ran the server line on the Mac.

## Worked

First start 39 seconds, two starts at once 22 seconds each, `list` 1 to 7 seconds, `show`, `fetch` with a warning for `.Claude/s.json`, `remove` that refuses with unfetched commits and with an uncommitted file, `stop`, `app status`, and jobs still listed after a restart of the container. The task arrived as text and ran nothing.

## Faults to repair

1. P0, repaired by the lead in the copy: the program never ran under `node -e`, because of its interpreter line and because `require.main === module` is false there. A test has to run it the way the product does: a stand-in for `ssh` and one for `docker` in PATH, the default transport, no seam.
2. P0: a start needs `--strict-mcp-config`. Without it each job of Skilled waits for the approval of a project MCP server and has no process. For the job `app` the server of Claude has no such option, so `app on` writes the names from the `.mcp.json` of the copy into `disabledMcpjsonServers` of its trust entry.
3. P1: with no container the text says the server cannot be reached. ssh ends with 255 when the connection fails. Any other code means the server answered. `setup` then says `ok connection` and `missing container` with the next step, every other verb says that the container does not run.
4. P1: `tell` on a job whose session waits without a process fails after 12 seconds with a text that does not help. Read `needs` from `~/.claude/jobs/<short id>/state.json` and name it.
5. P2: `show` and `list --json` give `needs` as the reason for waiting, for example `login required`, cleaned and cut to one line.
6. P2: `fetch` prints the exact line `git diff --name-only <base>..refs/cloud/<job>` with real values.
7. P2: the program is 67 KB and travels as one argument. One argument on Linux ends at 128 KB. A test keeps the whole server line under 100 KB.
8. Check: the row of `list` keeps the time of the start in a form a person reads.
