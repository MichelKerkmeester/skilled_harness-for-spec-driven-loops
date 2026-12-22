# Live view: resumable state (update after each main step)
Last update: 15:00, all six research helpers done, PLAN.md and mockups drafted, challenge round done and folded in, page published. DONE except the report to "main". Lead owns design + plan. NO repo change. Read SAFETY.md first.

Paths. B = .skilled/skills/system-skilled-bots/runtime/lib, EA = .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts, FO = .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs, CLI = .skilled/bin/bots.cjs. Repo HEAD read: 88e52e0408b.

## Fake local model server: answer to the coordinator
Yes. h3-claude-opencode/fake/server.cjs is a scripted model server on 127.0.0.1 written by helper H3, with no model behind it. fake/run.cjs starts the installed `claude` and `opencode` binaries with an environment built from scratch (not inherited): a throwaway HOME, config and XDG folders inside the work folder, ANTHROPIC_BASE_URL or the provider baseURL set to that local server, keys `sk-ant-fake` and `fake`. 7 runs (c1 to c5 Claude, o1 and o2 OpenCode), all model requests logged in requests.jsonl. So: no request in those logs went to a real provider, no operator login or key was passed. Not checked: I did not packet-trace other traffic of the two binaries (telemetry was switched off by env), nor whether Claude looked in the Keychain in the runs without --bare (its config folder was a throwaway, and its requests went to the local server either way). I had told helpers "no model call". I learned of the server from the coordinator and verified it by reading the script.

## Per-runtime table (kinds: B via EA config executor-config.ts:11-18, `native` is refused for bots at posture.ts:193)
Full table with evidence: PLAN.md section 2 (the current version).
Evidence: h2-codex/notes.md, h4-pi-vibe/notes.md, h3-claude-opencode/ (pending). E2B and Daytona sandboxes return everything at the end (sandbox-e2b.ts:204-239, sandbox-daytona.ts:208-243). Delegated cloud runs write no log (dispatch.ts:1177-1203).

## Verified by me at source
- Child writes stdout.log itself through the fd: EA:1998-2007. Stderr held in memory to the end: EA:2207-2214. onStdout and onStderr once, at close: EA:2062, 2072.
- Secrets are redacted only after the child exits: runner.ts:1210, called once at 2957. So today's live file is RAW.
- Redaction is literal match + vault encodings: runner.ts:1104-1129. Key shapes in dispatch.ts:113-125 are NOT used on output.
- Control timer 1 s with a tail precedent: runner.ts:2725-2775, stuck-judge.ts:187-208 (256 KB chunk, 1 MiB line cap).
- Claude and OpenCode builders already print JSON. Codex, Pi, Vibe do not.

## Decisions so far
1. RUNNER writes a redacted, capped `events.jsonl` in the run folder ("steps"), from a tail of stdout.log. Not a reader that redacts on the fly: the app's process does not hold the runner's environment secrets or run tokens, so it could not hide them, and every app read would load the vault. The raw log is never shown.
2. Whole steps only, never token by token: a secret split over two deltas would pass.
3. Order: decode JSON, redact raw, clean escapes, redact again, then cut. Proven in proto/.
4. Codex: `--json` + `-o <run folder>/final-answer.txt` + `-c model_reasoning_summary=auto`, added in the bot layer like withSessionArgs (dispatch.ts:329, 1351), not in the shared fan-out builder. The -o file keeps the final answer and the decision question independent of the event format.
5. Pi: read its session file (documented v3, appended live, `--session-dir` exists) so stdout stays plain text. Under review against `--mode json` (bash tails 50 KB every 100 ms).
6. Read verb: `bots show <bot> --follow [--run <id>] [--after <n>] [--jsonl]`, one long-lived child for the shown bot. Barred inside a bot run like runs show (CLI:5657). No contract version bump (a bump forces a rebuild, bots.cjs:5204).
7. App: three depths: step on the bots list second line, short step block in the chat in place of `run working`, full view on Ctrl+T. The full view keeps the bots list from 100 columns, below that it takes the whole width with a one-line bot strip.
8. Packet: new top-level specs/system-skilled-bots/008-live-run-view, phased (007 exists only on a branch).
9. Reverses a builder-made safety rule (run-control.ts:8-11, NFR-S01) that no operator decision backs. Q188 never mentioned content.

## Helpers
- H1 runner trace (opus): done, h1-runner/trace.md. H2 Codex (sonnet): done, notes.md + samples. H4 Pi and Vibe (sonnet): done, notes.md + samples. H5 decisions (sonnet): done, notes.md. H6 app (opus): done, notes.md + caps. H3 Claude and OpenCode (sonnet): done, notes.md, samples, fake/. It once wrote /private/tmp/h3-outside-denied.txt by its fake run and removed it (I checked it is gone).
- H7 challenge (opus): done, h7-challenge/notes.md. 2 blockers + 9 plan changes, all folded into PLAN.md (section 11) and proto (25 checks).

## Prototype (throwaway)
proto/steps.mjs, proto/test.mjs. `nice -n 10 node test.mjs`: 25 passed (challenge attacks included).

## Found on the way (existing bug, not this feature)
Today's end-of-run scan misses a stored multi-line secret printed as plain text: runner.ts:1142-1144 with secret-matcher.ts:335. Reproduced by h7-challenge/multiline.mjs.

## Done
Page: https://claude.ai/artifact/VuLFGyvBiRdy1Ac6ykURL8 (version 1, private). To update it: edit page/src.html, run page/build.py, publish page/live-view.html with that url.
Repo unchanged at 88e52e0408b (git status --short empty). No tmux server, browser, fake server or app of this work is running.

## Open
Operator decisions 1 to 5 in PLAN.md section 9, and which runtimes their bots use. No build before those.
