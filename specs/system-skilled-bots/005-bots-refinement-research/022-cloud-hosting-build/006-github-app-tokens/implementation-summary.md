---
title: "Implementation Summary: Phase 6: github-app-tokens"
description: "Bots now mints one-hour GitHub App installation tokens scoped to one repository, keeps each in a 0600 run token file, and serves it to git only through bots git-credential, all tested against a loopback fake of the GitHub API."
trigger_phrases:
  - "github app tokens implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/006-github-app-tokens"
    last_updated_at: "2026-12-12T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the token mint and the git credential helper"
    next_safe_action: "Review and merge into the integration branch, then wire the token into the push step"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/github-app.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-github-app-tokens |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

Bots had no way to hold a push credential. A run can now get a GitHub App installation token that reaches its one repository and lasts an hour, and git reads it only through a credential helper.

- `github-app.ts` signs the App JWT (RS256 with `node:crypto`, `iss` the App id, `iat` 60 s back, `exp` 9 minutes out) from the private key in the bots vault. It posts it to `POST /app/installations/{id}/access_tokens` with `repositories: ["<name>"]` and `permissions: {contents: write, pull_requests: write}`. The API takes repository names inside the installation's account, so the body carries the name part of `owner/name`.
- The mint checks the granted scope in GitHub's answer. The answer must show `repository_selection: selected`, exactly one repository whose `full_name` is the run's `owner/name`, and exactly `contents: write` and `pull_requests: write`, plus GitHub's implicit `metadata: read`. Anything else is refused and never stored. The request sets `redirect: 'error'`, so a redirect is refused rather than followed with the JWT.
- The token lives in `<identity state>/git-tokens/<run-id>.json`, mode 0600 in a 0700 folder, written through the existing `writeStateFile`. The record carries the holder's pid and that process's start time from `ps -o lstart=`, so a reused pid reads as a dead holder. That file is the per-run cache: `ensureRunToken` reuses it until 5 minutes before `expires_at`, then mints again. Two asks of one run that start together share one mint.
- `withRunToken` holds the token for one piece of work and removes the file when the work ends, whether it returned or threw. Holds of one run in a process are counted, so the file goes when the last of them ends. While a hold lasts, SIGTERM, SIGINT and SIGHUP remove the file first. The signal is then raised again once no other listener is left to act on it, so the process still dies by that signal. An `exit` listener also removes the file, so a `process.exit` called by an earlier signal listener cannot leave it.
- `sweepRunTokens` covers the exits a handler cannot catch: SIGKILL, an OOM kill and a reboot. Every mint and every run start (`runBot`, right after the context resolves) remove each token file that is past expiry, does not read as a run token, has a dead holder, or was written by this process and is no longer held, along with every temp file of a dead writer or of this process. A file a live process holds stays. The sweep never throws.
- Three named refusals, each leaving no token file: `github-app-key-missing` (no vault value, or not an RSA key), `github-installation-not-found` (a 404) and `github-auth-failed` (a 401, any other failing status, a redirect, a malformed answer, a wider grant, or a network error with `network: <cause>` as detail). No detail carries the key, the JWT or a token.
- The vault reads one piped line and a PEM has many, so the key may be stored as one line of base64 of its PEM. A PEM set through the API is read as-is.
- `git-credential.ts` parses git's `key=value` request and answers `username=x-access-token` and the token only for `protocol=https`, `host=github.com` and a `path` that names the token's repository (`.git` suffix, slashes and case ignored). A request with no path, another host or another repository, a missing or malformed file, or a file readable by other users gets no answer and a named cause. So does a token inside the 5-minute re-mint margin (`run-token-expiring`) or past expiry (`run-token-expired`), because the helper cannot mint and the caller re-mints before each git command.
- `bots git-credential get|store|erase --run-id <run-id>` is the CLI front. It reads the state root and identity only from `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY` and refuses `git-credential-unpinned` without both. It never reads `bots/config.json`, which a bot can edit in its own worktree. It loads only the helper module, prints nothing on stdout for a refusal (a `bots: git-credential: <reason>` line on stderr, exit 0, which git reads as "no credential here"), keeps nothing for `store` and `erase`, and is refused with exit 2 inside a bot run.
- `bots/config.json` takes a `github` block: `appId` (integer or client id) and `installationId` are required, `keySecret` defaults to `github-app-key`, `apiBase` defaults to `https://api.github.com` and takes https, or http to a loopback IP literal only (`127.0.0.0/8` or `[::1]`, not the name `localhost`). A config without the block is unchanged.
- `tests/support/fake-github.ts` is a loopback fake of the token, pulls and refs endpoints. It verifies the JWT under the test public key, checks that the header's `alg` is `RS256`, the issuer, that `iat` is not ahead and that `exp` is at most 10 minutes out. It can play a wider grant, another installation account and a redirect, issues its own tokens and records every request. The key pairs are generated per test file.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts` | Created | JWT signing, minting, the run token file and its cache, `withRunToken` |
| `.skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts` | Created | Request parsing and the host, path and repository match |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | The `github` block, its defaults and refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | One `sweepRunTokens` call at run start, added after review |
| `.skilled/bin/bots.cjs` | Modified | The `git-credential` verb, its `--run-id` option, usage lines and the early dispatch |
| `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts` | Created | 22 cases: fake smoke and JWT header, claims and scope, granted scope, redirect, cache, refusals, sweep, SIGTERM, helper, pinned context, CLI through real `git credential fill`, leak, run end, overlap, config |
| `.skilled/skills/system-skilled-bots/runtime/tests/support/fake-github.ts` | Created | The loopback fake GitHub API and the test key pair generator |
| `.skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts` | Modified | `git-credential` recorded as a CLI-only verb |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 9.4: the `github` block, storing the key, the granted-scope check, the sweep, the refusals, the helper and its wiring with the helper list cleared first |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

