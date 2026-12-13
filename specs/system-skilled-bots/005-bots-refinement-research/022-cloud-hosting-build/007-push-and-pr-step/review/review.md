---
title: "Review: 007-push-and-pr-step"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "007-push-and-pr-step review"
importance_tier: "normal"
contextType: "general"
---
# Review: 007-push-and-pr-step

Reviewed `git diff 9e616da544a..HEAD` (commit `37076e84d7a`) in worktree `706-r022-007` as security work. The threat model: a bot controlled the checkout up to the moment the step runs, so every git config key, ref and file in it is attacker-chosen. The bar is that no bot-chosen code runs, and nothing beyond the bot's own branch is pushed, while the run token file exists.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-001 | P0 | `runtime/lib/pull-request.ts:298` (push args), `:84` (preflight) | The push carries no `--no-recurse-submodules`, and the preflight does not refuse `submodule.recurse` or `push.recurseSubmodules`. A bot that commits a gitlink plus `.gitmodules` and sets `submodule.recurse=true` makes the push start a nested `git push` inside the submodule. That push reads the submodule's own config, which the preflight never lists. | Reproduced with the step's exact env and `-c` set (git 2.50.1): `submodule.recurse=true` in the superproject config and `remote.origin.receivepack="touch PWNED; git-receive-pack"` in the submodule config. Git printed `Pushing submodule 'sub'`, ran the command (marker file created) and pushed a second repository. This is bot-chosen code running while the token file exists, so it can read the 0600 file. The group kill does not help, because git starts the process after the kill. With an https submodule URL to the run's repository, `http.<url>.sslVerify=false` plus `http.<url>.proxy` in the submodule config would also hand the token to a man in the middle, because the bots helper answers that path. | Add `--no-recurse-submodules` to the push command. Rerunning the same reproduction with only that flag added gave no nested push and no marker. Also pin `-c submodule.recurse=false -c push.recurseSubmodules=no`, and add a test that fails without the flag. |
| F-002 | P0 | `runtime/lib/pull-request.ts:313` | The PR title is read with porcelain `git log -1 --format=%s <tip>` inside `withRunToken`, with no `-c` pins. The bot's checkout config is honoured, including `log.showSignature=true` and `gpg.program`. | Reproduced: a tip commit with a hand-written `gpgsig` header, plus `log.showSignature=true` and `gpg.program=<script>` in the checkout config. The exact step command (same env) ran the script (marker created) and still printed the subject. The token file exists at that point, so the script can read and exfiltrate it. The preflight does not refuse `log.*` or `gpg.*`. | Read the subject before the token is minted, with plumbing: `git cat-file commit <tip>`, then parse the first message line. Or at least pass `--no-show-signature` and `-c log.showSignature=false`. Keep porcelain git out of the token window, and add a test that fails if a signature program runs. |
| F-003 | P0 | `runtime/lib/pull-request.ts:298`, `:84` | The push does not pass `--no-follow-tags`, and the preflight does not refuse `push.followTags`. A bot that sets `push.followTags=true` and adds an annotated tag on its branch gets that tag pushed along with the branch. | Reproduced: the step's push command printed `refs/tags/v9.9.9:refs/tags/v9.9.9 [new tag]` and the bare remote held the tag. On GitHub this creates a tag no pull request reviews. The tag can fire tag-triggered release or deploy workflows with the repository's secrets. That breaks the design rule that the step pushes only the bot's own branch and that review gates the work. | Add `--no-follow-tags` to the push command, pin `-c push.followTags=false`, and assert in a test that the remote holds only `refs/heads/<branch>` after a push from a checkout that sets the key and has a tag. |
| F-004 | P1 | `runtime/lib/pull-request.ts:84` | The preflight is a denylist of six key families (`http.`, `url.`, `credential.`, `core.askpass`, `core.gitproxy`, `core.sshcommand`), and F-001 to F-003 are three escapes found in one pass. Git has many more keys that run programs or widen a push: `gpg.*`, `submodule.*`, `push.*` (such as `push.gpgSign`, which runs `gpg.program` against a server that asks for signed pushes), `core.fsmonitor`, `diff.external`, `filter.*`, `remote.*.receivepack`, `protocol.*`. Only some of these are pinned on the command line. The tests cover four keys only. | Each new git release can add another key the denylist misses, and the cost of one miss is token exposure. | Invert the check: refuse any checkout config key outside a short allowlist a worktree needs (such as `core.repositoryformatversion`, `core.filemode`, `core.bare`, `core.logallrefupdates`, `core.ignorecase`, `core.precomposeunicode`, `extensions.worktreeconfig`, `remote.origin.url`, `remote.origin.fetch`, `branch.*.remote`, `branch.*.merge`, `user.name`, `user.email`). Keep the command-line pins as a second layer, and add one test per escape above. |
| F-005 | P2 | `runtime/lib/runner.ts:2237` | The group kill reaches only the executor's process group. A process that called `setsid` (or Node `detached: true`) escapes it. So does anything the postcheck left behind: `runPrecheck` runs the postcheck in the bot tree, in a detached group of its own, and kills that group only on timeout. Separately, when the start token could not be read (`startToken` null), `childGroupAlive` returns true for any live group with that number, so a reused group number would be signalled. | USER-GUIDE 9.5 already states that any process of the user can read the token file during the push, so this is a known limit, not a new hole. The kill is defence in depth for the accidental leftover only. | Name the postcheck gap and the `setsid` escape in the USER-GUIDE paragraph. Optionally kill the postcheck group too, and skip the kill when `startToken` is null and the leader is gone. |
| F-006 | P2 | `runtime/lib/pull-request.ts:308`, `:310` | The open-PR lookup filters by `head` only, not `base`. An open PR from the bot branch into another base (for example, one a person opened by hand) is reported as `updated`, and no PR into the configured base is ever opened. A list entry that fails `pullOf` falls through to a create call. | This leads to a wrong record line and a missing PR. It does not cause token misuse. | Add `&base=<base>` to the list query, and treat a 200 list whose entries fail `pullOf` as `pr-api-failed`, not as "none open". |
| F-007 | P2 | `runtime/lib/runner.ts:2238` | `deliverPullRequest` is awaited without a try/catch. `withRunToken` rethrows whatever its work or `ensureRunToken` throws, such as a token file write error from `writeStateFile`. | NFR-R01 says a failure records `pr-failed` and keeps the run's own exit. A throw here would instead escape `runSeeded` after a completed run. | Wrap the call and record `failed` / `pr-step-threw` with the message. |
| F-008 | P2 | `runtime/lib/definition.ts` (bot checker) | Open item, carried from the builder: the bot checker does not flag `deliver: pull-request` when `bots/config.json` has no `github` block. The run records `pr-failed: github-unconfigured` instead. | The operator finds out only after a run. | Add a bot-check warning that reads the repo config's `github` block. |

