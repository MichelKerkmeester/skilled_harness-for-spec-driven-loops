# Review report — third round, part 2 (cloud module and server)

Scope: last commit `8df64437acb` only (repair of the second round). Contract read:
`/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/build-contract.md`.
Lead decisions read: `/private/tmp/claude-501/s/443620869156/scratchpad/w/f2/.git/brief.md` lines 40-51.
All proofs are my own or re-run from `.git/review/proofs`, writing only under `.git/review/tmp`.
No tracked file was changed.

---

## 1. Round-two P0/P1 repairs: re-run

| Round-two finding | Proof re-run | Result |
|---|---|---|
| P0-1 leading-dash branch as git option | `new-branch-option.mjs` | **HOLDS**: `listdata` code=0, other record bytes before=306 after=306, `show` still code=0; fault check FAILED. |
| P0-2 remove/start race | `new-remove-start-race.mjs` | **HOLDS**: job lock serializes; old remove does not delete new record (`recordExists=true`, list `racejob working`). |
| P1-1 stale pid-less row after restart | `new-remove-restart.mjs` plus `r3-state-remove.mjs` | **HOLDS for the reported state** (`working`, pid null): remove code=0 in 503 ms, folder gone. New blocked/no-pid state issue below. |
| P1-2 failed start cannot stop live session | `new-start-cleanup.mjs`, `r3-state-remove.mjs` | **HOLDS when a short id was printed**: stop event `00000001`, stopCalls=1; failed job kept with remove hint when list fails. Gap with no parseable short id below. |
| P1-3 dead locks only reclaimed by age | `new-locks.mjs` no longer matches the new lock layout (`records/<job>.tell.lock/pid` gone; it crashes ENOENT). New proofs `r3-lock-race.mjs`, `r3-tell-race.mjs` | **PARTIAL**: one waiter takes over a dead `.lock` and concurrent tells hold the lock (`r3-tell-race.mjs` OK, one resume). Two waiters at once both enter: P1-1 below. |
| P1-4 pack cut before shallow line | `new-cut-pack.mjs` | **HOLDS**: retry code=0, `copyHasShallow=true`, `git log` status 0; fault check FAILED. |
| P1-5 start cut before record | `new-cut-start.mjs` (old pause target is now the provisional record) plus `r3-starting.mjs`, `r3-record-only.mjs`, `r3-cut-git.mjs` | **PARTIAL**: starting record is written first, list/show/tell/stop/fetch/remove behave on record-only and after-session cuts; an early cut after `git init` cannot be removed: P1-3 below. |
| P1-6 two first starts race in `ensureBare` | `probe-concurrent.mjs` | **HOLDS**: four real concurrent starts codes 0,0,0,0, folders all true. |
| P1-7 ignored directory contents absent from fingerprint | `p2-ignored-dir.mjs` | **HOLDS**: fingerprints differ (`be82...` vs `b010...`), stale remove code=2, folder remains. |
| Round-one regression proofs | `p0-remove.mjs`, `p1-session.mjs`, `p1-extra.mjs`, `p1-static.mjs`, `p1-transfer-small.mjs`, `p1-memory.mjs`, `p1-trust.mjs` | All claimed checks pass. `p1-trust.mjs`'s two-tell check waits on the old `race.tell.lock` path and timed out before the second tell; adapted `r3-tell-race.mjs` passes (second tell refuses, one resume). `perf-list.mjs` was interrupted when my lock proof cleared `.git/review/tmp`; rerun result at the end of this report. |
| Line size / node -e | direct measure + suite test | Whole remote command `buildRemoteCommand` for `listdata` is **87,747 bytes** (raw program 84,774, stripped 84,754), under 100 KB. Program ends with unconditional `main()` and `serverSource` strips the shebang; e2e test uses shipped `bots.cjs`, fake ssh/docker on PATH and no transport seam. |

---

## 2. New findings

