# Review of the packed program and the late helpers

Reviewed by muse-ember-1.1#max on 2026-12-29. What the lead did with each finding:

- F1 (P1): on the real server the shared service runs in /home/bots, also when a job folder started it. The removal now leaves `claude daemon run` alone wherever it runs, and a test case proves it. Closed.
- F6 (P2): the test now runs the packed program. Closed. The case "runs the shipped CLI through node -e with ssh and docker stand-ins" ran it before as well.
- F2 to F5 (P2): accepted. Each needs a crafted case, loses no work and a second removal repairs it.

After these repairs: 0 P0 and 0 P1 open. The report follows as written.

# Review: bots cloud packing (`buildRemoteCommand`) and `endProcessesIn`

Scope read completely: `lib/cloud.ts` `buildRemoteCommand` (251-269) and its caller
`productionTransport` (455-474); client `verbRemove` (1598-1738); server `verbRemove`
(`scripts/cloud-server.cjs` 2261-2310), `stopAndProve` (2190-2237), `endProcessesIn`
(2244-2259), and helpers `checkedJobFolder`, `agentsSessions`, `sameFolder`,
`changeSession`, `commandArgs`. Proof scripts are under `rev/.git/tmp/`. This Mac has
no `/proc`, so anything needing a real Linux process table is marked read only.

## F1 — cwd-only selection can kill the shared daemon (and pid 1, and any live other session) sitting in the folder

- Severity: **P1**
- Where: `scripts/cloud-server.cjs:2245-2255` (`inside()` selects purely by
  `/proc/<pid>/cwd` prefix; the only exclusion is `process.pid`).
- Input: Two jobs run at once. Job A's session was started with `runClaude(..., folder)`
  (line 1591), so a background service daemon spawned from that session keeps cwd =
  job A's folder. The service is shared: per the comment at 241-248 it "ends when no
  session runs". Now remove job A while job B's session still runs on that service.
- What goes wrong: `stopAndProve` stops only A's sessions. The shared service survives
  (B still runs), but its cwd is A's folder, so `endProcessesIn` SIGTERMs then SIGKILLs
  it — killing the daemon that serves job B, breaking Rule 1 ("never ends … the daemon
  that serves all jobs", nor a process of another job). Nothing checks identity: no
  pid-1 exclusion, no live-session cross-check, no cmdline check. The same hole kills
  any operator process whose cwd happens to be in the folder.
- Proof: `.git/tmp/fakeproc.js` (copy of `endProcessesIn` with the `/proc` root faked by
  symlinks; deadlines shortened 5000→700 ms). Output: `inside() selection: 1,36213,36214,36218,36219`
  — fake pid 1 is selected, and `F daemon-labelled cwd==folder pid 36218 exited: {"sig":"SIGTERM"}`.
  Premise read only: that the real service keeps its spawner's cwd could not be verified
  here (no Linux/claude container); the repo's own daemon spawn (line 261,
  `spawn('claude', ['daemon','run'])` with inherited cwd) shows the pattern.
- Smallest repair: in `inside()`, exclude pid 1, pids of live sessions from
  `agentsSessions()` whose folder is not this one, and pids whose `commandArgs()` is the
  shared `claude daemon run` (helper already exists at line 2312).

## F2 — a writer whose cwd is outside the folder recreates the folder; removal still reports success

