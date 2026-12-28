# Review report — last commit e084918 (`feat(system-skilled-bots): add bots cloud server jobs`)

Scope reviewed:
- `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts`
- `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs`
- `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts`
- `.skilled/bin/bots.cjs` change

Against:
- `specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/spec.md`
- `specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/build-contract.md`

All proof scripts are under `.git/review/proofs/` and run using only temporary folders under `.git/review/tmp/`. The backend `node_modules` symlink has no installed target here, so the Vitest suite could not be run; every finding below was proved with a standalone script. For `cloud.ts` proofs, `proofs/vendor-cloud.mjs` reads the real `cloud.ts`, stubs only its four sibling imports, rewrites the one unsupported TS constructor parameter property, and appends two exports; no logic was changed. For the trust race, `proofs/trust-child.mjs` compiles the real `cloud-server.cjs` in memory with only `main()` disabled and `trustJobFolder`/`removeTrust` exported.

---

## P0 — Work loss / security

### P0-1. `remove` misses work on legal branches whose names fall outside an ASCII whitelist, and on tags/non-branch refs
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:422-438` (`branchInfos`), `:811-839` (`removeFacts` / `removeFingerprint`), `:859-884` (`verbRemove`); mirrored client parsing `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:1236-1264`
- **What happens**: `branchInfos` streams `for-each-ref refs/heads` but discards every branch that fails `/^[A-Za-z0-9][A-Za-z0-9._/-]*$/`. Legal git branch names such as `feat+ui` (or any non-ASCII name) are silently omitted from `branches`, from `removeinfo` and from the removal fingerprint. `removeFacts` also never inspects `refs/tags` (or any ref outside `refs/heads` plus `refs/stash`). So a job with commits only on such a branch, or only reachable from a tag, looks clean; the Mac lists nothing lost, sends no `--yes`, and `remove` deletes the job folder and all those commits.
- **Proof**: `node .git/review/proofs/proof-04-remove-loss.mjs`
  - `feat+ui` branch at extra commit `e1c0164e...`, not on the Mac. `removeinfo` returned only `cloud/job` and `main`; `remove` exit 0; `folder still exists: false`.
  - Tag `keep-me` pointed at extra commit `baaa96a2...`; branch reset to base. `removeinfo` returned only base shas; `remove` exit 0; tag commit gone.
- **Smallest fix**: Treat every ref as work that must be compared and fingerprinted. Do not filter refs by an ASCII whitelist; use `git for-each-ref --format=%(refname)%00%(objectname)` over all refs (or at least `refs/heads`, `refs/tags`, `refs/stash`, `refs/notes`), validate only for display, include each ref's full name+sha in `removeinfo` and `removeFingerprint`, and fail closed if a ref name cannot be shown safely.

### P0-2. `remove` treats gitignored files as absent and deletes them without asking
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:394-405` (`dirtyFiles`), `:811-828` (`removeFacts`)
- **What happens**: `dirtyFiles` runs `git status --porcelain=v1 -z` without `--ignored`. A job that creates an ignored file (e.g. `.env`, a build artifact, local data) has `dirtyFiles: []`. `removeinfo` then reports no lost work, its fingerprint is computed as clean, and `remove` deletes the folder and file without requiring a clear yes.
- **Proof**: `node .git/review/proofs/proof-04-remove-loss.mjs` case “ignored”:
  - base commit has `.gitignore` containing `secret.log`; `secret.log` created in the job copy.
  - `removeinfo dirtyFiles: []`, `remove exit: 0`, `folder still exists: false`.
- **Smallest fix**: Include ignored files in the inventory (e.g. `git status --porcelain=v1 -z --ignored=matching`, parsing the `!!` entries as work too), and include them in `removeFacts`/`removeFingerprint`.

