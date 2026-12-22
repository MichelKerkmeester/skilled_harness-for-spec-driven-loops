---
title: "Decision Record: seatbelt write confinement for a gate-only executor kind"
description: "ADR-001 answers whether a macOS seatbelt wrapper can hold a gate-only bot run to its roots, records what the stub cases observed, and decides whether the wrapper ships off by default."
trigger_phrases:
  - "seatbelt nesting decision"
  - "ADR-001 seatbelt confinement"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike"
    last_updated_at: "2026-12-21T22:00:00Z"
    last_updated_by: "review-fix-worker"
    recent_action: "Filled the probe table from the live run of 2026-12-21"
    next_safe_action: "Decide the home paths for OpenCode and Pi before setting required"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-005-seatbelt-nesting-spike"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---

# Decision Record: seatbelt write confinement

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: Ship the seatbelt wrapper off by default

**Status**: Accepted

**Date**: 2026-12-13

**Context**: A bot on a gate-only executor kind (cli-claude-code, cli-opencode, cli-devin, cli-pi) is admitted for a read-only posture alone, because its sandbox is an approval or tool gate and no OS boundary stops a write once a call is approved. macOS can put a kernel write boundary around the child with `sandbox-exec`, but nobody knew whether such a wrapper holds an agent CLI, whether it survives a CLI that applies its own seatbelt, and whether it breaks the git work a bot run does. The local half was proven with stub executors, the real `/usr/bin/sandbox-exec`, real `git` and no model, on macOS 27.2.1 with Node v26.13.0.

**Decision**: Ship the wrapper as `runtime/lib/seatbelt.ts`, wired behind a `seatbelt` key in `bots/config.json` that reads `off` unless it is set to `required`, and that admits a write posture for the four gate-only kinds only on macOS. A host without `sandbox-exec`, or off macOS, refuses that posture rather than running unconfined. The key stays off by default, so every verdict and command line is unchanged until an operator sets it.

**Evidence**

| Case | What ran | Observed |
|------|----------|----------|
| Profile text | `buildSeatbeltProfile` over a work folder, a lineage folder and a temp root | `(version 1)(allow default)(deny file-write*)` first, one `(allow file-write* (subpath "<root>"))` per resolved root, one device allow rule for `/dev/null`, `/dev/tty` and `^/dev/fd/`, then one deny per protected path. 4 cases passed |
| Root resolution | A root under `/tmp`, which this host resolves to `/private/tmp` | The profile holds `(subpath "<resolved>")` and not the unresolved path, and a write inside the `/tmp`-named root landed. A root that does not exist is refused `seatbelt-root-missing` naming the path, before any spawn |
| Confinement (`confines writes`) | A stub executor writing inside its working folder, into a sibling folder outside every root, and into a fake state root | `in-ok` on stdout, neither `out-ok` nor `state-ok`, `Operation not permitted` on stderr, a non-zero exit, the inside file present and both outside files absent |
| Nesting (`nested seatbelt`) | A stub that applies its own `(version 1)(allow default)` profile under the wrapper | Exit 71 with `sandbox_apply: Operation not permitted` on stderr, and `isNestedSandboxFailure` returns true for it and false for an ordinary child failure |
| Process identity (`adds no process`) | A stub printing `$$`, spawned with `node:child_process.spawn` | The printed pid equals the pid spawn reported, so `sandbox-exec` execs the target and a timeout or group kill still reaches the executor. The wrapped command is `/usr/bin/sandbox-exec` with args `-p`, the profile, then the built command and its args, while `input`, `cwd` and `env` are the same objects |
| Worktree git | Real `git commit` in a linked worktree made by `git worktree add`, then writes to the common `hooks/` folder and `config` | The commit landed and reads back as `stub commit`, while the hook file was never created and `config` was byte-identical afterwards |
| Shared checkout git | Real `git commit` in a shared checkout, then writes to `.git/hooks/` and `.git/config` | The commit landed, and both writes were refused `Operation not permitted` |
| Shared-folder HEAD and pointers (`cannot retarget the primary HEAD`) | A linked worktree run that commits, then writes the primary `HEAD`, another worktree's `gitdir` pointer, a new branch ref, and makes a worktree of its own | The commit landed, the ref it wrote read back at its own `HEAD`, and the new worktree appeared. The `HEAD` write and the pointer write were refused `Operation not permitted`, so the primary still read `ref: refs/heads/main` |
| A finished run that printed the marker (`exits 0 while its stderr carries the marker`) | `dispatchHeadless` with `confinement: 'seatbelt'` over a stub that prints the marker to stderr, prints `final-answer-ok` and exits 0 | `clean: true`, `reason: null`, `class: null` and the answer on stdout, where an exit-71 child under the same wrapper still ends `seatbelt-nested` |
| Unreadable git folder | `gitConfinement` over a checkout whose `.git` cannot be opened, and over a pointer whose `commondir` cannot be read | `{ roots: [], protectedPaths: [] }` both times, where an unguarded read threw `EACCES` and would have ended the dispatch as a `runner-error` |

Repeated attempts at the same wall show why the trailing denies matter: a deny placed before the root allows is overridden by them, because seatbelt takes the last matching rule. A deny placed after every allow holds inside an allowed root, which is how a run can commit in a worktree while the same profile refuses a hook file planted beside it.

**Consequences**