## What I verified and how

- **Acceptance criteria AC-001 to AC-007**: read each test in `tests/pull-request.vitest.ts` against its criterion. The push-and-open case, the update case (one create call in total), the protected-branch refusal (base and `main`), the remote URL unchanged with no `credential.` key or token in `git config --list`, the no-commit case (`pr: none (no commits)`, nothing pushed, no API request), the telegram message carrying the URL, and the non-opted bot whose evidence has no `pullRequest` key. Each assertion would fail if its behaviour were reverted. As built, the criteria hold. F-001 to F-003 are holes the criteria do not test.
- **Targeted tests, run by me**: `npx vitest run --no-coverage tests/pull-request.vitest.ts tests/definition.vitest.ts tests/run-record.vitest.ts tests/delivery.vitest.ts` gave `Test Files 4 passed (4), Tests 95 passed (95)`. Then `tests/runner.vitest.ts tests/github-app.vitest.ts tests/isolation.vitest.ts tests/approval.vitest.ts tests/bot-check.vitest.ts` gave `Test Files 5 passed (5), Tests 216 passed (216)`. `npm run typecheck` exited 0. I did not run the whole suite, per the brief.
- **Exploit probes**: shell scripts in the scratchpad, run with the step's exact environment (`env -i` with PATH and HOME, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_TERMINAL_PROMPT=0`) and its exact `-c` list. Git was 2.50.1 (Apple Git-155). The submodule probe (F-001) created a marker without the flag and none with `--no-recurse-submodules`. The signature probe (F-002) created a marker from `git log -1 --format=%s`. The follow-tags probe (F-003) pushed `refs/tags/v9.9.9`. The probe folders were removed afterwards.
- **Checked and found sound**:
  - The helper list is cleared before the bots helper is named.
  - `credential.useHttpPath=true` is set, and the helper answers only `https`, `github.com` and the run's repository path.
  - The URL is built from the identity, and `url.*`, `http.*` and `credential.*` keys, including URL-scoped ones, are refused before the mint. `remote.<url>.*` is refused.
  - Legacy `.git/remotes` files cannot apply, because git skips them for names with a slash.
  - The env allowlist drops proxy, askpass, `SSLKEYLOGFILE`, `NODE_OPTIONS` and the run markers.
  - `core.hooksPath=/dev/null` and `core.fsmonitor=false` are pinned on the push.
  - The refspec is an explicit `refs/heads/<b>:refs/heads/<b>` with no plus sign, and the branch comes from the runner's tree handle and passes `BRANCH_NAME_PATTERN`. A local symref on the bot branch cannot change the destination ref.
  - The base, `main`, `master` and `origin/HEAD` are refused.
  - The run id in the shell helper string comes from `newRunId`, so it is shell-safe.
  - API calls use `redirect: 'error'`.
  - There is exactly one POST per step, after a successful list.
  - A non-opted bot skips the whole block, because `definition.pullRequest` is undefined. The approval digest is a byte hash of BOT.md, so it covers `deliver` and `base`.
  - Comment hygiene: no spec paths or ids in the changed code comments (grep over the added lines).