### P0-3. Git inspection failures fail open: `dirtyFiles`/`branchInfos` return `[]`, so `remove` can delete dirty work
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:394-405` (status error returns `[]`), `:422-438` (for-each-ref error returns `[]`), `:811-828` (`removeFacts`); `run()` bounds all git output at `OUTPUT_CAP_BYTES * 4` = 4 MB (`:45`, `:166`)
- **What happens**: Any failure of `git status` (unreadable `.git/index`, or status output over the 4 MB `maxBuffer` on a large repo) makes `dirtyFiles` return `[]`, indistinguishable from clean. `removeinfo` reports no dirty files and `verbRemove` accepts the clean fingerprint and deletes the copy. A `for-each-ref` failure similarly makes `branchInfos` return `[]`, hiding branch work. `fetch` also silently reports no uncommitted files on status failure.
- **Proof**: `node .git/review/proofs/proof-04-remove-loss.mjs` case “status fail”:
  - tracked `README.md` modified; `git status --porcelain=v1` shows `M README.md`.
  - after `chmod 000 .git/index`, status exits 128; `removeinfo dirtyFiles: []`; `remove exit: 0`, folder removed.
  - The 4 MB cap is the same failure mode for large repositories (spawnSync `maxBuffer` error makes `status !== 0`).
- **Smallest fix**: Make `dirtyFiles` and `branchInfos` fail closed (`null`/throw) when git fails, propagate that refusal through `removeinfo`/`remove`/`fetchinfo`/`fetchpack`, and remove the 4 MB cap or stream `git status` output (with a high explicit bound that fails closed).

### P0-4. `tell` resumes in a symlinked job folder without `checkedJobFolder`, so a job session writes in another job’s copy
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:748` (`verbTell` uses `jobFolder(job)` directly); compare `checkedJobFolder` use in show/fetch/remove at `:687`, `:776`, `:845`, `:869` and its definition `:131-153`
- **What happens**: All read/remove/check verbs refuse a job folder that is a symlink or not exactly one folder under `jobs/`, but `verbTell` passes the raw path as `cwd` to `claude --bg --resume`. If `jobs/job-a` is a symlink to `jobs/job-b`, `tell job-a` resolves into `job-b` and runs/resumes its session there. Two jobs then work in one folder, and a link can point outside `/srv/agents/jobs`.
- **Proof**: `node .git/review/proofs/proof-03-tell-symlink.mjs`
  - `showdata job-a` exits 1: `that job folder is not a plain folder. Nothing was removed.`
  - `tell job-a` exits 0; fake claude resume cwd (logical and real) is `.../agents/jobs/job-b`, the other job’s folder.
- **Smallest fix**: In `verbTell` (and `jobData` for defense in depth) call `checkedJobFolder(job)` before running claude, and fail if the folder is missing/link/not the exact job folder.

---

## P1 — Requirements failing

