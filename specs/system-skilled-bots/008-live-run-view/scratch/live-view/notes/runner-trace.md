# H1 runner output trace

Read-only trace at repo HEAD 88e52e0408b. Nothing was run: no bot, no test, no build. CONFIRMED means read in code at
the line given. INFERENCE and UNKNOWN are marked. Paths:
- B = .skilled/skills/system-skilled-bots/runtime/lib
- D = .skilled/skills/system-deep-loop/runtime (EA = D/lib/deep-loop/executor-audit.ts, FO = D/scripts/fanout-run.cjs,
  EC = D/lib/deep-loop/executor-config.ts)
- CLI = .skilled/bin/bots.cjs

## 1. Sequence of a run and its files

| Step | What | Where | Mode |
|---|---|---|---|
| Run folder | resolveRunFolder makes `<skilled tree>/.skilled/skills/.state/system-skilled-bots/<identity key>/runs/<runId>` (git-ignored, never in a linked worktree) | B/runner.ts:1830, B/state-root.ts:1779-1781, 1828-1833, 1843-1859 | dir 0700 |
| Evidence paths | ledger/, observability.jsonl in the run folder; receipts under the state root | B/runner.ts:555-566, 1835 | |
| ledger/state.jsonl | created empty before the child | B/runner.ts:1872-1874 | dir 0700, file by umask |
| observability.jsonl | "started", "dispatching", "terminal" and similar rows, never child output | B/runner.ts:684-696, 1875, 2681, 3499 | umask |
| Secret set | collected once, before the child | B/runner.ts:2440-2442 | memory |
| Receipts | receipt dir made, INTENT before spawn, COMPLETION at settle | B/runner.ts:2679; EA:1975, 2070 | dir 0700 |
| stdout.log | engine opens it with 'w' and gives the fd to the child | EA:1998-2007, closed in the parent 2010 | no mode passed: 0666 & ~umask (0644 at umask 022), inside a 0700 dir |
| Lease side file | names pid, pgid, deadline, seed (with run folder) | B/runner.ts:2867-2896 | |
| Vibe only | private temp folder `skilled-bot-lineage-*` with prompt, home, output; export.json copied to receipts, then the folder is removed | B/dispatch.ts:1250-1259, 1270, 1297-1305; FO:5299-5333 | mkdtemp |
| Exit | onStderr, provider markers, COMPLETION, onStdout, failure row | EA:2040-2169 | |
| Scan | redacts memory copies and the files in run folder + receipts | B/runner.ts:2957 | rewrite keeps mode (1191) |
| Record | written after everything else | B/runner.ts:3508 | |

**stdout.log is live.** The child holds the fd itself, so bytes land as the child writes them; the runner is not in the
path. How often they land depends on the CLI's own buffering. No run-side echo (echoStdout false, B/dispatch.ts:1424).

**There is no stderr.log.** Stderr is piped, held in memory (EA:2207-2214) and after the scan written redacted to the
runner's own stderr (B/runner.ts:2959), which for a scheduled job is the agent log. It is not kept in the run folder.

Callbacks:
- onStdout: whole text (or tail), once, at close (EA:2072).
- onStderr: whole text, once, at close (EA:2061-2062).
- onStderrActivity: live, once per stderr chunk, NO argument (EA:276, 2208). The runner uses it to reset the stall clock
  (B/runner.ts:2856-2858).

Caps:
- stdout.log on disk: none by default. `max_output_mib` ends the run as output-capped when size >= limit
  (B/runner.ts:2704, 2741-2745), checked once a second (CONTROL_POLL_MS, 215).
- In-memory stdout: last 20 MiB, cut to a line start (EA:1696-1717).
- stderr: 10 MiB; later chunks are dropped silently, the pipe still drains, activity still counts (EA:2207-2214).
- The scan reads each file whole (B/runner.ts:1181). A read that throws returns "no match", with no report (1182-1184).
  INFERENCE: a log above Node's maximum string size would stay raw and unreported.

## 2. Progress, stall, stuck

- RunProgress is never written. It is computed on each read by readRunProgress from stdout.log: size, mtime, and the
  `type` or `event` word of the last JSON line in the last 8 KiB (B/run-control.ts:66-69, 172-219). Fields:
  B/activity.ts:71-78. Called by the activity read, B/status.ts:808.
- It deliberately exposes no text because the text is not redacted yet (B/run-control.ts:8-11).
- Limit: a last JSON line longer than 8 KiB gives the previous word or null, since a partial line does not parse.
- Stall: 1 s timer; log size growth or a stderr chunk resets the clock (B/runner.ts:2712-2754, 2856).
- `stall_minutes`, `stuck_repeats` and `max_output_mib` are refused for native, cli-pi and cli-mistral-vibe
  (STALL_UNJUDGED_KINDS, B/definition.ts:232-233, 764-793), because those kinds write nothing until they end.
