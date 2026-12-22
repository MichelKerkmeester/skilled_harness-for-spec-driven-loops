---
title: "Acceptance Criteria: Phase 3: repo-profile-and-publisher"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "repo profile and publisher acceptance criteria"
  - "factory publisher closure gate"
  - "factory diff guard acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/003-repo-profile-and-publisher"
    last_updated_at: "2026-12-22T06:14:20Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-repo-profile-and-publisher"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Acceptance Criteria: Phase 3: repo-profile-and-publisher

<!-- SPECKIT_LEVEL: 2 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/007-software-factory/003-repo-profile-and-publisher`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`vitest` commands run in `RT`, or in `DL` where the cell says so (`tasks.md`, Task Notation). One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a correct profile and a copy with the extra key `limits.foo`, When `factory.cjs check` runs on each, Then the first exits 0 and prints every value with its default, and the second exits 4 and prints `unknown-key: limits.foo` | `npx vitest run tests/factory-profile.vitest.ts -t 'fields'` | Unmet | - | - |
| AC-002 | REQ-002 | Given a clone whose `bots/config.json` names another identity and state root, When `check` and `publish` look for the profile, Then both read the one under `factory/<owner>/<name>/` of the origin remote | `npx vitest run tests/factory-profile.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a clean hand-made diff and an `open` job, When `publish` runs, Then the bare remote holds one new branch at the job's commit, the fake holds one pull request and `result` is `published` | `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` | Unmet | - | - |
| AC-004 | REQ-004 | Given one planted diff per guard word, When the guard runs on each, Then each ends with its own word and a clean diff passes | `npx vitest run tests/factory-diff-guard.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-004 | Given a planted `.github/` edit in an `open` job, When `publish` runs, Then it exits 4 with `refused:protected-path`, and the remote refs and the fake's write requests are unchanged | `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` | Unmet | - | - |
| AC-006 | REQ-005 | Given a moved HEAD, a redirected `.git` file, a planted config key and a filtered path, for the clone and for a linked worktree, When the clone state is checked, Then each case ends with its `git-*` word and no commit object is referenced | `npx vitest run tests/factory-commit-build.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-006 | Given a remote branch that moved after the job was made, When `publish` reaches the push, Then `result` is `head-moved`, the remote tip is the other person's commit and the push arguments hold no `+` and no `--force` | `npx vitest run tests/factory-commit-build.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-007 | Given a publish killed at each of the 25 points in the kill table, When `publish` starts again, Then `result` is set, with one commit past the parent, one branch, one pull request and at most one comment | `npx vitest run tests/factory-publisher.vitest.ts -t 'kill'` | Unmet | - | - |
| AC-009 | REQ-008 | Given a bot with the stop `plan` and eight answer cases, When `publish` runs on each, Then only `approve` by a person publishes and the others end `not-approved` | `npx vitest run tests/factory-publisher.vitest.ts -t 'approval'` | Unmet | - | - |
| AC-010 | REQ-009 | Given an `update` job whose work folder is a linked worktree at `expectedHead`, When `publish` runs, Then the remote branch holds one commit whose only parent is `expectedHead`, and HEAD and `git status` of the clone are unchanged | `npx vitest run tests/factory-publisher.vitest.ts -t 'update'` | Unmet | - | - |
| AC-011 | REQ-010 | Given a `comment` job, When `publish` runs twice, Then the fake holds one comment, `result` is `commented` and no remote ref changed | `npx vitest run tests/factory-publisher.vitest.ts -t 'comment'` | Unmet | - | - |
| AC-012 | REQ-011 | Given a vault value in the job text, in a file name and in base64 form, When each is published, Then each ends `refused:secret` and no request the fake received holds the value | `npx vitest run tests/factory-publisher.vitest.ts` and `npx vitest run tests/factory-outgoing-text.vitest.ts` | Unmet | - | - |
| AC-013 | REQ-012 | Given the three token purposes, When each is minted, and once with a wider grant, Then each request holds exactly the contract's rights and the wider grant is refused as `github-auth` | `npx vitest run tests/factory-github-client.vitest.ts` | Unmet | - | - |
| AC-014 | REQ-013 | Given a held lock, When a stranger, a child of the holder and a caller after the holder's death ask for it, Then they get `locked`, the lock and the lock | `npx vitest run tests/factory-state.vitest.ts` | Unmet | - | - |
| AC-015 | REQ-014 | Given `AI_SESSION_CHILD=1`, or a set `SKILLED_BOT_RUN_ID`, When `factory.cjs publish x --repo .` runs, Then it prints `inside-bot-run` and exits 4 | `AI_SESSION_CHILD=1 node S/factory.cjs publish x --repo .` | Unmet | - | - |
| AC-016 | REQ-015 | Given a GitHub that answers 500 once, When `publish` runs twice, Then the first exits 1 with `github-unavailable` and a null `result`, and the second ends `published` | `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` | Unmet | - | - |
| AC-017 | REQ-016 | Given the publisher's commit message, pull request text and a branch from the template `worktrees/{number}-bot-{item}`, When `validate-message.mjs` checks each, Then it exits 0 three times | `npx vitest run tests/factory-outgoing-text.vitest.ts` | Unmet | - | - |
| AC-018 | REQ-017 | Given the operator's App and the scratch repository, When one hand-made `open` job and one `comment` job are each started twice, Then GitHub holds one pull request and one comment, and the results are `published` and `commented` | `scratch/live-publish.md`, with the two `gh api` counts of T028 | Unmet | - | - |
| AC-019 | REQ-018 | Given the example profile in `factory/README.md`, When `check` reads it, Then it is accepted, and the README names the App's six permissions and the command that stores the key with `--store keychain` | `npx vitest run tests/factory-profile.vitest.ts -t 'README example'` | Unmet | - | - |
| AC-020 | REQ-019 | Given a read-only Claude run with and without a job folder, and a run in each mode that may write, When the launcher builds the command, Then only the read-only ones hold the locked flags of contract section 9, and `--add-dir` stands only where a folder was given | `cd DL && npx vitest run tests/unit/combo-matrix.vitest.ts tests/unit/fanout-run.vitest.ts` | Unmet | - | - |
| AC-021 | REQ-020 | Given a Codex bot run on the host and one in a provider sandbox, and a Codex run of the deep loop, When each command is built, Then both bot commands hold the locked flags and settings, and the deep-loop command is the one pinned before | `npx vitest run tests/dispatch.vitest.ts tests/sandbox.vitest.ts`, and the command of AC-020 | Unmet | - | - |
| AC-022 | REQ-021 | Given a profile whose App key has a vault row with the backend `file`, When `check` and `publish` run, Then both exit 4 with `secret-in-file` and the name, the fake received no request and no value is in the output | `npx vitest run tests/factory-profile.vitest.ts -t 'secret'` and `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` | Unmet | - | - |
| AC-023 | REQ-022 | Given a publish killed around its push, When `publish` starts again, Then no push token file is left under the state root | `npx vitest run tests/factory-publisher.vitest.ts -t 'kill'` | Unmet | - | - |
| AC-024 | REQ-023 | Given one 2048-bit test key as PEM, base64 of PEM and base64 of DER in both forms, When `parsePrivateKey` reads each, Then each gives the same RSA key | `npx vitest run tests/github-app.vitest.ts` | Unmet | - | - |
| AC-025 | REQ-024 | Given the lock and two markers in the vault of the scratch clone, When `lock-review` and `lock-reach` each run once, Then the reviewer reads the job file, gets neither marker and shows no connector in its first log event, and the reach run prints `web-search=absent` with no web tool and no search result in its session file | `scratch/locked-launch.md`, with the log excerpts of T034 | Unmet | - | - |
| AC-026 | REQ-025 | Given an empty `TMPDIR`, When `factory.cjs check` runs, and a push is built, Then no `tsx-` folder is in `TMPDIR` and the push environment holds `TSX_DISABLE_CACHE=1` | `npx vitest run tests/factory-profile.vitest.ts -t 'cache'` and `npx vitest run tests/factory-commit-build.vitest.ts` | Unmet | - | - |
| AC-027 | REQ-004 | Given a profile whose `allowedPaths` is `src/`, When the guard runs on a tree that changes `src/a.js` and a file under `specTrack`, and on one that also changes a generated file under `.skilled/`, Then the first passes and the second ends `path-not-allowed` | `npx vitest run tests/factory-diff-guard.vitest.ts` | Unmet | - | - |
| AC-028 | REQ-004 | Given an item with a `packetPath` and three trees, one with status `Draft`, one `Complete` with `YOUR_VALUE_HERE` left in a packet file and one `Complete` and filled, When the guard runs on each, Then the first two end `packet-unfinished` and the third passes | `npx vitest run tests/factory-diff-guard.vitest.ts` | Unmet | - | - |
| AC-029 | REQ-026 | Given an approved Codex bot and an approved read-only Claude bot, When each gets `locked_start: false`, Then the Codex command holds `--ignore-rules` and neither `--ignore-user-config` nor `web_search="disabled"`, the Claude command is the one of before the lock, the bot check prints one `INFO: locked-start` line for each and an unattended run waits for a new approval. Without the key both commands are locked and no line is printed | `npx vitest run tests/definition.vitest.ts tests/posture.vitest.ts tests/run-record.vitest.ts tests/bot-check.vitest.ts tests/dispatch.vitest.ts tests/sandbox.vitest.ts` | Unmet | - | - |
| AC-030 | REQ-027 | Given a finished run of a factory bot that opted out, and a job whose `runId` has no readable record, When each job is published, one of them as a comment, Then each exits 4 with `refused:launch-unlocked`, and the remote refs and the fake's write requests are unchanged | `npx vitest run tests/factory-publisher.vitest.ts -t 'launch-unlocked'` | Unmet | - | - |
| AC-031 | REQ-028 | Given a trusted scratch clone whose `.codex/config.toml` names the server `lock_probe`, and a control that lists it as on, When `lock-reach` runs once, Then the row `lock-config` says `reached` or `not-reached` by the start log and the session file, or `no-verdict` when the control, the start by hand or the run failed, and the count of paid runs did not grow for it | `scratch/locked-launch.md`, with the control output, `starts.log` and the session excerpt of T034 | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Nothing is built yet, so every criterion is still unmet.
<!-- /ANCHOR:closure -->