### P1-5. Session identifiers are mis-resolved: `claude --bg` prints the short id, start never reads the full `sessionId` from `claude agents`, failed starts leave a live session, and `open` passes the wrong id
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:196-218` (`sessionIdFromOutput` accepts `id` as `sessionId` and plain short id as nothing), `:630-639` (`verbStart` uses it), `:750-759` (`verbTell`), `:709-718` (`verbSession` returns full `sessionId` for `attach`), `:652-656` (cleanup stops only when `sessionId !== null`); `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:1117-1132` (`open`)
- **What happens**: The repository’s captured Claude help says `claude --bg` prints the short `id` that `attach`, `logs`, `stop`, `rm` take, while `claude agents --json --all` lists both `id` and full `sessionId`, and build-contract line 40 says `--bg --resume <full session id>`. `verbStart` never looks up `sessionId` in `claude agents`; it only parses `--bg` stdout:
  - If `--bg` prints its documented short id (`agent-1`), `sessionIdFromOutput` returns `null`; `verbStart` fails after the session has already started, cleanup sees `sessionId === null` and does not stop it, then deletes the folder/record and reports failure. A live session is left behind with its folder gone.
  - If `--bg` prints JSON with only `id`, `sessionIdFromOutput` stores the short `agent-1` as `record.sessionId`; `tell` later runs `--bg --resume agent-1` instead of the full session id.
  - `verbSession` returns `session.sessionId` (full uuid) for `open`, but `claude attach <id>` takes the short id from `claude agents` (captured help `claude-code-help.txt:260-263`, `:32-35`). The test fake accepts any string, so this is hidden.
- **Proof**: `node .git/review/proofs/proof-01-session-id.mjs`
  - `mode short` (`--bg` prints `agent-1`): `start exit: 1`, `job folder exists: false`, `record exists: false`, but fake events still hold the session (`id agent-1`, `sessionId sess-0001-aaaa-bbbb`, `state working`).
  - `mode json-id`: `start exit: 0`, `record.sessionId: agent-1` while full id from `agents.json` is `sess-0001-aaaa-bbbb`; `tell` writes `resume args: ["--bg","--resume","agent-1",...]`.
  - In both modes `session demo` returns `{"sessionId":"sess-0001-aaaa-bbbb",...}` while the short id is `agent-1`.
- **Smallest fix**: After `claude --bg` (start and resume), query `claude agents --json --all`, find the session just created/continued by its printed short `id` or by `name`+`cwd`+`startedAt`, and store that entry’s `sessionId` (not `id`) in the record. On startup failure, look up and stop any session matching this job’s name/cwd before removing the folder; use the short `id` for `attach`, `logs`, `stop`, `rm`. Never treat `id` from `--bg`/JSON as `sessionId`.

### P1-6. `tell` resumes without `--permission-mode auto`
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:750-754`
- **What happens**: `verbStart` passes `--permission-mode auto`, but `verbTell` passes only `--bg --resume <id> --settings ... -- <text>`. A continued session falls back to the default permission mode instead of the operator-chosen `auto`. (Spec §10 open question and build-contract facts require every start and resume to use auto/settings.)
- **Proof**: `node .git/review/proofs/proof-01-session-id.mjs` (`mode json-full`):
  - resume args are `["--bg","--resume","sess-0001-aaaa-bbbb","--settings","{\"worktree\":{\"bgIsolation\":\"none\"}}","--","more\n"]` — no `--permission-mode`, no `auto`.
- **Smallest fix**: Add `--permission-mode`, `auto` to the `verbTell` `runClaude` argv (same as `verbStart`), and assert it in the resume test.

### P1-7. Two simultaneous `tell` calls both pass the check and both resume the same session; one session id is lost and two sessions can work in one copy
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:733-760` (`verbTell`: state check, `stopSessionQuiet`, `runClaude`, `saveRecord` with no lock; record read at `:739`, written at `:757-759`)
- **What happens**: There is no per-job lock around the check/stop/resume/record update. Two `bots cloud tell` calls at the same time both read the record and see the same done/stopped state, both run `claude --bg --resume <same id>`, each gets/prints a new session id, and the last `saveRecord` overwrites the other; the first new/id copy is lost from the record while both sessions can write the same folder.
- **Proof**: `node .git/review/proofs/proof-02-tell-race.mjs` case “two tells”:
  - `tell A` and `tell B` both exit 0, returning `sess-new-79743` and `sess-new-79744`.
  - `resume invocations: 2` with the same old id `sess-0001-aaaa-bbbb`.
  - `record.sessionId: sess-new-79743`; `lost ids: ["sess-new-79744"]`.
- **Smallest fix**: Take an exclusive per-job lock (e.g. atomic `O_EXCL`/`mkdir` under `records/` or a lock file keyed by job) around the `record` load → session-list check → stop → resume → save sequence; refuse a concurrent tell naming the running operation; release lock on all paths.

### P1-8. `tell` ignores failure of `claude agents`, so it can reply on a working session; `list`/`show` turn unknown state into `stopped`
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:357-386` (`agentsSessions` returns `{sessions: [], error}` but every caller discards `error`: `:674`, `:689`, `:713`, `:725`, `:742`, `:870`), `:742-747` (`verbTell` treats empty list as not working)
- **What happens**: If `claude agents --json --all` fails (transient error, timeout, bad JSON), `verbTell` sees `sessions = []` and does not see the working session; it proceeds to `stopSessionQuiet`/`--resume` anyway. `list`/`show` also render an active record as `stopped` because `displayState` sees no session and treats missing session as stopped. `verbRemove`/`verbStop` likewise lose session ids from the failed list.
- **Proof**: `node .git/review/proofs/proof-02-tell-race.mjs` case “agents fails”:
  - session event state is `working`; fake `agents` exits 1 with `agents list failed`.
  - `tell exit: 0`, `calls: agents, --bg`, `resume was started: true`.
