# Plan explorer: tests

A native explorer agent's report from 2026-12-22, copied as returned and not yet verified line by line.

## Context Package: bots test patterns and infrastructure

Paths starting `B/` are under `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/`. `R/` is `B/runtime/`. `G/` is `/Users/michelkerkmeester/MEGA/Development/Skilled/`.

### Memory Context
- `G/specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/research.md:25-26,33`: the feeder decides when work starts, the publisher decides what leaves the machine, and each "can be tested without a model". I read only matching lines, not all of sections 7 and 10.

### Codebase Findings

**1. Running tests**
- `R/package.json:11-13`: `typecheck` (system-spec-kit `tsc --noEmit -p tsconfig.json`), `test` (`vitest run --no-coverage`), `test:stress` (`SKILLED_BOTS_STRESS=1`). Run them from `R/`. Node engines are at `:8`.
- One file, from `R/`: `npx vitest run tests/systemd-backend.vitest.ts` (`G/.github/workflows/bots-runtime.yml:167`).
- Config: `R/vitest.config.ts:62-97` defines `light` (8 workers), `process` (6 workers, 120 s per test) and `timing` (1 worker). `LIGHT_FILES` at `:18-41` is an explicit list. `R/tsconfig.json:17-20` covers `lib/` and `tests/`.
- Count: 148 `*.vitest.ts` files import from vitest.
- Duration: "about 65 seconds" locally (`bots-runtime.yml:83`, a comment I did not measure).
- Lint: no lint script, and no ESLint or Biome match in the skill's JSON, JS or TOML files. Rust has `cargo fmt --check`, `clippy -D warnings` and `cargo test` (`bots-runtime.yml:237-243`).
- Shell harness: `bash R/tests/post-commit-leg.test.sh` (`:127`).
- CI: `bots-runtime.yml` runs on PRs and pushes to `main` and `skilled/**`. Paths (`:10-66`) include the bots skill, deep-loop runtime libs, spec-kit shared, git hooks, `.skilled/bin/bots.cjs` and `.opencode` mirrors. Push also lists three design folders. Jobs: macOS (`:76`), Linux systemd (`:129`), TUI crate (`:207`).

**2. Fakes**
- GitHub: `R/tests/support/fake-github.ts`, a loopback server. Exports `startFakeGithub` (`:142`), `generateTestKeyPair` (`:87`), `JWT_MAX_SECONDS` (`:80`).
- ClickUp: `fakeFetch` at `R/tests/event-poll-clickup.vitest.ts:115`, local to that file. `listPage` is at `:138`.
- Git remote: `bareRemote` (`R/tests/pull-request.vitest.ts:84`), `remoteHeads` (`:91`), `botBranch` (`:104`), passed in as `pushUrl` (`:127`).
- Stub executors: `R/tests/fixtures/stub-executor/` holds `codex`, `claude`, `opencode`, `vibe` and `security`. `opencode-stub.cjs:3-9` follows `STUB:` prompt directives and writes receipts.
- Other stand-ins in `R/tests/fixtures/`: `launchctl-intercept.cjs`, `osascript-stub.sh`, `network-off/deny-net.cjs`, `naming-stub/`.
- Temp repos: `R/tests/support.ts` exports `tempDir` (`:20`), `cleanupTemp` (`:27`), `isolatedEnv` (`:39`), `tempRepo` (`:73`), `writeConfig` (`:81`), `tempSkilledTree` (`:90`).
- Bot worlds and state roots: `R/tests/runner-support.ts` exports `botWorld` (`:81`), `commitAll` (`:118`), `writeBot` (`:128`), `approveBots` (`:138`), `stubReceipt` (`:148`), `stubRunCount` (`:154`).
- Channels: `R/tests/channel-support.ts` exports `temporaryStateRoot` (`:97`), `fakeTransport` (`:210`), `fakePlatform` (`:513`).
- Also: `queue-support.ts:27-93`, `status-support.ts:47-234` (including `fakeInstall` at `:109`), `stress-support.ts:14-23`.
- Clocks: injected `now`, local `fakeClock` (`bridge.vitest.ts:59`, `channel-email.vitest.ts:177`) and `vi.useFakeTimers` (`cli-channel.vitest.ts:458`). I saw no shared clock helper.

**3. Live and scenario records**
- `B/manual-testing-playbook/manual-testing-playbook.md:9`: commands run for real with a stub model, and verdicts are `PASS`, `FAIL` or `SKIP`.
- Same file, `:83` and `:862-875`: live-model scenarios, including BOT-087 and BOT-088.
- `B/benchmark/README.md:38-45`: recorder command. `:56-59`: `fake-executor` and `live-provider` runs are recorded separately. `:26`: one recorded run, 56 PASS and 2 FAIL.
- Packet evidence lives in `acceptance-criteria.md`, for example `G/specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/010-email-channel/acceptance-criteria.md:85`. A live report is at `G/specs/system-skilled-bots/005-bots-refinement-research/011-open-work-loop/scratch/live-check-report.md:1-15`.
- Per-bot `acceptance.json` is covered by `R/tests/acceptance.vitest.ts:16-41` and `R/tests/README.md:76`.

**4. Recipes and checker**
- `R/tests/bot-check.vitest.ts:165-219`: one defect fixture per hard invariant, from `B/scripts/fixtures/`.
- `R/tests/recipe-gate.vitest.ts:28,77-101`: eight recipes. It fills them with samples and runs the checker.
- `R/tests/recipe-smoke.vitest.ts:5-16`: runs each filled recipe once through the stub executor with network denied.
- `B/scripts/recipe-instantiate.cjs:13-24`: `--check` usage and exit codes.

### Pattern Analysis
- Suites are named `*.vitest.ts`, and shared helpers `*-support.ts` or `support/`.
- Tests work in temp folders outside the checkout (`support.ts:5-8`).

### Nested Dispatch Status
No delegation or mutation requested. None performed.

### Gaps & Unknowns
- No tests, type check or CI run was executed.
- `R/tests/README.md:32-33` calls both shell harnesses "run by hand", but `bots-runtime.yml:127` runs the post-commit one. I saw no CI step for `post-rewrite-leg.test.sh`.

### Recommendation
- **Verdict**: proceed
- **Rationale**: all four questions have cited findings. No conclusions drawn, as requested.
- **Suggested next**: read research.md sections 7 and 10 in full during planning.
