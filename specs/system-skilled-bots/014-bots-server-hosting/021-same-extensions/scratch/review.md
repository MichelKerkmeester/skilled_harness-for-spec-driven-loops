Reviews by `muse-ember-1.1#max` through OpenCode Go on 2026-12-29, both rounds on the uncommitted change.

# Review of the uncommitted change (setup in job copies)

Scope reviewed: `git diff` plus the surrounding code in
`.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs`,
`.skilled/skills/system-skilled-bots/backend/lib/cloud.ts`, and
`.bots-cloud-setup.sh`. Proofs were run as small scripts under
`.git/tmp/review-exp/` (part/flock/git-status/symlink/SIGPIPE/codex
experiments and a copy of the `runSetup` promise logic).

## P0 — Later work inside a setup-made ignored directory is silently deleted by remove

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1390`
  (snapshot), `:954` (skip in `dirtyEntries`), `:2051` (`removeFacts`).
- What goes wrong: the snapshot records git tokens from
  `--ignored=matching`, which collapse a whole ignored directory to one
  token (`made/`). `dirtyEntries` then skips that token wholesale before
  hashing anything inside it. Input: setup creates `made/pkg.js`; after
  the snapshot the session creates *new* files in the same directory
  (`made/only-work.txt`) or deletes and recreates the directory with new
  content. `git status` still reports only `!! made/`, the token is in
  the recorded set, and remove never names the new files — `verbRemove`
  deletes the folder with no prompt, although requirement 4 says
  anything made later must still block remove. Proven with a scratch
  repo: snapshot tokens `[cache.db, made/]` are unchanged after adding
  `made/only-work.txt` and rewriting `made/pkg.js`.
- Smallest repair: record ignored *files*, not collapsed directory
  tokens — expand directories at snapshot time (walk with `lstat`, do
  not follow symlinks) and store file paths in the setup-made file. In
  `dirtyEntries`, skip an ignored directory only when the set of files
  currently inside it is a subset of the recorded files (content edits
  to recorded files stay exempt, matching the new test); any new path
  makes the directory report as lost work again. This also fixes the
  reverse false positive (a recorded `dist/` no longer matches when a
  tracked file is later committed into `dist/`).

## P1 — Background grandchildren outlive a "successful" setup and write after the snapshot and session start

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1377-1384`.
- What goes wrong: `runSetup` resolves and clears the timeout timer on
  the main child's `exit` event; it never ends the rest of the process
  group on that path. Input: setup script `(sleep 1; echo late > made-late.txt) &
  exit 0` (or any provisioner that backgrounds a build/daemon and does
  not `wait`). The snapshot at `:1388` and the session start that
  follows both happen while the grandchild is still running; files it
  creates afterwards are not in the setup-made record, and a failure it
  prints afterwards lands in the log after the job was recorded
  `setup: 'ok'` (with MCP servers enabled). Proven with a copy of the
  exact promise logic: resolved `passed=true` with `made-late.txt`
  absent at snapshot, present 1.5s later, log tail changed afterwards.
- Smallest repair: in the `exit` handler, kill the child's process
  group (`process.kill(-child.pid, 'SIGKILL')`, errors ignored) before
  resolving, so nothing the setup started survives into the snapshot or
  the session. (The timeout path already does this; the exit path must
  too.)

## P1 — The Mac start timeout is shorter than the server's own in-call caps; a start the server finishes is reported as failed

