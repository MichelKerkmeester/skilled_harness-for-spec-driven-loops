# Iteration 5: Q3 (part B) - Terminal screen, bots CLI and the /bots:* commands

## Focus

Q3 part B: the `bots` CLI surface (`.skilled/bin/bots.cjs`), the terminal screen (`runtime/bots-tui`) and the `/bots:*` and `/doctor:bots` commands. Covered verb coverage against command coverage, help text, `--json` and refusal contracts, exit codes and screen actions. Also settles iteration 3's open item, whether the screen prunes needs-you items. Items that phases 002/003/009/010/012/013 already fixed were not re-raised.

## Actions Taken

1. Read the CLI's `USAGE` block, `VERB_SPECS`, `parseArgs`, `usageExit`, the refusal-object writer and the entry point in `.skilled/bin/bots.cjs`.
2. Mapped which CLI verbs each `/bots:*` command and `/doctor:bots` reaches (frontmatter, argument hints, body), plus the status mode's `bashAllowlist` in `mode-registry.json`.
3. Searched the Rust screen for the CLI verbs it calls, file writes or deletes, and its retention or prune logic. Read the inbox pane's handling of expired items and the palette's operator verbs.
4. Compared `--json` coverage with the agent-deck CLI in the reference repositories.

## Findings

1. **P2: Every usage error and every `--help` prints the whole ~180-line USAGE.** `usageExit` writes the message and then all of `USAGE` to stderr [SOURCE: .skilled/bin/bots.cjs:352-356]. `--help` after a verb checks only that the verb exists, then returns a bare `{ help: true }` [SOURCE: .skilled/bin/bots.cjs:635-639], and the handler prints all of `USAGE` [SOURCE: .skilled/bin/bots.cjs:3908-3911]. So `bots chat --help` gives no help focused on chat, and a one-flag typo buries the one error line under the full usage. Recommendation: key help text per verb, either in a `help` field on `VERB_SPECS` [SOURCE: .skilled/bin/bots.cjs:276-302] or by splitting `USAGE` by verb. On a usage error, print the error line and that verb's usage, plus "run bots --help for all verbs". Effort S-M, risk low. The screen and the commands do not parse USAGE (inferred from finding 5's command map), so the change is local.

2. **P2: Under `--json`, a usage error is still prose plus USAGE, which breaks the stated refusal contract.** The CLI's contract says "Under --json a refusal is one object on stderr and no prose line, so a script reads the reason" [SOURCE: .skilled/bin/bots.cjs:889-894]. Yet `usageExit` takes no `json` argument and always writes prose and USAGE [SOURCE: .skilled/bin/bots.cjs:352-356]. The channel and setup verbs use the same pattern [SOURCE: .skilled/bin/bots.cjs:2513-2515] [SOURCE: .skilled/bin/bots.cjs:2576-2578]. For example, `bots inbox --json --with bogus` or `bots channel list --json --bogus` exits 2 with no machine-readable reason. Recommendation: when `--json` is in argv, emit `{version:1, reason:"usage", class:"usage", detail:<message>}` from `usageExit`. Effort S, risk low.

3. **P2: Exit code 1 means three different things.** The documented table reads "1 run failure" [SOURCE: .skilled/bin/bots.cjs:210]. `channel drain` also "exits 1 when one failed or may have landed" [SOURCE: .skilled/bin/bots.cjs:135-137]. Any uncaught exception in `main` also becomes exit 1 [SOURCE: .skilled/bin/bots.cjs:4157-4160]. A wrapper, the drain job or a sk-git hook therefore cannot tell a bot's failed run from a CLI crash. Code 4 is shared as well: `stop` "exits 4 when nothing runs" [SOURCE: .skilled/bin/bots.cjs:175], while the table defines 4 as "refused before dispatch". Recommendation: add an internal-error code (for example 70, or the next free code 7) for the uncaught path, and document `stop`'s 4 as a refusal reason (`nothing-running`) so the table stays true. Effort S, risk med, because existing scripts may test `=== 1`. Search the YAML assets and hooks first.

