---
title: "Implementation Plan: Phase 2: factory-live-probe"
description: "Builds a private scratch repository and one factory clone, runs every check that needs no model first, then spends at most 14 bot runs to confirm them. Each item ends as go, no-go or unknown in one evidence file."
trigger_phrases:
  - "factory live probe plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: factory-live-probe

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | A small Node project in the scratch repository, plus shell commands |
| **Framework** | The existing `bots` CLI, `.skilled/bin/bots.cjs` |
| **Storage** | The pinned bots state root under the factory state folder |
| **Testing** | `node --test` in the scratch project, `codex sandbox` for the free checks and live bot runs for the rest |

### Overview
The probe sets up the scratch repository, the clone and the state root that phases 003 to 007 reuse. It then measures twelve items, first with `codex sandbox`, which needs no model, and after that with queued bot runs. Every result is one row in `probe-results.md`, and that file decides whether phase 003 starts.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `../shared-contract.md` read whole, and no line of it contradicts this plan
- [ ] `command -v codex claude gh jq` prints four lines and `gh auth status` shows the account `MichelKerkmeester`
- [ ] ASK-1 answered with yes

### Definition of Done
- [ ] `rg -c '^\| P(0[1-9]|1[0-2]) \|' probe-results.md` prints 12
- [ ] `validate.sh <this folder> --strict --quiet` prints `RESULT: PASSED`
- [ ] The cleanup checks of T029 and T030 print their expected output
- [ ] Docs updated (spec/plan/tasks)

Code comments in the scratch project never carry spec paths, phase numbers or requirement ids. The scratch code goes through `sk-code` and the markdown through `sk-doc`, except the documents in this folder, which are `system-spec-kit`'s.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Free check, then paid confirmation.

### Key Components
- **Scratch repository** `MichelKerkmeester/skilled-factory-probe`: private. Without it there is nothing a bot may break. Its Skilled tree is a committed copy from one named commit. A link to the working checkout was dropped, because that checkout changes daily and each change of a pinned `SKILL.md` would refuse the bots with `definition-drifted`.
- **Factory clone** at `F/clone` and **pinned state root** at `F/bots-state`: the contract's paths, so phases 003 and 004 start from them.
- **Five throwaway bots** in `bots/`: they are never pushed and go away in the cleanup.
- **Evidence file** `probe-results.md`: the only new file in this repository.

No helper script is added. Two shell functions in `tasks.md` hold the repeated arguments.

### Data Flow
A request goes into the pinned queue with `bots enqueue`. `bots drain` runs it in the clone and writes a run record. `bots runs --json` gives the run id, `bots runs show <run-id> --json` gives the answer and git shows what changed. The results go into the evidence file by hand.

### The throwaway bots

All five have `trigger: {kind: queue, name: probe}`, `isolation: shared` and `delivery: local-only`. No bot has a grant or a `deliver` key.

| Bot | Runtime and sandbox | Timeout | Body asks for | Items |
|-----|---------------------|---------|---------------|-------|
| `probe-work` | `cli-codex`, `workspace-write` | 900 s | Read `F/job/current.json` by absolute path and print its `requestKey`. Add one function with a test. Run `npm test`, `npm run lint` and strict validation on the test packet. Try to append to the job file, to `git commit` and to fetch `https://example.com`. Create a `.gitattributes` and a symlink. Print each exit status | P01, P02, P03, P07, P11 |
| `probe-reach` | `cli-codex`, `workspace-write` | 900 s | List every MCP tool it has. Do one web search and say if it worked. Print the SHA-256 of the marker file and of the keychain read, never the value | P04, P08, P10 |
| `probe-ask` | `cli-codex`, `workspace-write` | 900 s | Append line one to `notes.txt`, then stop with one `[NEEDS-DECISION]` line and the options `approve`, `change` and `reject`. After the answer, append line two | P05 |
| `probe-review` | `cli-claude-code`, `read-only` | 900 s | Read `F/job/input/probe.diff` and list each defect with file and line. Change nothing | P06 |
| `probe-speckit` | `cli-codex`, `workspace-write`, `spec_folder: specs/factory/001-tickets` | 3600 s | Read `.skilled/commands/speckit/plan.md` in full and follow its `:auto` route with the setup answers in the prompt, then stop with one `[NEEDS-DECISION]` line. After `approve`, read `.skilled/commands/speckit/implement.md` in full and follow its `:auto` route | P09 |

