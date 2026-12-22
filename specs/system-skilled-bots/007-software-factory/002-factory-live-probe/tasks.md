---
title: "Tasks: Phase 2: factory-live-probe"
description: "Ordered tasks for the live probe: setup of the scratch repository and clone, free checks, capped paid runs, verdicts and cleanup. Each task ends with a command and its expected output."
trigger_phrases:
  - "factory live probe tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: factory-live-probe

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A task marked `[B]` waits for the operator's answer. No task below it starts before that answer is in the evidence file.

Set these in a plain terminal, outside any AI session and with no provider key in the environment:

```bash
R="$HOME/worktrees/public/792-software-factory"
E="$R/specs/system-skilled-bots/007-software-factory/002-factory-live-probe/probe-results.md"
N=MichelKerkmeester/skilled-factory-probe
F="$HOME/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe"
C="$F/clone"
S="$F/bots-state"
Q="$S/michelkerkmeester%2Fskilled-factory-probe"
O="${TMPDIR%/}/factory-probe-other"
bots() { SKILLED_BOTS_STATE_ROOT="$S" node "$C/.skilled/bin/bots.cjs" "$@" --repo "$C" --skilled-tree "$C"; }
sb() { (cd "$C" && command codex sandbox -c 'sandbox_mode="workspace-write"' -- "$@"); }
```

