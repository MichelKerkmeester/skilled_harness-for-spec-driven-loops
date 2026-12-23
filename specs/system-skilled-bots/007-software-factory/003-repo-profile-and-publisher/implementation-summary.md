---
title: "Implementation Summary"
description: "Read-only bots now start locked and a publisher turns a finished job into one commit and one pull request or comment. No live run has happened yet."
trigger_phrases:
  - "repo profile and publisher implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/003-repo-profile-and-publisher"
    last_updated_at: "2026-12-23T04:10:00Z"
    last_updated_by: "close-003"
    recent_action: "Closed the records of the phase after its build"
    next_safe_action: "Run the final gate, then the operator runs T027, T028 and T034"
    packet_purpose: "Purpose: A bot starts with nothing it does not need."
    blockers:
      - "The whole suites have not run from the final state"
      - "The live publish and the paid lock runs wait for the operator"
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/factory/publisher.ts"
      - ".skilled/skills/system-skilled-bots/runtime/factory/diff-guard.ts"
      - ".skilled/skills/system-skilled-bots/runtime/factory/profile.ts"
      - ".skilled/skills/system-skilled-bots/scripts/factory.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "close-003-2026-12-23"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-repo-profile-and-publisher |
| **Completed** | Not completed. Code built 2026-12-22 and 2026-12-23, records closed 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A read-only bot run now starts locked, with no connector, no user configuration and no web search, unless its definition says `locked_start: false`. A new program, `factory.cjs check` and `factory.cjs publish`, reads a repository profile and turns a finished job into one commit and one pull request or one comment, after a guard has judged the changed tree. Nothing was run against the real GitHub or a real model.

### Phase 3: repo-profile-and-publisher

The publisher is the only step that writes to GitHub. A bot changes files. The publisher builds the commit itself from a temporary index, so no hook and no git setting of the bot takes part. It refuses with one word when the diff touches a protected path, a rule file or a secret, when a ref moved, when a person has not approved a stopped step or when the run started unlocked. A publish that dies at any of the 25 tested points finishes on the next start with one commit, one branch, one pull request and at most one comment.

### Files Changed

Paths below `RT` stand for `.skilled/skills/system-skilled-bots/runtime`. Later phases added to several of these files. That work belongs to their own records.

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Locked Claude and Codex commands |
| `RT/lib/dispatch.ts`, `sandbox.ts`, `definition.ts`, `posture.ts`, `runner.ts`, `run-record.ts`, `scripts/bot-check.cjs` | Modified | Ask for the lock, the key `locked_start`, the run record and the `INFO: locked-start` line |
| `RT/lib/github-app.ts` | Modified | Exported `parsePrivateKey`, which also reads base64 of DER |
| `RT/factory/factory-state.ts`, `records.ts`, `profile.ts` | Created | Paths and the repository lock, the job records, the profile reader |
| `RT/factory/outgoing-text.ts`, `github-client.ts` | Created | Commit, pull request and comment text with the secret scan, the three token purposes |
| `RT/factory/commit-build.ts`, `diff-guard.ts`, `publisher.ts` | Created | Clone checks, the commit and push, the guard and the publisher |
| `scripts/factory.cjs` | Created | The verbs `check` and `publish` |
| `RT/factory/README.md` and three folder READMEs | Created and modified | Setup, example profile, App permissions and known limits |
| `RT/tests/factory-*.vitest.ts`, `RT/tests/support/` | Created and modified | The suites, the fake GitHub and the kill driver |

The build is in the commits `9ea5a447cfb`, `b160677c04d` and `c01de445678`. Later repairs on the same files are in the checkpoint `3c808a2ad0a`. The first of the three holds the lock together with the private recipe change, so the lock cannot be reverted alone as T033 asked.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Tests were written with the code, on stubs, a fake GitHub, local bare repositories and temporary folders. A second reader went through each unit and repaired what it found.

### What the reviews found and fixed during the build