### P1-1. Two waiters taking over the same dead lock can both enter the critical section
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:710-716` (`acquireLock`), same pattern at `:310-315` (`withTrustLock`).
- **What happens**: `lockHolderIsDead(lockPath)` and `fs.renameSync(lockPath, stale)` are not tied to the inode that was judged dead. Waiter A judges the old lock dead, renames it away, removes it and makes a fresh lock. Waiter B, which had also judged the old lock dead before A's rename, then calls `renameSync(lockPath, staleB)` and moves **A's fresh lock** aside, deletes it and makes its own lock. Both are inside the lock at once. The comment's claim that the rename prevents two takers from entering is false because the rename is not conditional on the inspected inode. The same unguarded rename in `withTrustLock` lets two trust writers enter together after a stale age.
- **Proof**: `.git/review/proofs/r3-lock-race.mjs` uses the shipped `acquireLock` exported from a temp copy of the source and two workers on one dead lock with a rename delay of 20 ms and 150 ms. Output:
  ```
  START 57088 1798494186032
  START 57089 1798494186176
  END 57088 1798494186839
  END 57089 1798494186982
  FAIL two waiters entered the lock at the same time (takeover race)
  ```
  The second START is 144 ms before the first END: both held the same lock. A concurrent remove and start can therefore overlap again, undoing the P0-2 protection.
- **Smallest fix**: While reading the holder, record `lstatSync(lockPath)` dev/ino. After `renameSync(lockPath, stale)`, `lstatSync(stale)`; only delete stale and proceed when dev/ino equals the recorded dead lock's dev/ino. If it differs, move it back to `lockPath` and retry (do not delete it). Do the same in `withTrustLock`, or create the lock as one exclusive file whose holder content is written to a temp file first and published with `linkSync` (EEXIST is the lock).

### P1-2. A blocked row with no pid is shown as `asks`, not stopped
- **File:line**: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:810-814` (`stateForSession`), line 812.
- **What happens**: The repair's `stateForSession` only maps `pid === null && state === 'working'` to `stopped`. A row with `pid: null` and `state: 'blocked'` falls through to `mapSessionState`, which returns `asks`. Build contract line 67 says "A row without `pid` has no process, whatever its state says", and the lead decision says "A row without pid has no process, everywhere." `list` and `show` therefore report a stale post-restart blocked row as waiting for an answer when no process exists.
- **Proof**: `.git/review/proofs/r3-state-remove.mjs` starts a job, clears its pid with a stop event and sets state `blocked`; server `listdata` row is `{"pid":null,"state":"blocked","hasPidKey":true}` and cloud `list --json` row state is `asks`:
  ```
  cloud list row state: asks
  FAIL blocked with no pid shows asks, not stopped
  ```
- **Smallest fix**: In `stateForSession`, return `'stopped'` when `session.pid === null` and the state is a live state, at least `working` or `blocked`:
  `if (session.pid === null && (session.state === 'working' || session.state === 'blocked')) return 'stopped';`