- Text to JSON:
  - pi, vibe: the reason for the refusal goes away if the new mode really emits during work. The set, its messages and
    tests must change on purpose; nothing changes by itself.
  - codex: stall keeps working, now by log growth. A long silent tool call still looks stalled, as today.
  - Byte ceilings mean something else: JSON with tool results is far larger than a final answer.
  - stuck judge: plain lines use the word "error"; JSON uses is_error, type error, status/state (B/stuck-judge.ts:78-129).
    A status word other than `error` with an `error` field, or completed/success/succeeded, is ignored (90-92). New event
    shapes need checking against it.
  - Chat step lines map event words in CLI:2066-2084. Unknown words read as "working".

## 3. Redaction

- Functions: scanRunOutput -> redactText / redactFile (B/runner.ts:1210, 1142, 1178). Single call site: 2957. So it
  runs once, AFTER the child exits.
- The decoded answer is checked a second time (scanAnswer 1274, called 3005), and again on `runs show` (1288-1307).
- Secret set: collectAllKnownSecrets (B/dispatch.ts:487-494) =
  - environment values except keys every kind admits, plus top-level `.env*` values (443-470), filtered by
    looksLikeSecretValue (410-419: at least 8 characters, not boolean, number or absolute path)
  - every vault value of the identity, owner namespaces included (B/secrets.ts:1069-1097)
- Files: every regular file under the run folder and receipt folder; symlinks skipped (B/runner.ts:1225-1253).
- Match rule: literal substring, minimum 8 characters (B/dispatch.ts:110).
  - Vault values also: hex both cases, base64/base64url at three offsets, percent-encoding, JSON-escaped form
    (B/runner.ts:1116-1125; B/secret-matcher.ts:279-292, encoded forms only from 12 bytes, 244).
    The hex, base64, URL and JSON forms at runner.ts:1117-1123 apply from 8 characters.
  - Env and dotenv values: LITERAL ONLY (`if (!vault) continue`, B/runner.ts:1116).
  - Wrapped base64/hex is joined over line breaks first (B/secret-matcher.ts:335).
  - NO key patterns. SECRET_PREFIXES (ghp_, ghs_, sk-, AKIA, ...) exist (B/dispatch.ts:116) but only findSecretLiteral
    uses them (505-525), not output redaction.
- Not in the set: values created after line 2440. The gateway run token (B/dispatch.ts:1214), the egress token
  (B/runner.ts:2798) and the GitHub run token (B/sandbox.ts:944-954) are never added to `known`. A file a bot reads that
  holds an unknown secret is also not caught.

**Window.** stdout.log is raw from the first byte until the scan. Readers: the same OS user (and root); 0700 folder.
Every bot child is that same user. The seatbelt profile allows all reads (B/seatbelt.ts:11, 154).

**Runner dies.**
- SIGTERM/SIGHUP: child group ended, up to 5 s grace; if the flow closes within 2 s it scans as usual, else
  closeInPlace writes the record with no scan (B/runner.ts:1744-1753, 1727-1743, 1577-1587).
- A throw closes with no scan if it lands before line 2957 (1549-1569, 3595-3601).
- SIGKILL or crash: the child is detached and owns the log fd, so it keeps running and writing raw text. Later
  closeKilledRun writes a record and does not scan (840-871). A drain ends the child only past its deadline
  (B/run-control.ts:286-301; B/request-drain.ts:704-711).
- Result: such logs stay raw on disk until the folder is pruned. The CLI does not show them: readRunAnswer returns null
  unless the exit is converged or awaiting-decision (B/runner.ts:1289).

**On a stream.** The matcher is a pure function over a full string; it holds no state across calls. For live use:
- split over chunks: buffer to complete lines first (stuck-judge.ts:164-207 has the pattern: offset, StringDecoder, partial)
- split over delta events: line buffering is not enough. Either publish only complete items, or join deltas per item and
  hold back (longest form - 1) characters; wrapped encodings need more
- JSON escaping: parse, redact each decoded string (keys too), then serialize. That also covers env values the raw scan
  misses in escaped form
- redact before truncating, or a cut secret slips through
- two adjacent fields or events that each hold part of a secret will still pass

## 4. Consumers of the stdout format

logFormat table, EC:212-275: codex text, claude claude-stream-json, opencode opencode-json, pi text, vibe text.