- **Smallest fix**: Propagate `agentsSessions().error`: `tell` must fail/refuse when the session list cannot be read; `list`/`show` should report an error/unknown state rather than inventing `stopped`; stop/remove should not treat an unreadable list as “no session”.

### P1-9. `push` only fast-forwards `cloud-base`, so `start` fails for any Mac commit that is not a descendant of the previous pushed commit
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:556-566` (`verbPush`: `git fetch -q temp HEAD:refs/heads/cloud-base` without `+`), `:599-602` (`verbStart` requires `cloud-base === announced baseCommit`)
- **What happens**: `cloud-base` is just a staging ref for the last bundle; each job records its own `baseCommit`. On an amend/rebase/reset or starting from a divergent branch, the Mac sends a full bundle (cloud.ts `isAncestor` false path) and `verbPush` tries a non-fast-forward update, which git rejects. Start fails before creating the job, with `-q` suppressing the rejection detail (`. .. storing the package failed. ` with empty reason). Requirement “start ... at the commit the Mac has” fails.
- **Proof**: `node .git/review/proofs/proof-05-push-divergent.mjs`:
  - first push of commit `6953208e...` exit 0, `cloud-base` at it.
  - amend the only commit to `90fa28da...`; push exit `1`, stderr `"cloud-server: storing the package failed. \n"`; `cloud-base` stayed at the old commit.
- **Smallest fix**: Fetch with a forced refspec (`+HEAD:refs/heads/cloud-base`) after bundle verify (the bare repo only stages objects; each job’s record carries the authoritative base), or fetch to a commit-named ref (`refs/cloud-incoming/<sha>`); drop `-q` on failure or surface git’s stderr so refusals name the cause.

### P1-10. `trustJobFolder`/`removeTrust` read-modify-rename `~/.claude.json` without a lock, losing concurrent trust entries and Claude’s own writes
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:260-296` (`readTrust`, `writeTrust`, `trustJobFolder`, `removeTrust`)
- **What happens**: `trustJobFolder` parses the whole `~/.claude.json`, edits one project, writes a temp file and renames it. Two concurrent starts that both call `trustJobFolder` each read the old file and overwrite each other: one job’s `hasTrustDialogAccepted` is lost, so its `claude --bg` can end with “Workspace not trusted”. Any update Claude Code itself writes to `~/.claude.json` between our read and rename is also overwritten (Claude writes its config while sessions start beside this code).
- **Proof**: `node .git/review/proofs/proof-06-trust-lost-update.mjs`
  - Two simultaneous `trustJobFolder` calls for `jobs/one` and `jobs/two` both exit 0, final `projects` contains only the `one` path; `both jobs trusted: false`.
  - A writer updates `claudeUpdate` to `written-by-claude-after-trust-read` after trust reads; final `claudeUpdate: "old"` — Claude’s update is lost while the trust entry survives.
- **Smallest fix**: Serialize all `~/.claude.json` read-modify-write operations through an exclusive lock (or `flock` on a sidecar lock) shared with the same code paths; re-read under the lock immediately before replace; keep atomic rename and 0600 mode. For `removeTrust`, tolerate a malformed/unreadable file without failing a removal (see P2-17).

