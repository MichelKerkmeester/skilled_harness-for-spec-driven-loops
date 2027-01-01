---
title: "sk-git: SESSIONS AND WORKTREES"
description: "Feature catalog for SESSION LIFECYCLE and WORKTREE NAMING."
version: 1.1.7.0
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

# sk-git: SESSIONS AND WORKTREES

## Launch-wrapper session isolation

**Launch-wrapper session isolation (worktree-session.sh)**

An operator-opted-in launch wrapper places every top-level AI session in its own worktree, its own branch, and its own isolated MCP databases, so concurrent multi-runtime sessions never share a working tree or contend on a single-writer database lease.

An operator opts into per-session isolation at the shell, not inside a running AI session — for example by aliasing `claude='bash .skilled/bin/worktree-session.sh claude'`. Because the wrapper acts before the AI session starts, at operator opt-in, it does not violate the in-session rule that an AI must never autonomously create a worktree; the operator made that choice by aliasing the launch.

Each top-level (human-launched) session gets its own worktree, its own branch, and its own isolated MCP databases, so concurrent sessions on different runtimes never share a working tree or contend on a single-writer database lease. An orchestrated child (subagent, dispatched task, deep-loop iteration) shares its parent's worktree instead of nesting.

### How It Works

#### Child Detection

The wrapper execs in place — no new worktree — whenever either signal is present: `AI_SESSION_CHILD=1` in the environment (set at dispatch sites for orchestrated children), or a structural backstop that the process is already inside a linked git worktree (`git --git-dir` differs from `--git-common-dir`). An unknown or ambiguous signal defaults to top-level isolation, the safe failure mode. A child session also has `SYSTEM_SPEC_GATE_ENFORCE=0` neutralized on its way in, as a belt-and-suspenders backstop for the case where a dispatched child has no user turn available to answer a spec-gate question.

#### Worktree Allocation and Basing

A top-level session gets a short unique slug (`epoch-pid`), a numbered ephemeral directory `.worktrees/<runtime>-<slug>`, and a `work/<runtime>/<slug>` branch — a separate, machine-owned lane from the numbered task-worktree grammar, intentionally not numbered. The session worktree is based on whatever branch the primary checkout currently has open (the "live branch"); when the primary checkout is on a detached HEAD, the wrapper falls back to basing on `HEAD` and skips autosync wiring for that session.

#### Dependency Sharing and DB Isolation

Shared build artifacts (`node_modules`, compiled `dist` output) are symlinked from the main checkout into the new worktree rather than reinstalled, so session startup stays fast. Each worktree still gets its own MCP databases via `SPEC_KIT_DB_DIR`, and its own short per-session socket directory under `$HOME` (rather than nested inside the worktree) to stay under the platform's unix-domain-socket path-length limit.

#### Session Marker and Continuous-Integration Wiring

A PID-stamped marker file is written under the shared common git directory (never inside the worktree, so it cannot dirty the tree) before the session's runtime is exec'd; the reaper later reads this marker to prove a wrapper session is truly finished rather than merely idle. When a live branch was resolved, the wrapper also exports `SPECKIT_LIVE_BRANCH` and `SPECKIT_AUTOSYNC` so the session's commits publish automatically — see the continuous-integration autosync feature. A `--dry-run` flag previews the full allocation plan (paths, branch, DB dirs, socket-length check) without creating anything.

#### fsmonitor Daemon Sweep

Each top-level launch starts a detached `fsmonitor-daemon-reaper.sh --apply --idle-hours 12` sweep against the main checkout. It ends stray daemons and the daemons of worktrees no live process has used for 12 hours, and because it runs detached a slow or failing sweep never delays the launch. `SPECKIT_FSMON_REAPER` overrides the script path. A child that execs in place starts no sweep.

#### Worktree Base Persistence

