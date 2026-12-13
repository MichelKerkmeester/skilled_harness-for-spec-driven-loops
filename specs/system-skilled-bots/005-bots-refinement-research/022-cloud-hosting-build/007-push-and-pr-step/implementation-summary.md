---
title: "Implementation Summary: Phase 7: push-and-pr-step"
description: "A bot that declares deliver: pull-request now ends a completed run by pushing its own worktree branch with the App token and opening one App-authored pull request, or finding the open one its push updated. The record and the run's message carry the link."
trigger_phrases:
  - "push and pr step implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step"
    last_updated_at: "2026-12-13T02:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the push and pull request step, its opt-in and its record line"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-007"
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
| **Spec Folder** | 007-push-and-pr-step |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

A bot run used to end with commits on its worktree branch and nothing more. A bot that opts in now ends each completed run with one reviewable pull request, opened by the GitHub App from 006.

- BOT.md takes `deliver: pull-request` with a required `base` branch. `deliver` takes no other value (`deliver-invalid`). A missing base is `base-missing`, an unsafe one `base-invalid`, a base without `deliver` is `base-needs-deliver`, and `isolation: shared` beside it is `deliver-needs-worktree`. A bot that does not opt in parses to the same definition as before, with no new field. The approval digest is a hash of the whole BOT.md, so the two keys are covered with no digest change.
- `pull-request.ts` runs after a completed run, before the tree is settled. It reads the bot's branch from the runner's tree handle, never from the tree. It refuses the base branch, `main`, `master` and the remote's default branch with `push-protected-branch`. It counts commits past the tree's base commit and records `pr: none (no commits)` when there are none, with no mint and no push. Otherwise it mints through `withRunToken`, calls `ensureRunToken` before the push and again before the API calls, pushes `refs/heads/<branch>:refs/heads/<branch>` with no plus sign, lists open pull requests for `owner:branch` into the configured base, and opens one only when none is open. The pull request title is the tip commit's subject, read with `git cat-file commit` and parsed in the step, before the mint. A list entry that does not read as a pull request fails the step rather than risk a duplicate.
- The transport trusts nothing the bot could edit. Git runs with an environment built from a short list (PATH, HOME, the locale, TMPDIR, USER, LOGNAME), so `SKILLED_BOT_RUN_ID`, `AI_SESSION_CHILD`, proxy and askpass variables never reach it. It adds `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_TERMINAL_PROMPT=0` and the two pins the helper reads. Every git command of the step carries `gitPins`: `core.hooksPath=/dev/null`, empty `core.fsmonitor`, `core.sshCommand` and `core.askPass`, `protocol.allow=never` with only `protocol.https.allow=always` (`protocol.file.allow` is `always` only when a test sets `pushUrl`, `never` otherwise), `protocol.ext.allow=never`, every `gpg.*program=false`, `log.showSignature=false`, `submodule.recurse=false`, `push.recurseSubmodules=no`, `push.followTags=false` and `push.gpgSign=false`. The push adds the helper reset, the bots helper, `credential.useHttpPath=true`, `http.sslVerify=true`, `http.proxy=` and `https.proxy=`, and passes `--no-recurse-submodules`, `--no-follow-tags` and `--no-signed`. The URL is built from the run's identity (`https://github.com/<owner>/<name>.git`), never read from a remote, and no remote config is written.
- A bot tree is a linked worktree that shares the operator checkout's config. So when the runner makes the tree, before the child starts, it takes a baseline of the checkout's config with `git config --list -z --show-scope`: one SHA-256 digest per entry of scope, name and value, so no value is copied to disk. It holds the baseline in memory for the step and keeps it in the identity's state (`pr-config-baselines/`, outside the tree) for a resumed run, which reads the one its first run kept. The file records its tree's path and is removed at the end of every run whose tree does not wait for an answer. Every run start also sweeps the folder of files whose tree is gone or that do not read, so a run refused after its tree was made leaves nothing behind for long.
- A baseline only says what the shared config held when the tree was made, which an earlier run may have written. So it never vouches for a transport key: every `http.*` key (URL-scoped ones outrank the plain command-line pins), `url.*`, `credential.*`, `protocol.*`, `remote.*`, `core.sshCommand`, `core.gitProxy` and `core.askPass`. On every run, the only such keys that pass are `remote.origin.url` naming the run's own repository on GitHub and `remote.origin.fetch` in clone form.
- After every run of an opted-in bot, the runner compares the repository-scope config with the baseline the bot took when its tree was made. A key added or changed during the run raises one failure-notice inbox item naming the keys and the run ("This repository's git config changed during run <id> of bot <bot>"). Nothing is reverted, and the comparison blocks no push: whether the push may go is the step's own check below. Keys are shown as section and name, with any subsection (which the bot chose) replaced by `*`, so no bot text reaches the item. Only the upstream of the run's own branch, matched exactly against the branch the runner named the tree with, is left out: `branch.<its branch>.merge`, and `branch.<its branch>.remote` when its value is a plain remote name whose URL entry the baseline already held, such as `origin`. A URL-valued `.remote`, any `.pushRemote`, `.rebase`, `.description` or other variable of that branch is told, because it can send the operator's own push or pull somewhere new, and so are another branch's keys, such as `branch.main.pushRemote`. The push itself stays governed by the step's own check. The item's id is the run id followed by `.config-changed`, so a local-only bot's first-failure notice, whose id is the run id, is still raised for the same run. The needs-you schema requires an item's id to equal its run id and to be a safe path segment, so the item's run id carries the same suffixed id, as the listener notices do, and the question names the real run. A parked run raises no item; its resume compares against the same kept baseline and raises it. A bot that does not opt in takes no baseline and is not compared, as REQ-007 requires.
- Before any mint, the step reads the config again as the push reads it (repository and worktree files and anything they include, no system or global config). An entry in the baseline passes, counted, so a repeated value is not passed by the operator's single copy. An `include.path` or `includeIf` key is refused wherever it came from. Any entry the run added or changed in worktree scope is refused, and one in repository scope (`push-config-refused: <key>`) must be on an allowlist: `core.repositoryformatversion`, `core.filemode`, `core.bare`, `core.logallrefupdates`, `core.ignorecase`, `core.precomposeunicode`, `core.symlinks`, `extensions.worktreeconfig`, `extensions.objectformat`, `user.name`, `user.email`, `branch.<name>.remote` and `.merge`, `remote.origin.url` only when it names the run's repository on GitHub, and `remote.origin.fetch` only as `+refs/heads/*:refs/remotes/origin/*`. With no baseline, every entry is held to the allowlist. The pins are a second layer under it.
- Before the step runs, the runner ends what the run left: the child's process group and the postcheck's, each only when its start token was read and `childGroupAlive` holds, so a reused group number is never signalled. On Linux it also SIGKILLs every process whose `/proc/<pid>/environ` carries `SKILLED_BOT_RUN_ID=<run id>`, which finds one that left the group with `setsid`. On macOS that scan is skipped, because no process environment can be read there without a tool that prints it.
- A throw inside the step, such as a token file that cannot be written, is caught by the runner and recorded as `pr-failed: pr-step-threw: <message>`, and the run keeps its own exit.
- The runner is wired to the signal handler's stopping state. It skips the step when the process is already stopping after the result event, passes `stopping: () => processStopping() !== null` into the step, which asks it once just before the mint, and the step treats the token hold's `process-stopping` refusal as the same skip. Each records `pr-skipped: stopping`. A signal while the token is held is the hold's and the handler's: the hold removes its file, the handler closes the run as `runner-killed` and the process dies by the signal.
- The bot checker fails a bot that declares `deliver: pull-request` in a repository whose `bots/config.json` has no `github` block, as the hard invariant `deliver-github-unconfigured`, with its own defect fixture.
- The run record's evidence gains `pullRequest`: state (`opened`, `updated`, `none`, `refused`, `failed`), reason, detail, branch, base, whether the branch was pushed, and the number and URL. `pullRequestLine` turns it into one line, such as `pr: opened #1 <url>`, `pr: none (no commits)` or `pr-failed: push-failed: <git's reason>`. The delivery message carries that line, so a chat-linked bot sends the link. A record without the field reads as before.
- A refusal or failure never changes the run's exit, and the commits stay on the local branch. A failed run, or one that parked a question, records `pr: none (run not completed)`.
- `tests/support/fake-github.ts` now lists open pull requests filtered by `head` and `base` and can refuse the create call. The codex stub takes `STUB:commit=<file>`, which commits a file in its working folder, and `STUB:detached=<seconds>`, which starts a sleeper in a session of its own.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts` | Created | The step: commit check, protected-branch refusal, config allowlist, pins, plumbing subject read, push, list and create, and the stopping check |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | The `pushUrl` and `beforeResultEvent` test seams, the child and postcheck kept for the leftover kill, the Linux marker scan, the config baseline and comparison for opted-in bots, the stopping skip, and the step call, its throw caught, before the tree is settled |
| `.skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts` | Modified | `raiseFailureNotice` takes an optional notice id and question, for a notice about a run that is not its failure |
| `.skilled/skills/system-skilled-bots/runtime/tests/support/pr-signal-driver.cjs` | Created | Runs a bot or a drain in its own process with a bare repository as the push URL, so a test can signal it |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | The `deliver-github-unconfigured` hard invariant |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/deliver-github-unconfigured/` | Created | Its defect fixture: the clean checkout plus one opted-in bot |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/README.md` | Modified | The fixture's tree line and table row |
| `.skilled/skills/system-skilled-bots/runtime/tests/bot-check.vitest.ts` | Modified | The fixture in the defect map |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `deliver` and `base`, their refusals, and the exported branch-name pattern |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | `PullRequestEvidence`, its validation, and `pullRequestLine` |
| `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts` | Modified | The pull request line in the run's message |
| `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts` | Created | 28 cases through the runner and on the step, the three signal cases included |
| `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts` | Modified | Two cases for the `deliver` key |
| `.skilled/skills/system-skilled-bots/runtime/tests/support/fake-github.ts` | Modified | List open pulls by head and base, refuse a create, hold a re-mint |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modified | `STUB:commit=<file>`, `STUB:detached=<seconds>` and `STUB:git-config=<key>=<value>` |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 9.5 on the opt-in, the record lines and the refusals. Section 9.4 no longer says no step pushes |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