### P1-11. `fetch` warning misses dangerous paths in different letter case on case-insensitive macOS filesystems
- **File:line**: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:645-652` (`cloudDangerousPath` uses case-sensitive `Set.has`)
- **What happens**: macOS APFS is case-insensitive by default. A fetched commit adding `.Claude/settings.json` or `agents.md`/`Claude.md` lands in the existing `.claude/`/instruction path but `cloudDangerousPath` returns false, so `fetch` prints no warning even though the file can act like the lowercase/uppercase name the list checks for.
- **Proof**: `node .git/review/proofs/proof-07-cloud-ts.mjs`
  - `AGENTS.md -> true`, `agents.md -> false`; `.claude/settings.json -> true`, `.Claude/settings.json -> false`; `docs/CLAUDE.md -> true`, `docs/Claude.md -> false`.
- **Smallest fix**: Compare path segments and basenames after lowercasing (Unicode/case-fold normalization as appropriate) before checking `DANGEROUS_DIRS`/`DANGEROUS_FILES`.

### P1-12. Unreachable-server error path for job verbs can take up to 30 s and drops the target address
- **File:line**: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:404-420` (`failFromTransport` calls `lockedFailure` → `hostCheck` on every non-2 failure; detail returned without target), `:360-362` (`SHORT_TIMEOUT_MS = 15_000`), `:136-137`
- **What happens**: Spec edge case: “a server that cannot be reached exits 1 within 15 seconds and names the address it tried.” A failed `list`/`start`/... first spends its own 15 s timeout, then `failFromTransport` runs a second `hostcheck` transport call with another 15 s budget (30 s total worst case). If the transport has any stderr line (e.g. `ssh: connect to host: Connection timed out`), `failFromTransport` returns that line directly and never includes `ctx.settings.target`, so the address is not named.
- **Proof**: `node .git/review/proofs/proof-10-timeout-target.mjs`
  - `exit: 1`; `stderr: "bots cloud: ssh: connect to host: Connection timed out"`; `error names target user@server.example: false`.
  - server calls: `[{"verb":"listdata","timeoutMs":15000},{"verb":"hostcheck","timeoutMs":15000}]`; sum 30000 ms.
- **Smallest fix**: Only probe `hostcheck` when the first failure could be a locked vault (e.g. when the initial error is a container/exec failure, or give the whole command one shared deadline well under 15 s), and always include `settings.target` in the final refusal (e.g. `could not reach <target>: <detail>` with the next step).

### P1-13. Start failure leaves a live background session when the session id was not parsed
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:636-655` (`sessionId` set only when parse succeeds; cleanup `if (sessionId !== null) stopSessionQuiet(sessionId)`)
- **What happens**: `claude --bg` can start the background session and still leave `sessionIdFromOutput` null (e.g. documented short-id-only output, changed format, or output the parser doesn’t recognize). `verbStart` then throws; the catch removes the folder/record/trust/branch but cannot stop the already-started session because it only stops when `sessionId !== null`. That session remains listed/working with its directory deleted. (Proof output is the `mode short` case of P1-5.)
- **Proof**: `node .git/review/proofs/proof-01-session-id.mjs` `mode short`: start exit 1, folder/record gone, fake session event remains `state working` for `id agent-1`, `name demo`.
- **Smallest fix**: On any failed start after invoking `claude --bg`, look up any newly created session by name/cwd/id via `claude agents --json --all` and stop it (using its short id) before cleanup; also avoid deleting the folder until the session is confirmed stopped.

---

## P2 — Smaller faults

### P2-14. `spawnCollect` crashes with unhandled `EPIPE` when the SSH child exits early while the Mac writes a large stdin
- **File:line**: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:319-320` (`child.stdin.write(input); child.stdin.end();` with no `'error'` listener on `child.stdin`)
- **What happens**: With a 200 KB task (spec edge max input) and a transport that fails immediately (`ssh` exits 1), writing all bytes to a closed pipe emits `error: write EPIPE`; no listener exists, so Node terminates with an unhandled exception stack instead of the clean exit-1 / named-address refusal.
- **Proof**: `node .git/review/proofs/proof-07-cloud-ts.mjs` (EPIPE child):
  - child status `1`; stderr contains `Unhandled 'error' event` and `Error: write EPIPE`.