- **Not verified**: no real GitHub push. Whether GitHub advertises signed-push support, which decides whether `push.gpgSign` alone can run `gpg.program`, is UNKNOWN. F-004 covers it either way.

## Re-check of b43ed605408

Reviewed `git diff 37076e84d7a..b43ed605408` and read the new `pull-request.ts` in full. I reran my three reproductions against the new code. I also probed the allowlist with a tsx script that imports the real `checkoutConfigProblem`, `commitSubject`, `pushArgs` and `transportEnv`.

### Status of the first-pass findings

| ID | Status | Evidence |
|----|--------|----------|
| F-001 | Fixed | The check now returns `submodule.sub.url` for a checkout holding a submodule, before any mint. With the check skipped, the push built by `pushArgs` exited 0, no marker appeared, and the remote held only `refs/heads/bots/fix`. The push carries `--no-recurse-submodules` and pins `submodule.recurse=false` and `push.recurseSubmodules=no`. |
| F-002 | Fixed | The subject is read by `commitSubject` with `git cat-file commit`, before the mint (`pull-request.ts:371`), and parsed in the step. On a forged-signature tip with `log.showSignature` and `gpg.program` set, the check returns `log.showsignature`. With the check skipped, `commitSubject` returned `work` and created no marker. No porcelain git runs inside `withRunToken` now; the push is the only git command there. |
| F-003 | Fixed | The check returns `push.followtags`. With the check skipped, the pinned push left the remote with only `refs/heads/bots/fix`. The push passes `--no-follow-tags` and `--no-signed` and pins `push.followTags=false` and `push.gpgSign=false`. |
| F-004 | Fixed, with F-009 below | A short allowlist replaced the denylist (`pull-request.ts:90-108`, `:241-257`). Probes refused each of these: `include.path`, `includeIf.onbranch:...path`, a key that exists only in `config.worktree` (both through `extensions.worktreeConfig` in the checkout and in a linked worktree), `core.worktree`, `extensions.partialClone`, `remote.origin.url` naming another repository, `remote.Origin.pushurl`, an extra `remote.origin.fetch`, `branch.<b>.pushRemote` and `user.signingkey`. A clean clone-shaped checkout passes. Two hostile values pass but are inert for this push: `branch.<b>.merge` with an odd ref, which a push to an explicit URL with an explicit refspec never reads, and `core.bare=true`. No config source escapes the listing. The env is built from scratch, so no `GIT_CONFIG_PARAMETERS` or `GIT_CONFIG_COUNT` reaches git, and system and global are cut. Worktree config and includes appear in `git config --list` as git reads them. |
| F-005 | Fixed in part, open as P2 | The postcheck group is now ended too. A group whose start token could not be read is no longer signalled. On Linux, processes that carry the run marker in `/proc/<pid>/environ` are killed. That is best effort: a process that re-execs with a cleaned environment escapes it. The macOS part is untested, and USER-GUIDE 9.5 says so. Since that section also states that any process of the user can read the token file, I accept the macOS gap as a P2 open item. It is not a merge blocker. |
| F-006 | Fixed | The list query adds `&base=`, and a 200 list holding an entry that fails `pullOf` now records `pr-api-failed` instead of creating a pull request. The new test opens a PR into the configured base while one into another base is open. |
| F-007 | Fixed | The runner catches a throw and records `failed` / `pr-step-threw` (`runner.ts`). The test makes the token write throw and still sees a completed run. |
| F-008 | Fixed | `bot-check.cjs` fails `deliver-github-unconfigured` as a hard invariant, with a fixture and a `bot-check.vitest.ts` row. |