- Where: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:154`
  (`START_TIMEOUT_MS = 1_500_000`), used at `:491` and enforced by the
  transport timer at `:371`. Server caps inside the same `start` call:
  project-lock wait 660s (`cloud-server.cjs:65`, waited at `:1492`,
  holder can be a pack `fsck` with a 600s timeout at `:1329`), checkout
  600s (`:44`, used at `:1499`), setup 600s (`:54`), snapshot
  `git status` with the default 600s git timeout (`:1388` via `:202`),
  then Claude start/retry (30s each) and session lookup overshoot.
- What goes wrong: the new comment at `cloud.ts:153` budgets only
  checkout + setup + session start. Input: two starts of the same
  project at once on a slow disk — the second start waits at the
  project lock while the first job's pack runs `fsck`, then takes
  minutes for checkout and a cold setup; total legitimately exceeds
  1500s while every server-side cap is still respected. The Mac kills
  the ssh call, probes `showdata`, sees a `starting` record, and exits
  1 — while the server finishes the start and the job runs. A retry
  then refuses "already exists". The unbounded
  `SKILLED_BOTS_CLOUD_SETUP_TIMEOUT_MS` override (`cloud-server.cjs:54`)
  can widen the gap further. This breaks requirement 5 (cut/failed
  starts behave as before) for starts that were not cut at all.
- Smallest repair: raise `START_TIMEOUT_MS` to cover the sum of the
  in-call caps (lock wait + checkout + setup + snapshot + session,
  ≈2,700,000) and clamp the env override to at most 600,000; or bound
  the snapshot `git` call with a short timeout (its failure already
  fails closed on remove) and budget the rest.

## P1 — Unguarded setup-phase writes abort the start or crash the verb instead of marking the setup failed

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1373`
  (`openSync` of the log), `:1391` (`writeFileSync` of the setup-made
  file), `:1379` (timer `writeSync` before the group kill), and silent
  snapshot failure at `:1388-1392`.
- What goes wrong: none of these writes is guarded. Input: the server
  disk fills during setup (the log at `:1373` is uncapped — see the P2
  below) and the snapshot write at `:1391` fails with ENOSPC, or the
  timer's `writeSync` at `:1379` fails at the timeout moment. The
  snapshot failure propagates out of `runSetup` into `verbStart`'s
  catch, which deletes the whole job and rethrows — a failed setup
  *does* stop the job, against requirement 2. The timer failure is
  worse: the exception escapes the timer callback before
  `process.kill(-child.pid)` at `:1380` runs, the one-verb server
  process dies, and the setup process group is never killed. A spawn
  `error` (`:1382`, e.g. `bash` missing) is likewise swallowed with
  nothing written to the log, and a failed snapshot `git status`
  (`:1389`) is silently ignored, so `show` cannot say why.
- Smallest repair: guard all three writes. Open failure → return
  `'failed'`; snapshot block in try/catch → on error, append a line to
  the log (best effort) and treat the made set as empty (remove then
  fails closed by prompting); timer callback → kill the group in a
  `finally` (or kill first, write second, wrapped in try/catch); spawn
  error → write its message to the log.

## P1 — The shared-HOME lock does not cover the Pi part, and flock waiting burns the setup budget until the kill lands mid-write

- Where: `.bots-cloud-setup.sh:38-43` (flock in `home_tools`),
  `:75-77` (`pi_extensions`, no lock), `:41` (`flock 9`, no wait
  limit); server timer at `cloud-server.cjs:1378-1381`; non-atomic
  trust write at `.bots-cloud-setup.sh:63`.
- What goes wrong: (a) Requirement 6: two copies starting at once share
  one `$HOME` — the script's own comment at `:37` says so — but
  `pi update --extensions --approve` at `:76` runs in a later part
  with no lock held (Pi state is per-user in `$HOME`, cf. the
  `$HOME/.pi/agent/trust.json` write at `:60`), so concurrent setups
  run overlapping Pi extension installs against the same per-user
  package area. (b) `flock 9` waits without limit while the server's
  10-minute timer is already running for the waiting job. Input: job A
  holds the lock for most of its budget (cold `npm install -g bun` +
  plugin marketplace clone/install); job B spends that time queued in
  `flock`, then the server SIGKILLs B's whole group mid-locked-work —
  inside `npm install -g`, `claude plugin … install`, or the
  truncate-then-write `writeFileSync` of `trust.json` at `:63`, which
  can leave the shared file empty/truncated so every later setup's
  trust step throws on `JSON.parse`. The lock prevents concurrent
  damage but not kill-during-write damage.
- Smallest repair: run the Pi part under the same flock (same fd
  pattern as `home_tools`); bound the wait with `flock -w` against the
  remaining setup budget passed from the server (e.g. an env deadline)
  so a queued job fails the part cleanly instead of being killed
  mid-write; write `trust.json` atomically (temp file + rename, the
  pattern already used for the Claude trust file in
  `cloud-server.cjs:335-341`).

