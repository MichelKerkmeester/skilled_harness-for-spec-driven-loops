---
title: "Review: 006-github-app-tokens"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "006-github-app-tokens review"
importance_tier: "normal"
contextType: "general"
---
# Review: 006-github-app-tokens

Reviewed range: `54a8389784c..a535470aaca` in worktree `700-r022-006`, as security work on a credentials change. A re-check then covered the fix commit, `a535470aaca..a216b2cae63`. Baseline: sk-code review mode (findings-first, security and correctness floor). Surface: SKILLED (TypeScript runtime, Node CLI).

## Findings

| id | severity | status | file:line | what is wrong | why it matters | suggested fix |
|----|----------|--------|-----------|---------------|----------------|---------------|
| 1 | P1 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:333` | The token file was removed only by the `finally` in `withRunToken`, so a signal, a kill, an OOM stop, a reboot or a crash mid-write left a live token (or a `.tmp`) in `git-tokens/`, and nothing ever swept that folder. | A live push token stayed readable by a later same-user bot child for up to an hour. | Fixed in `a216b2cae63`. Each file records its holder pid. `withRunToken` removes its file on SIGTERM, SIGINT and SIGHUP. `sweepRunTokens` runs at every mint and at `runBot` start, and removes expired, unreadable, dead-holder and unheld own-pid files plus stale temp files. Probed: the process dies by SIGINT, SIGHUP and SIGTERM with the file gone, and a file left by a `process.exit` is swept. The residuals are findings 10 and 11 (P2). |
| 2 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:219` | The granted scope was not checked. | Defence in depth for one repository and least permission. | Fixed: `scopeProblem` requires `repository_selection: selected`, exactly one repository whose `full_name` matches, `contents` and `pull_requests` at `write`, and nothing else except `metadata: read`. Four refusal cases are tested. Finding 12 is the residual. |
| 3 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:194` | The mint followed redirects. | The JWT should never follow a redirect. | Fixed: `redirect: 'error'`, tested with a 307 fake that the target never sees. |
| 4 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:158` | `localhost` was accepted for plain http. | It made the http exception depend on the resolver. | Fixed: only `[::1]` and `127.0.0.0/8` literals are accepted. Tested with `localhost:8080` and `127.0.0.1.nip.io` refused and `[::1]` accepted. USER-GUIDE updated. |
| 5 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:258` | Host tricks, the `AI_SESSION_CHILD` refusal and the JWT header were untested. | A loose matcher would have passed. | Fixed: prefix, suffix, port, upper-case host and traversal rows, an `AI_SESSION_CHILD=1` spawn, and a fake that refuses a non-RS256 header or a future `iat`. |
| 6 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts:89` | The helper served a token inside the re-mint margin. | Long work met a dying token. | Fixed: `run-token-expiring` inside the margin and `run-token-expired` after expiry, both tested. The `withRunToken` doc and USER-GUIDE say to call `ensureRunToken` before each git command. |
| 7 | P2 | fixed | `.skilled/bin/bots.cjs:3110` | The helper read its state root and identity from the worktree's child-editable `bots/config.json`. | A child edit could break or misdirect the helper. | Fixed: `pinnedHelperContext` reads only `SKILLED_BOTS_STATE_ROOT` (it must be absolute) and `SKILLED_BOTS_IDENTITY` (`owner/name`), and refuses `git-credential-unpinned` otherwise. Tested with a worktree config carrying another `stateRoot`, another identity and an unknown key. A child cannot set these for the push: the runner spawns git with its own environment after the child ends. A child that runs the helper itself is refused by the marker check, and the token file is already readable to the same OS user (limitation 2). |
| 8 | P2 | fixed | `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2749` | The guide did not tell the operator to reset the helper list. | Another helper could have stored the token. | Fixed: section 9.4 shows the `-c credential.helper=` reset, the pins, `useHttpPath` and `GIT_TERMINAL_PROMPT=0`. |
| 9 | P2 | fixed | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:339` | Overlapping holds of one run removed each other's file. | The second push lost its credential. | Fixed: a per-process holder count and one shared in-flight mint. Tested with two gated holds (one mint, file kept until the last hold ends). |
| 10 | P2 | open (new) | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:190` | The sweep's liveness test is `process.kill(pid, 0)`, with EPERM read as alive. A pid reused by an unrelated process, more likely after a VM reboot, keeps a dead run's file until its `expiresAt`. | The expiry check caps this at under one hour, the original exposure window, and only on a pid collision. On a 64-bit Linux pid space the chance is small, but it is not zero on macOS (99999 pids). | Record the holder's start identity beside the pid (for example the boot id from `/proc/sys/kernel/random/boot_id` plus the process start time), and treat a mismatch as dead. Or drop any file whose mtime predates the current boot. |
| 11 | P2 | open (new) | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:489` | If another SIGTERM listener registered before the hold's calls `process.exit()`, the hold's listener never runs, and `process.exit` skips `finally`. The file stays until the next sweep (probed: file left, then removed by `sweepRunTokens` because the pid is dead). The re-raise skip itself is sound: with a no-op listener present the process stays alive, as Node does without the hold, and the file is gone (probed). | The token survives until the next mint or run start, not up to an hour. The bots CLI's own listeners today only request a stop (`bots.cjs:1583`, `2294`, `2890`), so no caller hits this yet. | Also register a `process.on('exit')` listener for the length of the hold that removes the file synchronously. |
| 12 | P2 | open (new) | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:215` | The `metadata: read` tolerance is right: it accepts only that exact level, and refuses `metadata: write` or any other extra. But no test exercises it: the fake echoes the requested permissions and never adds `metadata: read`, which real GitHub always returns. Separately, `name in requested` walks the prototype chain, so a granted key such as `toString` or `__proto__` skips the check. | If the tolerance regressed, every live mint would fail and no test would catch it. The prototype gap admits only names that are not GitHub permissions, so it grants nothing today. | Make the fake's default grant include `metadata: read`, as GitHub's does, and add a `metadata: write` refusal case. Use `Object.hasOwn(requested, name)`. |
| 13 | P2 | open (new) | USER-GUIDE section 9.4 wiring example | The `-c credential.helper=` reset keeps other helpers away, but git still reads the repository's own config. A bot that can write its checkout's git config could set `http.sslVerify=false` with `http.proxy`, keeping `host=github.com` so the helper answers, and the token would go through a proxy it controls. `url.*.insteadOf` is already contained, because the host check refuses the rewritten host. | This is the push step's surface, not this phase's code. Noted so the next phase guards it. | In the push step, run git with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null` and explicit `-c http.sslVerify=true -c http.proxy=`. Or refuse a push whose `git config --show-origin` holds an `http.*` key, or a `credential.*` key that is not the bots helper. |

## What I verified and how

### First pass (`54a8389784c..a535470aaca`)

- **Acceptance criteria.** AC-001 to AC-006 hold against the code. AC-005 holds through `withRunToken`, with no runner change, as the spec scopes it.
- **JWT.** The header is RS256 via `sign('sha256', ...)` over an RSA-only key. The claims are `iat` = now minus 60 s and `exp` = now plus 540 s. A host clock up to 60 s ahead stays within GitHub's 10-minute ceiling.
- **Helper matching.** I probed it with `tsx` from a scratch script outside the worktree:
  - **Refused:** prefix and suffix hosts, a port, a trailing dot, userinfo in the host, `http`, `HTTPS`, traversal paths, the LFS path, a doubled slash and a missing path.
  - **Answered:** `GitHub.COM`.
- **Where the token can appear.** No stderr line or refusal detail interpolates the token, the JWT or the key. The helper's argv carries only the run id.
- **0600 creation.** `writeStateFile` creates a random 0600 temp file and renames it into a 0700 folder, so there is no window where others can read it.
- **Tests.** 2 files, 21 tests passed, exit 0.

### Re-check (`a535470aaca..a216b2cae63`)

- **Signal handler.** I spawned a real `withRunToken` hold under `tsx` against the fake. Results:

  | Setup | Signal | Process | Token file | Sweep afterwards |
  |---|---|---|---|---|
  | No other listener | SIGINT | Exited by SIGINT | Removed | Nothing left to remove |
  | No other listener | SIGHUP | Exited by SIGHUP | Removed | Nothing left to remove |
  | No other listener | SIGTERM | Exited by SIGTERM | Removed | Nothing left to remove |
  | Another no-op SIGTERM listener | SIGTERM | Still alive after 3 s (Node semantics, unchanged by the hold) | Removed | Nothing left to remove |
  | Earlier listener that calls `process.exit(0)` | SIGTERM | Exited with code 0 | Left behind | Removed `run-x.json` |

  With several holds, each listener removes its own file, and only the last one re-raises. Inside the bots CLI, the existing SIGTERM and SIGINT listeners request a graceful stop. The hold removes its file and lets them decide, and the push then fails closed.
- **Sweep.** I read `sweepRunTokens` against hostile entries:
  - A directory named `*.json` is dropped inside a try.
  - A symlink is removed, not its target.
  - A name that fails `isSafeSegment` is dropped.
  - A file held by this process (`holders`) or by a live pid stays.
  - It never throws.

  Pid reuse is finding 10. A sweep at a sibling `runBot` start in the same process keeps a file only while a `withRunToken` hold counts it, so a push that calls `ensureRunToken` outside a hold would lose its file. The `withRunToken` doc already routes the push through a hold.
- **metadata:read.** Only the exact `read` level is tolerated, and `write` is refused. The untested path and the prototype-chain nit are finding 12.
- **Pinned env vars.** See finding 7's status. The env pins move no trust boundary: the helper's caller is the runner, which spawns git after the child exits, and a same-user child can already read the 0600 file.
- **Comment hygiene and bypass flags.** I grepped the code diff for spec paths, phase numbers, task, REQ, AC, CHK and finding ids, and the operator-action label. The only hit is a fixture date. The bypass-flag grep prints nothing (exit 1).
- **Tests.** I ran `npx vitest run --no-coverage tests/github-app.vitest.ts tests/command-assets.vitest.ts tests/repo-config.vitest.ts tests/runner.vitest.ts`: Test Files 4 passed (4), Tests 123 passed (123), exit 0 (1188 s under load). The full suite and typecheck were not run, per the brief.

COUNTS p0=0 p1=0