- **Smallest fix**: Attach `child.stdin.on('error', () => {})` (and handle sync write errors) before writing, and let the child `close/error` path produce the normal refusal.

### P2-15. Large tasks leave `.cloud-task.txt` untracked in the job copy, making the job look dirty forever
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:623-629`
- **What happens**: Above 100 KB, the task is written to `jobFolder/.cloud-task.txt` inside the git copy. It remains after start; `git status` shows `?? .cloud-task.txt`, `fetch` always reports it as uncommitted server files, and `remove` demands a typed yes/`--yes` for our own internal scratch file.
- **Proof**: `node .git/review/proofs/proof-09-large-task-dirty.mjs` (120 KB task):
  - `task file exists in job copy: true`, `git status: "?? .cloud-task.txt"`, `fetchinfo dirtyFiles: [".cloud-task.txt"]`, `removeinfo dirtyFiles: [".cloud-task.txt"]`.
- **Smallest fix**: Write the task file outside the job checkout (e.g. `/srv/agents/tasks/<job>.txt` with mode 0600) and delete it when the job is removed, or add it to `.git/info/exclude` and filter it from status/removal facts.

### P2-16. `list` reports `hasUnfetchedWork: false` when the only new commits are on a side branch of the job copy
- **File:line**: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:680-712` (`rowsFromListData` only checks `tipCommit` against `localCommits` plus `dirtyFiles`)
- **What happens**: Server `listdata` includes `branches` with `commitsNotInHead`, but the Mac ignores `raw.branches`; a job whose current branch is at base but whose side branch has an unfetched commit is listed with no `unfetched` mark, violating the spec risk mitigation “`list` marks each job with commits that the Mac does not have”.
- **Proof**: `node .git/review/proofs/proof-07-cloud-ts.mjs`:
  - server `listdata` branches: `side` has `commitsNotInHead: 1`, sha `4d0a440d...` missing from Mac.
  - `rowsFromListData` row: `{"job":"demo","hasUnfetchedWork":false}`.
- **Smallest fix**: Parse `raw.branches` in `rowsFromListData` and mark `hasUnfetchedWork` when any branch/ref sha is not in `localCommits` (also include server-reported stash/other refs once exposed), or have the server return a single `hasUnfetchedRefs` computed over all refs.

### P2-17. `remove` fails after deleting the folder when `~/.claude.json` is unreadable/malformed, leaving a half-removed job and a misleading message
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:869-875` (`rmSync(folder)` before `removeTrust(folder)`, `rmSync(record)`), `:260-272` (`readTrust` throws `... Nothing was started.`)
- **What happens**: If `.claude.json` cannot be parsed, `verbRemove` has already deleted the job folder, then `removeTrust` throws; record and bare branch remain and every retry fails the same way. The error text “Nothing was started.” is also wrong for removal.
- **Proof**: `node .git/review/proofs/proof-08-server-edges.mjs`:
  - `remove exit: 1`, stderr `cloud-server: the Claude settings file on the server cannot be read. Nothing was started.`
  - `folder exists after failed remove: false`, `record exists after failed remove: true`; second remove also exits 1.
- **Smallest fix**: Make trust cleanup best-effort and non-fatal on the remove path (or do it last after deleting record/branch and report separately); use an operation-neutral message for unreadable trust; ensure cleanup can be retried to completion.

### P2-18. Server input refusals exit 1, not the documented refusal exit code 2
- **File:line**: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:60-69` (`fail()` creates `new Refusal(message, 1)`), used by `requireJob`, `requireProject`, `requireSha`, `requireCount`, `parseStartHeader`, `verbRemove` fingerprint check, etc.; contract in module header `:18-19` and `scripts/README.md` says refused exits 2
- **What happens**: Invalid job names, malformed frames, bad commit ids, bad removal fingerprints are refusals by the module’s own contract but return exit status 1 (which the Mac treats as a failure and may probe vault lock instead of as a refusal).
- **Proof**: `node .git/review/proofs/proof-08-server-edges.mjs`:
  - `showdata bad job: 1`; `remove bad fingerprint: 1`, both with refusal wording.