I recorded the baseline first, built the fake, then the library, the helper, the verb and the config block, and wrote the tests beside each. To check the helper tests bite, I disabled the repository match by hand: two helper cases failed, and passed again once it was restored. After review I wrote the tests for the nine findings first. Against the reviewed code they printed 9 failed and 13 passed (22). Each failure was its own defect: the scope, redirect, sweep, run-start sweep, SIGTERM, margin, pinned-context, overlap and `localhost` cases. Then I made the fixes. Git runs in the tests with a temp HOME, `GIT_CONFIG_NOSYSTEM=1` and `credential.helper=` reset first, so no credential the host keeps is consulted. No real App, key, token or GitHub endpoint is used.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The token file is the cache, with no in-memory copy | The helper runs as a separate process that git starts, so the file is the one place both read |
| Post the repository name without the owner | GitHub's token endpoint takes names inside the installation's account. The spec's `["<repo>"]` is met as `["widgets"]` for `acme/widgets` |
| Accept base64 of the PEM in the vault | `bots secret set` reads one line, so a raw PEM could never be stored by hand |
| A refused helper request exits 0 with an empty stdout | That is the credential protocol's "no answer". Git moves on, and with prompts off the push fails |
| Refuse `git-credential` inside a bot run | The token is for the push bots makes after the child ends. A child that could ask for it would hold the push credential |
| A failed re-mint removes the old token file | A refusal leaves no token behind, even one with minutes left |
| `apiBase` allows plain http to a loopback IP literal only | The JWT and token travel in headers, so http is safe only to a local fake. A name goes through the resolver, which the check cannot vouch for |
| The granted set may carry `metadata: read` beside the two requested permissions | GitHub grants it to every App token whatever was asked. Refusing it could refuse every real token. Whether GitHub lists it in the answer is unverified until a live mint (OA5) |
| The helper refuses a token inside the re-mint margin, and never mints | The helper is a process git starts, and it should not hold the vault key. A late push fails by name (`run-token-expiring`), and the caller calls `ensureRunToken` before each git command |
| A file is swept when its holder pid is dead, alive under another start time, or is this process and no hold of this process names it | The pid and its start time together name one process. Where `ps` cannot answer, the pid alone decides, and a reused pid keeps a file only until its expiry, at most an hour |
| On a signal, the hold re-raises only when no other listener of that signal is left | Re-raising past another listener would run that listener twice. With none left, the process ends by the signal as it would have without the hold |
| Overlapping holds count, and asks that start together share one mint | Neither hold removes the other's file, and one run never holds two live tokens |
| The token-file path helper lives in `github-app.ts`, not `state-root.ts` | Keeps this phase off a file siblings also edit |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Phase tests | Pass | `npx vitest run --no-coverage tests/github-app.vitest.ts tests/command-assets.vitest.ts`: 21 passed (21), 0 failed |
| Review fixes, before | Fail as expected | New `tests/github-app.vitest.ts` against the reviewed code: 9 failed, 13 passed (22) |
| Second review round | Pass | The pid-reuse and `process.exit` cases failed before the fix (2 failed, 21 passed of 23) and pass after. The fake now adds `metadata: read` as GitHub does, so every passing mint exercises the allowance, and a `metadata: write` grant is refused. `tests/github-app.vitest.ts`: 23 passed (23) |
| Review fixes, after | Pass | `tests/github-app.vitest.ts tests/command-assets.vitest.ts tests/repo-config.vitest.ts tests/runner.vitest.ts`: 123 passed (123), 0 failed |
| Neighbours | Pass | `tests/repo-config.vitest.ts tests/cli-verb-aliases.vitest.ts tests/cli-json-error.vitest.ts`: 31 passed (31), 0 failed |
| Full runtime suite | Pass with load timeouts | Baseline 2 failed / 2027 passed (2029). Final 2 failed / 2041 passed (2043), a delta of +14 tests that all pass. The two failures are the same `queue-property` and `race` 120 s timeouts as the baseline, under a load average near 10. Rerun as a pair, `race` passed and `queue-property` timed out again. `queue-property` alone: 1 passed (1), 0 failed |
| Full suite after review fixes | Pass with load timeouts | 3 failed / 2048 passed (2051), +8 tests over the first build's 2043, all passing. The failures are `isolation` (30 s), `queue-property` (120 s) and `race` (a 10 s hook), all timeouts in code this phase does not touch. This worktree predates the integration branch's timeout fixes. Each rerun alone: `isolation` 27 passed (27), `queue-property` 1 passed (1), `race` 4 passed (4) |
| Typecheck | Pass | `npm run typecheck` exit 0, before and after the review fixes |
| Diff checks | Pass with one noted match | CHK-030 prints nothing, and CHK-013 prints nothing over the code files (over the whole diff it matches only the tasks.md row that quotes its pattern). CHK-011 prints one line, `'X-GitHub-Api-Version': '2022-11-28'`, where `022-` is part of GitHub's API version date and not a spec label |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live mint.** The real App is operator action OA5. Only the loopback fake has been minted against, so GitHub's exact response to a repository outside the installation's account is untested. The code reads any status other than 200, 201 and 404 as `github-auth-failed` with the status as detail.
2. **The child bar is a marker check.** The helper refuses a process that carries `SKILLED_BOT_RUN_ID` or `AI_SESSION_CHILD=1`, the same bar every other verb uses. A child running as the same OS user could still read the 0600 file directly. Keeping the token out of reach of the child is the push step's job: mint after the child exits. The sweep at each run start now removes a file a killed run left.
4. **A refused grant is not revoked.** A token whose answer shows a wider scope is never stored, but it is not deleted at GitHub either. It expires within the hour.
3. **No `password_expiry_utc` line.** Git 2.41 and later accept it. The helper leaves it out because each push asks again and the helper refuses an expired token anyway.