I read 006's seams first, then measured the baseline of the eight test files this change could reach. I built the definition field, the record shape, the step, the runner call and the message line, writing the tests beside each. To check that the guards bite, I disabled three by hand: the helper-list reset, the protected-branch check and the config preflight. Three cases failed, and all passed again once restored. I did the same for the group kill, and its case failed without it. No real remote, App, key or token was used: the remote is a local bare repository and the API is the loopback fake.

The review (`review/review.md`) found three P0 holes, one P1 root cause and four P2s. I wrote a test per hole first and ran it against the reviewed code: the submodule `receivepack` probe, the forged-signature `gpg.program` probe and the `push.followTags` tag probe each failed there (two markers created, one tag pushed), and so did the setsid and postcheck leftover test (two live processes). Then I replaced the denylist with the allowlist, added the pins to every git command, moved the subject read to `git cat-file` before the mint, added the push flags, filtered the list by base, caught a throw in the runner, extended the leftover kill and added the checker invariant. A second test runs the pinned push and the subject read on a hostile checkout past the preflight, to show the pins hold alone. With the push flags and their pins removed by hand it failed (`Pushing submodule 'sub'`), and it passed once restored.

The fourth round merged the integration branch with the runner signal handler, keeping both sides of the three conflicts, and wired the stopping state into the step in the merge commit with its three combined tests. A driver runs those cases in a process of their own, because the CLI would build the real GitHub URL. A second commit gave the config-change notice its own id and ran the comparison for every bot. With the stopping wiring and the notice id removed by hand, the signal-before-the-step case and the both-notices case failed; with them restored, the whole named set passed.