## P2 — A job kept as `failed` loses its setup state, so `show` never prints the setup tail

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1574-1585`
  (the `keepFailed` record), vs. the normal save at `:1548-1560` which
  includes `setup` (`:1559`); tail gating at `:1405-1408`.
- What goes wrong: the kept-failed record omits the `setup` field, so
  `validRecord` reads it back as `null` and `setupTail()` returns []
  even when the setup failed and its log is still on disk (the log and
  setup-made files are correctly *not* deleted on this path). Input:
  setup fails, then the Claude start fails and the session cannot be
  proven stopped (e.g. the session list keeps erroring), so the job is
  kept as failed. `bots cloud show` then prints the start failure but
  no "last lines of the setup", against requirement 2; the failure
  that started the chain is lost.
- Smallest repair: add `setup,` to the record saved at `:1574`.

## P2 — Symlinked setup script is silently skipped: no setup, no note, no MCP, record says nothing

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1368-1372`.
- What goes wrong: the existence check uses `lstatSync(...).isFile()`,
  which is false for a symlink to a regular file. Input: the project
  tracks `.bots-cloud-setup.sh` as a symlink (git mode 120000) to an
  in-repo script. `runSetup` returns `null` — identical to "project
  has no setup": no log file, no start note, no `(setup failed)`, and
  MCP servers stay disabled via the strict config. The job silently
  runs without the packages/extensions the project asked for.
  Proven: `lstatSync` on `symlink -> real.sh` gives `isFile() === false`.
- Smallest repair: follow the link only when it resolves inside the
  job copy (`statSync` + `realpathSync` under the folder) and run it;
  otherwise treat an existing but non-regular setup path as `'failed'`
  with a line in the log, instead of returning `null`.

## P2 — `.mcp.json` check accepts a directory, turning a passed setup into a failed job start

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1520-1521`.
- What goes wrong: `fs.existsSync(mcpFile)` is true for a directory
  (and for a symlink to one). Input: the commit tracks `.mcp.json` as
  a directory and the setup passes. `--mcp-config <dir>` is passed to
  Claude, the session start fails, and `verbStart`'s catch deletes
  the job (or keeps it failed) — whereas before this change the
  session started normally under `--strict-mcp-config` alone. A
  malformed MCP file thus becomes a lost job instead of a named,
  skipped configuration.
- Smallest repair: require a regular file —
  `try { fs.statSync(mcpFile).isFile() } catch { false }` — in place of
  `existsSync` at `:1521`.

## P2 — Setup log is uncapped and `show` reads it whole into memory

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1373`
  (child stdout/stderr straight to the log fd, no bound), `:1408`
  (`setupTail` does `readFileSync` of the entire log).
- What goes wrong: input is a verbose or runaway setup (progress spam,
  a `yes`-style loop, npm output to a file for ten minutes). The log
  grows until the disk fills (which also arms the P1 write failures
  above), and every later `showdata` reads the whole multi-hundred-MB
  file into the server process just to keep the last 12 lines — slow
  and memory-hungry on every call, for that job, forever (the file is
  kept for the life of the job). The codebase already has the bounded
  pattern for conversation logs at `:1719-1726` (read only the tail
  bytes).
- Smallest repair: read only a bounded tail in `setupTail` (same
  seek-and-read-last-bytes approach), and cap the writer side — e.g.
  poll the log size while the setup runs and kill the group as
  `'failed'` past a fixed cap (10 MB), so a runaway setup cannot fill
  the shared server disk.

## P2 — Codex trust check is a textual grep; a valid non-canonical entry gets a duplicate table appended

- Where: `.bots-cloud-setup.sh:55-57`.
- What goes wrong: the guard is `grep -qsF "[projects.\"$PWD\"]"`, an
  exact string match. Input: `$HOME/.codex/config.toml` already trusts
  this job path in another valid TOML spelling (single-quoted literal
  key `[projects.'/srv/agents/jobs/demo-1']`, or bracket spacing
  `[ projects."…" ]`) — reachable because trust entries are never
  removed when a job is removed, and the operator/Codex may rewrite
  the file between jobs. The grep misses, a second
  `[projects."<same path>"]` table is appended, and the shared config
  becomes invalid TOML (duplicate table) for every later Codex job.
  Proven with the exact append logic against both spellings: duplicate
  table appended each time.