### Seams for the merge

- The push step owns wiring: call `withRunToken({ stateRoot, identity, runId, repository, github: config.github, ... }, work)` around the push, and run git with `-c credential.helper= -c 'credential.helper=!node <bots.cjs> git-credential --run-id <run-id>' -c credential.useHttpPath=true` and `GIT_TERMINAL_PROMPT=0`. Git's environment must carry neither `SKILLED_BOT_RUN_ID` nor `AI_SESSION_CHILD=1`, or the helper refuses. It must pin `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, or the helper refuses `git-credential-unpinned`. Call `ensureRunToken` before each git command that may start within 5 minutes of expiry, because the helper refuses a token inside that margin.
- The push step must keep the checkout's git config away from the transport, because a bot can edit `.git/config` in its worktree and could route the token through a proxy of its own while `host=github.com` still holds. Run git with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null` and explicit `-c http.sslVerify=true -c http.proxy= -c https.proxy=` overrides, with no proxy taken from the checkout. Or refuse a push whose `git config --show-origin` holds an `http.*` key, or a `credential.*` key other than the bots helper.
- `tests/support/fake-github.ts` already serves `POST /repos/{owner}/{repo}/pulls` and `GET /repos/{owner}/{repo}/git/ref/heads/{branch}` to tokens it issued, scoped by repository name.
- One runner change, made at the coordinator's review request: `runBot` calls `sweepRunTokens` right after its context resolves. The push and the run-end hook stay with the next phase.
- Files likely to conflict with sibling phases: `runtime/lib/runner.ts` (one import and one line at the top of `runBot`), `runtime/lib/repo-config.ts` (`TOP_LEVEL_KEYS` and the `RepoConfig` tail), `.skilled/bin/bots.cjs` (`VERB_SPECS`, `KNOWN_OPTIONS`, `USAGE` and the early dispatch in `main`), `runtime/tests/command-assets.vitest.ts` (`CLI_ONLY`) and `USER-GUIDE.md` (the end of section 9).

<!-- /ANCHOR:limitations -->