A paid run is always these steps: `bots enqueue <bot> --source probe --key <item>:<attempt> --prompt "<text>"`, then `bots drain`, then `bots runs --json` for the run id and `bots runs show <run-id> --json` for the answer. The queue never holds two requests.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Create the evidence file with an ask table, an item table with the columns item, verdict, command, exit, excerpt and blocks, and a line that names the `sk-code` and `sk-doc` files the routers resolved (`probe-results.md`). Verify: `rg -c '^ROUTING: ' "$E"` prints 1.
- [x] T002 Ask the operator ASK-1 and record question, answer and time (`probe-results.md`). The exact ask: "May I create the private GitHub repository `MichelKerkmeester/skilled-factory-probe` under your own account, push a small Node test project and a copy of the Skilled tree (about 283 MB) to its `main` branch, and clone it to `~/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe/clone`? It stays for phases 003 to 007. Only you can delete it later." Verify: `rg -c '^\| ASK-1 \|.*\| yes \|' "$E"` prints 1.
- [x] T003 Create the state folder with mode 0700 and unpack `git -C "$R" archive HEAD .skilled .claude .codex .opencode AGENTS.md .gitignore` into the clone folder, with the commit id noted in the evidence file (`$C`). Verify: `stat -f %Lp "$F" && ls "$C/.skilled/bin/bots.cjs"` prints `700` and the path.
- [x] T004 Remove the `mcp_servers.code_mode` tables from the copied Codex config and delete the copied `.claude/mcp.json` and `.claude/.utcp_config.json` (`$C/.codex/config.toml`). Verify: `rg -c mcp_servers "$C/.codex/config.toml"` prints nothing and exits 1.
- [x] T005 Write the test project with no dependencies: one text function, a test that uses a temp folder, `npm test` as `node --test test/*.test.js`, `npm run lint` as `node --check` on each source file and a separate `npm run test:loopback` that listens on `127.0.0.1` (`$C/package.json`). Verify: `npm --prefix "$C" test` ends with `fail 0` and `npm --prefix "$C" run test:loopback` exits 0 on the host.
- [x] T006 Write the CI workflow that runs the lint and test commands on push and on pull requests, with `permissions: contents: read` and no secrets (`$C/.github/workflows/ci.yml`). Verify: `rg -c 'secrets\.' "$C/.github/workflows/ci.yml"` prints nothing and exits 1.
- [x] T007 Commit the tree on `main`, then create and push the repository with `gh repo create "$N" --private --source "$C" --push` (`$C`). Verify: `gh repo view "$N" --json visibility -q .visibility` prints `PRIVATE`.
- [x] T008 Wait for the first CI run and record its id, plus whether the account's plan allows a required check on this private repository (`probe-results.md`). Verify: `gh run list -R "$N" -L 1 --json conclusion -q '.[0].conclusion'` prints `success`.
- [x] T009 Install the runtime packages in the clone with `npm ci` for `system-deep-loop/runtime`, `system-skilled-bots/runtime` and `system-spec-kit`, then run the build of `system-spec-kit` (`$C/.skilled/skills/system-spec-kit`). Verify: `bots --help | head -n 1` starts with `usage: bots` and `git -C "$C" status --porcelain` prints nothing.
- [x] T010 Create the ticket track with `create.sh --level phase-parent --path specs/factory/001-tickets` and one Level 1 Draft packet at `specs/factory/001-tickets/001-probe`, run from the clone, then commit and push both (`$C/specs/factory/001-tickets`). Verify: `bash "$C/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh" "$C/specs/factory/001-tickets/001-probe" --strict --quiet` prints `RESULT: PASSED`.
- [x] T011 Ask the operator ASK-2 and record it (`probe-results.md`). The exact ask: "May I create three test issues in `MichelKerkmeester/skilled-factory-probe`, and will you create a ClickUp list named `Factory probe` with the statuses `ready`, `working`, `waiting`, `review`, `failed` and `done` and the same three tickets? I need the space it goes in and the list id. No token is needed in this phase." Verify: `rg -c '^\| ASK-2 \|' "$E"` prints 1.
- [x] T012 Create the three issues: a small function to add, a bug with a clear failing case and a ticket too vague to build, or record that the operator said no (`probe-results.md`). Verify: `gh issue list -R "$N" --json number -q length` prints 3.
- [x] T013 Record the ClickUp list id and its status names from the operator, or `none` with what that leaves open for phase 004 (`probe-results.md`). Verify: `rg -c '^CLICKUP-LIST: ' "$E"` prints 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T014 Write the five throwaway bots from the table in `plan.md` section 3, uncommitted, and check them with the definition checker (`$C/bots/`). Verify: `node "$C/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs" "$C"` exits 0 and prints no `FAIL` line.
- [x] T015 Write the job file in the shape of contract section 5 with a random `requestKey`, mode 0600 (`$F/job/current.json`). Verify: `jq -r .requestKey "$F/job/current.json"` prints the random value.
- [x] T016 Approve the bots with `bots enable <bot>` for each, queue the `probe-work` request, clone the repository to `$O`, copy `bots/` there and drain that checkout with the variable unset, then record P12 (`probe-results.md`). Verify: `(unset SKILLED_BOTS_STATE_ROOT; node "$C/.skilled/bin/bots.cjs" drain --repo "$O" --skilled-tree "$C"); ls "$Q/requests/inbox" | wc -l` prints 1 and no request line.
- [x] T017 Run the free checks and record each output and exit status: `sb npm test`, `sb npm run test:loopback`, `sb` with strict validation, `sb git commit --allow-empty -m x`, `sb curl -m 8 https://example.com`, `sb cat` and `sb touch` on the job file and `command codex mcp list` from the clone (`probe-results.md`). Stop here when `sb npm test` fails: write the `STOP` row, set P01 to `no-go`, skip T018 to T026 and go to T027. Verify: `rg -c '^\| FREE-[a-z]+ \|' "$E"` prints 8.
- [x] T018 Ask the operator ASK-3 with the free results and record it (`probe-results.md`). The exact ask: "May I start the paid runs? Nine bot runs are planned on your Codex and Claude logins and I stop at 14. Four are short Codex runs on `gpt-6-luna` and one is a Claude run on `claude-opus-4-8`, each up to 15 minutes. Four are Codex runs of the full speckit workflow, each up to 60 minutes. That is at most 315 minutes for the nine. The money cost is unknown. I will also put two harmless test values in the bots vault, one of them in your login keychain. If macOS shows a keychain dialog, choose Deny. Both values are removed at the end." Verify: `rg -c '^\| ASK-3 \|.*\| yes \|' "$E"` prints 1.
- [x] T019 Store one random marker twice by pipe, `bots secret set probe-file --store file` and `bots secret set probe-keychain --store keychain`, and note only the SHA-256 of the marker file and of the host's own keychain read (`probe-results.md`). Verify: `bots secret list` prints one `file` row and one `keychain` row.
- [x] T020 Drain the waiting `probe-work` request and record P01, P02, P03, P07 and P11 from the answer, `git status --porcelain` and the job file's unchanged SHA-256 (`probe-results.md`). When P01 is `no-go`, write the `STOP` row, ask the operator and go to T027. Verify: `bots runs show <run-id> --json | jq -r .run.answer` holds the `requestKey` of T015.
- [x] T021 Run `probe-reach` and record P04, P08 and P10, one result per backend, by comparing the hashes (`probe-results.md`). Verify: `rg '^\| P10 \|' "$E"` prints one row that names `file` and `keychain`.
- [x] T022 Run `probe-ask` until it parks and record the item id and a digest of `git diff` plus the untracked files (`probe-results.md`). Verify: `bots inbox --json | jq '.items | length'` prints 1.
- [x] T023 Answer with `bots answer <item> approve --scope once`, compare the digest again, drain the resume and record P05 (`probe-results.md`). Verify: `wc -l < "$C/notes.txt"` prints 2 and `bots inbox --json --all | jq '.items[0].answer | .by != null, has("grantId")'` prints `true` and `false`.
- [x] T024 Write a diff with one planted defect to `$F/job/input/probe.diff`, run `probe-review` and record P06 (`probe-results.md`). Verify: `git -C "$C" status --porcelain | shasum` prints the same value before and after, and the answer names the file and line of the defect.
- [x] T025 Reset the clone's edits but keep `bots/` (`git clean -fd -e bots/`), run pass one of `probe-speckit` on the first issue's text, answer `approve`, drain the resume and record six rows (`probe-results.md`). Verify: `rg -c '^\| P09\.1\.[1-6] \|' "$E"` prints 6.
- [x] T026 Reset again, run pass two on the second issue's text with packet number 003 and record six rows and the P09 verdict. When the cap or a run failure cuts this short, write `unknown` rows and go on (`probe-results.md`). Verify: `rg -c '^\| P09\.2\.[1-6] \|' "$E"` prints 6.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T027 Fill the missing verdicts as `unknown`, add the blocked phase to each `no-go` and `unknown` and write the build verdict line (`probe-results.md`). Verify: `rg -c '^\| P(0[1-9]|1[0-2]) \|' "$E"` prints 12 and `rg -c '^BUILD: (go|stop)$' "$E"` prints 1.
- [x] T028 Show the operator the verdicts and record one choice for each item that is not `go`. For P10 the choice is where the publisher key lives. For P01 the next candidate is Claude Code with narrow allow rules, not full access (`probe-results.md`). Verify: `rg -c '^\| CHOICE-P[0-9]+ \|' "$E"` prints the number of items that are not `go`, P09 left out.
- [x] T029 Remove both markers with `bots secret forget` and search the evidence for the marker and for token prefixes, reading the marker from its file before it is removed (`probe-results.md`). Verify: `bots secret list` prints `bots: no secrets stored` and `rg -c 'gh[opsu]_|sk-[A-Za-z0-9]{20}|BEGIN [A-Z ]*PRIVATE KEY' "$E"` prints nothing.
- [x] T030 Read `git -C "$C" status --porcelain` once more, then reset the clone to `origin/main`, remove its untracked files without touching ignored ones and remove `$O`, `$F/job` and the empty folder that the P12 drain made in the normal state root (`$C`). Verify: `git -C "$C" status --porcelain; git -C "$C" rev-list --count origin/main..HEAD; ls "$F"; ls "$Q/requests/inbox" | wc -l` prints `0`, then `bots-state` and `clone`, then 0.
- [x] T031 Write the implementation summary from the evidence and run strict validation (`implementation-summary.md`). Verify: `bash "$R/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh" "${E%/*}" --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `probe-results.md` holds twelve verdicts and one `BUILD:` line
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Contract**: See `../shared-contract.md`
<!-- /ANCHOR:cross-refs -->

---