- Severity: **P2** (crafted: needs a surviving helper that chdir'ed out)
- Where: `scripts/cloud-server.cjs:2249` (cwd-only match), 2289-2292, 2308 (`removed: true` unconditional).
- Input: Helper (daemonized, cwd outside the job folder) periodically writes
  `<folder>/state/last.json` by absolute path — the same write that caused the original bug.
- What goes wrong: It is never selected, never killed. `rmSync` deletes the folder, the
  writer recreates it, and `verbRemove` returns `{removed: true}` while a broken job
  folder remains. The SIGKILL wait loop (2257) also never re-kills new entrants and
  never asserts emptiness before `rmSync`.
- Proof: `.git/tmp/fakeproc.js`: `E external recreator cwd=outside pid 36217 exited: ALIVE`;
  `folder exists 600ms after rmSync (E recreates?): true true`.
- Smallest repair: after `rmSync`, recheck `fs.existsSync(folder)` (loop kill+rm a
  bounded number of times); if it reappears, fail loudly instead of returning `removed: true`.

## F3 — snapshot-then-kill with no revalidation (pid reuse)

- Severity: **P2** (crafted; container pid numbers are large)
- Where: `scripts/cloud-server.cjs:2248-2256`.
- Input: A selected pid exits and is reused by an unrelated process between the
  `inside()` snapshot and its `process.kill`.
- What goes wrong: The kill lands on the innocent reuser. Cwd is verified at snapshot
  time only, never re-read before signalling.
- Proof: read only (pid reuse cannot be forced on this Mac); the structure is visible at 2248-2255.
- Smallest repair: immediately before each kill, re-read `/proc/<pid>/cwd` (and start
  time from `/proc/<pid>/stat`); skip the pid if either changed.

## F4 — new `realpathSync` throw point after session entries are already removed

- Severity: **P2** (crafted race; retry succeeds)
- Where: `scripts/cloud-server.cjs:2290`, after `changeSession('rm', …)` at 2283-2288.
- Input: Folder is deleted by someone else between `fs.existsSync(folder)` (2289) and
  `fs.realpathSync(folder)` (2290).
- What goes wrong: `realpathSync` throws ENOENT; the removal fails (exit 1) having
  already removed the session entries. Record and trust remain, and a retry completes
  (`gone` is accepted at 2285), so damage is one failed call — but it violates
  "a refused/failed removal changes nothing" for a throw point the diff introduced
  (`rmSync(..., {force:true})` alone would not throw).
- Proof: read only.
- Smallest repair: treat ENOENT from that `realpathSync` as "already gone" and skip the
  kill+rm block.

## F5 — packed program: uncaught-error stacks and top-level await differ from plain `node -e`

- Severity: **P2** (current source unaffected; see below)
- Where: `lib/cloud.ts:267` (`eval(...)` wrapper).
- Input 1: source throws outside the handler `try` (module level). Plain:
  `[eval]:5` + `at [eval]:5:7`. Packed: `<anonymous_script>:5` + extra
  `at eval (eval at <anonymous> ([eval]:1:1), …)` frame. Exit code 1 both; line numbers
  preserved. The operator-facing first line (`firstLine`, `lib/cloud.ts:630`) differs.
- Input 2: source uses top-level await. Plain `node -e`: runs (status 0). Packed:
  `SyntaxError: await is only valid in async functions…` (status 1).
- What goes wrong: Error text is not byte-identical for uncaught errors, and a future
  top-level await in the server source would break in packed mode only. For the shipped
  source neither occurs: all handler errors are caught by `main()` (identical messages,
  see Held), and the source is a `.cjs` file run as a file in tests, so top-level await
  would already fail there.
- Proof: `.git/tmp/equiv.js` cases `plain-uncaught/packed-uncaught`, `plain-syntax/packed-syntax`,
  `plain-tla` (status 0) vs `packed-tla` (status 1); `.git/tmp/nested.js` (same stack diff).
- Smallest repair: none needed for this source; the execution test in F6 guards regressions.

## F6 — new tests do not execute the packed program, and leave kill-path cases uncovered

- Severity: **P2** (current code verified working; this is regression-detection weakness, Rule 5)
- Where: `tests/cloud.vitest.ts:427-432` (packing), 1723-1747 (remove helper).
- Input: mutate the wrapper outside the base64 payload (`.toString("utf16le")` instead of
  `"utf8"`, or a `requre` typo). The test only extracts the payload and gunzips it, so it
  still passes while execution fails.
- What goes wrong: The packing test proves payload round-trip, not behaviour (argv/stdin/
  require/exit codes). The remove test covers only a SIGTERM-obeying helper at the folder
  root: no SIGTERM-ignoring case (second loop at `cloud-server.cjs:2252`), no other-job
  survivor case (Rule 1), no refused-removal survivor case (Rule 2). Without the repair
  it fails only by hanging at `await ended` (1742) until the 120 s process-project
  timeout (`vitest.config.ts:58,91`) — read only here.
- Proof: `.git/tmp/mutation.js`: `mutated utf16le current-test-pass: true | exec status: 1`;
  `mutated requre typo current-test-pass: true | exec status: 1`.
- Smallest repair: execute the built remote command locally once (node -e + verb + stdin,
  assert status/stderr) and add a SIGTERM-ignoring helper plus an other-job survivor
  assertion to the remove test.

## Tried and held

- Packed size: source 99,797 bytes → base64 35,916 chars (`.git/tmp/actual.js`), far under
  the 128 KB single-argument limit.
- argv / verb dispatch: synthetic echo case byte-identical plain vs packed vs packed-through-`sh`
  (`.git/tmp/equiv.js` `CASE echo: plain==packed true`); actual program file/plain/packed/sh
  identical for unknown verb (2), bad job (2), `removeinfo` missing job (1), `listdata` (0),
  `app status` (0), `app bogus` (1), no verb (2) (`.git/tmp/actual.js`; `check` differed
  only in `freeBytes` between runs).
- require: source requires only `node:` builtins (lines 30-33, 911, 1166); nested-function
  require identical packed vs plain (`.git/tmp/nested.js` `deep: function:b.txt` both);
  `__filename`/`__dirname`/`require.main`/`module.filename` equal in the echo case; no
  `__dirname`/`import.meta`/top-level `arguments` use in the source (grep).
- stdin: binary stdin identical via shell (equiv.js); actual `pack` verb (git index-pack
  inherits stdin) identical status 1/stderr packed vs plain, and `start` frame-length
  refusal identical status 2 (`.git/tmp/actual2.js`).
- Exit codes: 0/1/2 identical in all synthetic and actual cases above; caught-error
  messages identical (`cloud-server: …` lines).
- Quoting: packed program contains no single quote (base64 + wrapper); `packed==packed-sh`
  in actual.js; ssh receives the remote command as one argv element (`lib/cloud.ts:285`)
  and spawns without a local shell (343), so only the remote shell parses it.
- Kill selection boundaries: cwd == folder root killed, cwd in subdir killed, sibling
  prefix job `demo-12` survives, jobs parent survives (`.git/tmp/fakeproc.js` A/B killed,
  C/D ALIVE) — the trailing-slash prefix logic is correct.
- SIGTERM-ignoring helper: killed by the SIGKILL phase (`G … {"sig":"SIGKILL"}`).
- Bounded time: two 5 s phases (2253) plus at most one `/proc` scan overshoot; fakeproc
  elapsed 1415 ms at 700 ms deadlines; the `remove` transport timeout is 300 s
  (`timeoutFor`, `lib/cloud.ts:492-498`), well above ~10 s.
- Rule 2 placement: `endProcessesIn` (2290) sits after every refusal gate — invalid
  fingerprint (2264), no such job (2268), `stopAndProve` failures (2269 via 2219/2232-2233),
  fingerprint mismatch (2271-2273), session-entry removal failure (2285-2287). Read only.
- Rule 4 placement: kill happens after the server fingerprint check (2270) which is bound
  to the client-side named confirmation (`lib/cloud.ts:1719-1734`); no new loss category
  is introduced beyond F1/F2.
- Operator attach client and the `changeSession` daemon run with cwd `/srv/agents`
  (`lib/cloud.ts:306`, `cloud-server.cjs:261` inherited cwd), never a job folder — not
  selected (read only).
- Rule 5 for packing: the modified test does fail on the old plain-text code — the regex
  captures only up to the first quote and gunzip of the capture throws (read only from
  `tests/cloud.vitest.ts:430-432`; vitest not run, banned here).

OPEN: 0 P0, 1 P1, 5 P2