### Deviations judged

- **`protocol.file.allow=always` only when `pushUrl` is set: accepted.** `pushUrl` is reachable only from `RunBotInput`. The CLI call in `bin/bots.cjs` never sets it. The request drain's `runOptions` is typed as `Pick<RunBotInput, 'guard' | 'buildCommand' | 'minuteMs'>`, which excludes it. A BOT.md has no key that maps to it. In production the pins are `protocol.allow=never` plus `protocol.https.allow=always`.
- **The config listing runs without pins: accepted.** `git config --list` reads config and starts no program. Hooks, fsmonitor, pagers, filters and signature programs are not reached by it. Pinned keys would show up in the listing as entries of their own. Every other git command of the step, before and inside the token window, carries the pins.
- **The `stopping` input: P2 (F-010).** It is checked once, before the mint, and records `pr-skipped: stopping`. But the runner never passes it, so in production it is dead code and the `skipped` state is reachable only from tests.

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-009 | P1 | `runtime/lib/pull-request.ts:90-108`, `:241-257` | A bot tree is a linked worktree, so the config check lists the operator checkout's shared repository config. Any operator key outside the inert list refuses the step, including keys this same skill tells the operator to set. Probe: a checkout with `git config speckit.worktreeBase <dir>`, which `isolation.ts` names as the way to place bot trees, then a linked bot tree. The check returned `speckit.worktreebase`. This repository's own config also holds `core.fsmonitor`, `core.untrackedcache`, `commit.gpgsign`, `push.autosetupremote`, `lfs.repositoryformatversion`, `diff.renames`, `skilled.trustrepohooks`, and `branch.<b>.base` and `branch.<b>.vscode-merge-base`. Each one alone refuses the step. | It fails closed, so it is not a security hole. But an opted-in bot on a typical operator checkout, this repository included, would never open a pull request: every run records `pr-refused: push-config-refused`. The fixture tests pass only because they use fresh temp repositories. The USER-GUIDE advice to keep settings in global config cannot cover `speckit.worktreeBase` or keys that tools write per repository. | Trust what was there before the bot ran. Snapshot the `git config --list -z` output when the runner makes the tree, then refuse only keys the run added or changed, plus anything outside the allowlist that was not in the snapshot. Keep the command-line pins over pre-existing exec-capable keys such as `core.fsmonitor`. Or add an operator allowlist in `bots/config.json`, covered by the config digest. Add a runner-level test whose checkout sets `speckit.worktreeBase` and `core.fsmonitor` before the run. |
| F-010 | P2 | `runtime/lib/pull-request.ts:72-73`, `:372`; `runtime/lib/runner.ts` (step call) | The `stopping` input is never passed by the runner. | It is an unused seam, and a record state that production cannot reach. | Wire it to the runner's stop signal, or drop it until a caller needs it. |

### Re-check runs

- `npx vitest run --no-coverage tests/pull-request.vitest.ts tests/bot-check.vitest.ts tests/runner.vitest.ts tests/github-app.vitest.ts`: `Test Files 4 passed (4), Tests 204 passed (204)`.
- `npm run typecheck`: exit 0.
- Probes ran with tsx from the runtime folder, against the worktree's `lib/pull-request.ts`, with git 2.50.1. Results are quoted in the tables above. The probe folders were removed.
- Comment hygiene on the new code diff: no spec paths, phase numbers or finding ids in added lines.

Open after re-check: P0 none, P1 F-009, P2 F-005 (macOS part), F-010.

## Second re-check of d0097ea7f5a and merge 662a2cb8479

Reviewed `git diff b43ed605408..d0097ea7f5a` (the F-009 fix) and the merge `662a2cb8479`. Every probe ran against the worktree's real `lib/pull-request.ts` through tsx, with a throwaway state root under the scratchpad. `SKILLED_BOTS_STATE_ROOT` and the step's `stateRoot` both pointed there, and the folder was removed afterwards.

### Status