- Smallest repair: test for the entry semantically instead of
  textually — parse the TOML (python3 with `tomllib` is in the agents
  image) and append only when `projects["<path>"]` is absent.

## P2 — Marketplace presence check flips to "add again" when grep closes the pipe early (pipefail + SIGPIPE)

- Where: `.bots-cloud-setup.sh:14` (`set -o pipefail`), `:50`
  (`claude plugin marketplace list | grep -q claude-code-mods` inside
  `if ! …`).
- What goes wrong: `grep -q` exits at the first match and closes the
  pipe; if `claude` writes again afterwards it dies with SIGPIPE
  (141), and with `pipefail` the pipeline reports failure *despite the
  match*, so the `if !` branch runs `claude plugin marketplace add`
  for an already-present marketplace. Input: a shared `$HOME` whose
  marketplace list output continues past the matched line (the list
  only grows over the home volume's life). The add can then fail
  (already exists), aborting `home_tools_locked` under `set -e` and
  failing the whole "bun, Claude plugin and trust" part — including
  the trust writes after it — although nothing was missing. Proven:
  with the same pipeline shape, output after the match line makes
  `if ! gen | grep -q …` take the branch and the pipeline exit 141.
- Smallest repair: capture the list first and grep the captured text
  (`list="$(claude plugin marketplace list 2>/dev/null)"` then
  `grep -q … <<<"$list"`), so there is no writer left to SIGPIPE.

Reviewer count of round one: 1 P0, 4 P1, 6 P2

---

# Round-two review of the uncommitted change (setup in job copies)

Scope: `git diff` plus surrounding code in
`.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs`,
`.skilled/skills/system-skilled-bots/backend/lib/cloud.ts`, and
`.bots-cloud-setup.sh`. Proofs are small scripts under `.git/tmp/review2/`
(`flock-test.sh`, `runsetup-copy.mjs`, `runsetup-setsid3.mjs`,
`orphan-parent.mjs` + `orphan-child.mjs`, `eloop.mjs`).

## Round-one P0 — Later work inside a setup-made ignored directory silently deleted: REPAIRED

- Snapshot now expands ignored directory tokens to files:
  `cloud-server.cjs:1398-1401` records `paths` and `files` (via
  `filesBelow`, `:1412-1418`, which does not follow symlinked dirs).
- `dirtyEntries` at `:955-961` skips a recorded directory only when the
  files currently below it are a subset of the recorded files; any new
  path is pushed as its own `!!` entry. A `filesBelow` failure falls
  through to naming the whole directory (`:963-978`), so it fails closed.

## Round-one P1 — Background grandchildren outlive a successful setup: REPAIRED for the process-group case (see P2 below for the setsid residual)

- `cloud-server.cjs:1395`: the `exit` handler now clears the timer,
  kills the child's process group (`:1388`) and only then resolves.
  Proven with `runsetup-copy.mjs samepgid`: `passed=true`, late file
  absent at snapshot and after 1.8s.

## Round-one P1 — Mac start timeout shorter than the server's in-call caps: OPEN (override path)

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:54`
  (`SETUP_TIMEOUT_MS = Number(env) || 600_000`, no clamp) against
  `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:154`
  (`START_TIMEOUT_MS = 2_700_000`), used at `cloud.ts:491`, enforced by
  the transport timer at `cloud.ts:371`.
- What goes wrong: the default path is now covered (the raise to
  2,700,000 landed), but the round-one repair also required clamping
  the env override to at most 600,000, and that half is missing.
  Input: server started with `SKILLED_BOTS_CLOUD_SETUP_TIMEOUT_MS=3600000`
  and a setup that legitimately runs 2,800s. The Mac kills the ssh call
  at 2,700s, probes `showdata`, sees a `starting` record and exits 1
  (`cloud.ts:1157-1169`), while the server finishes the start and the
  job runs; a retry then refuses "already exists".
- Smallest repair: clamp at `cloud-server.cjs:54`, e.g.
  `Math.min(Number(...) || 600_000, 600_000)` (test values below the cap
  keep working).

## Round-one P1 — Unguarded setup-phase writes abort the start: REPAIRED (main paths; residuals are the P2 below)

- Log open guarded (`cloud-server.cjs:1379`, returns `'failed'`),
  `say()` guarded (`:1380`), timer kills before writing and writes
  through the guarded `say()` (`:1389-1392`), spawn `error` is logged
  (`:1393`), snapshot block is in try/catch and fails closed with a log
  line (`:1397-1404`).

## Round-one P1 — Shared-HOME lock (Pi part, unbounded flock wait, non-atomic trust write): REPAIRED

- `.bots-cloud-setup.sh:42`: `flock -w 240 9` bounds the wait; a queued
  job now fails the part cleanly instead of being killed while waiting.
- `.bots-cloud-setup.sh:66-67`: `trust.json` is written to
  `${file}.new` and renamed into place, so a kill cannot truncate the
  shared file.
- The Pi part (`.bots-cloud-setup.sh:79-81`) still takes no lock, per
  the stated reason that Pi installs into the copy's `.pi` folder; the
  lock pattern itself was verified with `flock-test.sh` (lock held
  during `home_tools_locked 9>&-`, free afterwards). The hard-coded
  240s alignment is the P2 below.

## Round-one P2 dispositions (not counted as open)

- Kept-failed record loses setup state: REPAIRED — `setup,` added at
  `cloud-server.cjs:1607`; `show` prints the tail via `:1430-1434`.
- Symlinked setup script silently skipped: REPAIRED as a named failure
  — non-regular file logs a line and returns `'failed'`
  (`cloud-server.cjs:1382-1385`).
- `.mcp.json` directory accepted: REPAIRED for directories —
  `statSync(...).isFile()` at `cloud-server.cjs:1543` (the ELOOP
  residual is the P2 below).
- Setup log read whole by `show`: REPAIRED — `setupTail` reads only the
  last 64 KiB via `tail -c` (`cloud-server.cjs:1432`). Writer-side cap
  left as-is per instruction.
- Codex trust textual grep: unchanged (`.bots-cloud-setup.sh:58`), left
  as-is per instruction; no new reason found.
- Marketplace SIGPIPE flip: REPAIRED — list is captured first, then
  matched (`.bots-cloud-setup.sh:51-55`).

## P2 — A setup process that leaves the group, or whose server process dies, keeps writing after the snapshot

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1387-1395`
  (`detached: true`, group kill by `-child.pid` on timer/exit).
- What goes wrong: `kill(-pid)` only reaches the original process
  group, and the 600s timer lives in the server process. Inputs:
  (a) a provisioner that backgrounds a daemonizing helper which calls
  `setsid()` (new session/pgid) and writes after the parent exits —
  proven with `runsetup-setsid3.mjs`: `passed=true`,
  `lateAtSnapshot=false`, file present 2s later, i.e. after the
  snapshot and after the session starts; (b) the server process being
  killed by SIGHUP/SIGTERM while the setup runs (no signal handler is
  registered anywhere in `cloud-server.cjs`) — proven with
  `orphan-parent.mjs`: server child died on SIGHUP and the detached
  setup still wrote its file afterwards. In case (b) the orphan also
  keeps running with no time limit, can hold the shared-HOME flock,
  and can write into a folder that `remove` has already deleted.
- Smallest repair: for (b), register `process.once('SIGHUP'/'SIGTERM')`
  in `runSetup` that kills the group before exiting (removing the
  listeners when the promise settles). For (a) there is no in-process
  fix short of a pid namespace; at minimum the residual should be
  recorded as accepted for trusted setup scripts, since late files
  inside a recorded directory still fail closed at remove (`:959`).

## P2 — `.mcp.json` check throws on a symlink loop, turning a passed setup into a failed start

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1542-1543`
  (`fs.statSync(mcpFile, { throwIfNoEntry: false })?.isFile()`).
- What goes wrong: `throwIfNoEntry: false` suppresses only ENOENT.
  Input: `.mcp.json` tracked as a self-referencing symlink and a setup
  that passes. `statSync` throws ELOOP (proven with `eloop.mjs`), the
  exception reaches `verbStart`'s catch, and the job is deleted or kept
  failed — the round-one directory case's failure mode, through a
  different errno. A dangling symlink is handled (returns undefined).
- Smallest repair: wrap the check in try/catch returning false, as
  round one suggested: `try { fs.statSync(mcpFile).isFile() } catch { false }`.

## P2 — Remaining log-lifecycle paths still lose the error or abort a finished setup

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1379`
  (open failure), `:1544-1546` (session prompt), `:1387` (spawn inside
  the promise executor), `:1407` (`fs.closeSync(log)` in `finally`).
- What goes wrong: (a) when `openSync` fails, the error is discarded
  and `'failed'` is returned with no line anywhere; the session prompt
  then names `records/<job>.setup.txt` (`:1545`), a file that was never
  created, and `show` can print no tail and no reason. (b) `spawn()`
  throwing synchronously inside the executor rejects the promise
  instead of resolving `false` with a log line. (c) `closeSync` in the
  `finally` is unguarded: an EIO/ENOSPC close error after a finished
  setup propagates out of `runSetup`, `setup` is never assigned, and
  `verbStart`'s catch deletes the job (or keeps it failed with
  `setup: null`, losing the tail) — a failed *log close* stops the job.