| Consumer | Where | If codex/pi/vibe switch to JSON without other work |
|---|---|---|
| finalAnswerText | B/dispatch.ts:961-967 | text kinds return the raw stream, so the answer becomes JSONL in chat, delivery, memory |
| parseDecisionMarker | B/dispatch.ts:973-978 (marker at line start), B/runner.ts:3021 | marker sits inside a JSON string: question missed, run reads as completed instead of parked. Worst break |
| remember / no-update markers | B/dispatch.ts:1033, 1050 | also missed |
| posture gate | B/posture.ts:193-196, READABLE_LOG_FORMATS B/dispatch.ts:362 | a new format name refuses every such bot until added |
| tool-result scan | B/tool-result-scan.ts:120-142, B/runner.ts:2967 | only claude is scanned. Others return no-tool-results-in-stream, which does not block grants. With real tool results in the stream that wording is false and the scan should cover them |
| cost | B/run-cost.ts:333-338 | codex parser already expects `--json` turn.completed (255-266), so cost goes from unreported to a figure. Above 20 MiB codex/opencode cost is unreported (472, 511). Pi has no parser. Vibe reads export.json, not stdout |
| provider outage and reset time | EA:1487-1617 | JSON lines count only with `error`/`errorKind` key, type/event `error`, failed result, or final/error. Last 20 non-empty lines only. Other error shapes are lost and the run reads as a crash with no provider wait |
| Vibe completion | B/dispatch.ts:1452-1457, FO:5217-5229 | export.json, independent of stdout, as long as --output-dir still writes it |
| harness sessions | B/dispatch.ts:288-335 | flags only; claude, pi. Not stdout |
| stuck judge, progress, chat steps | section 2 | |
| login probe | B/dispatch.ts:1713-1714 | answer must equal a number: every codex/pi/vibe login check fails |
| runs show | B/runner.ts:1299 | uses TODAY's format table on OLD logs; a new reader needs the raw-text fallback claude/opencode have (964-965) |
| model check | EA:596-599 | opencode only |

**Fan-out shares the builders.** Bots call fanout-run.cjs buildLineageCommand (B/dispatch.ts:1059-1074; sandbox
B/sandbox.ts:239). Same functions: buildCodex FO:4622, Claude 4666, Opencode 4898, Pi 5086, Vibe 5240, table 5378-5400.
So changing flags there changes deep-loop fan-out, and also adjudicate-claims.cjs:695-735 (returns raw stdout). Fan-out
effects:
- it kills a lineage whose stdout passes 20 MiB (FO:4319-4327, 6592)
- salvage falls back to raw stdout, so JSONL would be saved as iteration text (fanout-salvage.cjs:57-89)
- pending-question detection reads raw text for non-Claude kinds (cli-guards.cjs:231-251)
- quota detection reads the last 40 raw lines (cli-guards.cjs:283-291)
- a second format table, record-iteration-evidence.cjs:104-111, must agree
- the conformance test asserts that text kinds carry no --json / --format (executor-adapter-capabilities.vitest.ts:149-165);
  exact codex argv is asserted in fanout-run.vitest.ts:1228, 1500

Bot-only alternative: add the flag in the bot layer, as withSessionArgs does (B/dispatch.ts:329-335, applied 1351), and
give bots their own effective format for finalAnswerText, posture, content scan and readRunAnswer. sandbox.ts needs the
same step. Fan-out then stays unchanged. Position matters: codex ends with `-`, pi with the prompt.

## 5. Remote and isolated paths

| Path | Live? | Evidence |
|---|---|---|
| Local direct | yes, by child fd | EA:2006 |
| Through gateway | yes, same dispatch | B/dispatch.ts:1223 |
| Worktree isolation | yes; run folder stays in the main tree | B/state-root.ts:1812-1833 |
| Queue drain / resume / scheduled | same runBot path; evidence built alike | B/runner.ts:1835, 1853 |
| sandbox fake (local process) | yes, chunk by chunk, appended to stdout.log | B/sandbox-fake.ts:174-183; B/sandbox.ts:838-843 |
| sandbox e2b, daytona | NO. One HTTP call returns stdout at the end; onStdout is never called; the log is written once after | sandbox-e2b.ts:204-239; sandbox-daytona.ts:208-243; sandbox.ts:867 |
| delegate | NO. Vendor cloud task (not a child bot); no stdout.log; outcome stdout is '' | B/dispatch.ts:1177-1203; B/delegate.ts:310-416; B/runner.ts:2706 |
| GitHub App | not a run host; mints a run token | B/sandbox.ts:944-954 |

- Sandboxed runs skip the audited engine, so provider markers and Vibe completion are not applied there (sandbox.ts:826-925).
- e2b/daytona on timeout or abort return empty output (sandbox-e2b.ts:223-227).
- fake keeps about 1 MiB in memory for the answer but the log is complete (sandbox-fake.ts:27, 176).
- fake decodes each chunk alone, so a split UTF-8 character is damaged (sandbox-fake.ts:175).