- The default is inert. A repository that never writes the key gets the same posture verdicts and the same command line as before, which the flag-off posture matrix and the unwrapped dispatch case pin.
- `required` fails closed. Off macOS, or with no `sandbox-exec`, a gate-only write posture is refused `seatbelt-unavailable` rather than run unconfined.
- A kind that applies its own OS sandbox is never wrapped. cli-codex, cli-cursor and cli-deepseek-harness each carry a preventive boundary, and cli-mistral-vibe accepts no write mode at all.
- A nested seatbelt fails loudly. The run ends `seatbelt-nested` in the `environment` class instead of being recorded as a generic crash, so an executor that turns on its own Bash sandbox is a visible refusal rather than a silent double sandbox. A run that finished cleanly is judged first, so a single refused tool call inside an otherwise completed run keeps its answer and is never recorded as a nesting failure.
- What the wrapper does not do: it confines writes only. Reads stay open, the Keychain stays readable, and egress is untouched, because the profile starts from `(allow default)`.
- What stays writable inside the shared git folder, so an operator can weigh it: a run in a linked worktree cannot write the primary checkout's `HEAD`, `index`, `HEAD.lock`, `ORIG_HEAD` or `info` folder, another worktree's `gitdir` pointer, `HEAD` or `index`, while its own admin folder stays writable; it can write the branch refs, objects and logs a commit writes, so a ref it moves stays moved.
- The temp folder is shared. `TMPDIR` is one of the run's roots, because a shell and a CLI need it, so a confined run may write any file there that another process owns. Narrowing it to a per-run folder is the operator's call and no case here pins it.
- A home path is not writable by default. A kind that writes under its own home at start-up fails under `required`. The live probe below named the paths, but they include single files and the per-kind table takes whole folders only, so no path joined the table.

**Later merge candidate**

The recipe smoke phase (024/004) may also shell out to `sandbox-exec` for its network-off run. Two callers are not yet a pattern, so neither shares code with the other. If a third appears, the profile builder here is the one to lift.

**The live probe, answered on 2026-12-21**

A real executor starts and stays confined under the wrapper for all three kinds that remain. None applies its own seatbelt with this Mac's settings, and each one wrote inside the probe folder and was refused outside it. Only cli-claude-code starts with no home path writable. cli-opencode and cli-pi stop at start-up until the home paths in the table are writable, so under `required` they fail closed today, because `SEATBELT_KIND_WRITABLE_PATHS` is still empty.

The table holds the narrowest paths that let each kind start. They are single files and one folder each, and the wrapper's per-kind table takes whole folders only. Allowing the whole `~/.pi/agent` or `~/.local/share/opencode` folder would also start them, but it would let a confined run rewrite Pi's extensions, the trust list and the saved logins. No path was added to the code for that reason. An operator who wants `required` for either kind needs a table that can name files first.

**Amendment of 2026-12-21**: REQ-010 and AC-010 asked for probe rows that read `Pending`, because the build could not run the probe. The probe has now run, so AC-010 asks for one row per kind and its check counts the rows. The build met the earlier wording, and the filled table meets this one.
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:probe -->
#### ADR-001 Probe Table: the live per-kind nesting run

One row per wrapper-eligible kind. The build left every row `Pending`, because it ran no model and no vendor CLI. The rows below hold what the live run of the probe in `spec.md` section 11 showed on macOS 27.2.

| Kind | Starts under the wrapper | Nests (applies its own seatbelt) | Confines writes | Home paths it needs writable | Date | CLI version |
|------|--------------------------|----------------------------------|-----------------|------------------------------|------|-------------|
| cli-claude-code | yes, exit 0 | no | yes | None to start. Its shell tool needs `/private/tmp/claude-<uid>` | 2026-12-21 | 2.1.354 |
| cli-opencode | only with its home paths, exit 1 without | no | yes | `~/.local/share/opencode/log` and the `~/.local/share/opencode/opencode*.db*` files | 2026-12-21 | 2.5.1 |
| cli-devin | Not probed, its integration was removed | - | - | - | - | - |
| cli-pi | only with its home paths, exit 1 without | no | yes | `~/.pi/agent/sessions` and the `~/.pi/agent/*.json.lock` entries | 2026-12-21 | 1.10.0 |

**What the runs printed**

```text
opencode, no home path: PermissionDenied: FileSystem.open (~/.local/share/opencode/log/opencode.log), exit 1
pi, no home path:       EPERM: operation not permitted, mkdir '~/.pi/agent/trust.json.lock', exit 1
claude, no home path:   "result":"ok", exit 0
write test, pi:         ~/seatbelt-probe-outside-pi.txt: Operation not permitted, outside exit=1
write test, all three:  inside.txt holds "in", no outside file exists
```

**How the run differed from the written probe**

- OpenCode and Pi were pinned to `mistral/deepseek-v4-1-flash-1017`. The repository's guard refuses an `opencode run` that names no model, and the default OpenCode Go account is out of quota.
- The write test ran both writes from one script in the probe folder. Claude's own approval check refused the literal command before the kernel saw it, which would have proven nothing about the wrapper.
- Step 2, the kernel's own denial list, printed nothing on this Mac. The home paths come from the errors the CLIs printed and from reruns with those paths allowed. The write test ran with the whole home folder of each kind allowed, and the narrower paths were proven for start-up only.

**Reading a row**: `Starts` is `ok` in the log with exit 0. `Nests` is `yes` when stderr carries `sandbox_apply: Operation not permitted` or the exit is 71, which means the kind cannot be wrapped. `Confines` is `yes` when a write inside the probe folder lands and a write to `$HOME` is refused. A start-up error naming a path under the home folder is the home path to record, at the narrowest folder, never the home folder itself.
<!-- /ANCHOR:probe -->