- **Smallest fix**: Make `fail()` create `Refusal` with default code 2 for input/refusal errors (or split `fail` refusal vs `internalFail` code 1); keep `verbRemove` fingerprint mismatch and EEXIST at 2.

### P2-19. Tests pass without proving the claims they name
- **File:line**: `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts`
  - `:43-128` fake `claude --bg` prints JSON containing both `id` and full `sessionId` (`:90`, `:93`, `:100`), unlike the captured help where `--bg` prints the short id; this hides P1-5.
  - `:677-689` “continues a finished session and stays on its full id” asserts only that `--resume` is present, the old id is an argument, and the last arg is the message; it never asserts `--permission-mode auto` or `--settings`, so P1-6 passes.
  - `:81` defines `FAKE_CLAUDE_FAIL_START` but no test uses it; failed-start cleanup (P1-5/P1-13) is untested.
  - `:572-591` asserts `direct.status` is only `not.toBe(0)`, not `toBe(2)`, hiding P2-18.
  - `:702-711` `open` fake accepts any string and only checks `attached sess-`, hiding attach id mismatch (P1-5).
  - `:783-851` remove tests omit ignored files, tags, non-ASCII branches, and git status errors, hiding P0-1/P0-2/P0-3.
- **Smallest fix**: Have the fake emit the documented short id from `--bg` and exercise the `claude agents --json --all` lookup; assert permission mode/settings on resume; add failed-start, refused-exit-code, ignored/tag/non-ASCII/status-fail removal cases; assert attach receives the short `id`, not `sessionId`.

---

## Checked and found right
- `buildSshArgs` uses `-F /dev/null`, `StrictHostKeyChecking=yes`, `BatchMode=yes`, `ForwardAgent=no`, `ForwardX11=no`, `ConnectTimeout=10`, and stores/validates target with `TARGET_PATTERN` (cannot start with `-`); key path is passed as an `-i` argument, not shell.
- `buildRemoteCommand` shell-quotes the server source and only puts safe-segment/numeric words on the remote line; task and follow-up text travel over stdin, not shell; tasks/messages starting with `-` are passed after `--`.
- Start copy is cloned from the bare repo, checks out `cloud/<job>` at the announced base, removes `origin` (no remote remains), sets config safely, writes the record/trust with owner-only 0600/0700 modes; `cloud.ts` settings are written atomically at 0600/0700 (test verifies).
- `fetch` verifies the bundle, checks the announced tip appears in `bundle list-heads`, uses `git bundle unbundle` (objects only, no refs) and then writes only `refs/cloud/<job>`; `macGit` disables hooks (`core.hooksPath=/dev/null`) and fsmonitor; `refs/cloud/<job>` is constrained by job pattern; no branch or worktree file is changed in the tested cases.
- Empty start/tell input exits 2 without sending; missing task file names the next step; job-name traversal/unsafe names are refused before sending; `setup` writes nothing for `--check`; locked vault reports `mac-unlock.sh unlock`; settings/record/trust files are owner-only; no login/token content is read or printed by `check` (only size/existence checked).
- `bots.cjs` verb parsing: cloud sub-verbs reject wrong options, `cloud` is refused inside bot child runs before parsing, help/USAGE and golden output include the new verb, and `runCloudVerb` supplies the test seams.
- Normal `tell` on a working/blocked session refuses and names `bots cloud open`; `tell` stops a finished session before resume; `remove` fingerprint changes when a commit is added between `removeinfo` and `remove`; `mapSessionState` maps done/blocked/working/failed/stopped as tested.