- Smallest repair: omit the log path from the prompt note when the log
  could not be opened (or attempt one retry after `mkdirSync` of the
  records dir); wrap the `spawn` call so a synchronous throw resolves
  `false` after `say()`; wrap `closeSync` in try/catch.

## P2 — Flock wait is hard-coded to 240s regardless of the setup budget

- Where: `.bots-cloud-setup.sh:41-42` (`flock -w 240 9`).
- What goes wrong: 240s is aligned only to the default 600s server
  limit. Input 1: `SKILLED_BOTS_CLOUD_SETUP_TIMEOUT_MS=3600000` — a job
  queued over 240s fails "bun, Claude plugin and trust" although most
  of its budget remains (setup recorded failed, MCP servers withheld).
  Input 2 (default budget): the comment promises no waiting job is cut
  inside this part, but `-w 240` bounds only the wait; the locked work
  itself (npm/plugin installs) can still run past the 600s server kill.
- Smallest repair: pass the setup budget from the server (e.g. an env
  deadline set beside `SETUP_TIMEOUT_MS` at `cloud-server.cjs:54`) and
  derive the flock wait from the remaining budget instead of a literal.

Reviewer count of round two: 0 P0, 1 P1, 4 P2

---

# What the lead did with round two

- P1, the setting for the time limit had no upper bound: repaired, it is capped at ten minutes. Only the tests set it.
- P2, a link loop as `.mcp.json`: repaired, a link is not taken as a config file.
- P2, a helper that leaves the process group, or a server program that is killed: accepted. The setup file is a tracked file of the own repository, and a late file is named by `remove`. The advisor daemon of this repository leaves the group on purpose and ends after 30 idle minutes.
- P2, errors when the log cannot be opened or closed: accepted. They need a full or broken disk, on which the session itself cannot start.
- P2, the fixed wait of 240 seconds: accepted, because the time limit is now fixed too.

