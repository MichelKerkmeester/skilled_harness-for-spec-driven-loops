---
title: "Acceptance Criteria: Phase 7: recipes-and-repository-fit"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "recipes and repository fit acceptance"
  - "factory setup acceptance criteria"
  - "second repository pull request proof"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/007-recipes-and-repository-fit"
    last_updated_at: "2026-12-23T02:20:00Z"
    last_updated_by: "records-closer"
    recent_action: "Judged each criterion after the build"
    next_safe_action: "Finish the documents, then the operator runs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-recipes-and-repository-fit"
      parent_session_id: null
    completion_pct: 47
    open_questions: []
    answered_questions: []
---
# Acceptance Criteria: Phase 7: recipes-and-repository-fit

<!-- SPECKIT_LEVEL: 2 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/007-recipes-and-repository-fit
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a repository without `bots/factory.json`, with a valid one and with one that holds a list, When the checker runs on each, Then all three print the same config and identity lines and exit the same | `tests/factory-profile-source.vitest.ts`. Case `gives the same check with the settings file, with a wrong one and without one`. `factory-profile-source` passed on 2026-12-23 (with `factory-propose` and `cli-setup`: 3 files, 125 of 125) | Met | - | - |
| AC-002 | REQ-002 | Given a merged settings file and a different one in the clone's working files, When `factory.cjs check` runs, Then it prints the merged values, a wrong limit is refused as `limits.runsPerDay` and a set clone as `clone`. With a git baseline and a redirected git pointer it refuses `git-pointer` before git runs | `tests/factory-profile-source.vitest.ts`. Cases for `factory.cjs check` on the HEAD commit, `limits.runsPerDay`, `clone` and `git-pointer`. `factory-profile-source` passed on 2026-12-23 (with `factory-propose` and `cli-setup`: 3 files, 125 of 125) | Met | - | - |
| AC-003 | REQ-003 | Given both sources, When they are equal as parsed profiles without `clone`, differ or are both absent, Then the committed file is used, `profile-conflict` names the first field or `profile-missing` is reported | `tests/factory-profile-source.vitest.ts`. Cases under `two sources`. `factory-profile-source` passed on 2026-12-23 (with `factory-propose` and `cli-setup`: 3 files, 125 of 125) | Met | - | - |
| AC-004 | REQ-004 | Given an approved factory and a merged edit of the file, When the feeder runs a cycle, Then it reports `profile-unapproved`, the setup command has left no file and no run starts. After `approve --profile` the next cycle works | `tests/factory-profile-source.vitest.ts`. Approval, hold of `commands.setup` and a second hold after a merged edit pass in `factory-profile-source`. The cycle case "runs no setup command and no bot on merged settings that nobody approved" in `factory-feeder.vitest.ts` passed on 2026-12-23 at 04:01: no file of the setup command, no request and no start, and the next cycle after the yes works | Met | - | - |
| AC-005 | REQ-005 | Given a repository with a known manifest, When a person runs `bots setup factory`, Then the JSON is printed first with the line about tests that open a local port, a no leaves the folder unchanged with exit 5 and a yes writes that JSON, which leaves out empty fields and parses | `tests/factory-propose.vitest.ts` and `tests/factory-setup.vitest.ts`. `factory-propose` in the 125 of 125 of 2026-12-23 and `factory-setup` with `installer`: 204 of 204 (setup repair review), with the port line, the declined yes and the written text | Met | - | - |
| AC-006 | REQ-006 | Given an approved ordinary bot, When a person edits and merges `bots/factory.json`, Then the approval check of that bot still passes | `tests/factory-profile-source.vitest.ts`. Case `is apart from the one of an ordinary bot, which still matches after an edit of the file`. `factory-profile-source` passed on 2026-12-23 (with `factory-propose` and `cli-setup`: 3 files, 125 of 125) | Met | - | - |
| AC-007 | REQ-007 | Given a setup stopped after each step in turn and once killed during the clone, When it runs again, Then it ends in the same state as one full run, and before the merge it waits as `factory-not-on-base` | `tests/factory-setup.vitest.ts`. Stops in each step, the kill during the clone and the merge wait pass in `factory-setup` with `installer`: 204 of 204 (setup repair review). The case `ends in the state of one full run after a stop in each step and a kill during the clone` compares every file, stored secret and job of both worlds. The resume and clone cases passed 9 of 9 on 2026-12-23 | Met | - | - |
| AC-008 | REQ-008 | Given a live Python repository with CI, When a person follows the guide, Then the factory opens a pull request there, and the bot files differ from the first repository only in ids, paths and recipe values | `scratch/second-repository-run.md`, with the `gh pr view` output and the diff. Waits for the operator: the live run was not done. The case `second repository` passes against stubs only | Unmet | - | - |
| AC-009 | REQ-009 | Given a running factory, When a person runs `bots setup factory licence-check` with a recipe folder of their own and the upkeep rule, Then the bot passes the checker and the settings file names it, and the same with the ticket rule is refused `factory-rule-taken` | `tests/factory-setup.vitest.ts`. Cases for a fifth bot from a shipped and from a private recipe and `factory-rule-taken`. `factory-setup` with `installer`: 204 of 204 (setup repair review) | Met | - | - |
| AC-010 | REQ-010 | Given a private recipe folder, When `/bots:create` runs with `--recipes-dir`, Then the bot is written from that recipe, and a missing or linked recipe folder ends in `STATUS=FAIL` with the path | The playbook scenario for a private folder, with its recorded verdict. The command files name `--recipes-dir`. The scenario was run on 2026-12-23: PASS, `exit=0` and the added line at the end of the new file. `recipe-gate.vitest.ts` holds the case for missing recipe files and `factory-setup.vitest.ts` the one for a linked folder. Both run again in the final gate | Met | - | - |
| AC-011 | REQ-011 | Given an installed job, When its process is killed, Then the host starts it again and `heartbeat.json` moves on, and the uninstall removes the job file. The job's `--repo` is the person's checkout and not the clone, and its `factory.cjs` lies outside the clone | `tests/installer.vitest.ts`, and the kill in `scratch/second-repository-run.md`. Install, `--repo`, program path and uninstall cases pass in `factory-setup` with `installer`: 204 of 204 (setup repair review). Waits for the operator: the live kill was not run | Unmet | - | - |
| AC-012 | REQ-012 | Given a bot run, no terminal, no GitHub remote or no CI workflow, When setup starts, Then it exits 2, exits 4 with `setup-needs-tty`, refuses `factory-remote-missing` or refuses `ci-missing`, and writes nothing | `tests/cli-setup.vitest.ts` and `tests/factory-setup.vitest.ts`. `cli-setup` and `factory-setup` show the four refusals and an unchanged checkout. By reading, `ci-missing` and `factory-remote-missing` still leave a line in the setup record of the state folder. The lead decided in Q046 of `../decision-record.md` that the row speaks of the checkout only | Met | - | - |
| AC-013 | REQ-013 | Given the finished documents, When the catalog, playbook, changelog and parent skill checks run, Then each passes and every version carrier reads 1.1.0.0 | The Verify commands of the catalog, playbook, changelog and version tasks in `tasks.md`. Read on 2026-12-23 at 03:51: catalog `violations=0`, playbook `violations=0`, changelog `PASS` and parent skill check with 0 warnings, all carriers at 1.1.0.0. | Met | - | - |
| AC-014 | REQ-014 | Given a setup that asks for a secret and a vault row with the backend `file`, When setup runs, Then a new secret is stored in the keychain and the `file` row ends as `secret-in-file` with exit 4 | `tests/factory-setup.vitest.ts`, `describe('secrets step')`: the case `stores each secret in the keychain and writes no value to a file` at line 459 proves the keychain store against a stand-in vault, and the case `stops at a value that lies in a file` at line 481 proves that a vault row with the backend `file` ends as `secret-in-file: github-app-key` with exit 4 at line 484, both named by `rg -n` on 2026-12-24 and read, not run, by the closing worker. The keychain store and the `secret-in-file` cases pass in `factory-setup` with `installer`: 204 of 204 (setup repair review). And `bots secret list` in `scratch/second-repository-run.md`, which shows `keychain` for each name. Waits for the operator: `bots secret list` of a live run | Unmet | - | - |
| AC-015 | REQ-015 | Given a private recipe that sets a refused runtime, sandbox or key, When setup takes it, Then it exits 4 with `launch-unlocked` and writes no bot file, and the four shipped recipes pass | `tests/factory-setup.vitest.ts`. Twelve private recipes refused as `launch-unlocked`, the four shipped ones accepted. `factory-setup` with `installer`: 204 of 204 (setup repair review) | Met | - | - |
| AC-016 | REQ-016 | Given a harmless keychain marker, When a one-shot LaunchAgent reads it with the screen unlocked, locked and after a restart, Then each case records exit 0 and nothing else, and the agent and the marker are gone afterwards | `scratch/launchd-keychain.txt`. Waits for the operator: the launchd keychain test was not run | Unmet | - | - |
| AC-017 | REQ-017 | Given a repository with `src/`, `tests/`, `docs/`, `assets/`, `.github/` and `.skilled/`, When setup proposes a profile, Then `allowedPaths` holds `src/`, `tests/` and `docs/` and nothing else, and a list the person changes is the one that is written | `tests/factory-propose.vitest.ts` and `tests/factory-setup.vitest.ts`. Cases `the allowed paths` in `factory-propose` (125 of 125 of 2026-12-23) and the changed list in `factory-setup` with `installer`: 204 of 204 (setup repair review) | Met | - | - |
| AC-018 | REQ-018 | Given a current folder with a planted `tsconfig.json` whose `paths` put its own code in the place of a package, When `bots` and the bot checker run there, Then none of that code runs | `tests/cli-setup.vitest.ts`. Planted `tsconfig.json` case through `bots` and the checker, `cli-setup` in the 125 of 125 of 2026-12-23 | Met | - | - |
| AC-019 | REQ-019 | Given the hub's routing files, When they are searched, Then the four factory phrases stand in each of them, the bare word "factory" in none, and `SKILL.md` names `factory.cjs` and `bots setup factory` | The Verify commands of T027. Read on 2026-12-23 at 03:51: the phrase stands in all five files, the bare word gives no match and `SKILL.md` line 45 names both commands. | Met | - | - |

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

The code is built. AC-001 to AC-003, AC-005, AC-006, AC-009, AC-015, AC-017 and AC-018 are met. The others wait for the operator, for the documents, for a missing case or for a decision of the lead. No row has a commit in `Verified-At`, because the evidence was observed on uncommitted work.
<!-- /ANCHOR:closure -->
