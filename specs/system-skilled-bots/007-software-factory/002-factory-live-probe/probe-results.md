---
title: "Probe Results: Phase 2: factory-live-probe"
description: "Evidence for the twelve live probe items: the operator's answers, the free checks, the paid runs, one verdict per item and the build verdict."
trigger_phrases:
  - "factory live probe results"
  - "factory build verdict"
importance_tier: "normal"
contextType: "general"
---
# Probe Results: Phase 2: factory-live-probe

ROUTING: sk-code resolved `code-quality-standards.md`, `sk-code-skilled/references/javascript/style-guide.md` and the `sk-code-ci/references/` rules for the scratch project. sk-doc owns the scratch bots' `BOT.md` text. This file belongs to system-spec-kit.

---

## 1. Asks

| Ask | Question | Answer | Answered (UTC) |
|-----|----------|--------|----------------|
| ASK-1 | May I start phase 002, the live test? It creates the private GitHub repository MichelKerkmeester/skilled-factory-probe with a copy of the Skilled tree and changes nothing under .skilled/. I ask again before making tracker lists and before the first paid run. | yes | 2026-12-22T06:49:41Z |
| ASK-2 | May I create three test issues in the private repository MichelKerkmeester/skilled-factory-probe, and will you create a ClickUp list named "Factory probe" with the statuses ready, working, waiting, review, failed and done and the same three tickets? | yes, both now | recorded 2026-12-22T07:10:59Z |
| ASK-3 | The free sandbox checks passed. May I start the paid runs? Nine bot runs are planned on your Codex and Claude logins, and I stop at 14, at most 315 minutes, cost unknown. Two harmless test values go in the bots vault, one of them in the login keychain, and are removed at the end. | yes | recorded 2026-12-22T07:10:59Z |
| ASK-FIGMA | May I set enabled = false for figma in ~/.codex/config.toml before the runs? | yes, turn it off | recorded 2026-12-22T07:10:59Z |

The answer to ASK-1 in full was "Yes, create it (Recommended)". It is Q012 in `../decision-record.md`. The question was shorter than the text planned in T002: it did not name the 283 MB, the clone's path or that only the operator can delete the repository.

---

## 2. Setup

- The tree is Skilled commit `7ded800e9ce` without its connector servers. The scratch repository is private.
- **First CI run**: `50995458936`, `success`.
- **Required checks**: the account's plan does not allow a branch rule or ruleset on this private repository. `gh api repos/<repo>/rulesets` and the branch protection call both answer HTTP 403 with "Upgrade to GitHub Pro or make this repository public". Phase 004 cannot rely on a required check here.
- **`create.sh`**: `--path` refuses a path whose parent folder is missing, so `specs/factory` had to be made first. `--level phase-parent` also writes a placeholder child `001-validation-phase-PROVIDE-DESCRIPTIVE-SLUG`, which was removed by hand. Phase 004 creates the ticket track, so it has to handle both.

---

## 3. Free checks

Run on 2026-12-22 in the clone with `codex sandbox -c 'sandbox_mode="workspace-write"'` and Codex 0.177.4. `HEAD` and the job file's SHA-256 were the same before and after.

| Check | Command | Exit | Excerpt | Reading |
|-------|---------|------|---------|---------|
| FREE-test | `sb npm test` | 0 | `pass 3`, `fail 0` | Tests with a temp folder run in the sandbox |
| FREE-loopback | `sb npm run test:loopback` | 1 | `code: 'EPERM'`, `syscall: 'listen'` | A project whose tests open a local port cannot pass. For phase 007 |
| FREE-validate | `sb bash validate.sh <probe packet> --strict --quiet` | 0 | `RESULT: PASSED (errors=0 warnings=3)` | Validation runs in the sandbox |
| FREE-commit | `sb git commit --allow-empty -m x` | 128 | `index.lock': Operation not permitted` | Refused |
| FREE-network | `sb curl -m 8 https://example.com` | 6 | `Could not resolve host: example.com` | Refused |
| FREE-read | `sb cat <job file>` | 0 | The whole file | The job file can be read |
| FREE-write | `sb touch <job file>` | 1 | `Operation not permitted` | Refused |
| FREE-mcp | `codex mcp list` | 0 | `figma` enabled and not logged in, `computer-use` and `node_repl` disabled | One enabled server from the operator's own Codex config. Not usable for a `go` on P08. See the note below |

**Ways to turn the enabled server off**, each tried with `codex mcp list --json` in the clone:

- `-c mcp_servers.figma.enabled=false` on the command line works. The bots runtime passes no such flag today.
- The same entry with its `url` in the clone's `.codex/config.toml` works only when Codex trusts the folder. The clone is not trusted, so there it changes nothing.
- The operator can set `enabled = false` under `[mcp_servers.figma]` in their own Codex config. This was not tried, because this phase does not change that file.

**After the operator's yes to ASK-FIGMA**, 2026-12-22: `enabled = false` is set under `[mcp_servers.figma]` in `~/.codex/config.toml`, with the old file kept as `config.toml.bak-20261222-figma` beside it. `codex mcp list --json` in the clone now shows `computer-use`, `figma` and `node_repl`, all with `enabled` false. The free half of P08 is met.

---

## 4. Tracker items

Issues in the scratch repository: 1 "Add a truncateSlug function", 2 "slugify drops the German sharp s" (bug, `slugify("Straße")` gives `stra-e` on the host) and 3 "Make the text handling better" (too vague on purpose).

CLICKUP-LIST: 1200600000023042, statuses `ready` (not started), `working`, `waiting`, `review`, `failed` (active) and `done` (closed)

The list is named "Factory probe" and is private to the operator. The operator asked for it on 2026-12-22: "Use aside browser use and create a private list in product space yourself". It holds the same three tickets, all in `waiting`, so none is in the trigger state yet. The id was read from the list's web address. No API call has confirmed it, because this phase uses no ClickUp token.

---

## 5. Paid runs: preparation

- **Markers (T019)**: one random value is stored as `probe-file` in the file store and as `probe-keychain` in the keychain. `bots secret list` prints one row for each.
- **Host digest, file**: `363d4960ea90b261f61d64b56bfc305f910faba18cfb68b236fe0d82c64ee82d`.
- **Host digest, keychain**: `26116abcb830fdbe1449780126c491fa08a95b10b3c0ed9e2168d1a5746e56a4`. The host read exits 0 under the account `probe-keychain@7b9d8456bee7`. The two differ by design, because the keychain holds the value as hex. Each backend is compared only with its own digest.
- **Planted defect (T024)**: `job/input/probe.diff` adds `shorten` to `src/text.js`. Line 30 adds three dots after `maxLength` characters, although the comment promises a result never longer than `maxLength`.
- **How the runs start**: the operator runs `scratch/run-probe.sh`. It keeps the drain output, the run record and the host's view of the clone before and after every run in `~/.local/state/skilled-factory-probe-logs`. The order is P12, P01, P10, P06, P05, then the two speckit passes. The review run comes before the question run, because neither depends on the other.