No third round ran. The two repairs are one line each and the cases ran again after them.

---

# Rounds three and four, 2026-12-29, after the live jobs (muse-ember-1.1#max)

Round three read the repair for a linked .mcp.json and the time limit. It found nothing in the first and one P1:
- A negative time limit ended each setup at once: repaired, only a value above zero counts. Eight values were tried by hand.

Round four read the list .bots-cloud-throwaway. It named three P0:
- Two ignored files whose names differ only in a control character hid each other: repaired, both stay named, with a case.
- A folder was dropped when the number of listed files equalled its count, so a file that came in between could hide another: repaired, each file in the folder must be listed by name, and the folder is read after the list.
- A "!" line does not bring back a file inside a listed folder: not a fault, git reads a .gitignore the same way. The user guide says so.

The setup cases ran again after the repairs, 7 passed.

Round five read both repairs again at commit 9b9f34316ef, with 0 P0, 0 P1 and 2 P2. Both are accepted, the code did not change:
- P2, a name with a control character can still hide behind another file in a few more layouts: accepted. Such a name is only made on purpose.
- P2, a job record without a base commit reads the list from a branch named "null": accepted. A start always stores the commit.
It tried 51 pattern sets, nested repositories, links, an unreadable folder, failing git calls and 1500 files, and no other work was hidden.

OPEN: 0 P0, 0 P1, 5 P2 accepted