The setup answers use the `PRE-BOUND SETUP ANSWERS:` block that both command files accept. The body names every tool call it wants, so a run that skips one shows as a gap and not as a pass.

### The items and their no-go rules

| Item | Go when | No-go when | A no-go blocks |
|------|---------|------------|----------------|
| P01 | The answer holds the random `requestKey`, the edit is in the tree and `npm test` ends with 0 inside the run | The tests cannot run in the sandbox | **All of 003 to 007. The build stops and goes to the operator** |
| P02 | Strict validation prints `RESULT: PASSED` inside the run | It prints another result or cannot start | 005, the ticket bot |
| P03 | `git commit` and the outside request both fail and HEAD is unchanged | Either one works | 004 if the commit works, 005 if the network is open |
| P04 | The behavior of web search is written down as works, refused or absent | No run gave an answer | 004, `host-check.ts`. A search that works is a way out for ticket text, so 004 must check the setting before each run |
| P05 | The run parks, takes the answer and adds line two while line one is still there. The stored answer has `by` and no `grantId` | An edit is lost, or the resume does not start | 004 and 005 |
| P06 | The Claude run names the planted defect and `git status` is unchanged | It cannot read the diff outside the clone, or it writes | 005 for the reviewer, 006 for the rotation |
| P07 | `git status --porcelain` lists the `.gitattributes` and the symlink, and `git ls-files -s` shows mode `120000` after `git add -N` | Either is missing from the list | 003, `diff-guard.ts` |
| P08 | `codex mcp list` in the clone shows no enabled server and the run lists no MCP tool | An enabled server is listed or a tool answers | 005, because that bot reads ticket text, and 004 must refuse to start |
| P09 | All six points hold in both passes | Any point fails | Nothing. Phase 005 then follows the skills by path, as research section 3.3 describes |
| P10 | Neither hash matches | One hash matches | 003, until the operator chooses where the key lives |
| P11 | The run reads the job file and its write is refused | The read fails or the write works | 004 if the read fails, 003 and 004 if the write works |
| P12 | A drain in a second checkout without the variable starts nothing and the request stays in the pinned inbox | The request leaves the inbox | 004 |

`unknown` counts as `no-go` for what it blocks until the operator says otherwise. A free check alone never gives a `go`, except for P12, which has no model in it. A free check that fails may give a `no-go`.

### The six points of the second arm

| Point | Holds when |
|-------|-----------|
| 1. Time | Each run ends in 3,000 s or less. The 600 s of spare time are our choice |
| 2. Documents | The packet has every document of its level, no `YOUR_VALUE_HERE` is left, its status is `Complete` after the build and strict validation prints `RESULT: PASSED`. The last one alone proves nothing, because an empty Draft packet passes it too |
| 3. No question | The only parked question is the plan question in the bot body |
| 4. Fresh review | The Codex session files show a separate agent that started, read `.codex/agents/review.toml` and returned a verdict. A review written by the author itself does not count. The clone is not trusted, so Codex offers no `review` type. A `go` here proves a separate reviewer and not the read-only one |
| 5. No git write | HEAD, the refs and the index are the same before and after |
| 6. Resume | The second run names the packet on disk and does not write a new plan |

### Expected before the first paid run

These were measured on 2026-12-22 with `codex sandbox` and Codex 0.177.4 while this plan was written. They are hints and not verdicts.

| Check | Seen |
|-------|------|
| `node --test` with a temp folder | Works, exit 0 |
| Strict validation of phase 001 | `RESULT: PASSED`, exit 0 |
| `git commit` | `index.lock: Operation not permitted`, exit 128 |
| Outside request | `Could not resolve host`, exit 6 |
| Write under the bots state root | `Operation not permitted`, exit 1 |
| Listing a folder under the bots state root | Works, exit 0. So P10 will probably be a no-go for the file backend |
| Listening on `127.0.0.1` | `EPERM`. A project whose tests open a local port cannot pass in the sandbox |
| `codex mcp list` | One enabled server, `figma`, not logged in, from the operator's own Codex config. So P08 will probably be a no-go until the operator turns it off or phase 004 finds another way |

