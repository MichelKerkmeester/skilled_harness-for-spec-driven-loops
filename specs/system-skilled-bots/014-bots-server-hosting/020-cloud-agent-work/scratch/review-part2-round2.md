# Review report — second round, part 2 (cloud module and server)

Scope: last two commits `e084918` + `5dd657d` as one state:
`.skilled/skills/system-skilled-bots/backend/lib/cloud.ts`, `backend/scripts/cloud-server.cjs`, `backend/tests/cloud.vitest.ts`, `backend/tests/fixtures/cloud-fake-claude.cjs`, and the `cloud` change in `.skilled/bin/bots.cjs`.
Requirements: `specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/spec.md` and the newer external `scratch/build-contract.md` (especially "Transfer" and "Proven with the real Claude Code 2.1.358").
All proofs are my own scripts under `.git/review/proofs/`, using only temp folders under `.git/review/tmp/`. No tracked file was changed.

---

## 1. Round-one P0/P1 repairs: re-proved (my scripts, not the author's tests)

| Round-one finding | My proof | Result |
|---|---|---|
| P0-1 remove misses tags / names outside old whitelist | `p0-remove.mjs` | **HOLDS**: `removeinfo` refs includes `refs/tags/v-proof` and `refs/heads/feat+ui`; remove exits 2 naming `tag v-proof` and `branch feat+ui`, folder remains. |
| P0-2 ignored files treated as absent | `p0-remove.mjs` | **HOLDS for direct ignored files** (`secret.log` named, exit 2); see new P1-9 for ignored **directory** contents. |
| P0-3 git inspection fails open | `p0-remove.mjs` | **HOLDS**: `chmod 000 .git/index` makes remove exit 1 `the changed files of this copy could not be read`, folder remains. |
| P0-4 tell resumes through symlinked job folder | `p0-remove.mjs` | **HOLDS**: tell exits 1 `that job folder is not a plain folder`, 0 resumes. |
| P1-5/P1-13 session ids, short id for open, failed start cleanup | `p1-session.mjs`, `p1-extra.mjs`, `p1-trust.mjs`, **`new-start-cleanup.mjs`** | **HOLDS for normal start/fail/open**: record holds short `agentId` + full `sessionId`, open attaches short id; normal failed start removes folder/record. **PARTIAL**: when the session list fails after `claude --bg`, the live session is not stopped (new P1-2). |
| P1-6/P1 tell resume flags, text, copy detection | `p1-session.mjs`, `p1-extra.mjs` | **HOLDS per newer contract**: resume argv is exactly `["--bg","--resume",<full id>,"--",<text>]`, same id kept; forced copy is stopped/removed and reported; large tell uses 0600 file beside record. |
| P1-7 two tells at once | `p1-trust.mjs` (two real server processes) | **HOLDS**: first exits 0, second exits 2 `already being told`, one resume, same id. |
| P1-8 agents list failure guessed as stopped/not working | `p1-trust.mjs` | **HOLDS**: list/show/tell exit 1 `session list could not be read`; no resume sent. |
| P1-9 divergent / re-based push, two base refs | `p1-session.mjs` | **HOLDS**: divergent commit starts; bare has one `refs/cloud-base/<job>` per job with its own commit. |
| P1-10 trust file lost update | `p1-trust.mjs` (4 concurrent real server starts + external locked writer) | **HOLDS**: all 4 trust entries and `externalWriter` survive; lock folder released. (Stale-lock issue is new P1-3.) |
| P1-11 case-sensitive dangerous fetch paths | `p1-trust.mjs` | **HOLDS**: `.Claude/settings.json`, `agents.md`, `docs/Claude.md`, etc. return true and fetch warns on `.Claude/settings.json`. |
| P1-12 unreachable server takes 30 s / drops target | `p1-trust.mjs` | **HOLDS** for the reported path: injected timeout gave one call `listdata`, exit 1 in 1 ms with `could not reach operator@server.example`; code only probes hostcheck when output looks like locked vault. |
| Review lead P1-5 containerStartedAt | `p1-static.mjs` (patched `/proc` reads on exported real function) | **HOLDS**: `/proc/1/stat` field 22 (index 19) + `btime` produces expected ISO time; no `/proc/uptime`. |
| Review lead P1-6 appProcessRunning | `p1-static.mjs` | **HOLDS**: text arg containing `remote-control` alone returns false; exact arg returns true. |
| Review lead P1-7 transfer streaming / memory / limits | `p1-memory.mjs`, `p1-transfer-small.mjs` | **HOLDS**: 700 MB incompressible commit started in 4.9 s, driver base RSS 72 MB / peak 168 MB, checkout 734,003,200 bytes; 100 MB conversation show max RSS 57.4 MB in 1.37 s; fetch hooks/fsmonitor marker stayed absent and only `refs/cloud/prod1` written. |
| Review lead P1-8 one base ref per job | `p1-session.mjs` | **HOLDS** (divergent + concurrent pair starts; see new P1-6 for first-ever concurrency). |
| Review lead P1-9 folder without record shown, name blocked | `p1-trust.mjs` | **HOLDS**: list shows `orphan failed`, start same name exits 2 `already exists`. (Cut-start variant is new P1-5.) |
| Review lead P1-10 large task outside copy | `p1-session.mjs` | **HOLDS**: 201 KB task in `records/big.task.txt` mode 0600, prompt says read it, copy `git status` clean. |
| Review lead P1-11 list agents error | `p1-trust.mjs` | **HOLDS** (same as P1-8). |
| Review lead P1-12 numeric startedAt | `p1-session.mjs` | **HOLDS**: list row is `working` with ISO startedAt from numeric fake value. |
| Review lead P1-13 start failure live session | `new-start-cleanup.mjs` | **PARTIAL / FAILS** when the session list cannot be read: new P1-2. |
| Review lead P0-3 remove stop/fingerprint/rm | `p1-extra.mjs` | **HOLDS in normal case**: stop proof runs, state change between removeinfo/remove exits 2 `changed on the server`, fetched job removes with `claude rm`. Stale pid-less row and ignored-dir content gaps are new P1-1 and P1-9. |
| Review lead P1-4 tell flags/text | `p1-session.mjs`, `p1-extra.mjs` | **HOLDS** (newer contract requires no flags; see above). |