4. **P2: `--json` covers reads only, and not all of them.** `VERB_SPECS` gives `json` to inbox, grants, chat, channel, status, activity, routines, runs, workflow and setup. It is absent from run, answer, enqueue, drain, stop, schedule, secret, skill and remember's writes [SOURCE: .skilled/bin/bots.cjs:276-302]. `grants revoke` refuses `--json` outright [SOURCE: .skilled/bin/bots.cjs:706]. Read forms such as `secret list` [SOURCE: .skilled/bin/bots.cjs:162], `schedule preview` [SOURCE: .skilled/bin/bots.cjs:73] and `channel roster list` [SOURCE: .skilled/bin/bots.cjs:128] have no machine form. So a workflow YAML or a consuming skill must scrape prose to learn the run id that `run` produced, the item a write `answer` queued, or the next fire times. The reference agent-deck CLI gives write verbs a `--json` result with a status field (`added`, `done`, `already_done`, `ambiguous` with candidates) [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/agent-deck-main/cmd/agent-deck/todo_cmd_test.go:58-75]. Recommendation: add `--json` to `run`, `answer`, `enqueue`, `stop` and `schedule preview` first, each printing one `{version, outcome, runId|itemId|requestId, exit}` document. Effort M, risk low (additive).

5. **P2: The read-only `/bots:status` command cannot reach most read verbs, so "what did my last run do" has no read-only command path.** The status mode's allowlist is exactly `status`, `inbox`, `activity` and `routines` [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:90] [SOURCE: .skilled/commands/bots/status.md:21]. The pure reads `runs`, `runs show`, `grants list`, `channel list`, `remember --list`, `workflow check` and `secret list` [SOURCE: .skilled/bin/bots.cjs:84] [SOURCE: .skilled/bin/bots.cjs:115] [SOURCE: .skilled/bin/bots.cjs:131] [SOURCE: .skilled/bin/bots.cjs:179-187] are either unreachable from any command or reachable only through the mutating `/bots:run`. `/bots:run` lists `grants list` among its verbs and stops at a `:confirm` checkpoint before it runs [SOURCE: .skilled/commands/bots/run.md:3] [SOURCE: .skilled/commands/bots/run.md:73]. Recommendation: widen the status allowlist and argument hint to every pure read form (`runs`, `runs show`, `grants list`, `channel list`, `remember --list`, `workflow check`), and move `grants list` out of `/bots:run`. Effort M (the YAML, presentation and registry change together), risk low.

6. **P3 (settles iteration 3, finding 7): The screen never prunes needs-you items, and expired items stay listed indefinitely.** The screen is a pure CLI client. Its read calls are `status`, `activity`, `inbox`, `routines` and `chat` [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:192-196], and its only write verbs are `answer`, chat writes such as `rename` [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:150] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:188], and the six palette operator verbs (finding 7). A search of its sources for `remove_file`, `remove_dir`, `prune` and `retention` finds only external-editor temp files and test fixtures. The inbox pane says it outright: "Expired items stay listed and cannot be answered." [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/inbox.rs:38]. The CLI's `inbox` also lists expired items by default [SOURCE: .skilled/bin/bots.cjs:47-51]. Combined with iteration 3's negative runtime grep, needs-you items have no retention path in the runtime, the CLI or the screen. The expired group therefore grows without bound and clutters the first screen the operator sees. Recommendation: add a `needsYou.expiredDays` retention to the housekeeping pass that already handles the done folder (iteration 3), and collapse the screen's expired group to a count row by default. Effort S, risk low.

7. **P3 (inferred): The screen's command menu covers only the six lifecycle verbs, so grants, run details and channel state need a second terminal.** The palette's operator verbs are Run, Stop, Pause, Resume, Enable and Disable [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs:398-411]. Other palette entries are keys, bot choice, filter, print and answer [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs:51-65]. Revoking a standing grant, the safety-relevant undo of an `always` answer given in the screen through `GrantConfirm`, cannot be done from the screen. Neither can opening `runs show` for a failed run. Recommendation: add `grants list`/`revoke` and a run-detail view backed by `runs show --json`. Effort M, risk low. This depends on the screen's contract major [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/parse.rs:127-137].