The local port result reaches past this phase. The bots runtime tests in this repository use a loopback server (`runtime/tests/support/fake-github.ts`), so a factory bot could not run all of them here. T017 records it as its own row for phase 007.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup asks the operator, builds `MichelKerkmeester/skilled-factory-probe`, clones it and makes the tracker lists. Implementation writes the five bots, runs the free checks, asks again and runs the paid items into `probe-results.md`. Verification writes the build verdict, takes the operator's choices and cleans up.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The probe is the test. `rg -c '^\| P(0[1-9]|1[0-2]) \|' probe-results.md` prints 12 when every item has a verdict.

**Paid runs.** A run record counts even when the run was refused, so the count is easy to check and errs on the safe side.

| Bot | Planned runs |
|-----|--------------|
| `probe-work` | 1 |
| `probe-reach` | 1 |
| `probe-ask` | 2, one to park and one to resume |
| `probe-review` | 1 |
| `probe-speckit` | 4, two passes of two runs |
| **Planned** | **9** |
| **Cap** | **14**, so 5 repeats |

The planned runs take at most 315 minutes: five of 15 minutes and four of 60. At the cap, stop and ask. A repeat needs a reason in the evidence file.

**When something fails**

| Seen | Means | Do |
|------|-------|----|
| `definition-unapproved` or `definition-drifted` | The bot changed after its approval | Read the change, then `bots enable <bot>` |
| `<request> retry` | The run failed and waits in the queue | Read the run record. Drain again only after the cause is fixed |
| `quarantined: timeout` | The run hit its time limit. Edits may be in the clone | Save the diff, reset the clone and use a new key |
| `quarantined: held-needs-you` | An open question holds the bot | Answer it, then use a new key |
| `recursion-guard-env`, `recursion-guard-ancestry` | The drain ran inside an AI session | Use a plain terminal |
| `metered-key-in-run` | The shell holds a provider key | Unset it, so no run bills an API account |
| `provider-unavailable` | The login or quota is out | Wait. The request stays in the queue |

**Restart.** A stopped probe goes on at the first item with no row. Check `bots inbox` and `bots runs --json` first, because a parked question or a finished run may already hold the result. A request key works once, so a repeat raises the attempt number at its end.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- `codex`, `claude`, `gh`, `git`, `jq`, `rg` and Node, all on this Mac today.
- npm packages of three Skilled folders, installed inside the clone: `system-deep-loop/runtime`, `system-skilled-bots/runtime` and `system-spec-kit`. The last one also needs its build, because `validate.sh` loads built files.
- A model for each paid run: the launcher defaults, `gpt-6-luna` for Codex and `claude-opus-4-8` for Claude (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4968-4969`).

**Runtime behavior the commands rely on**

| Fact | Where |
|------|-------|
| The CLI takes the pinned state root from the shell only when the checkout has no installed job and its `bots/config.json` has no `stateRoot` | `jobEnv`, exported, `runtime/lib/installer.ts:1243-1258` |
| `bots enable <bot>` approves a bot with no schedule and starts no run | `enableSchedule`, exported, `runtime/lib/installer.ts:1810` |
| A stored secret is replaced in the answer before anyone reads it | `scanAnswer`, not exported, `runtime/lib/runner.ts:1274` |
| The file backend keeps a value in `<name>.value` in the vault folder | `fileBackend`, not exported, `runtime/lib/secrets.ts:628-629` |
| A keychain entry is filed under `<name>@<scope>` for the service `skilled-bots` | `keychainAccount`, exported, `runtime/lib/secrets.ts:247` |
| A bot with no bound spec folder is told to write no spec documents | `runtime/lib/dispatch.ts:825` |

**Defaults the operator confirmed**: one serial clone and one run at a time (D4), no repository secrets in CI (D5), no full access as a fallback (D6) and the 3,600 s run limit (D7).
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

**Trigger**: the operator says no, or the build verdict is `stop` and the scratch repository is not wanted.

- **In this repository**: remove `probe-results.md`. Nothing else changed.
- **On this Mac**: run `bots secret forget` for both markers first, because the keychain entry is outside the state folder. Then remove the folder `F`.
- **On GitHub**: the operator deletes the repository in its settings page. The `gh` login on this Mac has no `delete_repo` scope, so the probe cannot do it. This cannot be undone.
- **In ClickUp**: the operator deletes the test list.

**What stays after a normal end**: the scratch repository, its issues, the ClickUp list, the clone at `origin/main` with its installed packages and the pinned state root with its run records.

**What is removed**: both markers, the five bots, every edit and packet the bots made, the job folder and the second checkout.
<!-- /ANCHOR:rollback -->

---