## 6. Retention

- 200 run folders per bot by default, by count, no age and no size (B/repo-config.ts:170-177).
- Planned at B/status-index.ts:701-710; folders of open or awaiting items are kept (696-699). Deletes only real folders in
  the identity's runs folder (600-620).
- Runs only when the index is BUILT: first call or rebuild (B/status.ts:582-588, 1000; status-index.ts:919). Ordinary
  reads and the listener sweep never prune run folders (channel-queue.ts:1815-1844). In practice they can pass 200.
- No log rotation or compression. Job (agent) logs are trimmed to 1 MiB (B/state-root.ts:1463).
- An events file inside the run folder is pruned with it at no extra cost.

## 7. CLI and app

- `activity`: status.activityReport (CLI:4645) -> live side files -> RunProgress (B/status.ts:775-808). `show` carries the
  same progress in its timeline (B/timeline.ts:152-168). Neither returns text.
- `runs`: run records only (CLI:4674-4711). `runs show`: record plus final answer (CLI:4716-4763).
- No verb prints stdout.log or a transcript of a run. No follow or stream read verb. CLI:2126 polls every 200 ms, but only
  during a chat send and only for a step word.
- Long-lived verbs exist (channel listen, gateway, intake) but none serves run output.
- The app polls: 5 s while something changes, 10 s after a poll with nothing new (bots-tui/README.md:21), by running CLI
  children.
- Loopback servers: gateway.ts:1035-1060 (127.0.0.1, /health and /r/<run>/<provider>/..., bearer = the child's own run
  token) and egress.ts:810. bridge.ts is a CLIENT of the shared state service, not a server. The gateway sees model
  traffic only for routed bots and sees no local tool events. Its token belongs to the child, so it is a poor place for
  a transcript endpoint.
- Child bar: isBotChild = SKILLED_BOT_RUN_ID or AI_SESSION_CHILD=1 (CLI:672-676). CHILD_REFUSED_VERBS (515, checked 5669)
  covers write verbs. Reads stay open, except `runs show`, refused separately at 5657-5660. A transcript verb needs its
  own refusal beside that one. The code says the bar is not an authentication (668-671): a child can read the files.

## 8. Insertion points

**A. Tail stdout.log in the runner's control timer** (B/runner.ts:2712-2754, beside stuckJudge.readLog at 2725), one final
drain after dispatch returns and before 2957.
- For: no deep-loop change, child I/O unchanged, `known` in scope, pattern already in stuck-judge.ts:187-204.
- Risks: up to 1 s delay; the 256 KiB read per tick can lag; matching is synchronous in the lease/stop loop, so it must be
  bounded and must never throw; the timer returns early once `ended` is set (2713), and returns at 2732 when no bound is
  set, so the call has to sit above that line; stops if the runner dies; no stderr; events file adds a second place to leak.
**B. Pass the chunk on the stderr callback** (EA:276, 2208; B/dispatch.ts:1434; B/runner.ts:2856).
- For: additive, and today's only live source for a kind that reports on stderr.
- Risks: shared engine; free text to parse; a chunk can split a line or a character; ignored by sandbox.ts:844, which
  has the chunk and drops it.
**C. Reader side: a follow/read verb that tails stdout.log, normalizes and redacts in memory.**
- For: nothing in the runner changes, no second file, works for a run whose runner died.
- Risks: each reader must load the secret set (keychain reads); it handles raw text; must refuse bot children; must fail
  closed when the vault does not read; the end-of-run rewrite renames a new file over the old one (B/runner.ts:1189-1192),
  so a follower must notice a changed inode or a smaller size and restart.
**D. Pipe stdout and tee.** Not advised: puts the runner in the child's output path, so a runner crash can break the child
  or lose the log, and backpressure becomes possible.
**E. Gateway tap.** Only routed bots, no tool output.

Judgment: A for stored history, or C for the smallest risk to paid runs. Both only help kinds whose stdout is an event
stream. Today that is Claude and OpenCode; codex, pi and vibe need the format step in section 4 or another source.

A run folder path is named in the child's own prompt (B/dispatch.ts:661-664), so a child can edit an events file kept
there. Treat its content as untrusted, or keep it under the state root (still the same OS user).

## Not settled
- UNKNOWN: what codex text mode puts on stderr, and how each CLI buffers. Repo comments imply codex shows life on
  stderr or stdout; a captured run settles it.
- UNKNOWN: real JSON shapes for codex/pi/vibe errors, so the provider-marker rows are rules read against no sample.
- UNKNOWN: umask of installed jobs, so 0644 is derived from umask 022 in this shell.
- UNKNOWN: whether real e2b/daytona APIs could stream; only this adapter was read.
- Not measured: matcher cost on a large live stream.
