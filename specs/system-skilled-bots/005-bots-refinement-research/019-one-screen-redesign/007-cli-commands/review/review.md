---
title: "Review: 007-cli-commands"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "007-cli-commands review"
importance_tier: "normal"
contextType: "general"
---
# Review: 007-cli-commands

Done after the merge. The child merged into the integration branch without the independent review the other children got, so this reviews the integrated code.

- **Change reviewed:** `8d738c107f7` (short help, verb aliases, `setup channel` and payload contract 2) and `a90a0117063` (records the keep-own-output answer and closes the phase). Both were built on `f5f7317da10`, merged into the redesign branch by `5bd376a5991`, and reached the integration branch's first-parent line through `16fd084362d`.
- **HEAD checked:** `7babf5c6a28`.
- **Changed by a later phase:** 020/010 changed what 007 decided for `bots <verb> --help`. 007 printed the full usage there. HEAD prints only that verb's lines and adds `bots help <verb>`. Bare `bots --json` now answers with the usage object on stdout. Everything else 007 built (`SHORT_USAGE`, `VERB_ALIASES`, `aliasNotice`, `bareVerb`, the `setup channel` parse, `PAYLOAD_CONTRACT` 2 and the crate's `CONTRACT` 2) is the same at HEAD.
- **Baseline used:** sk-code (`sk-code-review`). **Surface evidence used:** SKILLED.

## Findings

| id | severity | file:line | what is wrong | why it matters | suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| G1 | P2 | `.skilled/bin/bots.cjs:291-299`, `.skilled/bin/bots.cjs:552-566`, `lib/status.ts:451` | The notice matches words only, so forms that `bots list` cannot replace still point at it. `aliasNotice` returns `'status' is now 'bots list'` for `status --rebuild`, `status --unregister <id>` and `status --all`, and `'inbox' is now 'bots list'` for `inbox --all` (checked by calling the exported `aliasNotice`). `list` takes none of those options. Every index refusal names `run bots status --rebuild` as its repair, so the documented repair step prints a pointer to a verb that cannot rebuild. | An operator who follows the notice ends at `bots list --rebuild` and the usage error `list takes no --rebuild`. "The old name keeps working" softens this, so it does not block. | Skip the notice when the call uses an option the new verb has no counterpart for (`--rebuild`, `--unregister`, `--all`). Or list `status --rebuild` and `status --unregister` as current forms, the way the job forms are. |
| G2 | P2 | `.skilled/skills/system-skilled-bots/mode-registry.json:89-90`, `runtime/tests/hub-routing.vitest.ts:78-97` | `/bots:status` now runs `bots list` by default under a mode that declares `mutatesWorkspace: false`. The allowlist test that proves a read "writes nothing" covers only the six pure reads, not `list` or `show`, and both write the status index on a cold or stale state root. The root cause and the probe are 001's F1. | The default view of a mode declared non-mutating has no write-nothing proof. `status` had the same gap before 007, so 007 moved the default without making it worse. | Close 001 F1 first. Then either add `list` and `show` to the write-nothing case, or record in the mode and the test why the index cache write is exempt. |
| G3 | P2 | `.skilled/bin/bots.cjs` `parseChannel` refusal texts (reached from the `setup channel` branch of `parseArgs`) | Refusals of the new form name the old one. `setup channel nosuch --json` answers `{"refusal":"usage","detail":"channel setup takes telegram, slack, ..."}`. The summary lists this as Known Limitation 5. | It teaches the old name in the error of the new form. Cosmetic. | Pass the typed form into `parseChannel` and use it in its messages. |
| G4 | P2 | `.skilled/commands/bots/assets/bots-status-auto.yaml:39`, `.skilled/commands/bots/assets/bots-status-confirm.yaml:50` | The new show view puts `{bot_id}` into the shell line unquoted and with no `--`, while `{repo}` on the same line is quoted. The allowlist is a prefix match (`node .skilled/bin/bots.cjs show`). The crate's `show_argv` puts `--` before the id for this reason. The older `{run_id}` and `--bot {bot_id}` slots share the gap, so it predates this phase. | An id with shell metacharacters from the request text is passed to the shell as-is. The operator is the source, so the reach is small. | Write `show -- "{bot_id}"` in both workflows (and quote the older slots the same way). |