| ID | Status | Evidence |
|----|--------|----------|
| F-009 | Fixed as asked, but the fix opens F-011 | The runner takes a baseline before the child starts (`runner.ts`, after `createBotWorktree`): one SHA-256 per entry over scope, lowercased name and value, with no values on disk. It holds the baseline in memory and writes it under `pr-config-baselines/` for a resume. Matching is counted, so a repeated value is not passed by the operator's single copy. `include.*` and `includeIf.*` are refused even when they are in the baseline. A worktree-scope key the run added is refused. The new runner test passes with the operator's `speckit.worktreeBase`, `core.fsmonitor` and `push.autoSetupRemote`, and refuses five planted keys. |
| F-005 | Open, P2 (unchanged) | macOS part untested, as stated in USER-GUIDE 9.5. |
| F-010 | Open, P2 (unchanged) | `stopping` is still unwired. The merge message says the runner's `processStopping` is not on the integration branch yet. |
| Merge `delivery.ts` | Sound | `git diff 8a897d1341d 662a2cb8479 -- runtime/lib/delivery.ts` shows only this child's three changes on top of the integration file: the `pullRequestLine` import, the doc line, and the `lines.push(pullRequestLine(...))` before `Record:`. The ntfy changes (`ntfy: true` in the capability table and the rest) are the integration branch's, unchanged. |

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-011 | P0 | `runtime/lib/pull-request.ts` `checkoutConfigProblem` (the baseline pass before the allowlist); `runtime/lib/runner.ts` (baseline taken per tree) | The baseline is taken from the shared repository config each time a tree is made. So whatever an earlier run wrote there, through its own tree, becomes the next run's trusted baseline. Run N's own step refuses the planted key, but nothing removes it, and run N+1 passes it. This is a regression: before d0097ea7f5a the allowlist refused these keys on every run. | Reproduced end to end, with the step's own code and a loopback man in the middle. Run N's tree set `http.https://github.com/.proxy=http://127.0.0.1:<port>` and `http.https://github.com/.sslVerify=false` in the shared config, and its own check returned `http.https://github.com/.proxy`. Run N+1 took a fresh baseline exactly as the runner does, and its check returned `null`. `git config --get-urlmatch http.sslverify` with the step's `-c http.sslVerify=true` resolved to `false`, because a URL-scoped key outranks the command-line pin. `deliverPullRequest` minted a token from the fake App and pushed to `https://github.com/acme/tool.git`. The proxy saw `CONNECT github.com:443` and captured `Authorization: Basic x-access-token:<token>`, which equals the token the fake issued. No live process was needed at push time, so the Linux run-marker kill does not help. A plain `git config` from inside a bot tree writes this shared file, which is the threat the config check exists for. | Never let the baseline vouch for a transport key. Such keys must pass the inert allowlist on every run, whatever the baseline says: every `http.*` key (scoped or not, because `http.sslCAInfo`, `http.curloptResolve` and `http.extraHeader` are not pinned either), `url.*`, `credential.*`, `protocol.*`, `remote.*` except the allowlisted origin url and fetch, and `include*` (already done). Keys outside those families are either pinned on the command line or never read by the five commands the step runs, so the baseline can keep admitting them. That keeps the operator keys F-009 needed. Add a two-run test: run N plants `http.https://github.com/.proxy`, and run N+1 must record `push-config-refused`. The stronger option is to take the baseline at `bots enable`, bound to the approval, and not per tree. That still leaves a planted key in the shared file, so the family rule is needed either way. |
| F-012 | P2 | `runtime/lib/runner.ts` (resume reads `readConfigBaseline`) | Builder's open item. A resumed run trusts the baseline file under `pr-config-baselines/`. The digest has no secret in it, so anything running as the user that can write the state root can add the digest of a hostile entry. | I rate it P2, conditional on F-011's fix. The file lives in the state root, in the same trust class as the approval records, the needs-you items and the run token file. A process that can write there can already forge an approval or answer, or read the token directly. Once transport families never pass through the baseline, a forged file can only admit keys that are pinned or unread, so rewriting it gains nothing. Before that fix, F-011 already gives a bot the same result without touching the state root. An HMAC with a key from the credential store would not add separation, because no store on this host is closed to a same-user process: the file vault is a 0600 file under the state root. | No change needed beyond F-011. Optional tidy-up: keep the digest list inside the parked needs-you item, which is already the trusted source a resume reads, and drop the separate file. That also removes F-013's orphans. |
| F-013 | P2 | `runtime/lib/runner.ts` (the refusal returns after `createBotWorktree`, such as `read-only-unconfined` and the metered-key refusals; parked trees whose item expires or is dropped) | A baseline file is removed only after the step runs on a run that did not park. A run that refuses after its tree is made, or a parked tree that is never resumed, leaves the file behind. | The file holds digests only, no values, and only a resume of the same tree path and branch reads it. A fresh tree overwrites its own. The cost is litter in the state root, not exposure. | Remove the file wherever the tree is settled (`settleUnusedTree` and the refusal paths), or sweep `pr-config-baselines/` the way `sweepRunTokens` sweeps token files. |

### Second re-check runs