8. **P3: An unknown verb gets no suggestion.** `parseArgs` returns `unknown verb: <x>` [SOURCE: .skilled/bin/bots.cjs:659], and `unknown option` [SOURCE: .skilled/bin/bots.cjs:642] is the same, even though the full verb and option sets are at hand in `VERB_SPECS` and `KNOWN_OPTIONS` [SOURCE: .skilled/bin/bots.cjs:305]. Recommendation: add a small edit-distance "did you mean" over those sets. This fits naturally with iteration 1 finding 7 (unknown-key refusals with no suggestion). Effort S, risk low.

9. **Confirmed strengths (no recommendation):** `--help` after a typo'd verb reports the typo instead of hiding it [SOURCE: .skilled/bin/bots.cjs:636-638]. Options that belong to another verb are refused [SOURCE: .skilled/bin/bots.cjs:660]. The screen rejects a CLI payload whose contract major is newer than it reads [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/parse.rs:127-137]. The CLI reads that contract number from the runtime module instead of restating it [SOURCE: .skilled/bin/bots.cjs:855-862]. Bot-child writes are barred per verb through `CHILD_REFUSED_VERBS` [SOURCE: .skilled/bin/bots.cjs:328].

## Ruled Out

- Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning.
- Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code).

## Dead Ends

- None new.

## Edge Cases

- Ambiguous input: "screen usability" was read as action coverage and inbox clutter. Rendering, theme and mouse behaviour were deferred, because earlier phases tested them heavily.
- Contradictory evidence: the stated `--json` refusal contract [SOURCE: .skilled/bin/bots.cjs:889-890] is contradicted by `usageExit` (finding 2). This is recorded, not resolved.
- Missing dependencies: none.
- Partial success: none. Finding 3's "risk med" rests on an unverified count of consumers that test `exit === 1` (UNKNOWN).

## Sources Consulted

- .skilled/bin/bots.cjs:34-215, 276-336, 340-356, 625-660, 855-900, 2513-2578, 3908-3915, 4120-4168
- .skilled/commands/bots/{create,run,schedule,status}.md, .skilled/commands/doctor/bots.md
- .skilled/skills/system-skilled-bots/mode-registry.json:30-98
- runtime/bots-tui/src: cli/argv.rs, cli/write.rs, cli/parse.rs, screens/inbox.rs, state/palette.rs, state/messages.rs, keys/mod.rs:300-430
- agent-deck-main/cmd/agent-deck/todo_cmd_test.go:58-77 (reference)

## Assessment

- New information ratio: 0.89 (7 fully new, 2 partially new: finding 6 settles an earlier partial, finding 9 is confirmation)
- Questions addressed: Q3
- Questions answered: Q3 (part A in iteration 4, part B here)

## Questions Answered

- Q3 is now fully covered. Memory and skill proposals and chat/channels plumbing were covered in iteration 4. The terminal screen, the CLI and the commands are covered here.

## Questions Remaining

- Q1 remainder: `recipe-instantiate.cjs` parameter safety, the `bots-create-*.yaml` steps and the workflow-file checker invariants. Q1 stays open.
- Q4 and Q5: untouched.

## Reflection

- What worked and why: mapping `VERB_SPECS` against the status allowlist and the screen's argv builder showed the coverage gaps mechanically. All three are closed lists in code, so a set difference stands as evidence rather than impression.
- What did not work and why: the reference-repo grep for "did you mean" found nothing relevant, because the reference CLIs either use a framework or do not suggest.
- What I would do differently: grep the workflow YAML assets for exit-code tests before rating finding 3's risk.

## Recommended Next Focus

Q4: advisor routing (`mode-registry.json` aliases, `hub-router.json`), hooks (the git-hook trigger `enqueue --git-commit`), spec-kit and goal integration (`spec_folder` injection), and how sk-code, sk-git, deep-loop and cli-external-orchestration consume or provide bots. The `--json` write gap (finding 4) and the exit-1 overload (finding 3) are inputs to the "bots as provider" side. Close the Q1 remainder (`recipe-instantiate.cjs`, workflow-file invariants) in a short pass alongside.