The fifth round merged the integration branch again, whose only conflict was the guide's version line, and answered the third re-check. The comparison is limited to opted-in bots again, as REQ-007 requires, and the every-run comparison is recorded below as a proposed follow-up. The run's own branch keys are left out of the comparison, the comparison no longer blocks the push, which only the step's own check does, and the notice says the config changed during the run. With the opted-in guard on the baseline and the branch exemption removed by hand, the no-opt-in case and the own-upstream case failed.

The sixth round narrowed the own-branch exemption to the run's upstream: its `merge` key, and its `remote` key only when it names a remote the baseline had. The stub's `STUB:upstream=<remote>` now writes those two keys, so one case sets `origin` and raises nothing while another sets a URL and raises the item.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Push to a URL built from the identity, not to `origin` | A bot can rewrite the remote during its run. The identity was resolved before the run started |
| A `pushUrl` input on `runBot` as the test seam | The same shape as `namingScript`: only tests set it, so a bare repository stands in for GitHub |
| An allowlist of inert checkout keys, not a denylist of risky ones | Git has many keys that start a program or widen a push, and a new release can add more. A denylist missed three in one review pass. Operator settings belong in global config, which the push never reads |
| Pins on every git command as well | A second layer: if a key ever slips past the allowlist, the command line still outranks it for the keys known to run programs |
| Read the config listing without the pins | Pins on the command line list as config of their own. Reading config starts no program |
| Trust only the config that was there before the bot ran | A bot tree shares the operator checkout's config, so an allowlist over the whole of it refused ordinary operator keys, `speckit.worktreeBase` among them, and no bot on such a checkout could open a pull request. A baseline taken before the child starts separates the operator's keys from the run's |
| Digests in the baseline, not values | An operator's config can hold a credential in a value, and the baseline must not copy it to disk |
| Includes refused even from the baseline | The file an include names can change after the baseline, so its content cannot be trusted by name |
| No baseline vouches for a transport key | The baseline of run N+1 holds whatever run N wrote. A URL-scoped `http.<url>.sslVerify` or `.proxy` outranks the command-line pins, and the review reproduced the token captured through such a proxy |
| Report a shared-config change, never revert it | The operator's file is theirs to fix. An item that names the keys, with bot-chosen subsections masked, is enough to act on |
| The baseline stays a state file, not a field of the parked item | Needs-you items take a fixed key set and are rewritten across a chain of resumes, so carrying digests there means a schema change in a shared module. The file is swept by tree instead |
| The file transport only for a test `pushUrl` | Production pushes https only. A local bare repository is the test stand-in, and only the test seam can name it |
| Kill setsid leftovers by the run marker on Linux only | Linux exposes a process environment in `/proc` without a tool that prints it. On macOS the only route is `ps -E`, which prints other processes' environments, keys included |
| `deliver-github-unconfigured` as a hard invariant | Such a bot can only ever record a failed step, the same weight as `isolation-undeclared` |
| Update means find the open pull request and let the push update it | GitHub moves an open pull request with its head branch, so no second call is needed. No create call is made when one is open |
| Only completed runs push | A failed or parked run has not finished its work. The record says `pr: none (run not completed)` |
| End the child's group, never refuse because of it | A CLI that leaves a helper process running would otherwise block every pull request. A group whose number was reused is left alone |
| `main` and `master` always count as default branches | The remote's default is known only when the checkout has `origin/HEAD`, and a push must never reach either by accident |
| The record line lives in `run-record.ts` | Delivery reads it without loading the step and the token code |
| Whole suite not run here | The builder brief reserves the whole vitest suite for the coordinator's merge gate, so the plan's T001 and T009 whole-suite runs were replaced by the targeted files |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Baseline | Pass | Before any edit: `definition`, `delivery`, `runner`, `isolation`, `github-app`, `run-record`, `bot-check`, `approval` vitest files: 297 passed (297), 8 files |
| Targeted, final | Pass | The baseline's eight files plus `pull-request`, `import-closure` and `repo-config`: 357 passed (357), 11 files, exit 0. The baseline's eight files now hold 299 (+2, the new `deliver` cases), `pull-request` holds 12 new cases and `import-closure` with `repo-config` holds 46, measured after the change only |
| Phase tests | Pass | `tests/pull-request.vitest.ts`: 12 passed (12) inside the first build's final run |
| Review fixes, before | Fail as expected | The four new regression cases against the reviewed code: submodule `receivepack` marker created, `gpg.program` marker created, tag `refs/tags/v9.9.9` pushed, two leftover processes alive. 4 failed (4) |
| Review fixes, after | Pass | The same eleven targeted files: 366 passed (366), 11 files, exit 0, +9 over 357: `pull-request` 20 (+8) and `bot-check` +1 for the new fixture |
| Config baseline, before | Fail as expected | The operator-config case with the runner passing no baseline: 1 failed (1), the step refused the operator's `speckit.worktreebase` |
| Config baseline, after | Pass | The eleven targeted files: 368 passed (368), exit 0, +2 over 366 (the operator-config and include and worktree-scope cases); `npm run typecheck` exit 0 |
| Transport keys, before | Fail as expected | With the transport rule disabled by hand, run N+1 of the two-run case opened its pull request under run N's planted `http.*.proxy` and `http.*.sslverify`. With the change report also disabled, run N was not refused as `push-config-changed` |
| Transport keys, after | Pass | Third round: run N refused `push-config-changed: http.*.proxy, http.*.sslverify` with an inbox item (fifth round: refused by the step's own check as `push-config-refused: http.*.proxy`, with the same item), run N+1 refused `push-config-refused: http.*.proxy` before any request to the fake. `pull-request`, `runner`, `github-app`, `bot-check` and `delivery`: 233 passed and 1 failed (234), the failure a test expecting the unmasked `remote.origin.url`; with the expectation set to `remote.*.url`, `pull-request` alone 24 passed (24). Typecheck exit 0 |
| Pins hold alone | Pass | With `--no-recurse-submodules`, `--no-follow-tags`, `--no-signed` and their three pins removed by hand, the pinned-push case failed (`Pushing submodule 'sub'`), and it passed once restored |
| Guards bite | Pass | With the helper reset, the protected check and the preflight disabled: 3 failed of the 3 cases run. With the group kill disabled: 1 failed (1). Each passes once restored |
| Typecheck | Pass | `npm run typecheck` exit 0 from the final state, after the review fixes |
| Quality gate | Pass | `quality-gate.cjs --files` over the nine first-build code files: 0 findings. After the review fixes, over the eight files they touched: 0 findings, `p0_blocking: 0`, `p1_open: 0` |
| Signal and notice, before | Fail as expected | With the stopping skip, the stopping callback, the refusal mapping and the notice id removed by hand: 2 failed (the signal-before-the-step case recorded `failed`, not `skipped`; the both-notices case found one item, not two) |
| Merge commit | Pass | After the merge of the integration branch with the stopping wiring and the three signal cases, before the notice change: `pull-request` and `runner-kill` 36 passed (36), exit 0; typecheck exit 0 |
| Fifth round, before | Fail as expected | With the baseline taken for every tree run and the own-branch exemption removed by hand: 2 failed (the bot that does not opt in raised an item; the run that set its own upstream raised one) |
| Sixth round, before | Fail as expected | With the exemption widened back to every key of the run's own branch: 1 failed, the URL-valued `.remote` raised no item (`item-missing`) |
| Sixth round, after | Pass | `pull-request`, `runner`, `github-app` and `bot-check`: 4 files, 216 passed (216), exit 0; `npm run typecheck` exit 0 |
| Sixth round, merge | Pass | After merging the integration branch at `6c06dc13259` (web push, Teams, listener health and the iMessage channel): `pull-request`, `runner`, `runner-kill`, `github-app`, `bot-check`, `delivery`, `request-queue` and `routine-state`: 8 files, 336 passed (336), exit 0; `npm run typecheck` exit 0 |
| Fifth round, final | Pass | `pull-request`, `runner`, `runner-kill`, `github-app`, `bot-check`, `delivery`, `request-queue` and `routine-state`: 8 files, 335 passed (335), exit 0; `pull-request` alone 30 passed (30). `npm run typecheck` exit 0 |
| Named set, fourth round | Pass | `pull-request`, `runner`, `runner-kill`, `github-app`, `bot-check`, `delivery` and `request-queue`: 7 files, 305 passed (305), exit 0; `pull-request` alone holds 28. `routine-state` 23 passed (23). `npm run typecheck` exit 0. `pgrep -f codex-stub.cjs` found nothing afterwards |
| Diff checks | Pass with one noted match | CHK-013 and CHK-030 print nothing, on the first build and on the review fix diff. On the fix diff CHK-011 prints nothing. CHK-011 prints one line, `'X-GitHub-Api-Version': '2022-11-28'`, where `022-` is part of GitHub's API version date |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live push.** The real App and branch rules are operator action OA5. Only the bare repository and the fake were pushed to and called, so the bots helper never answered a real `https://github.com` push here. The helper's answer under the step's exact command line and environment is tested with `git credential fill`.
2. **The token file is reachable by the same OS user.** The token exists only after the child ends, and the child's and the postcheck's groups are ended first, plus, on Linux, every process carrying the run marker. A process that left the group and scrubbed its environment, a setsid escapee on macOS, or any other process of the user can still read the 0600 file during the push. Real separation needs another user or a sandbox.
3. **The remote's default branch is known only through `origin/HEAD`.** A checkout without it is protected by the base, `main` and `master` only. Branch rules on GitHub stay the real gate.
4. **An operator include stops the step.** An `include.path` or `includeIf` in the checkout's config refuses the step even when it was there before the run. The refusal names the key.
5. **The setsid kill is verified only on its macOS branch here.** The Linux `/proc` scan has no run on this machine. The test asserts it only on Linux.
6. **A kept baseline file is still a file of the same user.** A bot running as the operator could rewrite it between a parked run and its resume, and a resumed run trusts it for every key but the transport keys. A fresh tree's baseline is held in memory, out of the bot's reach.
7. **Operator transport keys stop the step.** A second remote, `http.postBuffer` or any other `http.*`, `url.*`, `credential.*` or `protocol.*` key in the checkout's config refuses every push, even when the operator set it.
8. **The shared-config comparison cannot tell who wrote a key.** Another bot running at the same time, or the operator editing the file during the run, reads as this run's change and raises the item.
9. **Any other added key raises the item.** Only the run's own upstream is left out of the comparison, so a bot that sets another harmless key, such as `user.name` in the shared config, raises the inbox item even though the push passes it.
10. **A bot that does not opt in is not watched.** Its run can change the operator's repository config with no notice, as before this phase.

### Proposed follow-up for the operator

Compare every run's effect on the operator's shared git config and raise a notice, not only an opted-in bot's. Any bot can change the operator's repository config: a bot tree is a linked worktree that writes the checkout's shared config, and a bot without a tree works in the checkout itself. In this phase's review the change was built for every run (`f061f92eda8`) and its test showed a local-only bot that does not opt in writing `core.fsmonitor=/tmp/run-me` into the checkout's config. It was taken back out because REQ-007 freezes a bot without `deliver: pull-request` to behave exactly as before. Building it needs REQ-007 amended and an acceptance row for the notice.

### Seams for the merge

- `RunBotInput.pushUrl` is a test-only seam beside `namingScript`. Production leaves it unset, and only it allows the file transport.
- The runner signal handler merged first, so this branch wired the stopping state, the guide row for `pr-skipped: stopping` and the three combined tests. `RunBotInput.beforeResultEvent` is a test-only seam beside `pushUrl`.
- The step needs `tree.baseCommit` to be a full commit id. A resumed tree whose record kept no base commit records `pr-failed: push-commits-unknown`.
- The whole bots vitest suite was not run here, per the builder brief. The fourth completion criterion in `goal.md` waits on the coordinator's merge gate.
- Files likely to conflict with sibling phases: `runtime/lib/runner.ts` (one import line each from `pull-request.js` and `run-control.js`, the baseline sweep beside `sweepRunTokens`, the `prBaseline` capture where the tree is made or reopened, the shared-config notice in the pull request block, `RUN_MARKER_ENV` in the dispatch import, the `pushUrl` input field, `endRunLeftovers` beside `signalGroup`, an optional `onSpawn` on `runPrecheck`, the `runChild` and `postcheckChild` captures, and one block before the tree is settled), `scripts/bot-check.cjs` (`HARD_INVARIANTS` and the per-bot checks), `tests/bot-check.vitest.ts` (`DEFECTS`), `runtime/lib/definition.ts` (`FRONTMATTER_KEYS`, the `BotDefinition` tail and the parser tail), `runtime/lib/run-record.ts` (`EvidenceLocations` and the validation before the delivery loop), `runtime/lib/delivery.ts` (one import and one line in `deliveryMessage`), `tests/support/fake-github.ts`, the codex stub, and `USER-GUIDE.md` (its version line and a new section 9.5).

<!-- /ANCHOR:limitations -->