---

## 2. New findings

### P0-1. A branch name beginning with `--` is executed as a `git rev-list` option and can truncate another job's record
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:686` (`branchInfos`), with `refList` accepting every ref unfiltered at `:659-675`.
- **What happens**: The P0-1 repair removed the old ASCII/leading-char whitelist and now passes `name` (the part after `refs/heads/`) straight into `git rev-list --count <name> --not HEAD`. Git allows `refs/heads/--output=/path/file`; `git rev-list` treats `--output=/path/file` as an option and truncates that file to 0 bytes. `listdata`, `showdata`, `fetchinfo` and `removeinfo` all call `branchInfos`. In the container a valid ref can name `/srv/agents/records/<other>.json` (no dot-leading component), or any path without a dot-leading component through a symlink.
- **Proof** (`node --import ./.skilled/skills/system-skilled-bots/backend/node_modules/tsx/dist/loader.mjs .git/review/proofs/new-branch-option.mjs`):
  ```
  PASS git accepts the branch name -- 0
  PASS listdata runs the branch name as --output and truncates another job record -- list code=0 record bytes before=274 after=0
  PASS truncated record leaves the other job unshowable -- 1 bots cloud: no such job otherjob. Run bots cloud list to see the jobs.
  ```
- **Smallest fix**: Pass the full ref (`entry.ref`, always starts with `refs/`) or `--end-of-options` / `--` safely to rev-list instead of the stripped `name`; never let a ref become a leading-dash argument. Also keep the no-name-filter listing for display, but quote/validate only at the git call boundary.

### P0-2. `remove` does not take the job lock: a start of the same job name between folder and record deletion loses the new record and its refs
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1540-1575` (`verbRemove`), order at `:1560` folder rm, `:1564` record rm, `:1565-1571` bare refs; `verbStart` creates folder at `:1022` and saves record at `:1102`; only `verbTell` takes `withJobLock` at `:1330`.
- **What happens**: A removal that is slow between `rmSync(folder)` and `rmSync(record)` (for example in `removeTrust` or a pause/scheduling gap) lets a new `bots cloud start --name <same>` create the folder, checkout, start a new session and save a new record. The old removal then deletes the **new** record and both bare refs. The new folder remains with a live session but no record: `list` shows both `job failed` and a session-only `job working`, `fetch` and `remove` answer `no such job`.
- **Proof** (`... .git/review/proofs/new-remove-start-race.mjs`; a preload hook pauses the real server just before record delete, no source changed):
  ```
  remove code=0 out={"job":"racejob","removed":true} pause:folderGone=true recordWasThere=true
  fresh start code=0 out=started racejob (00000002-0000-4000-8000-000000000002)...
  list=racejob failed - | racejob working ...
  PASS old remove then deletes the new record (fault shown) -- remove=0 recordExists=false folderExists=true
  PASS new job is now a broken folder that fetch and remove cannot use -- fetch=1:... no such job racejob ... remove=1:... no such job racejob
  ```
