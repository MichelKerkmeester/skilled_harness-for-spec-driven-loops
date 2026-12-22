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