- `npx vitest run --no-coverage tests/pull-request.vitest.ts tests/runner.vitest.ts tests/github-app.vitest.ts tests/bot-check.vitest.ts tests/delivery.vitest.ts`: `Test Files 5 passed (5), Tests 232 passed (232)`.
- `npm run typecheck`: exit 0.
- F-011 probe output, quoted: `run N own check: http.https://github.com/.proxy`, `run N+1 check with its baseline: null`, `effective sslVerify for the push: false`, `mitm saw: ["CONNECT github.com:443 HTTP/1.1","CAPTURED x-access-token:<token>", ...]`, `issued token matches capture: true`. The token, issued by the loopback fake, is redacted here.

Open after second re-check: P0 F-011. P2 F-005 (macOS part), F-010, F-012, F-013.

## Third re-check of 3aba2b3aa4d, merge 70246e702b3 and f061f92eda8

Reviewed `git diff 662a2cb8479..3aba2b3aa4d` (the F-011 fix) and `git diff 70246e702b3..f061f92eda8` (the notice id and comparing every run). For the merge `70246e702b3`, I read only this child's lines in `runner.ts` against the integration side `5960b41cef6`. Every probe ran with tsx against the worktree's `lib/pull-request.ts`, with a throwaway state root under the scratchpad set as `SKILLED_BOTS_STATE_ROOT`, and the folder was removed afterwards.

### Status

| ID | Status | Evidence |
|----|--------|----------|
| F-011 | Fixed | My two-run theft, rerun through the real `deliverPullRequest`: run N plants `http.https://github.com/.proxy` and `.sslVerify=false` in the shared config, and run N+1 takes its baseline the way the runner does. Result: `refused` / `push-config-refused` / detail `http.*.proxy`, with `fake API requests: 0`, so nothing was minted. `TRANSPORT_KEY` is matched before the baseline is consulted. An uppercase `[HTTP "https://github.com/"] PROXY` section is listed by git as `http.https://github.com/.proxy` and refused. The old-style `[http.https://github.com/]` section is a config parse error, so the listing fails and the step refuses. Unscoped `http.cookieFile`, `http.sslCAInfo` and `http.curloptResolve` are refused even when they are in the baseline. Shared-config drift during a run refuses that run's push as `push-config-changed`. The new test "never lets transport keys an earlier run planted in the shared config into a later push" covers the two-run case. |
| F-010 | Fixed | The runner passes `stopping: () => processStopping() !== null` and also checks `stoppingAfterEvent` before the step. The three spawn tests cover a signal while the token is held (token file gone, remote empty, no create call, the process dies by `SIGTERM`), a signal before the step (`pr-skipped: stopping`, no API request) and a drain signalled during its first push (one stub run, the second request left in the inbox, no push). "Dies by `SIGTERM`" is the single re-raise, and an empty remote with 0 create calls is the "no push". |
| F-012 | Closed, accepted P2 | Now that transport keys never pass through a baseline, a forged baseline file can vouch only for keys that are pinned on the command line or never read by the step's git commands. The file is in the same trust class as the approvals and the token file. No action needed. |
| F-013 | Fixed | `sweepConfigBaselines` runs at every `runBot` start and removes a file whose `treePath` is gone or that does not read. A parked tree still exists, so its baseline stays. One harmless edge: a concurrent run's sweep can, in a tiny window, remove another run's in-flight temp file. That run then records `pull-request-baseline unwritten`, its in-memory baseline still holds, and only a later resume falls back to the strict list, which fails closed. |
| F-005 | Open, P2 (unchanged) | macOS part untested. |

### Hunt for transport keys the rule still misses

Each key below was planted by an earlier run, so it sits in the next run's baseline. None of them reaches the push or its credential:

