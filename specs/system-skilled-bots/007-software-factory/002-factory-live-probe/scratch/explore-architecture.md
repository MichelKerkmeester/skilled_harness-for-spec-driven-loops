# Plan explorer: architecture

A native explorer agent's report from 2026-12-22, copied as returned and not yet verified line by line.

## Context Package: factory feeder and publisher placement

Path prefixes, all under `/Users/michelkerkmeester/MEGA/Development/Skilled/`:
`S/` = `.skilled/skills/system-skilled-bots/`, `L/` = `S/runtime/lib/`, `B` = `.skilled/bin/bots.cjs`, `D/` = `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/`.

### Memory Context
- Only `research.md` was read, as instructed. No handover or wider memory lookup was run.

### Codebase Findings

**1. Layout, CLI and TypeScript**
- The hub holds `mode-registry.json`, `hub-router.json`, four `skilled-bot-*` mode packets, `assets/`, `scripts/` and `runtime/{lib,tests,bots-tui}` (`S/ARCHITECTURE.md:138-163`). The CLI sits outside the skill at `B` (`:46`).
- Each mode row declares command, tool surface and Bash allowlist (`S/mode-registry.json:21-101`).
- Adding a verb touches:
  - `USAGE` `B:74`, `SHORT_USAGE` `B:343`
  - `VERB_SPECS` `B:455`, `KNOWN_OPTIONS` `B:489`
  - `CHILD_REFUSED_VERBS` `B:515`
  - `loadRuntimeOnce` `B:1222`, or `LIGHT_VERBS` `B:1257`
  - dispatch in `main` `B:5727-5750`
- Verb groups with their own handler (`channel`, `intake`, `gateway`) leave `main` early (`B:5633-5635`).
- Tests require each verb to be in `OWNERS` (a command asset) or `CLI_ONLY` (`S/runtime/tests/command-assets.vitest.ts:59-87,325-326`). Help is also checked per verb (`cli-logic.vitest.ts:229-247`).
- TypeScript loads through `tsx/esm/api` `register()`, resolved from `runtime/` (`B:1215-1219`), then `.ts` files are imported by URL (`B:1207-1208`).
- There is no build step (`S/ARCHITECTURE.md:28`). Typecheck is `tsc --noEmit` and tests run on vitest (`S/runtime/package.json:10-14`).

**2. State, locks and writes**
- `userStateRoot` resolves the pinned env var, then config `stateRoot`, then XDG (`L/state-root.ts:121`).
- Other `state-root.ts` exports:
  - `identityStatePaths` `:136`
  - `hostFile` `:212`, `readHostResult` `:246`
  - `ensureIdentityState` `:336`, which creates a fixed folder list (`:340-351`)
  - `writeStateFile` `:432`, temp file plus rename at 0600
  - `isSafeSegment` `:446`
  - `STATE_DIR_MODE` 0700 `:49`, `STATE_FILE_MODE` 0600 `:52`
- Identity: `resolveIdentity` `L/identity.ts:58`, `identityGuard` `:112`, `identityKey` `:128`.
- Config: `readRepoConfig` `L/repo-config.ts:519`.
- Locks:
  - `withStateLock` `L/channel.ts:850`, synchronous file lock
  - `acquireLoopLock` `D/loop-lock.ts:741`, `refreshLoopLockInPlace` `:866`, `releaseLoopLock` `:956`
  - `leaseKey`, `refreshRunLease`, `leaseFile` in `L/runner.ts:497-516`
- Atomic writes: `writeStateAtomic` `D/atomic-state.ts:413`, `writeTextAtomic` `:624`.

**3. Job installation**
- `installer.ts` is the only writer of job files. `defaultSeams` picks launchd or `systemctl --user` (`L/installer.ts:575-588`).
- Job kinds are a closed union: bot, drain, gateway, bridge, listen, daemon, tunnel, intake (`:389`, `:513`).
- The kind is derived from the id (`:193-222`, `:744`), and each has a `preflight` branch (`:865-899`). Install has further per-kind branches (`:1374-1511`).
- Labels: `L/label.ts:139-228`. Renderers: `L/plist-render.ts:435-673`. Linux units: `L/systemd-render.ts:207`.
- Timer schedules are documented for bot jobs. Drain watches the inbox and service jobs are kept alive (`S/ARCHITECTURE.md:594-603`).
- Preflight requires `tsx` installed in the runtime, an absolute interpreter and matching shell and job identity and state root (`L/installer.ts:755-831`).
- "Host" features are `host.json` active or standby (`L/state-root.ts:208-315`) and `bots host redeploy` (`L/host-deploy.ts`, per `L/README.md:147`). `daemon:signal` is a kept-alive service job (`S/ARCHITECTURE.md:601`).

### Pattern Analysis
**4. Placement and documentation rules**
- `runtime/lib/` is flat, one concern per file (`L/README.md:15`).
- The CLI is thin, and nothing in `lib` imports it (`S/ARCHITECTURE.md:165-175`).
- Only `installer.ts` calls `launchctl`, only `isolation.ts` creates worktrees and only `delivery.ts` sends desktop notices (`L/README.md:172`).
- The hub holds no per-mode logic (`S/SKILL.md:16,111`). A verb fitting none of the four modes is an escalation (`:123`).
- `SKILL.md` `version` matches the newest `changelog/` entry, and hub metadata carries the same value (`:18`). The newest seen is `v1.0.3.0.md`.
- The feature catalog is current-state, and each entry links a per-feature file listing sources and tests (`S/feature-catalog/feature-catalog.md:18,40-42`).
- Module tables live in `L/README.md:57-161` and `S/ARCHITECTURE.md:177-310`.
- Code-folder READMEs are authored through `sk-doc/sk-create-readme` with `readme-code-template.md` (its `SKILL.md:49`).
- Project rules require `sk-code` routing before code and `sk-doc` before `.md`, and no spec or packet ids in comments (`AGENTS.md` §1-2).
- CI path filters name `S/**` and `bots.cjs` (`.github/workflows/bots-runtime.yml:11,33`). It runs typecheck, tests and the hook test (`:121-127`).

### Nested Dispatch Status
No delegation or mutation was requested.

### Gaps & Unknowns
- I found no written rule requiring a changelog, feature-catalog entry or README for each new module. A search of `.skilled/repo-rules/` for those terms returned nothing, and `sk-code` standards were only keyword searched.
- `S/ARCHITECTURE.md` was read at lines 1-646 and 760-965.
- A broad glob over `sk-doc` timed out, so changelog and catalog authoring rules were not read.
- I found no LaunchAgents or systemd writer in `.skilled/{bin,scripts,hooks}` scripts. Other locations were not searched.
- The 103-module count is the docs' figure and was not counted.
- Nothing was run.

### Recommendation
- **Verdict:** proceed
- **Rationale:** the four questions have cited findings. No design conclusion is drawn, as requested.
- **Suggested next:** before planning documentation tasks, read the `sk-create-changelog` and `sk-create-feature-catalog` contracts.