- A child now gets the lock when its parent lets go in the same moment.
- Text behind a lone carriage return in the status row no longer escapes the plan digest.
- The profile reader ignores git settings of the environment and refuses a linked profile, a folder others can write and a clone that holds the state folder.
- The program no longer reads the `tsconfig.json` of the current folder, which could load code of a bot.
- A bot's text in a pull request or an update comment is shown as quoted code, so nothing in it acts.
- A `commondir` file in the clone's git folder is refused.
- An `ignore` line in `.gitmodules` no longer hides a moved submodule from the guard. Secret file names count without case.
- A run that is killed or refused early records its opt-out from the lock.

### What the reviews of the later changes found and fixed

| Unit | Fixed |
|------|-------|
| Publisher | A bot tree that the runtime removed because nothing changed now ends as `nothing-to-publish` and not as `refused:git-pointer` |
| Diff guard | A measuring attribute or a fixture switch could change unseen |
| Clone preparation | An old published job could remove the parked tree of a new run |
| GitHub client | A design check's pull request for another task could count for this one |
| Rule issue text and caps | A line written below the marker made the factory forget its own issue |
| Profile and commit build | No P0 and no P1 found |

The reports of these reviews list P2 points that stay as built. Decision Q047 in `../decision-record.md` covers those of the night.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A guard run that times out gives `tree-build-timeout` and the job stays open (Q042) | A slow git command says nothing about the diff, so it can be tried again |
| A refusal that GitHub repeats leaves the job open and visible (Q042) | Ending the job could leave a pushed branch without a pull request |
| A second tracker of the same kind is refused (Q042) | See Q042 in `../decision-record.md` |
| `rule-file-edit` also protects the files named by `default` rows of the checklist registry (Q040) | A bot must not edit a rule that it checks |
| Every document calls the lock planned | No live run has confirmed its effect |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

Test runs of 2026-12-23, 04:03 to 04:12, before the merge of `main`. Each of the six runs exited 0. Together they hold 1199 passed tests and 1 skipped.

| Check | Result |
|-------|--------|
| `factory-diff-guard`, `factory-profile`, `factory-records`, `factory-state` | 68, 163, 24 and 15 passed |
| `factory-commit-build`, `factory-github-client`, `factory-outgoing-text`, `github-app` | 40, 64, 44 and 27 passed |
| `factory-publisher` with its `-guard`, `-pull-request` and `-start` files | 41, 41, 35 and 32 passed |
| `definition`, `dispatch`, `pull-request`, `sandbox` | 65, 59 and 46 passed, `sandbox` 30 passed and 1 skipped |
| `posture`, `bot-check`, `run-record` | 19, 94 and 27 passed |
| `fanout-run`, `combo-matrix` in `DL` | 263 and 2 passed |
| `npm run typecheck` in `RT` | exit 0 |
| Search for packet references in the factory code, and for an import of `factory/` in `RT/lib` | nothing found |

Not run: the whole suites from the final state, any test after the merge of `main`, the `sk-code` quality gate on the changed files, any live run against GitHub, any paid run of Claude or Codex, `validate-message.mjs` on a comment (it has no rule kind for one).

The one whole-suite run of the phase, 2026-12-23 00:25 to 01:00, was taken while `RT` still changed. `DL` passed with 4701 tests and 10 skipped. `RT` had a failing type check and 14 failed tests of 4821. The files of those 14 passed when run again in two smaller runs. No whole `RT` run has exit 0.

`acceptance-criteria.md` has 28 of 31 rows Met. AC-018, AC-025 and AC-031 wait for the operator.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The lock is not proven live.** T034 needs two paid runs that the operator starts. The bot files and the diff are in `scratch/lock-proof/`.
2. **No live publish.** T027 and T028 need the operator's GitHub App and a push. The click steps are in `scratch/github-app-steps.md`.
3. **The final gate is open.** T024 and T033 need both whole suites from the final state.
4. **A redirected pointer of the clone leaves the job open.** The profile reader ends first with `git-pointer`, so the job gets no `refused:git-pointer` result. Nothing is pushed. A review found this by reading.
5. **A check of a tree that a bot changed can lag behind a rewritten branch.** When the source commit is pushed and the checked branch is rewritten before a restart, the job ends as `head-moved` and the new branch stays without a pull request.
<!-- /ANCHOR:limitations -->