| Key | Result | Why it is not a hole |
|-----|--------|----------------------|
| `ssh.variant` | passes | ssh is never reached: the pins set `protocol.allow=never` with only https allowed, and every `protocol.*` and `url.*` key is refused. |
| `gpg.ssh.defaultKeyCommand` | passes | Nothing signs: `--no-signed`, `push.gpgSign=false`, and the subject is read with `cat-file`. |
| `uploadpack.packObjectsHook`, `receive.denyCurrentBranch` | pass | These are server-side keys, read by GitHub's receive-pack, never by a push client. |
| `transfer.bundleURI`, `fetch.bundleURI`, `push.negotiate`, `push.pushOption` | pass | At most `push.negotiate` starts a negotiate-only fetch to the same URL. It inherits the pins through `GIT_CONFIG_PARAMETERS`, and the helper answers only `https://github.com/<identity>`, so a bundle URI elsewhere gets no token. |
| `core.alternateRefsCommand` (with an alternate added) | passes | A pinned push with this key and `push.negotiate=true` exited 0, and the command did not run (no marker). |
| `extensions.partialClone`, `core.worktree` | pass | A lazy fetch would go to origin, whose URL must already name the run's own repository. The push never reads the work tree. |
| env `GIT_SSH_COMMAND`, `GIT_SSH`, `GIT_PROXY_COMMAND`, `GIT_CONFIG_PARAMETERS`, `GIT_CONFIG_COUNT`, `GIT_EXEC_PATH`, `SSL_CERT_FILE`, `CURL_CA_BUNDLE`, `https_proxy` | dropped | `transportEnv` returned only `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_NOSYSTEM`, `GIT_TERMINAL_PROMPT`, `HOME`, `PATH` and the two pins, so the env stays scratch. |

### Test-only seams

`pushUrl` and `beforeResultEvent` live only on `RunBotInput`. `bin/bots.cjs` passes neither. The request drain's `runOptions` is `Pick<RunBotInput, 'guard' | 'buildCommand' | 'minuteMs'>`. No BOT.md key maps to either. Only `tests/support/pr-signal-driver.cjs` sets them. Neither is reachable from production.

### Merge

The merge kept the integration branch's signal handler (`markProcessStopping`, `processStopping`, `endChildGroup`) and this child's step block. They join in one place: the step skips on `stoppingAfterEvent` or `processStopping()`.

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-014 | P1 | `runtime/lib/runner.ts` (baseline taken and compared for every run, the drift notice); `spec.md` REQ-007; `acceptance-criteria.md` AC-007 | f061f92eda8 compares every run, opted-in or not. It writes a baseline file for every worktree run, lists the checkout config for every shared run, and raises a `<runId>.config-changed` inbox item for any bot that writes git config. REQ-007 still says "A bot without `deliver: pull-request` behaves exactly as before". The new test "tells a local-only run that failed and wrote the shared config with both notices, though it does not opt in" asserts the opposite. | The spec and the code disagree on a P1 requirement, and the closure gate (AC-007) is marked Met against wording that no longer holds. This is the coordinator's design choice, so the fix is documentation, not code. | Amend REQ-007 to say that a non-opted bot's run is unchanged except that a write to the repository's git config is reported in the inbox. Add an AC row for that notice, and record the decision. Or limit the comparison to opted-in bots again. |
| F-015 | P2 | `runtime/lib/runner.ts` (the `changedKeys` refusal and notice) | Any shared-config change refuses the push and raises an item, even an inert one the step's own check passes. Probe: `git branch --set-upstream-to=main` in the bot tree drifted `["branch.*.remote","branch.*.merge"]`, while `checkoutConfigProblem` with the same baseline returned `null`. A bot that runs `git checkout -b x origin/...` (auto setup merge) or sets its upstream loses its PR and raises an item every run. The notice also blames the bot for changes made by a concurrent run or by the operator during the run. | This is noise and a lost PR on a plausible path. It is not a security hole. | Exempt the run's own `branch.<its-branch>.*` keys from both the refusal and the notice, comparing the runner-named branch case-sensitively. Those keys cannot redirect a push that uses an explicit URL and refspec. Keep reporting `branch.<other>.*` (for example `branch.main.pushRemote`), because those steer the operator's own `git push` and `git pull`. For the refusal, push-blocking needs only the step's own rule (transport keys, includes, non-inert added keys). The drift notice can stay broader. Reword the notice to "changed during run X" instead of "Bot X wrote". |

### Third re-check runs

- `npx vitest run --no-coverage tests/pull-request.vitest.ts tests/runner.vitest.ts tests/runner-kill.vitest.ts tests/github-app.vitest.ts tests/bot-check.vitest.ts tests/delivery.vitest.ts tests/request-queue.vitest.ts`: `Test Files 7 passed (7), Tests 305 passed (305)`.
- `npm run typecheck`: exit 0.
- Comment hygiene on the new code lines: no spec paths, phase numbers or finding ids.

Open after third re-check: P1 F-014. P2 F-005 (macOS part), F-015.

## Fourth re-check of b4a30fb9bd2 (after merge 4b5fb764af3)

A narrow check of `git diff 4b5fb764af3..b4a30fb9bd2`. Every probe ran with tsx against the worktree's `lib/pull-request.ts`, with a throwaway state root under the scratchpad set as `SKILLED_BOTS_STATE_ROOT`, and the folder was removed afterwards.