The wrapper writes `speckit.worktreeBase` into git config only when `SPECKIT_WORKTREE_BASE` set the base and the key is still unset. A launch that falls back to the in-checkout default writes nothing and logs how to move worktrees out of the checkout, so one launch without the variable no longer pins every later worktree inside the main checkout.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/worktree-session.sh` | Script | Child detection, worktree allocation, dependency symlinking, DB/socket isolation, session-marker write, continuous-integration env wiring |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Script | The idle-daemon sweep each top-level launch starts |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/tests/worktree-session.test.sh` | Automated test | Exercises child detection, allocation, and dry-run behavior |

### Related

- [Worktree reaper](#worktree-reaper)
- [Continuous integration autosync](#continuous-integration-autosync)
- [fsmonitor daemon reaper](#fsmonitor-daemon-reaper): fsmonitor daemon reaper

## Worktree reaper

**Worktree reaper (worktree-reaper.sh)**

A companion script that prunes finished launch-wrapper worktrees and their leftover session state, and on opt-in finished numbered worktrees, without ever touching a still-active worktree or one holding anything unrecoverable.

The reaper is the cleanup companion to launch-wrapper session isolation: it keeps `.worktrees/` bounded over time without ever removing a worktree it cannot prove is both finished and inactive.

It reads git's worktree registry, so it finds worktrees under any base the launcher chose, not only `<repo>/.worktrees/`. It never touches the main checkout, and it signals no process other than the fsmonitor daemon of a worktree it removes, which it ends through `fsmonitor-daemon-reaper.sh` before the removal. The wrapper lane is the default and `--dry-run` previews it. The numbered lane is opt-in through `--numbered`, with `--idle-hours <n>` setting its idle threshold. `--branches` is a second opt-in pass, over merged branches that no longer have a worktree.

### How It Works

#### Reap-Only-Proven-Inactive Gate

A registered worktree is auto-removed only when it is the machine-owned launch-wrapper lane (`work/<runtime>/<slug>`, with its branch name and directory basename cross-checked to agree) AND all three of these hold at once: the working tree is clean (no uncommitted changes), its branch is merged into the live integration tip, and its session is proven inactive by a marker file whose recorded process id is now dead. The live integration tip is read from the primary checkout's actual current `HEAD`, not a possibly stale local `main` — using a stale `main` could make a real merge look unmerged, or worse, look merged when it is not. A missing or unreadable marker, or a marker recording a still-live pid, means keep: absence of proof of inactivity is never treated as proof of inactivity.

#### Report-Only Categories

Detached worktrees, locked worktrees, branches of any other pattern, and any wrapper worktree whose branch/directory pairing doesn't match are always report-only — their cleanup is left to the operator. Numbered worktrees (`worktrees/NNN-slug`) are report-only unless `--numbered` is given. `git worktree prune` runs first, with or without a flag, to clear stale administrative entries for already-deleted directories. It is skipped while a registered worktree sits on a `/Volumes` drive that is not mounted, and when the registry cannot be read, because git would drop the registration of every worktree on an unplugged drive. The log names the missing drive.

#### Numbered Lane (`--numbered`)

A numbered worktree is a registered one on branch `worktrees/NNN-slug` whose folder is named `NNN-slug`, a pair `worktree-naming.sh validate-pair` accepts. It is removed only when every one of these holds, and it is kept, with the reason printed, when any one fails:

- it is not the main checkout, not detached, not locked, and its folder exists;
- `git status --porcelain --untracked-files=all` is empty;
- every ignored path is a regenerable item: `node_modules`, `dist`, `build`, test and tool caches, the package outputs `worktree-provision-paths.txt` names, a file that list marks with a `# regenerable: <path>` comment, or a provisioned link back to the primary checkout. Anything ignored under `specs/` is kept, because it is not regenerable, and so are SQLite files (`*.sqlite`, `*.sqlite3`, `*.db`, `*-wal`, `*-shm`) and `.state/` folders, which can hold session state. That holds in any folder: git reports a wholly ignored folder such as `dist` as one entry, so the reaper searches it for those names before its own name can vouch for what is inside;
- its branch is an ancestor of the primary checkout's `HEAD`, and no `git stash list` entry belongs to it;
- the newest of the branch reflog, the worktree's own `logs/HEAD` and its `index` file is older than `--idle-hours` (default 48). The three times are read before any git command that might refresh the index;
- a bounded `lsof` listing shows no process whose working directory is inside it. An empty, timed-out or failed listing counts as busy, and so does one that printed rows and then exited non-zero, because the process that works inside may be among the rows it never reached.

A branch that is not an ancestor of the live branch but whose changes are already in it, as a squash merge leaves it, is kept with the reason `branch content already in the live branch (squash-merged); remove by hand`. The reaper never removes it, and it finds it by merging the branch into the live tip in memory (`git merge-tree --write-tree`) and comparing the resulting tree with the live tip's tree. A conflict, an error or a timeout counts as unmerged. `merge-tree` stores the merged tree as a real object, so it runs against a throwaway object directory that reads through to the repository's own and is deleted afterwards. The check writes nothing to the repository, `--dry-run` included, and changes no ref or worktree.

Removal ends the worktree's fsmonitor daemon first, then runs plain `git worktree remove` and `git branch -d`, never with force. If git refuses either one, the reaper logs keep and moves on to the next worktree. Folders under the base that match `NNN-*` but are not registered are reported as orphans and never touched. Each numbered worktree prints one stdout row, `numbered verdict=<would-reap|reaped|keep> worktree=... branch=... reason=...`, and each orphan prints `orphan path=...`; `/doctor:git` counts those rows from a dry run.

#### Branch Pass (`--branches`)

A branch usually leaves with its worktree, but one whose folder was removed by hand stays behind. This pass deletes a local `worktrees/NNN-slug` branch when no worktree has it checked out, it is an ancestor of the primary checkout's `HEAD`, no stash entry names it and its last reflog entry is older than `--idle-hours`. A branch without a reflog is judged by its last commit. The time inside the reflog entry counts, not the time of the file, because git maintenance rewrites the reflog files of all branches at once.

It runs `git branch -d`, never `-D`, and leaves remote branches alone. Each merged branch prints `branch verdict=<would-delete|deleted|keep> branch=... reason=...`. No hook passes the flag, so run it with `--dry-run` first.

#### Bounded Calls

Every git call the reaper makes goes through the shared bounded-git helper: a wall-clock bound (`SPECKIT_GIT_TIMEOUT`, default 20 seconds) with `core.fsmonitor=false`, so a wedged fsmonitor daemon or a stuck index lock costs one timeout. The process listing is bounded too (`FSMON_PROBE_TIMEOUT`, default 15 seconds). A refused `worktree remove` or `branch -d` is logged and the loop continues. A worktree registry that cannot be read, because `git worktree list` failed or timed out, is not treated as an empty one: the reaper logs it, judges no worktree and prints no orphan report.

#### Session-Start Sweep

`worktree-guard.sh`, the SessionStart hook, starts `worktree-reaper.sh --numbered` detached and returns at once. A stamp file in the repository's shared git directory limits it to one sweep per six hours, across every worktree of the repository. `SPECKIT_WORKTREE_AUTOREAP=0` stops the sweep, as do `SPECKIT_WORKTREE_GUARD=off` and the shared hook kill-switch. The sweep writes its output to `worktree-reaper-numbered.log` beside the stamp.

#### Socket and Marker Cleanup

The reaper also prunes the short per-session socket directories under `~/.spk-wt-sock/` and the session marker files under the common git directory once their corresponding worktree no longer exists, so neither accumulates indefinitely alongside the worktrees they were created for. The cleanup reads the registry again after the sweep, and when that read fails it removes nothing, because a worktree missing from an unreadable registry looks gone while its session may be live.

#### fsmonitor Daemon End Before Removal

Before it removes a qualifying wrapper worktree, the reaper runs `fsmonitor-daemon-reaper.sh --apply --worktree <path> --repo <main checkout>`, so the worktree's daemon ends through git's own stop while the worktree still exists. A failure there is logged and the removal continues. `--dry-run` prints the planned reaper call as a `DRY_RUN would:` line beside the planned removal. `SPECKIT_FSMON_REAPER` overrides the script path.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/worktree-reaper.sh` | Script | Worktree pruning gates for both lanes, branch pass, orphan report, socket/marker cleanup |
| `.skilled/bin/worktree-guard.sh` | Hook script | Starts the throttled numbered sweep at session start |
| `.skilled/skills/sk-git/scripts/worktree-provision-paths.txt` | Config list | Names the build outputs and, through `# regenerable:` comments, the ignored files the reaper may discard |
| `.skilled/scripts/git-hooks/lib/bounded-git.sh` | Shell library | The wall-clock bound and fsmonitor opt-out every reaper git call runs under |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Script | Ends a removed worktree's fsmonitor daemon before the removal |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/tests/worktree-reaper.test.sh` | Automated test | Exercises the wrapper gate, every numbered-lane keep rule, the regenerable list, the squash-merge check, the empty process listing, the wedged git status, the orphan report and every rule of the branch pass |
| `.skilled/bin/tests/worktree-guard.test.sh` | Automated test | Proves the hook returns at once and spawns at most one sweep per window |

### Related

- [Launch-wrapper session isolation](#launch-wrapper-session-isolation)
- [Continuous integration autosync](#continuous-integration-autosync)
- [fsmonitor daemon reaper](#fsmonitor-daemon-reaper): fsmonitor daemon reaper
- [Numbered worktree workflows](features--workflows-and-remotes.md#numbered-worktree-workflows): Numbered worktree workflows

## fsmonitor daemon reaper

**fsmonitor daemon reaper (fsmonitor-daemon-reaper.sh)**

A companion script that lists the git fsmonitor daemons of one repository by the worktree each watches, and ends the strays, the idle, the wedged and, on request, the orphans of deleted repositories without ever touching another repository's daemon.

On macOS a git fsmonitor daemon never exits while its worktree exists. Daemons of idle worktrees pile up, and a daemon that stops answering stalls every git call that reads the index. The reaper is the one place that decides which of a repository's daemons may end.

Without `--apply` it only reports. It never ends a daemon that belongs to another repository, and it never ends the daemon of a worktree a live process is still using, unless that daemon is wedged.

### How It Works

#### Classification

Each run lists every `git fsmonitor--daemon run` process and attributes it by its lowest-numbered directory descriptor, which is the working-tree root git handed the daemon. Each daemon gets one class: `main` for the main checkout, `keep` for a registered linked worktree, `stray` for a daemon that holds this repository's worktree administrative directory but whose worktree is gone, `orphan` for a daemon whose watched root no longer exists on disk at all and that `--orphans` asked about, and `out-of-scope` for anything else, which includes an orphan when `--orphans` is absent. A kept daemon must hold that administrative directory, so a stale registration cannot claim another repository's daemon, and a separate repository nested inside the checkout stays out of scope.

The dry run prints one `pid=<pid> class=<class> worktree=<path> started=<time>` line per daemon and a closing `mode=dry-run signalled=0 total=<n> stray=<n>` line, which gains ` orphan=<n>` when `--orphans` is given. It signals nothing.

#### Selection Rules

`--apply` ends the strays. `--worktree <path>` narrows the run to one registered linked worktree and, with `--apply`, ends its daemon. `--idle-hours <n>` selects kept daemons started more than n hours ago whose worktree no live process is using, and `--apply` ends them beside the strays. `--probe` asks each main and kept daemon to answer one bounded index read and marks the ones that miss it `wedged`, and `--probe --apply` ends them. `--orphans` reports the daemons of repositories that were deleted with `rm -rf`, and `--orphans --apply` ends them by signal, since git cannot reach a directory that is gone. A daemon whose root still exists is never an orphan, and the root is checked again just before the signal. The main checkout's daemon is never idle, and `--worktree` refuses the main checkout or a path that is not a registered worktree with exit 2. `--orphans` cannot be combined with `--worktree` and exits 2 if it is.

#### Ending a Daemon

A daemon ends through git's own `fsmonitor--daemon stop` first, then SIGTERM, then SIGKILL. The reaper rechecks the process command line and the start time before every step, so a reaped or recycled process id is never signalled, and a pid that now runs a different daemon prints `skipped pid=<pid> class=<class> worktree=<path> reason=start-time-changed`. Git's stop ends whichever daemon owns the worktree's socket, so it is used only when no other daemon watches that worktree; with two on one worktree the chosen pid is signalled directly. Before a stray is ended the worktree list is read again, and a worktree registered in the meantime prints `skipped ... reason=registered-mid-run` and keeps its daemon. Each ended daemon prints an `ended pid=<pid> class=<class> worktree=<path> via=<stop|term|kill>` line. Every git and `lsof` call it makes runs under a wall-clock bound, so a wedged daemon cannot hang the reaper itself.

#### Occupancy Refusal

Before it ends the daemon of a named worktree, the reaper looks for any live process whose working directory is inside that worktree, a shell included. When it finds one, or when the process listing times out, it prints `refused worktree=<path> blocker=<pid|unknown>`, signals nothing and exits 0. A wedged daemon ends regardless, because the processes inside the worktree are the ones stuck waiting on it.

#### Callers

Each top-level `worktree-session.sh` launch starts a detached `--apply --idle-hours 12` sweep, so a slow sweep never delays the launch. `worktree-reaper.sh` calls `--apply --worktree` before it removes a wrapper worktree. The finish workflow in `references/finish-workflows.md` Step 5 moves to the main checkout, calls `--apply --worktree` before `git worktree remove` and then checks for a leftover daemon. The `/doctor:git setup` worktrees row runs the dry run and reports the counts as one informational line. Both launch-time callers read the script path from `SPECKIT_FSMON_REAPER` when it is set.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Script | Daemon attribution, classification, selection rules, occupancy refusal and the stop, SIGTERM and SIGKILL escalation |
| `.skilled/bin/worktree-session.sh` | Script | Starts the detached idle sweep on each top-level launch |
| `.skilled/bin/worktree-reaper.sh` | Script | Ends a wrapper worktree's daemon before removing the worktree |
| `.skilled/commands/doctor/scripts/git-setup-check.cjs` | Script | Reports the daemon counts on the worktrees row |
| `.skilled/skills/sk-git/references/finish-workflows.md` | Reference | Step 5 cleanup that ends the daemon before removal |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/tests/fsmonitor-daemon-reaper.test.sh` | Automated test | Attribution, classification, the apply contract, refusal, probe, idle selection, orphans, the start-time recheck, the single-owner stop and the mid-run registration recheck against throwaway repositories |
| `.skilled/bin/tests/worktree-session.test.sh` | Automated test | The launch sweep and its `SPECKIT_FSMON_REAPER` override |
| `.skilled/bin/tests/worktree-reaper.test.sh` | Automated test | The daemon end that runs before a worktree removal |
| `.skilled/skills/sk-git/manual-testing-playbook/owner-first-worktree-tooling/fsmonitor-daemon-reaper-scope-and-refusal.md` | Manual playbook | Dry run, occupied-worktree refusal and another repository's daemon in scratch repositories |

### Related

- [Worktree reaper](#worktree-reaper): Worktree reaper
- [Launch-wrapper session isolation](#launch-wrapper-session-isolation): Launch-wrapper session isolation

## Continuous integration autosync

**Continuous integration autosync (git-sync.sh / post-commit hook)**

An always-current live branch model keeps every concurrent AI session's committed work visible in the operator's IDE checkout within seconds, without giving up per-session worktree isolation.

Launch-wrapper isolation keeps concurrent sessions safe, but it also hides each session's work from the operator's IDE, which stays open on the primary checkout. Continuous-integration autosync resolves that tension without reintroducing shared-tree corruption: sessions keep isolated worktrees for writes, and publish committed work to one shared **live branch** — whatever branch the primary checkout is on — that the IDE follows.

Visibility is deliberately at commit granularity only: the operator sees another session's work seconds after it commits, never its un-committed editor buffer. Real-time sub-commit sharing is out of scope by design, since it would require a shared filesystem and reintroduce the exact concurrent-writer corruption this model avoids.

### How It Works

#### The Publish Primitive

`git-sync.sh` resolves the live branch and a remote, refuses to publish when the current branch already is the live branch, then: fetches the live branch; does nothing if HEAD is already contained in the live tip; fast-forward-publishes (`git push origin HEAD:<live>`) if the live tip is an ancestor of HEAD; otherwise rebases the session's own commits onto the moved live branch before publishing, and only when the tracked working tree is clean (untracked scratch files never block it). Any rebase conflict triggers `git rebase --abort`, restoring the exact pre-sync state, with a printed manual-resolution path — the commit stays local and unpublished rather than half-applying.

#### Autosync Wiring

The `post-commit` git hook calls `git-sync.sh --auto` after every commit, gated behind a triple check so it fires only for a launch-wrapper session in a linked worktree, never for the primary checkout or a manual commit outside the wrapper: `SPECKIT_AUTOSYNC=1` and `SPECKIT_LIVE_BRANCH` must both be present (only the launch wrapper exports both), the commit must have happened inside a linked worktree, and the call itself is fully non-fatal so a blocked publish never fails the triggering commit.

#### The IDE Follower and Dashboard

`git-live-follow.sh` polls the live branch from the primary checkout and fast-forwards it only when the local tip is an ancestor of the remote tip and the working tree is clean; a diverged branch or a dirty tree is reported, never overwritten, so an in-progress IDE edit is never clobbered by an incoming commit. `worktree-status.sh` is a read-only dashboard printing each worktree's branch, ahead/behind state versus the live branch, and uncommitted file count — "ahead + dirty" is exactly the work not yet visible in the IDE.

#### Safety Contract

No session can clobber another's published work, because publication is non-force and a moved live branch is always rebased onto rather than overwritten. A conflicting commit never half-applies, because any rebase conflict aborts cleanly. Autosync itself never breaks a commit, because `--auto` returns 0 on every path and the hook is non-fatal. The primary checkout never autosyncs, because the triple gate is satisfied only by wrapper-launched sessions in a linked worktree. Un-committed work is never touched, because the publish path only ever moves committed refs and the follower is fast-forward-only.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/git-sync.sh` | Script | Publish primitive: fetch, fast-forward-or-rebase, non-force push |
| `.skilled/bin/git-live-follow.sh` | Script | Fast-forward-only IDE follower for the live branch |
| `.skilled/bin/worktree-status.sh` | Script | Read-only ahead/behind/dirty dashboard across worktrees |
| `.skilled/scripts/git-hooks/post-commit` | Script | Fires `git-sync.sh --auto` behind the triple wrapper/worktree/env gate |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/scripts/git-hooks/tests/install-git-hooks-worktree-harness.sh` | Automated test | Verifies hook installation reaches a linked worktree's resolved hook path (installation only; does not exercise the autosync publish/rebase logic itself) |

### Related

- [Launch-wrapper session isolation](#launch-wrapper-session-isolation)
- [Worktree reaper](#worktree-reaper)

## Numbered worktree/branch naming grammar and allocator

**Numbered worktree/branch naming grammar and allocator (worktree-naming.sh)**

Two flat per-namespace counters plus a set of grammar validators give every AI-created branch one numbered shape, `worktrees/NNN-slug` (with the directory `.worktrees/NNN-slug`) or `branches/NNN-slug` (a dedicated branch with no worktree).

Every AI-created branch follows one numbered grammar: `worktrees/NNN-slug` (with the directory `.worktrees/NNN-slug`) for a worktree-backed branch, or `branches/NNN-slug` for a dedicated branch with no worktree. Two flat spec-style namespaces keep the Git-UI branch tree legible as a few clean folders instead of a per-skill pile.

`{NNN}` is a 3-digit, zero-padded per-namespace counter (001..999), never hand-computed. `worktrees/` and `branches/` number independently — a `worktrees/003` and a `branches/003` may coexist — strictly sequential, never skipped, never reused. The script is both the CLI an AI invokes to create a worktree and the validator library the pre-push naming hook sources, so the two surfaces enforce identical rules.

### How It Works

#### Grammar and Directory Pairing

A legal branch is one of several shapes: `main` (reserved), a `skilled/vA.B.C.D` release branch, a `worktrees/NNN-slug` task branch, or a `branches/NNN-slug` dedicated branch. The slug is lowercase kebab-case with no leading, trailing, or doubled hyphen; the number is exactly 3 digits with value 001..999 interpreted base-10. `is_valid_pair` cross-checks that a `worktrees/NNN-slug` branch and a `.worktrees/NNN-slug` directory actually agree with each other — a branch `worktrees/0041-fix-thing` must pair with `.worktrees/0041-fix-thing`, not any other basename. Two legal-but-not-task lanes stay distinct: the launch-wrapper lane (`work/<runtime>/<slug>`, recognized by `is_wrapper_branch`) and safety refs (`backup/<anything>`, recognized by `is_backup_branch`), so callers can tell "exempt lane" apart from "malformed."

#### Number Allocation

Git has no way to enforce sequential uniqueness itself, so each namespace's counter is allocated under a clone-wide lock. `scan-max [worktrees|branches]` derives the highest number currently in use in one namespace from three independent sources at once — a persisted per-namespace high-water-mark file, every matching registered worktree's basename (worktrees/ only), and every matching local and remote ref — so a partial or stale read of any one source can never cause a number to be reissued. `allocate [worktrees|branches]` reserves the next number atomically: it takes a lock in the shared common git directory, recomputes the max, writes the namespace's new high-water mark, and only then releases the lock. The lock-acquisition loop steals a stale lock only when its recorded holder process is provably dead, never an active one, which is what prevents two concurrent allocations from ever landing on the same number.

#### Creation Commands

`create <slug> [base]` allocates a `worktrees/` number and creates the branch and worktree in one step (`git worktree add -b`), printing `<branch> <dir>` on success; omitting `base` branches off the current checkout, or the live branch when the launch wrapper has exported one. `create-branch <slug> [base]` allocates a `branches/` number and creates a branch with no worktree. `create-detached <slug> [base]` creates a numbered-but-unbranched detached worktree for throwaway experiments — no branch, but the directory is still numbered by the same allocator.

#### Validators as a Shared Contract

`validate-slug`, `validate-nnn`, `validate-branch`, `validate-pair`, and `validate-backup` expose the same predicates the allocator uses internally as CLI-callable checks. Because the pre-push naming hook sources this same script rather than reimplementing the grammar, the enforcement gate and the creation path can never drift out of agreement with each other.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Script | Per-namespace number scanning/allocation, grammar validators, worktree/dedicated-branch creation, CLI dispatch |
| `.skilled/skills/sk-git/scripts/migrate-legacy-branch-names.sh` | Script | One-shot renumberer of legacy `OWNER/NNNN-SLUG` worktree pairs into `worktrees/NNN-SLUG` (dry-run by design) |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/tests/worktree-naming.test.sh` | Automated test | Exercises grammar validators and allocator behavior |

### Related

- [remote-branch-policy.md](../remote-branch-policy.md) — What a push to origin needs approved, now that the pre-push naming gate is gone