## What I verified and how

- **Spec, plan, tasks, acceptance criteria and implementation summary:** read for the child, plus D006 and D011 in the parent decision record. Also read the 020/010 CLI-contracts summary to see what it changed in this phase's surface afterwards.
- **The change:** read `git show 8d738c107f7` for `bots.cjs` in full, and at HEAD read `SHORT_USAGE`, `VERB_ALIASES`, `aliasNotice`, `bareVerb`, `usageExit`, the `help` handling in `main`, the bare branch and the `require.main` notice hook. Also read the status route workflows, `status.md` and the status mode's allowlist in `mode-registry.json`.
- **Targeted tests, run at HEAD in the runtime folder:** `npx vitest run --no-coverage tests/board.vitest.ts tests/timeline.vitest.ts tests/cli-verb-aliases.vitest.ts tests/cli-golden-output.vitest.ts tests/cli-json-error.vitest.ts tests/ui-release.vitest.ts tests/command-assets.vitest.ts tests/hub-routing.vitest.ts`. Result: `Test Files 8 passed (8)`, `Tests 66 passed (66)`, exit 0.
- **Typecheck:** `npm run typecheck` exited 0.
- **Each acceptance criterion at HEAD:**
  - **AC-001** holds. The golden file pins `bots help` and `bots --help` at 20 lines. `cli-verb-aliases.vitest.ts` checks every `VERB_SPECS` verb against `help all`.
  - **AC-002 and AC-003** hold. The golden file pins plain `status`, `inbox`, `activity` and `routines`, each with its own stdout and exit and the notice on stderr only. The alias test compares each old name with the same call under `SKILLED_BOTS_SCHEDULED_FIRE`. It finds no notice under `--json`, `--with`, a scheduled fire, a bot run or the five job forms.
  - **AC-004** holds. The status workflows name `bots list` and `bots show`, and the registry allowlist keeps the four old reads.
  - **AC-005** holds for the logic only. `bareVerb` is unit-tested, and piped bare `bots` equals `bots list` (golden plus the alias test). The terminal branch was not opened, which the AC already says.
  - **AC-006** holds. `setup channel` parses as `channel setup`, gives the same `--check --json` stdout and exit, and meets the same bar in a bot run.
  - **AC-007** holds. `ui-release.vitest.ts` passed, `PAYLOAD_CONTRACT` is 2 in `lib/contract.ts:17`, and `CONTRACT` is 2 in `bots-tui/src/lib.rs:70`.
- **Refusals and exit codes (020/010 contract):** a probe on a throwaway world (temp `HOME` and state, the probe's own `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at an empty scratch folder) ran `bots --json`, `setup channel --json`, `setup channel nosuch --json`, `setup channel telegram extra --json`, `help list`, `help show` and `show --help`. Each usage error under `--json` gave one usage object on stdout and exit 2. Each help call gave exit 0 with that verb's lines.
- **Notices never reach stdout:** the notice is written in the `require.main` hook to stderr only, after `main` resolves. A parse error, `--help` or a crash prints none.
- **Secrets and paths:** the notice echoes only fixed table words, never a typed value. No added code writes a file.
- **Comment hygiene:** the 007 code diff adds no spec paths, phase numbers or REQ, AC, ADR or task ids in comments (grep over the added lines found none).

Rule sources: none. Overrides: none. Refused: none. Ignored: none. Conflicts: none

Not checked: AC-008 (the advisor regression fixtures and the compiled-routing canaries), `cargo test` and the whole vitest suite were not rerun, because the brief limits runs to the targeted files and typecheck. The bare `bots` terminal branch needs a real TTY.

Review status: APPROVED

COUNTS p0=0 p1=0