### Status

| ID | Status | Evidence |
|----|--------|----------|
| F-014 | Fixed | The baseline is taken, kept and read on resume only when `definition.pullRequest` is set. The tree-less baseline is gone, and the comparison runs only for a tree with a baseline. REQ-007 is unchanged and now true. AC-007 and the guide match it, and the every-run comparison is recorded as a proposed follow-up in `implementation-summary.md`. |
| F-015 | Fixed | The drift comparison no longer refuses the push. Only the step's own check does. `sharedConfigChanges` skips `branch.<own>.*`, with the subsection compared exactly against the runner-given `tree.branch`, case-sensitive. The notice reads "This repository's git config changed during run <id> of bot <bot>". |

### The security property, now that drift does not refuse the push

- **Two-run token theft, rerun once more:** `refused` / `push-config-refused` / `http.*.proxy`, with `fake API requests: 0`. Transport keys are refused by the step itself whatever the baseline says, so dropping the drift refusal loses nothing here.
- **Keys planted in the same run are still refused by the step's check:**
  - `core.fsmonitor=/tmp/x` gives `core.fsmonitor`.
  - `push.followTags=true` gives `push.followtags`.
  - `submodule.recurse=true` gives `submodule.recurse`.
  - `branch.<own>.pushRemote` gives `branch.<own>.pushremote`.

  Each one stays a refusal, not just a notice.
- **Keys planted in an earlier run pass the step only when they are outside the transport families.** Those are pinned on the command line (hooks, fsmonitor, signature programs, signing, submodule recursion, tag following) or never read by the push. I verified this key by key in the third re-check and stand by that table.
- **Own-branch keys cannot steer the push:**
  - I set `branch.bots/fix.remote` and `branch.bots/fix.pushRemote` to another bare repository, plus `remote.pushDefault` to it and `push.default=upstream`.
  - The pinned push exited 0 and wrote `refs/heads/bots/fix` only to the explicit URL. The other repository received nothing.
  - An explicit URL and refspec make git ignore all of those keys.
- **The exemption cannot be stretched to another branch.** The bot's tree was named `bots/a.b`, a dotted name, and these keys were planted in its run:
  - `branch.bots/a.b.merge`
  - `branch.bots/a.merge`
  - `branch.bots/a.b.c.merge`
  - `branch.bots/a.B.merge`
  - `branch.main.pushRemote`
  - `branch.bots/a.b/x.remote`

  Only the exact `branch.bots/a.b.merge` was left out. Every other key was reported (shown masked as `branch.*.merge`, `branch.*.pushremote`, `branch.*.remote`). Git variable names cannot contain a dot, and the subsection is the text between the first and last dot, so a prefix, a suffix or a case change never matches. The branch name is the runner's, and `BRANCH_NAME_PATTERN` admits no quote or backslash, so subsection quoting cannot play a part.

### New finding

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-016 | P2 | `runtime/lib/pull-request.ts` `ownBranchKey` and `sharedConfigChanges`, with `BRANCH_UPSTREAM_KEY` | The exemption covers every `branch.<own>.*` key, values included. A bot can set `branch.<own>.remote=https://evil.example/x.git`. The step's check passes it (it is an upstream key), and the notice leaves it out. Probe: step check `null`, drift notice `[]`. The bot's branch stays in the operator's repository after the run. | The PR push is not affected (confirmed above). But if the operator later checks out the bot's branch and runs `git pull`, git fetches and merges from the attacker's URL, and `git push` would go there too, with nothing telling the operator. That steers the operator's own git commands, not the token. `branch.<own>.pushRemote` is refused by the step, but it is also missing from the notice. | Exempt only `branch.<own>.merge`, and `branch.<own>.remote` when its value is a configured remote name with no `/` or `:` (such as `origin` or `.`). Keep reporting a URL-valued remote and any `pushRemote`, `rebase` or other variable of the own branch. Add a probe-style test that plants a URL-valued own-branch remote and expects the notice. |

### Fourth re-check runs

- `npx vitest run --no-coverage tests/pull-request.vitest.ts tests/runner.vitest.ts tests/github-app.vitest.ts tests/bot-check.vitest.ts`: `Test Files 4 passed (4), Tests 216 passed (216)`.
- `npm run typecheck`: exit 0.
- Comment hygiene on the new code lines: no spec paths, phase numbers or finding ids.

Open after fourth re-check: P0 none, P1 none. P2 F-005 (macOS part), F-016.

COUNTS p0=0 p1=0
