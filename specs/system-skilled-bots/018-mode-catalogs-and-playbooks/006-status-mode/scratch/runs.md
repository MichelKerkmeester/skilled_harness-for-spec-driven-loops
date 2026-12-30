# Run log — m-status leaf worker (status mode docs)

Model: Mistral Vibe (leaf worker, AI_SESSION_CHILD=1). Lane: block-lane, fresh Linux container, no network, no AI session.

| id | verdict | proving output line |
|---|---|---|
| BOT-022 | PASS | `bots: rebuilt /tmp/.../state/index/status.sqlite: 2 run row(s), 0 item row(s)` then row `last 20261230T202214Z-ea9099a1 converged`, no `stale:` line, exit=0 |
| BOT-023 | PASS | text status row `needs-you	local/bots-playbook	pb-query	item 20261230T202314Z-5453cdcd	...	see bots inbox	delivery slack:queued` exit=0, then `json ok, item present: true` |
| BOT-040 | PASS | JSON groups printed in order `needs_you, done, stopped, failed`; item row keys `botId,identity,state,at,actor,runId,schedule,reason,detail,progress`, run row adds `trigger,durationMs` |
| BOT-041 | PASS (after repair) | re-run prints `keys: id,botId,kind,...,proposal` (27 keys) with `kind: null` open row, `items: []` after the answer, the answered row with its answer under `--all`, and the copied `-old` row `expired` with `grants: null`; plain inbox prints the same expired row; BLOCK_EXIT=0 |
| BOT-042 | PASS | foreign `--as` printed `bots: --as needs a tty` exit=2, self `--as` answered exit=0, resumed record printed `dev | dev`, activity rows printed `actor dev` |
| BOT-149 | PASS (stub) / SKIP (external) | stub: `needs_you keys: reason=true detail=true progress=true reason=null` then `failed keys: ... reason=crash`, explain lines `pb-fails needs_you ...: no reason recorded` and `pb-fails failed ...: crash (class environment)` exit=0, `bots: no activity for pb-idle` exit=0. External variant SKIP: needs pi login and network, lane has neither |
| BOT-150 | PASS (stub) / SKIP (external) | stub: text form printed `run <id>`, `exit converged`, `answer:` + `stub done` exit=0; `json: version=2 bot=pb-answer exit=converged answer="stub done\n"`; unknown id `bots: run-unknown: ...` exit=4; child read `bots: child-read-refused: runs show prints run answers and runs no form inside a bot run` exit=2. External SKIP: needs pi login and network |
| BOT-151 | PASS (stub) / SKIP (external) | stub: run in other checkout exit=5, status exit=0, check printed `waitingElsewhere: [{"identity":"local/bots-other","waiting":1,"checkout":"/tmp/.../other"}]` and `roadmap in checkout: false`. External SKIP: needs pi login and network |
| BOT-195 | SKIP | `/block.sh: line 7: pnpm: command not found`, `exit=127` — pnpm is not on PATH in the lane container, the page's own Skip clause names it |
| BOT-196 | SKIP | `/block.sh: line 7: pnpm: command not found`, `exit=127` — same blocker as BOT-195 |
| BOT-219 | PASS (after repair) | re-run prints `notice: <item id>` then `bots: item <item id> answered; failure-notice review recorded` exit=0, and the list shows `failed<TAB>pb-fail<TAB>open 0<TAB>last failed <at>` with `needs_you<TAB>pb-ask<TAB>open 1`; `rows 5 unique true`; `--state urgent` refusal exit=2; BLOCK_EXIT=0 |
| BOT-220 | PASS (after repair) | re-run prints `follow saw the task while the run slept: true`, follow log holds heading `run <run id> of pb-long: cli-codex` with task `Work through the backlog.` and end `completed`, `run exit=0`, `follow exit=0`; `bots: no bot named nobody` exit=2; BLOCK_EXIT=0 |

| BOT-330 | PASS | joined read prints `version 1`, `parts inbox,status,activity,routines`, each part `code 0 stdoutMatch true stderrMatch true`; refusals: `--with needs --json` exit=2 with stdout 0 bytes, JSON-form details like `--with names each part once: status` as one JSON object on stdout; unknown-bot joined call overall exit=0 with `part chat code 4` and `part show code 2`; BLOCK_EXIT=0 |
| BOT-331 | PASS (after repair) | re-run prints `version 2 runs 2 skipped 0`, `history order: <run2>,<run1>`, `newest first: true`, and after the broken record `bots: <records dir>/zz-broken.json did not read and was left out` exit=0 with the two run lines still printed; BLOCK_EXIT=0 |
| BOT-332 | PASS | `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run` exit=2 under both `SKILLED_BOT_RUN_ID=r-child` and `AI_SESSION_CHILD=1`; unmarked follow `bots: no-runs: pb-calm` exit=4; marked plain read `bots: nothing yet for pb-calm` exit=0; BLOCK_EXIT=0 |
| BOT-333 | PASS | park line `bots: pb-ask run <run id> is waiting on a decision: item <item id>. See bots inbox.` exit=5; reads print the item rows exit=0; `files before: 39` = `files after: 39`, `state unchanged: true`, `checkout changes: 0`; BLOCK_EXIT=0 |

(All lane runs complete. Checks: BLOCK_EXIT=0, all bots packages PASS, catalog exit=0, bots-skill broken links empty. See lane/checks.log and report.md.)