- **Smallest fix**: Use one exclusive per-job lock (the same lock family as `withJobLock`, with dead-holder recovery) shared by start, tell and remove. `start` holds it before `mkdirSync(folder)` through `saveRecord`; `remove` holds it from before `stopAndProve` through deleting folder, record, trust and refs. Also key the destructive cleanup to the record identity/fingerprint (e.g. include the record's `startedAt` or an id in `removeFacts`) so removal refuses if the record changed.

### P1-1. `remove` after a container restart waits 10 s and fails on a stale row that has no `pid`
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1527-1529` (`stopAndProve`), compared with `verbTell`'s correct pid checks at `:1322` and `:1344`.
- **What happens**: Build-contract line 67 says a row after a restart stays with no `pid` and no `status`, a blocked login row still reads `blocked`, and "a row without `pid` has no process, whatever its state says." `stopAndProve` treats `state === 'working' || 'blocked'` as live even when `pid` is absent, so `remove --yes` polls for `SESSION_LOOKUP_MS` and fails `the session did not stop. Nothing was removed.`
- **Proof** (`... .git/review/proofs/new-remove-restart.mjs`, stale row has `state: working` and no `pid`):
  ```
  elapsedMs=10550 code=1 err=bots cloud: the session did not stop. Nothing was removed. Run bots cloud stop, then run the remove again. folderExists=true
  PASS remove fails to stop a pid-less stale row (fault shown)
  ```
- **Smallest fix**: In `stopAndProve`, wait until the matching session row has `pid === null` (or is absent) and no row in the job folder has a `pid`; do not use `state === working/blocked` without `pid !== null` as proof of a live process.

### P1-2. A failed start cannot stop the session it already started when the session list fails or is empty
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:509-530` (`lookupSessionByFolder`, `stopSessionsInFolder`), invoked from `verbStart` `:1093-1097` and catch `:1112-1118`.
- **What happens**: `claude --bg` succeeds and prints a short id, but `lookupSessionByFolder` times out because `agentsSessions()` fails (or returns an empty list). `stopSessionsInFolder` again relies on `agentsSessions()` and ignores its error, so it stops nothing. The catch then removes folder and record, leaving a live background session whose `cwd` is deleted. The short id was already parsed and is available but is not used to call `claude stop <short id>` directly.
- **Proof** (`... .git/review/proofs/new-start-cleanup.mjs`, `FAKE_AGENTS_FAIL=1`):
  ```
  elapsedMs=11073 code=1 err=bots cloud: the started session could not be found in the session list. Error: agents list failed
  events=[{"event":"start","id":"00000001","sessionId":"00000001-...","name":"orphan-session",... "pid":4242}] stopCalls=0
  PASS folder and record are gone but the started session was never stopped -- startEvent=true stopped=false stopCalls=0
  ```
- **Smallest fix**: Keep `const shortId = backgroundedShortId(started.stdout)` from the start output; on every failure after `runClaude --bg`, call `stopSessionQuiet(shortId)` directly (and optionally `claude rm shortId`), independent of `agentsSessions()`, before removing folder/record. If stopping fails, do not delete the folder until the session is proven gone.

### P1-3. Locks left by a killed process are reclaimed only by age (or not before the caller's deadline), so retries fail for minutes
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:538-571` (`withJobLock`: stale only when directory mtime > `120_000` at `:550`, pid file read only to decide who deletes at `:567`), `:871-899` (`withShallowLock`: deadline `30_000` at `:873`, stale threshold `60_000` at `:882`), `:290-317` (`withTrustLock`: removes any lock older than 10 s at `:301`, even a live holder's).
- **What happens**: (a) Killing a `tell` server during resume leaves `records/<job>.tell.lock`; the next tell is immediately refused `already being told` because the dead pid in `<lock>/pid` is never checked, and stays blocked until the 120 s mtime age. (b) A killed pack holder can leave `bare/shallow.lock`; with a fresh mtime every start waits the whole 30 s deadline and then fails `the shallow file stayed locked. Nothing was started.`; it only recovers after the lock turns 60 s old. (c) `withTrustLock` also deletes a lock directory older than 10 s without checking its holder, so a live holder (Claude writing `~/.claude.json`) running past 10 s can have its lock removed and updates can cross.
- **Proof** (`... .git/review/proofs/new-locks.mjs`):
  ```
  killed pid=15664 alive=false lockRemains=true next=2 elapsedMs=28 err=cloud-server: job lockjob is already being told on the server...
  blocked code=1 elapsedMs=30310 err=bots cloud: the shallow file stayed locked. Nothing was started. folderExists=false
  retry after stale age code=0 err=
  ```
- **Smallest fix**: Store holder pid (and process start time where available) in the lock and reclaim only when the holder is dead; if pid is unreadable/foreign use a bounded safety age with `< deadline`. Take over a stale lock by atomic rename/inode check so two reclaimers cannot both enter. Make the shallow wait deadline longer than the stale age or detect dead pid immediately, and never remove a live-pid trust lock.

### P1-4. Retrying a pack cut after `index-pack` but before the shallow line creates a job copy with no `.git/shallow`
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:932` (`verbPackbase` reports `present = bareCommitExists` from the object alone), `:975` (shallow line added after index-pack), `:1056-1058` (start copies `bare/shallow`), `:1064` (`addToShallow` runs **after** checkout/copy).
- **What happens**: If the server is cut after `git index-pack` stored the commit object but before `addToShallow`/`update-ref` (or another start observes that window), `packbase` answers `present: true`; the Mac skips the pack; `verbStart` copies a missing/old shallow file before adding `baseCommit` to the bare shallow. The job checkout succeeds but the copy has no `.git/shallow`, so `git log`, `git rev-list` and branch checks fail with `Could not read <parent>` / `Failed to traverse parents of commit`.
- **Proof** (`... .git/review/proofs/new-cut-pack.mjs`):
  ```
  precut state: object=true shallowFile=false refs="" parent=0c14cc61
  retry code=0 copyHasShallow=false logStatus=128 logErr=error: Could not read 0c14cc61... fatal: Failed to traverse parents of commit ...
  PASS a later start gets the shallow file that the first copy missed -- 0 log=0
  ```
- **Smallest fix**: In `verbStart`, call `addToShallow(bare, baseCommit)` **before** copying `shallow` (and before checkout); in `verbPackbase`, require `readShallow(bare).includes(announced)` for `present: true` (otherwise let the pack be sent again or add the boundary before start). Also consider running `git fsck --connectivity-only` / shallow-boundary check before reporting a copy healthy.

### P1-5. A start cut just before the record is published leaves a live session, a folder with no record, and a job name that cannot be retried or removed
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1020-1026` (folder made first), `:1033-1066` (copy/trust), `:1093-1099` (session started), `:1102-1111` (record saved only at end); retry refuses at `:1022-1024`; `verbRemoveinfo`/`verbRemove` fail `no such job` because `loadRecord` returns null at `:1478`/`:1544`; `loadRecords` reports folder without record as broken at `:410-414`.
- **What happens**: A killed `docker exec` / server process mid-start (for example connection-lost or container restart) leaves `jobs/<job>/` fully checked out and a live session running, but no record. `bots cloud start --name <job>` answers `already exists`; `remove` answers `no such job`; `listdata` returns the folder in `broken` **and** its session in `sessions`, so the Mac list draws two rows for one name (`<job> failed` and `<job> working`). Work done by the live session cannot be fetched.
- **Proof** (`... .git/review/proofs/new-cut-start.mjs`; preload hook pauses the real server just before record rename, then proof sends SIGKILL):
  ```
  killed pid=76541 folder=true record=false sessionStarted=true
  retry code=2 err=cloud-server: job cutstart already exists on the server...
  remove code=1 err=cloud-server: no such job cutstart...
  list broken=["cutstart"] sessions=["seed","cutstart"]
  ```
- **Smallest fix**: Publish a job atomically: create/setup the copy under a temporary name outside `jobs/<job>`, then under a job lock write the record and rename the folder into `jobs/<job>` (or write a provisional record with a phase before starting the session). On recovery/start/remove, support cleaning a `broken` folder with no record (and stop any session whose `cwd` is that folder). At minimum `verbRemove` should handle a job folder with no record instead of refusing forever.

### P1-6. Two first starts of the same project race in `ensureBare` and fail on `config.lock` / `mkdir`
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:839-849` (`ensureBare`: `git init --bare` at `:842`, two `git config` spawns at `:847-848`), called from `verbPack` at `:956` with no project lock. (Only `shallow.lock` later is locked.)
- **What happens**: On a fresh project, two concurrent starts both see no bare repository, both `git init --bare`, then both run `git config` on the same new `.git/config`; one fails `could not lock config file .../config: File exists`, another can fail `cannot mkdir .../...git: File exists`. One start succeeds and the others exit 1. Author test `starts two at once` misses this because it first starts `same-job`, so the bare repository already exists.
- **Proof** (`... .git/review/proofs/probe-concurrent.mjs`):
  ```
  c1: code=1 err=bots cloud: the bare repository could not be made. error: could not lock config file .../repos/mac-....git/config: File exists
  c2: code=0 out=started c2 ...
  c3: code=1 ... could not lock config file .../config: File exists
  c4: code=1 ... fatal: cannot mkdir .../repos/mac-....git: File exists
  folders [ false, true, false, false ]
  ```
- **Smallest fix**: Serialize `ensureBare` (and ideally packbase/pack metadata for one project) with a project lock (e.g. `repos/<project>.lock` with dead-holder recovery as above), and treat a concurrent `git init` as success if the repo appears; run config writes under that lock. Retry `config.lock` on contention.

### P1-7. Ignored directory changes leave the removal fingerprint unchanged and are deleted with an old confirmation
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:610-611` (`dirtyEntries` uses `--ignored=matching`), `:588` (`hashChangedFile` returns `'directory'` for a directory), `:1446-1447` (`removeFacts` uses that for ignored), `:1465-1466` (`removeFingerprint` includes only `[path, hash]`).
- **What happens**: With `--ignored=matching`, an ignored directory `build/` produces one `!! build/` token; its hash is the constant string `directory`, not the files inside. Changing `build/a.txt` and adding `build/new.txt` between `removeinfo` and `remove` produces the same fingerprint; `remove` with the old fingerprint succeeds and deletes the new ignored work. This is the state-change case the fingerprint exists to catch and the round-one P0-2/P0-3 content-hash repair asks for.
- **Proof** (`... .git/review/proofs/p2-ignored-dir.mjs`):
  ```
  first ignored=["build/"] fingerprint=e1e20a890b936100
  second ignored=["build/"] fingerprint=e1e20a890b936100
  PASS ignored directory path is reported but its changed contents leave the fingerprint equal -- equal=true
  remove with the old fingerprint code=0 ... folder=false
  PASS server remove accepts the stale fingerprint and deletes the new ignored work
  ```
- **Smallest fix**: Enumerate and hash ignored files inside ignored directories (e.g. use `--ignored=traditional` with `-z`, or recursively walk matching ignored dirs and hash each file/symlink), keeping the existing exclusion rule for `node_modules`/`dist` if intentional; include the resulting file list/content in `removeFacts`/`removeFingerprint`.

---

## 3. P2 findings (2)

### P2-1. Several author tests pass without proving what their names claim
- **File:line**: `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts:535-547` ("starts two at once" runs only after the bare repo exists, missing the P1-6 first-start race); `:629-636` ("leaves no job when the session row never shows" asserts folder/record gone but never asserts the started session was stopped — fake events still hold a working session; see P1-2); `:902-910` (fresh hand-made lock only; no dead-holder/stale retry, missing P1-3); `:1162-1170` (only `feat+plus.test`; no leading-dash branch option, missing P0-1); remove tests omit ignored-directory content changes (P1-7) and first-start concurrency/remove-start race (P0-2/P1-6).
- **Smallest fix**: Add assertions/cases for stopped sessions on every failed start, first-ever concurrent starts, leading-dash branch names, stale/dead lock takeover, ignored-directory content fingerprint change, and the remove/start interleaving.

### P2-2. `remove` deletes refs but never reclaims the bare repository pack files/disk
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:845-848` (`ensureBare` sets `gc.auto 0`, `maintenance.auto false`), `:1565-1571` (`verbRemove` deletes `refs/cloud-base/<job>` and `refs/heads/cloud/<job>` only), job copy pack files are hard links to the bare packs at `:1034-1055`.
- **What happens**: Every start's pack (700 MB in the memory proof) stays in `repos/<project>.git/objects/pack` after the job and its refs are removed; no `git prune`/`repack` runs. Removing old jobs frees only working-tree files, not the packed history, so repeated large starts fill the server disk despite removal and the free-space check.
- **Smallest fix**: Under the project lock, after deleting the job refs run a safe prune of unreachable objects (e.g. `git prune --expire=now` / `git repack -a -d` respecting remaining `refs/cloud-base/*` and shallow boundaries); or document/automate a periodic prune. This is line-by-line; no script was needed.

---

## 4. Checked and found right (few lines)

- `buildSshArgs` pins `-F /dev/null`, `BatchMode=yes`, `StrictHostKeyChecking=yes`, no agent/X11 forwarding, `ConnectTimeout=10`, `ServerAliveInterval=5`, `ServerAliveCountMax=3`; `TARGET_PATTERN` rejects leading dashes; `buildRemoteCommand`/`buildAttachCommand` shell-quote source and accept only safe segments/numbers; task and message travel stdin and after `--`; `--permission-mode auto` and `--settings {"worktree":{"bgIsolation":"none"}}` are on every start; job copies have no remote; settings/record/task/message files are written 0600 (dir 0700).
- `fetch` verifies the bundle and `list-heads` contains the announced tip, uses `bundle unbundle` (objects only), updates only `refs/cloud/<job>`, runs no Mac hooks and disables fsmonitor (proof `p1-transfer-small.mjs`), and warns case-insensitively on acting files; secrets are checked by existence/size only in `claudeAuth`/`opencodeLoggedIn`, never printed.
- State handling: `/proc/1/stat` process start time, exact `remote-control` argv check, numeric `startedAt`, stopped-before-container-start mapping, agents-error propagation were proved in `p1-static.mjs`, `p1-session.mjs`, `p1-trust.mjs`.
- Memory/transfer: 700 MB start peak ~168 MB, 100 MB conversation show max RSS 57.4 MB, fetch output streams to a temp file and removes it; bundle size cap 2 GiB.
- `bots.cjs` cloud parser/refusals/help/golden output match the sub-verbs and cloud is refused before parse inside bot runs by `cloudBarRefusal`.
- Not proved as faults (looked at, no report): the 15 s unreachable path only one short call and names target in the injected transport; `ConnectionTimeout=10` bounds real ssh connect; `stop`'s 300 s transport budget did not produce a second hostcheck.