### P1-3. A start cut after `git init` but before checkout leaves a job that `remove` refuses to clean
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1822-1834` (`removeFacts`), specifically `:1828` (`strictHeadCommit`) and `:1831-1834` (`refList` on a failed probe).
- **What happens**: `start` writes the starting record, makes the job folder and runs `git init` (`:1291-1299`) before the checkout (`:1331`). If the server is killed in that window, the folder holds an empty but valid git repository (no `HEAD` commit) and the record stays `phase: "starting"`. On removal, `removeFacts` probes git successfully, then line 1828 calls `strictHeadCommit(folder)`, which fails because `HEAD` is unborn. If `.git` exists but the probe itself fails, line 1833 calls `refList(folder)`, which fails too. `removeinfo` and `remove --yes` both exit 1 and the folder and record stay, so the job name is blocked forever. This contradicts the lead decision that `remove` cleans a cut start "like any other job". (Before the starting record, a folder without a record took the soft `headCommit` path and could be removed.)
- **Proof**: `.git/review/proofs/r3-cut-git.mjs` creates the exact state: starting record plus `git init` folder, no checkout. Output:
  ```
  list: cut failed 2026-12-28 21:50 (start did not finish)
  removeinfo: code=1 "the current commit of this copy could not be read. fatal: ambiguous argument 'HEAD'..."
  remove yes: code=1 ... folder=true record=true
  FAIL cut start whose folder has empty git repo cannot be removed
  ```
- **Smallest fix**: In `removeFacts`, treat a record with `phase === 'starting'` or `phase === 'failed'` as unfinished: use `headCommit(folder)` (soft) instead of `strictHeadCommit`, and when the git probe fails for an unfinished record fall back to `plainFolderEntries(folder)` instead of `refList(folder)` refusal. Keep the strict fail-closed behavior for healthy recorded jobs (P0-3).

### P1-4. A failed start with no parseable short id leaks its live session when the session list fails
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:563-570` (`stopSessionsInFolder`), `:1384-1413` (`verbStart` catch), especially `:1409-1413`.
- **What happens**: `claude --bg` exits 0 but its output has no `backgrounded · <short id>` line, so `backgroundedShortId` returns null and `lookupSessionByFolder` fails with `the start line named no short id`. In the catch, `knownRef` is null (`:1386`), so the code takes the `else` branch `stopSessionsInFolder(folder)`. That function ignores the `agentsSessions()` error and stops only rows it sees; with the session list failing it stops nothing. `keepFailed` stays false, so `removeJobArtifacts` deletes the folder and starting record (`:1412-1413`), leaving the live session with a deleted cwd. The lead decision says that when the stop cannot be proven, folder and record stay as a failed job with a remove hint.
- **Proof**: `.git/review/proofs/r3-state-remove.mjs` sets `FAKE_BAD_START_OUTPUT=1` and `FAKE_AGENTS_FAIL=1` for the second start:
  ```
  bad start code/stderr: code=1 "the started session could not be found in the session list. the start line named no short id"
  folder exists: false
  record exists: false
  start event exists/stopped: {"startEvent":true,"stopCalls":0}
  FAIL started session was left running while folder and record were removed
  ```
- **Smallest fix**: Track that `runClaude --bg` ran and returned 0. When `knownRef` is null, have `stopSessionsInFolder` prove the stop (return false on `agentsSessions` error or on any row with that cwd and `pid !== null`, re-reading until the same lookup deadline). If it cannot prove the stop, set `keepFailed = true` and save the failed record with the reason; only call `removeJobArtifacts` when the stop (or absence of a session) is proven.

