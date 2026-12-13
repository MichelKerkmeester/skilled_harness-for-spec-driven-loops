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
- `pull-request.ts` runs after a completed run, before the tree is settled. It reads the bot's branch from the runner's tree handle, never from the tree. It refuses the base branch, `main`, `master` and the remote's default branch with `push-protected-branch`. It counts commits past the tree's base commit and records `pr: none (no commits)` when there are none, with no mint and no push. Otherwise it mints through `withRunToken`, calls `ensureRunToken` before the push and again before the API calls, pushes `refs/heads/<branch>:refs/heads/<branch>` with no plus sign, lists open pull requests for `owner:branch`, and opens one only when none is open.
- The transport trusts nothing the bot could edit. Git runs with an environment built from a short list (PATH, HOME, the locale, TMPDIR, USER, LOGNAME), so `SKILLED_BOT_RUN_ID`, `AI_SESSION_CHILD`, proxy and askpass variables never reach it. It adds `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_TERMINAL_PROMPT=0` and the two pins the helper reads. The push command line clears the helper list, names the bots helper, and sets `credential.useHttpPath=true`, `http.sslVerify=true`, `http.proxy=`, `https.proxy=`, an empty `core.askPass`, `core.hooksPath=/dev/null` and `core.fsmonitor=false`. The URL is built from the run's identity (`https://github.com/<owner>/<name>.git`), never read from a remote, and no remote config is written.
- Before any mint, the step refuses (`push-config-refused`) a checkout whose own config holds an `http.*`, `url.*` or `credential.*` key, `core.askPass`, `core.gitProxy`, `core.sshCommand`, or a remote named after the push URL. Command-line values outrank the checkout's, but an `http.<url>.proxy` key would outrank the plain `http.proxy=` override, and git takes a remote named after a URL over the URL. That is why the preflight exists beside the pins.
- Before the step runs, the runner ends whatever is left in the child's process group. It checks the group with `childGroupAlive` and the child's start token first, so a reused group number is never signalled.
- The run record's evidence gains `pullRequest`: state (`opened`, `updated`, `none`, `refused`, `failed`), reason, detail, branch, base, whether the branch was pushed, and the number and URL. `pullRequestLine` turns it into one line, such as `pr: opened #1 <url>`, `pr: none (no commits)` or `pr-failed: push-failed: <git's reason>`. The delivery message carries that line, so a chat-linked bot sends the link. A record without the field reads as before.
- A refusal or failure never changes the run's exit, and the commits stay on the local branch. A failed run, or one that parked a question, records `pr: none (run not completed)`.
- `tests/support/fake-github.ts` now lists open pull requests filtered by `head` and can refuse the create call. The codex stub takes `STUB:commit=<file>`, which commits a file in its working folder.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts` | Created | The step: commit check, protected-branch refusal, transport pins and config preflight, push, list and create |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | The `pushUrl` test seam, the child kept for the group check, and the step call before the tree is settled |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `deliver` and `base`, their refusals, and the exported branch-name pattern |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | `PullRequestEvidence`, its validation, and `pullRequestLine` |
| `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts` | Modified | The pull request line in the run's message |
| `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts` | Created | 12 cases through the runner and on the step |
| `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts` | Modified | Two cases for the `deliver` key |
| `.skilled/skills/system-skilled-bots/runtime/tests/support/fake-github.ts` | Modified | List open pulls by head, refuse a create |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modified | `STUB:commit=<file>` |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 9.5 on the opt-in, the record lines and the refusals. Section 9.4 no longer says no step pushes |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

I read 006's seams first, then measured the baseline of the eight test files this change could reach. I built the definition field, the record shape, the step, the runner call and the message line, writing the tests beside each. To check that the guards bite, I disabled three by hand: the helper-list reset, the protected-branch check and the config preflight. Three cases failed, and all passed again once restored. I did the same for the group kill, and its case failed without it. No real remote, App, key or token was used: the remote is a local bare repository and the API is the loopback fake.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Push to a URL built from the identity, not to `origin` | A bot can rewrite the remote during its run. The identity was resolved before the run started |
| A `pushUrl` input on `runBot` as the test seam | The same shape as `namingScript`: only tests set it, so a bare repository stands in for GitHub |
| Refuse risky checkout config besides pinning it | `http.<url>.proxy` outranks the `http.proxy=` override, and a remote named after the URL outranks the URL, so pins alone leave a hole |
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
| Phase tests | Pass | `tests/pull-request.vitest.ts`: 12 passed (12) inside the final run |
| Guards bite | Pass | With the helper reset, the protected check and the preflight disabled: 3 failed of the 3 cases run. With the group kill disabled: 1 failed (1). Each passes once restored |
| Typecheck | Pass | `npm run typecheck` exit 0 from the final state |
| Quality gate | Pass | `quality-gate.cjs --files` over the nine changed code files: 0 findings, `p0_blocking: 0` |
| Diff checks | Pass with one noted match | CHK-013 and CHK-030 print nothing. CHK-011 prints one line, `'X-GitHub-Api-Version': '2022-11-28'`, where `022-` is part of GitHub's API version date |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live push.** The real App and branch rules are operator action OA5. Only the bare repository and the fake were pushed to and called, so the bots helper never answered a real `https://github.com` push here. The helper's answer under the step's exact command line and environment is tested with `git credential fill`.
2. **The token file is reachable by the same OS user.** The token exists only after the child ends, and the child's process group is ended first. A process that left that group, or any other process of the user, can still read the 0600 file during the push. Real separation needs another user or a sandbox.
3. **The remote's default branch is known only through `origin/HEAD`.** A checkout without it is protected by the base, `main` and `master` only. Branch rules on GitHub stay the real gate.
4. **The bot checker does not yet flag `deliver: pull-request` without a `github` block.** The run records `pr-failed: github-unconfigured` instead.

### Seams for the merge

- `RunBotInput.pushUrl` is a test-only seam beside `namingScript`. Production leaves it unset.
- The step needs `tree.baseCommit` to be a full commit id. A resumed tree whose record kept no base commit records `pr-failed: push-commits-unknown`.
- The whole bots vitest suite was not run here, per the builder brief. The fourth completion criterion in `goal.md` waits on the coordinator's merge gate.
- Files likely to conflict with sibling phases: `runtime/lib/runner.ts` (one import line each from `pull-request.js` and `run-control.js`, the `pushUrl` input field, the `runChild` capture in `onSpawn`, and one block before the tree is settled), `runtime/lib/definition.ts` (`FRONTMATTER_KEYS`, the `BotDefinition` tail and the parser tail), `runtime/lib/run-record.ts` (`EvidenceLocations` and the validation before the delivery loop), `runtime/lib/delivery.ts` (one import and one line in `deliveryMessage`), `tests/support/fake-github.ts`, the codex stub, and `USER-GUIDE.md` (its version line and a new section 9.5).

<!-- /ANCHOR:limitations -->
