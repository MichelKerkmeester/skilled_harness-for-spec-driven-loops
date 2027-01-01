---
title: "sk-git: Sessions and worktrees"
description: "Feature catalog for session lifecycle and worktree naming."
version: 1.1.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "launch-wrapper session isolation"
  - "worktree-session.sh"
  - "per-session isolated MCP databases"
  - "top-level session worktree wrapper"
  - "worktree reaper"
  - "worktree-reaper.sh"
  - "reap only proven inactive worktrees"
  - "stale worktree socket cleanup"
  - "fsmonitor daemon reaper"
  - "fsmonitor-daemon-reaper.sh"
  - "end stray fsmonitor daemons"
  - "wedged fsmonitor daemon"
  - "orphan fsmonitor daemon deleted repository"
  - "idle worktree daemon sweep"
  - "continuous integration autosync"
  - "always-current live branch"
  - "git-sync.sh"
  - "autosync commits to live branch"
  - "numbered worktree naming grammar and allocator"
  - "worktree naming allocator"
  - "numbered branch grammar"
  - "worktree-naming.sh"
---

# sk-git: Sessions and worktrees

[All features](feature-catalog.md) · [Launch-wrapper session isolation](#launch-wrapper-session-isolation) · [Worktree reaper](#worktree-reaper) · [fsmonitor daemon reaper](#fsmonitor-daemon-reaper) · [Continuous integration autosync](#continuous-integration-autosync) · [Numbered worktree/branch naming grammar and allocator](#numbered-worktreebranch-naming-grammar-and-allocator)

---

## Launch-wrapper session isolation

Use this to give every top-level (human-launched) AI session its own worktree, its own branch and its own isolated MCP databases, so concurrent sessions on different runtimes never share a working tree or contend on a single-writer database lease. You opt in at the shell before the session starts, not inside a running AI session.

**Example:** `claude='bash .skilled/bin/worktree-session.sh claude'`

### How it works

#### Child detection

- The wrapper `worktree-session.sh` acts before the AI session starts, at operator opt-in, so it does not violate the in-session rule that an AI must never autonomously create a worktree. The operator made that choice by aliasing the launch.
- An orchestrated child (subagent, dispatched task, deep-loop iteration) shares its parent's worktree instead of nesting.
- The wrapper execs in place, with no new worktree, whenever either signal is present: `AI_SESSION_CHILD=1` in the environment (set at dispatch sites for orchestrated children) or the structural backstop that the process is already inside a linked git worktree (`git --git-dir` differs from `--git-common-dir`).
- A child session also has `SYSTEM_SPEC_GATE_ENFORCE=0` neutralized on its way in, as a belt-and-suspenders backstop for a dispatched child that has no user turn available to answer a spec-gate question.

#### Worktree allocation and isolation

- A top-level session gets a short unique slug (`epoch-pid`), an ephemeral directory `.worktrees/<runtime>-<slug>` and a `work/<runtime>/<slug>` branch. This machine-owned lane is separate from the numbered task-worktree grammar and intentionally not numbered.
- The session worktree is based on whatever branch the primary checkout currently has open, the live branch.
- Shared build artifacts (`node_modules`, compiled `dist` output) are symlinked from the main checkout rather than reinstalled, so session startup stays fast.
- Each worktree still gets its own MCP databases via `SPEC_KIT_DB_DIR` and its own socket directory via `SPECKIT_IPC_SOCKET_DIR`, a short per-session directory under `$HOME` rather than nested inside the worktree, to stay under the platform's unix-domain-socket path-length limit.

#### Session marker and continuous-integration wiring

- A PID-stamped marker file is written under the shared common git directory before the session's runtime is exec'd, never inside the worktree, so it cannot dirty the tree. The reaper later reads this marker to prove a wrapper session is truly finished rather than merely idle.
- When a live branch was resolved, the wrapper also exports `SPECKIT_LIVE_BRANCH` and `SPECKIT_AUTOSYNC` so the session's commits publish automatically.
- A `--dry-run` flag previews the full allocation plan (paths, branch, DB dirs, socket-length check) without creating anything.

#### Launch-time sweep and base persistence

- Each top-level launch starts a detached `fsmonitor-daemon-reaper.sh --apply --idle-hours 12` sweep against the main checkout. It ends stray daemons and the daemons of worktrees no live process has used for 12 hours, and because it runs detached a slow or failing sweep never delays the launch. `SPECKIT_FSMON_REAPER` overrides the script path.
- The wrapper writes `speckit.worktreeBase` into git config only when `SPECKIT_WORKTREE_BASE` set the base and the key is still unset.

### Limits

- An unknown or ambiguous signal defaults to top-level isolation, the safe failure mode.
- When the primary checkout is on a detached HEAD, the wrapper falls back to basing on `HEAD` and skips autosync wiring for that session.
- A child that execs in place starts no sweep.
- A launch that falls back to the in-checkout default writes nothing and logs how to move worktrees out of the checkout, so one launch without the variable no longer pins every later worktree inside the main checkout.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/worktree-session.sh` | Code | Child detection, worktree allocation, dependency symlinking, DB and socket isolation, session-marker write, continuous-integration env wiring |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Code | The idle-daemon sweep each top-level launch starts |
| `.skilled/bin/tests/worktree-session.test.sh` | Test | Exercises child detection, allocation and dry-run behavior |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/top-level-session-isolation.md` | Playbook | Proves a top-level launch allocates a new worktree, branch and per-session database and socket directories |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/orchestrated-child-execs-in-place.md` | Playbook | Proves a dispatched child or a session already inside a linked worktree execs in place instead of nesting |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/session-activity-marker.md` | Playbook | Proves the launch records a PID marker under the common git dir that the reaper reads to prove liveness or death |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/shared-artifact-symlink-containment.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/runtime-identity-validation.md` | Playbook | Scenario that names this feature |

### Related

- [Worktree reaper](#worktree-reaper)
- [Continuous integration autosync](#continuous-integration-autosync)
- [fsmonitor daemon reaper](#fsmonitor-daemon-reaper)

---

## Worktree reaper

Use this to prune finished launch-wrapper worktrees and their leftover session state plus finished numbered worktrees on opt-in, without ever touching a still-active worktree or one holding anything unrecoverable. It is the cleanup companion to launch-wrapper session isolation and keeps `.worktrees/` bounded over time.

**Example:** `worktree-reaper.sh --numbered`

### How it works

The wrapper lane is the default and `--dry-run` previews it. The numbered lane is opt-in through `--numbered`, with `--idle-hours <n>` setting its idle threshold. `--branches` is a second opt-in pass over merged branches that no longer have a worktree.

#### The proven-inactive gate

- The reaper reads git's worktree registry, so it finds worktrees under any base the launcher chose, not only `<repo>/.worktrees/`.
- A registered worktree is auto-removed only when it is the machine-owned launch-wrapper lane (`work/<runtime>/<slug>`, with its branch name and directory basename cross-checked to agree) and all three of these hold at once:
  1. the working tree is clean, with no uncommitted changes
  2. its branch is merged into the live integration tip
  3. its session is proven inactive by a marker file whose recorded process id is now dead
- The live integration tip is read from the primary checkout's actual current `HEAD`, not a possibly stale local `main`. A stale `main` could make a real merge look unmerged, or worse, look merged when it is not.

#### Report-only categories

- Detached worktrees, locked worktrees, branches of any other pattern and any wrapper worktree whose branch and directory pairing does not match are always report-only. Their cleanup is left to the operator.
- Numbered worktrees (`worktrees/NNN-slug`) are report-only unless `--numbered` is given.
- `git worktree prune` runs first, with or without a flag, to clear stale administrative entries for already-deleted directories.

#### The numbered lane

- A numbered worktree is a registered one on branch `worktrees/NNN-slug` whose folder is named `NNN-slug`, a pair `worktree-naming.sh validate-pair` accepts.
- It is removed only when every one of these holds, and it is kept, with the reason printed, when any one fails:
  1. it is not the main checkout, not detached, not locked and its folder exists
  2. `git status --porcelain --untracked-files=all` is empty
  3. every ignored path is a regenerable item: `node_modules`, `dist`, `build`, test and tool caches, the package outputs `worktree-provision-paths.txt` names, a file that list marks with a `# regenerable: <path>` comment or a provisioned link back to the primary checkout
  4. its branch is an ancestor of the primary checkout's `HEAD` and no `git stash list` entry belongs to it
  5. the newest of the branch reflog, the worktree's own `logs/HEAD` and its `index` file is older than `--idle-hours` (default 48). The three times are read before any git command that might refresh the index
  6. a bounded `lsof` listing shows no process whose working directory is inside it
- Anything ignored under `specs/` is kept, because it is not regenerable. SQLite files (`*.sqlite`, `*.sqlite3`, `*.db`, `*-wal`, `*-shm`) and `.state/` folders are kept too, since they can hold session state.
- That holds in any folder: git reports a wholly ignored folder such as `dist` as one entry, so the reaper searches it for those names before its own name can vouch for what is inside.
- A branch that is not an ancestor of the live branch but whose changes are already in it, as a squash merge leaves it, is kept with the reason `branch content already in the live branch (squash-merged); remove by hand`. The reaper never removes it.
- It finds such a branch by merging the branch into the live tip in memory (`git merge-tree --write-tree`) and comparing the resulting tree with the live tip's tree. A conflict, an error or a timeout counts as unmerged.
- `merge-tree` stores the merged tree as a real object, so it runs against a throwaway object directory that reads through to the repository's own and is deleted afterwards. The check writes nothing to the repository (`--dry-run` included) and changes no ref or worktree.
- Removal ends the worktree's fsmonitor daemon first, then runs plain `git worktree remove` and `git branch -d`, never with force. If git refuses either one, the reaper logs keep and moves on to the next worktree.
- Folders under the base that match `NNN-*` but are not registered are reported as orphans and never touched.
- Each numbered worktree prints one stdout row, `numbered verdict=<would-reap|reaped|keep> worktree=... branch=... reason=...` and each orphan prints `orphan path=...`. `/doctor:git` counts those rows from a dry run.

#### The branch pass

- A branch usually leaves with its worktree, but one whose folder was removed by hand stays behind.
- The pass deletes a local `worktrees/NNN-slug` branch when no worktree has it checked out, it is an ancestor of the primary checkout's `HEAD`, no stash entry names it and its last reflog entry is older than `--idle-hours`. A branch without a reflog is judged by its last commit.
- The time inside the reflog entry counts, not the time of the file, because git maintenance rewrites the reflog files of all branches at once.
- It runs `git branch -d` (never `-D`) and leaves remote branches alone. Each merged branch prints `branch verdict=<would-delete|deleted|keep> branch=... reason=...`.

#### Bounded calls

- Every git call goes through the shared bounded-git helper: a wall-clock bound (`SPECKIT_GIT_TIMEOUT`, default 20 seconds) with `core.fsmonitor=false`, so a wedged fsmonitor daemon or a stuck index lock costs one timeout.
- The process listing is bounded too (`FSMON_PROBE_TIMEOUT`, default 15 seconds).
- A refused `worktree remove` or `branch -d` is logged and the loop continues.

#### Session-start sweep

- `worktree-guard.sh`, the SessionStart hook, starts `worktree-reaper.sh --numbered` detached and returns at once.
- A stamp file in the repository's shared git directory limits it to one sweep per six hours, across every worktree of the repository.
- `SPECKIT_WORKTREE_AUTOREAP=0` stops the sweep, as do `SPECKIT_WORKTREE_GUARD=off` and the shared hook kill-switch.
- The sweep writes its output to `worktree-reaper-numbered.log` beside the stamp.

#### Daemon end and leftover cleanup

- Before it removes a qualifying wrapper worktree, the reaper runs `fsmonitor-daemon-reaper.sh --apply --worktree <path> --repo <main checkout>`, so the worktree's daemon ends through git's own stop while the worktree still exists. A failure there is logged and the removal continues.
- `--dry-run` prints the planned reaper call as a `DRY_RUN would:` line beside the planned removal. `SPECKIT_FSMON_REAPER` overrides the script path.
- The reaper also prunes the short per-session socket directories under `~/.spk-wt-sock/` and the session marker files under the common git directory once their corresponding worktree no longer exists.
- The cleanup reads the registry again after the sweep. When that read fails it removes nothing, because a worktree missing from an unreadable registry looks gone while its session may be live.

### Limits

- It never touches the main checkout, and it signals no process other than the fsmonitor daemon of a worktree it removes.
- A missing or unreadable marker, or a marker recording a still-live pid, means keep: absence of proof of inactivity is never treated as proof of inactivity.
- An empty, timed-out or failed `lsof` listing counts as busy, and so does one that printed rows and then exited non-zero, because the process that works inside may be among the rows it never reached.
- `git worktree prune` is skipped while a registered worktree sits on a `/Volumes` drive that is not mounted, and when the registry cannot be read, because git would drop the registration of every worktree on an unplugged drive. The log names the missing drive.
- A worktree registry that cannot be read, because `git worktree list` failed or timed out, is not treated as an empty one: the reaper logs it, judges no worktree and prints no orphan report.
- No hook passes the `--branches` flag, so run it with `--dry-run` first.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/worktree-reaper.sh` | Code | Worktree pruning gates for both lanes, branch pass, orphan report, socket and marker cleanup |
| `.skilled/bin/worktree-guard.sh` | Code | Starts the throttled numbered sweep at session start |
| `.skilled/skills/sk-git/scripts/worktree-provision-paths.txt` | Code | Names the build outputs and, through `# regenerable:` comments, the ignored files the reaper may discard |
| `.skilled/scripts/git-hooks/lib/bounded-git.sh` | Code | The wall-clock bound and fsmonitor opt-out every reaper git call runs under |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Code | Ends a removed worktree's fsmonitor daemon before the removal |
| `.skilled/bin/tests/worktree-reaper.test.sh` | Test | Exercises the wrapper gate, every numbered-lane keep rule, the regenerable list, the squash-merge check, the empty process listing, the wedged git status, the orphan report and every rule of the branch pass |
| `.skilled/bin/tests/worktree-guard.test.sh` | Test | Proves the hook returns at once and spawns at most one sweep per window |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/reaper-auto-reap-qualifying-wrapper.md` | Playbook | Proves the reaper removes a wrapper pair only when the tree is clean, the branch is merged and the marker proves the PID dead |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/reaper-keeps-non-qualifying-worktrees.md` | Playbook | Proves human, detached, dirty and marker-ambiguous worktrees are kept |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/reaper-dry-run-no-mutation.md` | Playbook | Proves `--dry-run` prints the planned actions without mutating any worktree, branch or marker |

### Related

- [Launch-wrapper session isolation](#launch-wrapper-session-isolation)
- [Continuous integration autosync](#continuous-integration-autosync)
- [fsmonitor daemon reaper](#fsmonitor-daemon-reaper)
- [Numbered worktree workflows](features--workflows-and-remotes.md#numbered-worktree-workflows)

---

## fsmonitor daemon reaper

Use this to end the git fsmonitor daemons that pile up on macOS, where a daemon never exits while its worktree exists and one that stops answering stalls every git call that reads the index. It lists the daemons of one repository by the worktree each watches and is the one place that decides which of them may end.

**Example:** `fsmonitor-daemon-reaper.sh --apply --idle-hours 12`

### How it works

#### Classification

- Each run lists every `git fsmonitor--daemon run` process and attributes it by its lowest-numbered directory descriptor, the working-tree root git handed the daemon.
- Each daemon gets one class:
  - `main` for the main checkout
  - `keep` for a registered linked worktree
  - `stray` for a daemon that holds this repository's worktree administrative directory but whose worktree is gone
  - `orphan` for a daemon whose watched root no longer exists on disk at all and that `--orphans` asked about
  - `out-of-scope` for anything else, which includes an orphan when `--orphans` is absent.
- A kept daemon must hold that administrative directory, so a stale registration cannot claim another repository's daemon, and a separate repository nested inside the checkout stays out of scope.
- The dry run prints one `pid=<pid> class=<class> worktree=<path> started=<time>` line per daemon and a closing `mode=dry-run signalled=0 total=<n> stray=<n>` line, which gains `orphan=<n>` when `--orphans` is given. It signals nothing.

#### Selection rules

- Without `--apply` the reaper only reports.
- `--apply` ends the strays.
- `--worktree <path>` narrows the run to one registered linked worktree and, with `--apply`, ends its daemon.
- `--idle-hours <n>` selects kept daemons started more than n hours ago whose worktree no live process is using, and `--apply` ends them beside the strays.
- `--probe` asks each main and kept daemon to answer one bounded index read and marks the ones that miss it `wedged`, and `--probe --apply` ends them.
- `--orphans` reports the daemons of repositories that were deleted with `rm -rf`, and `--orphans --apply` ends them by signal, since git cannot reach a directory that is gone.

#### Ending a daemon

- A daemon ends through git's own `fsmonitor--daemon stop` first, then SIGTERM, then SIGKILL.
- The reaper rechecks the process command line and the start time before every step, so a reaped or recycled process id is never signalled. A pid that now runs a different daemon prints `skipped pid=<pid> class=<class> worktree=<path> reason=start-time-changed`.
- Git's stop ends whichever daemon owns the worktree's socket, so it is used only when no other daemon watches that worktree. With two on one worktree the chosen pid is signalled directly.
- Before a stray is ended the worktree list is read again, and a worktree registered in the meantime prints `skipped ... reason=registered-mid-run` and keeps its daemon.
- Each ended daemon prints an `ended pid=<pid> class=<class> worktree=<path> via=<stop|term|kill>` line.
- Every git and `lsof` call runs under a wall-clock bound, so a wedged daemon cannot hang the reaper itself.

#### Callers

- Each top-level `worktree-session.sh` launch starts a detached 12-hour idle sweep (`--apply --idle-hours 12`), so a slow sweep never delays the launch.
- `worktree-reaper.sh` calls `--apply --worktree` before it removes a wrapper worktree.
- The finish workflow in `references/finish-workflows.md` Step 5 moves to the main checkout, calls `--apply --worktree` before `git worktree remove` and then checks for a leftover daemon.
- The `/doctor:git setup` worktrees row runs the dry run and reports the counts as one informational line.
- Both launch-time callers read the script path from `SPECKIT_FSMON_REAPER` when it is set.

### Limits

- It never ends a daemon that belongs to another repository.
- It never ends the daemon of a worktree a live process is still using, unless that daemon is wedged.
- A daemon whose root still exists is never an orphan, and the root is checked again just before the signal.
- The main checkout's daemon is never idle, so `--idle-hours N` never selects it.
- `--worktree` refuses the main checkout or a path that is not a registered worktree with exit 2.
- `--orphans` cannot be combined with `--worktree` and exits 2 if it is.
- Before it ends the daemon of a named worktree, the reaper looks for any live process whose working directory is inside that worktree, a shell included.
- When it finds one, or when the process listing times out, it prints `refused worktree=<path> blocker=<pid|unknown>`, signals nothing and exits 0.
- A wedged daemon ends regardless, because the processes inside the worktree are the ones stuck waiting on it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Code | Daemon attribution, classification, selection rules, occupancy refusal and the stop, SIGTERM and SIGKILL escalation |
| `.skilled/bin/worktree-session.sh` | Code | Starts the detached idle sweep on each top-level launch |
| `.skilled/bin/worktree-reaper.sh` | Code | Ends a wrapper worktree's daemon before removing the worktree |
| `.skilled/commands/doctor/scripts/git-setup-check.cjs` | Code | Reports the daemon counts on the worktrees row |
| `.skilled/skills/sk-git/references/finish-workflows.md` | Document | Step 5 cleanup that ends the daemon before removal |
| `.skilled/bin/tests/fsmonitor-daemon-reaper.test.sh` | Test | Attribution, classification, the apply contract, refusal, probe, idle selection, orphans, the start-time recheck, the single-owner stop and the mid-run registration recheck against throwaway repositories |
| `.skilled/bin/tests/worktree-session.test.sh` | Test | The launch sweep and its `SPECKIT_FSMON_REAPER` override |
| `.skilled/bin/tests/worktree-reaper.test.sh` | Test | The daemon end that runs before a worktree removal |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/fsmonitor-daemon-reaper-scope-and-refusal.md` | Playbook | Dry run, occupied-worktree refusal and another repository's daemon in scratch repositories |

### Related

- [Worktree reaper](#worktree-reaper)
- [Launch-wrapper session isolation](#launch-wrapper-session-isolation)

---

## Continuous integration autosync

Use this to keep every concurrent session's committed work visible in your IDE checkout within seconds, without giving up per-session worktree isolation. Isolation hides each session's work from the IDE, which stays open on the primary checkout, so sessions publish committed work to one shared live branch, whatever branch the primary checkout is on, that the IDE follows, without reintroducing shared-tree corruption.

**Example:** `git-sync.sh --auto`

### How it works

#### The publish primitive

- `git-sync.sh` resolves the live branch and a remote and refuses to publish when the current branch already is the live branch.
- It fetches the live branch and does nothing if HEAD is already contained in the live tip.
- It fast-forward-publishes (`git push origin HEAD:<live>`) if the live tip is an ancestor of HEAD.
- Otherwise it rebases the session's own commits onto the moved live branch before publishing and only when the tracked working tree is clean. Untracked scratch files never block it.
- Any rebase conflict triggers `git rebase --abort`, restoring the exact pre-sync state with a printed manual-resolution path. The commit stays local and unpublished rather than half-applying.

#### The autosync wiring

- The `post-commit` git hook calls `git-sync.sh --auto` after every commit.
- A triple check gates the call so it fires only for a launch-wrapper session in a linked worktree, never for the primary checkout or a manual commit outside the wrapper: `SPECKIT_AUTOSYNC=1` and `SPECKIT_LIVE_BRANCH` must both be present (only the launch wrapper exports both) and the commit must have happened inside a linked worktree.
- The call is fully non-fatal: `--auto` returns 0 on every path, so a blocked publish never fails the triggering commit.

#### The IDE follower and dashboard

- `git-live-follow.sh` polls the live branch from the primary checkout and fast-forwards it only when the local tip is an ancestor of the remote tip and the working tree is clean.
- A diverged branch or a dirty tree is reported, never overwritten, so an in-progress IDE edit is never clobbered by an incoming commit.
- `worktree-status.sh` is a read-only dashboard printing each worktree's branch, ahead/behind state versus the live branch and uncommitted file count. "ahead + dirty" is exactly the work not yet visible in the IDE.

### Limits

- Visibility is at commit granularity only. You see another session's work seconds after it commits, never its un-committed editor buffer.
- Real-time sub-commit sharing is out of scope by design, since it would require a shared filesystem and reintroduce the exact concurrent-writer corruption this model avoids.
- No session can clobber another's published work, because publication is non-force and a moved live branch is always rebased onto rather than overwritten.
- The primary checkout never autosyncs, because the triple gate is satisfied only by wrapper-launched sessions in a linked worktree.
- Un-committed work is never touched, because the publish path only ever moves committed refs and the follower is fast-forward-only.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/git-sync.sh` | Code | Publish primitive: fetch, fast-forward-or-rebase, non-force push |
| `.skilled/bin/git-live-follow.sh` | Code | Fast-forward-only IDE follower for the live branch |
| `.skilled/bin/worktree-status.sh` | Code | Read-only ahead/behind/dirty dashboard across worktrees |
| `.skilled/scripts/git-hooks/post-commit` | Code | Fires `git-sync.sh --auto` behind the triple wrapper, worktree and env gate |
| `.skilled/scripts/git-hooks/tests/install-git-hooks-worktree-harness.sh` | Test | Verifies hook installation reaches a linked worktree's resolved hook path (installation only, does not exercise the autosync publish or rebase logic itself) |

### Related

- [Launch-wrapper session isolation](#launch-wrapper-session-isolation)
- [Worktree reaper](#worktree-reaper)

---

## Numbered worktree/branch naming grammar and allocator

Use this to give every AI-created branch one numbered shape, so the Git-UI branch tree stays a few clean folders instead of a per-skill pile. `worktree-naming.sh` is both the CLI an AI invokes to create a worktree and the validator library the pre-push naming hook sources, so the two surfaces enforce identical rules.

**Example:** `bash worktree-naming.sh create demo-worktree`

### How it works

#### The grammar

- Every AI-created branch follows one numbered grammar: `worktrees/NNN-slug` with the directory `.worktrees/NNN-slug` for a worktree-backed branch or `branches/NNN-slug` for a dedicated branch with no worktree.
- `{NNN}` is a 3-digit, zero-padded per-namespace counter, never hand-computed.
- `worktrees/` and `branches/` number independently, so a `worktrees/003` and a `branches/003` may coexist, strictly sequential, never skipped, never reused.
- A legal branch is `main` (reserved), a `skilled/vA.B.C.D` release branch, a `worktrees/NNN-slug` task branch or a `branches/NNN-slug` dedicated branch.
- The slug is lowercase kebab-case with no leading, trailing or doubled hyphen. The number is exactly 3 digits with value 001..999 interpreted base-10.
- `is_valid_pair` cross-checks that a `worktrees/NNN-slug` branch and a `.worktrees/NNN-slug` directory actually agree: a branch `worktrees/0041-fix-thing` must pair with `.worktrees/0041-fix-thing`, not any other basename.
- Two legal-but-not-task lanes stay distinct: the launch-wrapper lane (`work/<runtime>/<slug>`, recognized by `is_wrapper_branch`) and safety refs (`backup/<anything>`, recognized by `is_backup_branch`), so callers can tell an exempt lane apart from a malformed one.

#### Number allocation

- Git has no way to enforce sequential uniqueness itself, so each namespace's counter is allocated under a clone-wide lock.
- `scan-max [worktrees|branches]` derives the highest number currently in use in one namespace from three independent sources at once: a persisted per-namespace high-water-mark file, every matching registered worktree's basename (worktrees/ only) and every matching local and remote ref. A partial or stale read of any one source can never cause a number to be reissued, and a gap is never back-filled.
- `allocate [worktrees|branches]` reserves the next number atomically: it takes a lock in the shared common git directory, recomputes the max, writes the namespace's new high-water mark and only then releases the lock.
- The lock-acquisition loop steals a stale lock only when its recorded holder process is provably dead, never an active one, so two concurrent allocations never land on the same number.

#### Creation commands

- `create <slug> [base]` allocates a `worktrees/` number and creates the branch and worktree in one step (`git worktree add -b`), printing `<branch> <dir>` on success. Omitting `base` branches off the current checkout or the live branch when the launch wrapper has exported one.
- `create-branch <slug> [base]` allocates a `branches/` number and creates a branch with no worktree.
- `create-detached <slug> [base]` creates a numbered-but-unbranched detached worktree for throwaway experiments: no branch, but the directory is still numbered by the same allocator.

#### Validators as a shared contract

- `validate-slug`, `validate-nnn`, `validate-branch`, `validate-pair` and `validate-backup` expose the same predicates the allocator uses internally (`is_valid_slug`, `is_valid_nnn`, `is_valid_branch`, `is_valid_pair` and `is_backup_branch`) as CLI-callable checks. `validate-remote-allowlist` exposes `is_remote_push_allowlisted` the same way.
- The pre-push naming hook sources this same script rather than reimplementing the grammar, so the enforcement gate and the creation path can never drift out of agreement.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Code | Per-namespace number scanning and allocation, grammar validators, worktree and dedicated-branch creation, CLI dispatch |
| `.skilled/skills/sk-git/scripts/migrate-legacy-branch-names.sh` | Code | One-shot renumberer of legacy `OWNER/NNNN-SLUG` worktree pairs into `worktrees/NNN-SLUG` (dry-run by design) |
| `.skilled/skills/sk-git/scripts/tests/worktree-naming.test.sh` | Test | Exercises grammar validators and allocator behavior |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/locked-unique-number-allocation.md` | Playbook | Proves concurrent allocations each get a distinct, monotonically increasing number seeded from every source in use |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/owner-slug-branch-pair-validation.md` | Playbook | Proves the validators accept every legal numbered form and reject every malformed one |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/create-owner-first-and-detached-worktrees.md` | Playbook | Proves `create` and `create-detached` allocate a number and refuse an invalid slug before touching the repository |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/wrapper-lane-exemption-vs-illegal-owner.md` | Playbook | Scenario that names this feature |

### Related

- [Remote branch policy](../remote-branch-policy.md): what a push to origin needs approved now that the pre-push naming gate is gone