### P2-1. Unreadable subdirectory inside an ignored folder is counted as 0 files and never hashed
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:784-789` (`readdirSync` catch returns), `:793-798` (`lstatSync` catch continues).
- **What happens**: `ignoredDirSummary` swallows unreadable directory errors instead of failing closed. An ignored folder `build/locked` with an unreadable mode `secret.txt` produces `ignored entry {path:"build/", count:0, partial:false}`; the question says `lost ignored folder build/ (0 files)` and the fingerprint contains only the directory-name token, not the work inside. An unreadable *file* in the same walk instead fails `removeinfo` with exit 1 EACCES, so the two cases are inconsistent. On this Mac `remove --yes` failed at `rm` with ENOTEMPTY, so no loss was shown there, but the question and fingerprint are wrong and a platform that can unlink inside the unreadable directory would delete unnamed work.
- **Proof**: `.git/review/proofs/r3-ignored.mjs` output:
  ```
  removeinfo code/stderr: {"code":0,"stderr":""}
  ignored entry: {"path":"build/","status":"!!","hash":"9b11...","count":0,"partial":false,"limit":1000}
  remove question: ... lost ignored folder build/ (0 files) ...
  ```
  and `.git/review/proofs/r3-unreadable-delete.mjs` shows `remove --yes code 1 ENOTEMPTY, secretWasThere true` after the 0-file question.
- **Smallest fix**: In `ignoredDirSummary`, rethrow as a Refusal on `readdirSync`/`lstatSync` failure (`the ignored folder ... could not be read. Nothing was removed.`) instead of `return`/`continue`, matching the existing fail-closed treatment of unreadable files and failed git reads.

### P2-2. The P1-6 concurrent first-start test can pass on the unfixed racy server
- **File:line**: `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts:639-658`.
- **What happens**: The test starts four jobs with `Promise.all` and relies on natural scheduling of the four `pack` processes to hit `ensureBare`. The race is not forced. Against the old `cloud-server.cjs` from `HEAD~1` with the test's own transport pattern (sync for non-producer, async producer path), the four starts returned `[0,0,0,0]` and all four folders existed on one run, so the test would pass on the broken code; two other runs returned `[0,1,1,0]` and `[1,0,1,1]`.
- **Proof**: `.git/review/proofs/r3-test-weak.mjs` run three times:
  ```
  old broken server with the test pattern codes: [ 0, 0, 0, 0 ]
  folders exist: [ true, true, true, true ]
  FAIL the author test pattern passes on the old racy server, so it does not prove concurrent first starts
  ---
  old broken server with the test pattern codes: [ 0, 1, 1, 0 ]  (catches)
  ---
  old broken server with the test pattern codes: [ 1, 0, 1, 1 ]  (catches)
  ```
- **Smallest fix**: Make the collision deterministic: put a small git wrapper on `PATH` for the test that pauses `git init`/`git config` for ~200 ms (or a preload hook on the four server children with a barrier file), so the four initializers overlap every run; then assert all four complete and the bare repository has both config values. Also add a P1-5 early-cut case (record plus `git init` folder, no checkout) with `remove --yes` succeeding, which would catch P1-3 above.

---

## 3. Checked and found right (brief)

- Lock order has no deadlock: every path takes job lock then project/trust lock; `pack` takes project lock only; nothing takes project or trust lock then a job lock.
- A holder killed before writing `holder.json` is reclaimed after the 5 s `LOCK_UNREADABLE_AGE_MS`, below both 15 s job wait and 120 s project wait. A live pid with another start time is judged dead (`processStartTime` check at `:680-683`). Release checks dev/ino before removing (`:732-735`) for the ordinary replacement case.
- Wait limits fit Mac transport limits: job lock 15 s inside 300 s tell/stop/remove and 900 s start; project lock 120 s inside 3600 s pack, 900 s start and 300 s remove (remove worst normal path ~145 s); trust lock 10 s inside 300/900 s; pack waiting has 120 s < 300 s idle timer.
- Starting record: second start waits on job lock and after kill gets `already exists`; `listdata`/`list` show one failed row with reason `start did not finish`; `show` and `fetch` behave; `tell` refuses a live session as working; `stop` and `remove --yes` stop and remove the session. Record-only (no folder) and folder-only (no record, with work named `uncommitted file notes/todo.txt`) both remove; record without folder removes; folder without record with live session stops and `rm`s it.
- Ignored walk: 60,000 files counted in 1.49 s (`count:60000`, `partial:true`, `limit:1000`), question says `ignored folder build/ (60000 files). Fingerprint past 1000 files uses path, size and change time`; symlinks are read as links without walking targets or loops, and changing an external target leaves the fingerprint equal; a changed ignored file between question and removal is refused; 1000/1000 boundary behaves.
- Setup separates ssh 255/unreachable from a container-down answer; failed start with a parsed short id stops directly and keeps the failed job with the remove hint when the list fails; strict config is in every start; whole `node -e` line is 87,747 bytes; no new package and no dead helper left from the three old locks (`withShallowLock` is gone; the `.tell.lock` old path is ignored).

---
OPEN: 0 P0, 4 P1, 2 P2
