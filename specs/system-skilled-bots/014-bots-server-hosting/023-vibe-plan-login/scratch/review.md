# Reviews of phase 023

Round 1 on 2026-12-29, through OpenCode Go. The code by `muse-ember-1.1#max`, the guides and tests by `deepseek-v4.1-flash#high`. Both on the uncommitted change.

Answer of the lead to round 1: both P1 of the code and all four P1 of the guides are repaired. Open on purpose as P2: a planted link in a run folder, a custom builder in the browser hand-over, and hook paths of the host in a remote sandbox, which is older than this change. Refused: a test may read its own stand-in token file.

---

# Code review — Vibe plan sign-in on Linux (`git diff`)

## P1 — Single-iteration Vibe run still bills an inherited `MISTRAL_API_KEY`

- Severity: P1 (Rule 3)
- File: `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:910`, `:917-939`, `:607-612`; `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:779-784`, `:189`
- Input: Linux host with a file sign-in (`~/.vibe/oidc_tokens.json`, mechanism `oidc`), `MISTRAL_API_KEY` exported in the shell, single-executor deep-loop iteration (no `--env-grant`).
- What goes wrong: The builder takes the file-sign-in path and clears the mechanism (`VIBE_AUTH_MECHANISM=''`), but `runMistralVibe` only deletes `MISTRAL_API_KEY` from its own `dispatchEnv` object (line 910), which never contained it. The audited runner then builds the spawn env as `{...buildExecutorDispatchEnv(...process.env), ...dispatchEnv}`; the filter admits `MISTRAL_API_KEY` for this kind (audit line 189) and the missing key in `dispatchEnv` does not remove it. An exported provider key wins over the sign-in in headless mode (`vibe-account-home.cjs:23-24`), so the run bills the unchosen key instead of the plan. The fan-out runner does this correctly by deleting after the merge (`fanout-run.cjs:6704-6710`).
- Proof: `.git/tmp/review-proofs/proof-dispatch-iteration-key-leak.cjs` → `{"mistralAdmitted":true,"mistralDenied":false,"mergeOrder":true,"deletesOnDispatchEnvOnly":true,"fanoutDeletesAfterMerge":true,"spawnEnvMistral":"planted-key","spawnEnvMechanism":"","probeSpawnEnvMistral":"planted-key"}`. Simulation of the merge (the TS audit module cannot be imported in this checkout: no tsx installed); the allowlist/merge facts are asserted from source text.
- Smallest repair: In `runMistralVibe`, set `dispatchEnv[VIBE_SHELL_KEY] = ''` (or strip the key from the `guardContext.env` handed to `runWithStdoutLog`), unless `context.envGrant` explicitly names `MISTRAL_API_KEY`.

## P1 — Fan-out lineage settings in `.vibe/` are not gitignored and land in the committed artifact folder

- Severity: P1 (Rule 5)
- File: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5595`; `.gitignore:417-418`
- Input: Normal Linux fan-out run with a file sign-in. The builder puts settings in `<lineageDir>/.vibe/config.toml` and `.vibe/hooks.toml` (rendered with absolute checkout paths) instead of `vibe-home/`.
- What goes wrong: `.gitignore` covers `specs/**/lineages/*/vibe-home/` and `vibe-output/` but has no entry for `specs/**/lineages/*/.vibe/`, and the fan-out runner never removes the folder (unlike `dispatch-iteration.cjs`, which removes `.vibe` in its finally). Committing the packet with `git add -A` stages the machine-specific rendered hooks and config copy. (`review-archive-retention.cjs:39-43` also lacks `.vibe` in `BULK_PATHS`.)
- Proof: `.git/tmp/review-proofs/proof-gitignore-vibe-settings.cjs` → `vibe-home/config.toml` matched by `.gitignore:417` (status 0); `.vibe/config.toml` and `.vibe/hooks.toml` status 1, no output (not ignored).
- Smallest repair: Add `specs/**/lineages/*/.vibe/` to `.gitignore` beside line 417 (and optionally `'.vibe'` to `BULK_PATHS` in `review-archive-retention.cjs`).

## P2 — Browser hand-over picks the config folder by existence, and can write the shared operator home

- Severity: P2 (Rule 5; crafted/custom-builder case)
- File: `.skilled/skills/system-skilled-bots/backend/lib/browser-run.ts:610-619`
- Input: A built Vibe command whose `VIBE_HOME` is the operator home (file sign-in) but `options.lineageDir` holds no `.vibe/config.toml` — e.g. a custom `buildCommand` that returns the shared home without writing lineage settings, or the lineage config removed between build and hand-over.
- What goes wrong: `sharesHome` is decided by `existsSync(<lineage>/.vibe/config.toml)`, not by whether `VIBE_HOME` is the shared home. When absent, `folder` falls back to `home` and the code strips servers from and appends the browser entry to the operator's own `config.toml` (lines 620-629). The converse (stray lineage `.vibe/config.toml` on a macOS/provider run) misdirects the entry the same way.
- Proof: `.git/tmp/review-proofs/proof-browser-handover-folder-choice.cjs` → `{"caseA_wroteToOperatorHome":true,"caseA_operatorConfigNowHasEntry":true,"caseB_folderIsLineageSettings":true}`. Simulation of lines 610-618 (TS import unavailable: no tsx in this checkout). The production builder always writes the lineage config first, so this needs a custom builder or a removed config.
- Smallest repair: Derive sharing from `home` itself (shared when `home` is not `<lineageDir>/vibe-home`) and refuse when the home is outside the lineage but no lineage settings folder exists, instead of writing `home`.

## P2 — Builder follows a symlinked lineage settings folder/config into the operator home

- Severity: P2 (Rule 5; crafted pre-seeded/reused lineage)
- File: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5597-5598` (copy before render at `:5621`); `.vibe/plugins/repo-guards/render-home-hooks.cjs:93-94`
- Input: A reused lineage folder (retry/resume) whose `.vibe/config.toml` is a symlink to `~/.vibe/config.toml`, planted by a prior attempt's child.
- What goes wrong: `fs.copyFileSync(repoConfig, <settingsDir>/config.toml)` follows the symlink and overwrites the operator's config. The renderer's operator-home assert (`assertNotOperatorHome`) runs only afterwards at line 5621, and it checks the directory, not a linked config file inside a real directory.
- Proof: `.git/tmp/review-proofs/proof-settings-symlink-copy.cjs` → `{"copyLinePresent":true,"operatorConfigOverwritten":true,"after":"REPO-CONFIG"}`. Simulation of the builder's exact fs calls (builder not invoked: it spawns `vibe --version`).
- Smallest repair: Before the copy, `lstat` the settings dir and dest config and refuse symlinks (mirroring the token-file check in `vibeFileSignInHome`), or run the operator-home assert on the settings dir before `copyFileSync`.

## P2 — Sandboxed Vibe runs upload hooks anchored to the host checkout path

- Severity: P2 (Rule 4; read only on Vibe's fail-open/fail-closed behaviour, pre-existing in the sandbox upload path)
- File: `.skilled/skills/system-skilled-bots/backend/lib/sandbox.ts:307-315`; `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5621`
- Input: A sandboxed `cli-mistral-vibe` run. Hooks are rendered on the host with the host checkout root substituted for `$(git rev-parse --show-toplevel)`, then uploaded to the sandbox lineage tree next to the clone at `/tmp/skilled-bot/work/repo` (`sandbox.ts:59`).
- What goes wrong: `uploadLineageTree` rewrites only `vibe-home/trusted_folders.toml` (lines 310-312); `hooks.toml` keeps absolute host paths that do not exist in the sandbox, so the guard scripts cannot run there. Whether Vibe then fails open or closed could not be run (starting Vibe is banned).
- Proof: `.git/tmp/review-proofs/proof-sandbox-hooks-paths.cjs` (real `renderHomeHooks`) → `{"renderedHooksContainHostRoot":true,"renderedHooks":"command = \"node /private/.../host-checkout/guard.mjs\"","uploadRewritesTrustedFoldersOnly":true,"sandboxRepoDir":"/tmp/skilled-bot/work/repo"}`.
- Smallest repair: In `uploadLineageTree`, also rewrite the host repo root to `SANDBOX_REPO_DIR` in `vibe-home/hooks.toml`, as is already done for `trusted_folders.toml`.

## P2 — Sandbox-conformance probe merges the parent env and keeps `MISTRAL_API_KEY`

- Severity: P2 (Rule 3; maintainer probe tool)
- File: `.skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs:418-429`, `:451-454`
- Input: Maintainer runs the conformance probe for `cli-mistral-vibe` with `MISTRAL_API_KEY` exported, on a Linux file-sign-in host.
- What goes wrong: The probe spawns with `{...env, ...built.env}`; `built.env` clears the mechanism but nothing removes the shell key, which wins over the sign-in in headless mode, so the probe bills the key and measures the wrong login.
- Proof: Same script as the first finding: `"probeSpawnEnvMistral":"planted-key"` in `.git/tmp/review-proofs/proof-dispatch-iteration-key-leak.cjs` output.
- Smallest repair: Delete `MISTRAL_API_KEY` from the merged env for the vibe probe (mirror `fanout-run.cjs:6709`).

## Tried and held

- File-sign-in detection (`vibe-account-home.cjs:102-113`), real module run: oidc token file detected with mode `000` (lstat only, content never read — Rule 1); `darwin` → null; mechanism `api_key` → null; symlinked token → null; missing mechanism → null; empty token → null. `.git/tmp/review-proofs/proof-held-signin-detection.cjs` → all six checks `true`. `nativeVibeEnv` strips the shell key and token-store switches (same output).
- macOS and chosen-metered-key builder output unchanged (read only; builder not invoked): `hasProviderKey` or a present keychain sign-in forces `signInHome === null` (`fanout-run.cjs:5570-5576`), giving the same `vibe-home`, `trusted_folders.toml`, and env `{VIBE_HOME}` (+ read-only marker) as before (`:5595-5611`, `:5647-5652`) — Rule 2.
- Fan-out runner spawn env (read only + proof script `fanoutDeletesAfterMerge:true`): deletes `MISTRAL_API_KEY` after the filter/grant merge (`fanout-run.cjs:6704-6710`); builder mechanism `''` overrides the filtered inherited value; token-store switches are denied by the audit deny table (`executor-audit.ts:199-204`).
- Bots dispatch on Linux (read only): non-metered `MISTRAL_API_KEY` is refused before the builder (`dispatch.ts:1629-1637` via `meteredKeysReaching:2126-2134`); on macOS the key is deleted from `guardEnv`, which is the audit filter source (`dispatch.ts:1704-1706`, `:1966`); the builder's mechanism `''` reaches the child through the new `DISPATCH_ENV_KEYS` entry (`executor-audit.ts:1650-1657`) — Rule 3.
- Bots browser hand-over on the real builder path (simulation + read only): lineage `.vibe/config.toml` present → entry written there, operator config untouched (`browser-run.ts:615-629`; proof case B `true`).
- Remote sandbox never uses the host sign-in file (read only): `hostSignIn: false` (`sandbox.ts:268-269`) forces `signInHome === null`; on Linux the keychain assert then refuses before any sandbox is created; the uploaded tree is `vibe-home` only and contains no token file (`sandbox.ts:307-315`) — Rule 6.
- Single-iteration cleanup (read only): `.vibe` added to `VIBE_RUN_ENTRIES` and removed on build error and in `finally` (`dispatch-iteration.cjs:827`, `:897-900`, `:940-942`) — Rule 5 for that path.
- Cost labelling (read only): `billingBasis` on Linux reads metered iff a non-blank `MISTRAL_API_KEY` is present (`run-cost.ts:491-493`), matching the builder's provider-key choice for dispatched bot runs.
- Login probe (read only): goes through the same `dispatchHeadless` guards with the bot's metered choice (`dispatch.ts:2256-2292`; `first-run-setup.ts:661-682`).
- Other Vibe paths fail closed, no rule breach (read only): `quota-failover-run.cjs` still asserts the keychain/refuses the operator home; `adjudicate-claims.cjs` builds without a lineage dir and is refused by the builder before any spawn.

OPEN: 0 P0, 2 P1, 4 P2

---

# Review of changed Markdown, bot-template.txt and tests (phase 023)

Proof scripts live in `.git/tmp` under the repository root:
- `.git/tmp/p1-vibe-file-path.cjs` (Linux file sign-in command, shared home, settings, hooks, keyed path, sandbox-shaped call)
- `.git/tmp/p2-sandbox-test-gap.cjs` (sandbox test's token placement vs builder HOME)
- `.git/tmp/p3-sandbox-doc-check.cjs` (sandbox env allowlist and USER-GUIDE quote)
- `.git/tmp/p4-darwin-same.cjs` (macOS command shape)
- `.git/tmp/p5-hooks-refusal.cjs` (missing repository hooks refusal)
- `.git/tmp/ts-js-loader.mjs` and `.git/tmp/node_modules/tsx/*` are support stubs for loading the CJS runner without installed node_modules.

## 1. P1 — `cli-mistral-vibe/SKILL.md:212`: changed Deep-Loop sentence says the lineage owns `VIBE_HOME` or its `.vibe` folder, but Linux file sign-in shares `~/.vibe`

- **File:line:** `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:212`
- **Input:** a Linux host with a plan sign-in at `$HOME/.vibe/oidc_tokens.json`, `auth_mechanism.json` naming `oidc`, no `MISTRAL_API_KEY`; build a `cli-mistral-vibe` lineage.
- **What goes wrong:** line 212 says: “The runner gives each lineage its own `VIBE_HOME` with the repository config and rendered hooks, or on a Linux file sign-in its own `.vibe/` folder with both.” The code sets `VIBE_HOME` to the operator's shared `~/.vibe` (not the lineage's folder) and puts config/hooks in `<lineage>/.vibe`; it also says the runner “removes its home after the run”, but the home is the shared operator home and is not removed. This contradicts line 116 of the same file and the actual isolation.
- **Smallest repair:** replace the clause with: “The runner gives each lineage its own disposable `VIBE_HOME` on macOS/keychain or keyed runs; on a Linux file sign-in it sets `VIBE_HOME` to the operator's `~/.vibe` and puts the config and rendered hooks in the lineage's `.vibe/` folder.” Also change “into each lineage's home” to “into the run's settings folder”.
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs` (with `NODE_PATH=$PWD/.git/tmp/node_modules`) prints:
  - `linux env= {"VIBE_HOME":".../home/.vibe","VIBE_AUTH_MECHANISM":""}`
  - `VIBE_HOME is shared operator home= true`
  - `VIBE_HOME is lineage local= false`
  - `settings in lineage/.vibe= config.toml,hooks.toml`
  - `--trust in args= true`

## 2. P1 — `INSTALL-GUIDE.md:457` (also `changelog/v1.14.0.0.md:23`, `bot-template.txt:88`): remote sandbox “still needs that key” is false and contradicts another guide

- **File:line:** `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:457`; same claim `.skilled/skills/system-skilled-bots/changelog/v1.14.0.0.md:23`; related omission `.skilled/skills/system-skilled-bots/assets/bot-template.txt:88` and `providers-and-models.md:189`.
- **Input:** a Linux host with a Vibe bot routed through a remote sandbox provider, `metered: true`, and `MISTRAL_API_KEY` set in the environment.
- **What goes wrong:** the guide says a remote sandbox “cannot reach the folder and still needs that key.” The sandbox path never passes `allowProviderKey` to the Vibe builder and never copies `MISTRAL_API_KEY` into the sandbox env (`SANDBOX_ENV_PASSTHROUGH` has no key; `buildSandboxEnv` only takes the commit trailer from `extraEnv`). Even a Vibe builder call shaped like the sandbox call, with a key in env, is refused `executor-unavailable` with “no Vibe keychain sign-in … sign in with vibe --setup”. `USER-GUIDE.md:3128` also says “model API keys … stay out” of a sandbox. The template's Linux sentence likewise fails for sandboxed Linux runs.
- **Smallest repair:** change the guide/changelog to say a remote-sandbox Vibe run has no host sign-in and no model key in the sandbox, so it is refused (or needs a supported run-scoped credential); qualify bot-template line 88 with “on its host, outside a remote sandbox.”
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs` last line:
  - `sandbox with key refused: ExecutorUnavailableError no Vibe keychain sign-in (ai.mistral.vibe.oidc), sign in with vibe --setup`
  - `node .git/tmp/p3-sandbox-doc-check.cjs`:
    - `sandbox.ts mentions allowProviderKey= false`
    - `sandbox passthrough line= const SANDBOX_ENV_PASSTHROUGH = ['PATH', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'TERM', 'USER', 'LOGNAME'] as const;`
    - `buildSandboxEnv copies MISTRAL_API_KEY= false`
    - `USER-GUIDE:3128 = Inside a sandbox only the repository's base commit, the prompt and run-scoped tokens enter; ... model API keys ... stay out.`

## 3. P1 — `cli-mistral-vibe/SKILL.md:112-118`: unchanged keychain-only sentences were made false/contradictory by the new Linux paragraph

- **File:line:** `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:112-118` (especially lines 114 and 118; also line 112 and later line 131/192 if read as covering lineages).
- **Input:** reading the Provider Preflight section on Linux with a file sign-in.
- **What goes wrong:** line 114 says “Every dispatch still runs in its own fresh disposable `VIBE_HOME` … and reads the shared keychain sign-in.” Line 118 says “The check reads the keychain entry's presence with `security find-generic-password` …”. The new line 116 says bot runs and fan-out lineages use `~/.vibe` itself as `VIBE_HOME`, and the code succeeds with `security` exiting 44 (no keychain). The same section therefore contradicts itself: the check on the Linux path is `lstat` of `oidc_tokens.json` plus `auth_mechanism.json`, not the keychain probe.
- **Smallest repair:** scope lines 112/114/118 to macOS/keychain runs and add that on a Linux file sign-in the sign-in check inspects `~/.vibe/oidc_tokens.json` (metadata only) and `auth_mechanism.json`, and runs share that home.
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs`: the stub `security` exits 44, yet the Linux build succeeds and prints `linux env= {"VIBE_HOME":".../home/.vibe","VIBE_AUTH_MECHANISM":""}`, `VIBE_HOME is shared operator home= true`, `VIBE_HOME is lineage local= false`. Source at `fanout-run.cjs:5573` tries `vibeKeychainSignInPresent`, then `vibeFileSignInHome`, before the keychain assertion at 5576.

## 4. P1 — `cli-mistral-vibe/references/providers-and-models.md:53,155,161-177`: keychain-only sentences were left unchanged while section 8 now has a Linux file sign-in subsection

- **File:line:** `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/providers-and-models.md:53`, `:155`, `:161`, `:165`, and `:167-177`.
- **Input:** same Linux host with `~/.vibe` file sign-in and no keychain.
- **What goes wrong:** line 161 opens §8 with “Vibe runs on the operator's one sign-in, stored by Vibe's default macOS Keychain store…”, line 169 says “Every Vibe dispatch still runs in its own fresh disposable `VIBE_HOME`…”, line 171 says `VIBE_TOKEN_STORE` staying unset makes “Vibe select its keychain store”, and line 177 says “The fan-out runner, `dispatch-iteration.cjs` … all read this shared sign-in. A missing keychain entry stops the run…”. On the new path the fan-out runner and bots do not use the keychain, do not use a fresh per-run home, and do not stop when the keychain entry is missing (line 116 and the new “On Linux” section right below contradict these). Lines 53/155 also state the sign-in/`vibe --setup` grant lives in the macOS Keychain unconditionally.
- **Smallest repair:** mark the opening/Signing In/How a Dispatch Uses It paragraphs as macOS/keychain, or rewrite them to defer to the “On Linux” subsection; state that on Linux `vibe --setup` stores the grant in `~/.vibe/oidc_tokens.json` and runs share `~/.vibe`.
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs` shows the Linux build with `security` exit 44 succeeds with `VIBE_HOME` equal to the operator home and `settings in lineage/.vibe= config.toml,hooks.toml`.

## 5. P2 — `system-deep-loop/runtime/feature-catalog/executor/fallback-router.md:31`: missed “every lineage keeps its own fresh VIBE_HOME … reads the shared macOS Keychain sign-in”

- **File:line:** `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md:31`
- **Input:** reading the executor feature catalog on Linux.
- **What goes wrong:** the paragraph says “every `cli-mistral-vibe` lineage and single Vibe dispatch keeps its own fresh `VIBE_HOME` with the repository config and rendered hooks, runs with … no `MISTRAL_API_KEY`, and reads the shared macOS Keychain sign-in … A missing keychain entry fails closed”. The Linux path shares the operator home as `VIBE_HOME`, puts config/hooks in `<lineage>/.vibe`, and does not fail on a missing keychain entry. This directly contradicts the changed line 52 of the same file (“finds the sign-in file off macOS”) and the actual behaviour.
- **Smallest repair:** qualify line 31 with “on macOS/keychain hosts” and add the Linux file-sign-in exception (“on Linux with a plan file sign-in the run shares the operator home and settings live in the lineage `.vibe/`”); keep the `quota-failover-run.cjs` keychain-only statements on lines 35/51.
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs`: `security` exits 44 yet build succeeds; `VIBE_HOME is shared operator home= true`, `VIBE_HOME is lineage local= false`, `settings in lineage/.vibe= config.toml,hooks.toml`.

## 6. P2 — `system-spec-kit/runtime/ENV-REFERENCE.md:447`: missed keychain-only and “fan-out lineage sets its own VIBE_HOME” claims

- **File:line:** `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:447`
- **Input:** reading the environment reference for `MISTRAL_API_KEY` / `VIBE_HOME`.
- **What goes wrong:** it says a `cli-mistral-vibe` run uses the shared macOS Keychain sign-in, concurrent runs share it in separate fresh `VIBE_HOME` folders, a missing keychain entry fails closed, and “`VIBE_HOME` … a fan-out lineage sets its own.” On Linux the fan-out lineage sets `VIBE_HOME` to the operator's `~/.vibe`, shares that folder, and does not fail when the keychain entry is missing. The statement was true before this change and is now false for lineages/bots.
- **Smallest repair:** add the Linux file-sign-in exception: when `~/.vibe/oidc_tokens.json` plus `auth_mechanism.json` (`oidc`) exist, the runner sets `VIBE_HOME` to `~/.vibe`, reads no token contents, and shares that home; only keychain hosts keep separate homes.
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs` prints `VIBE_HOME is shared operator home= true` and `VIBE_HOME is lineage local= false`; `vibeFileSignInHome(linux)= operator ~/.vibe`, `vibeFileSignInHome(darwin)= null`.

## 7. P2 — `cli-mistral-vibe/references/cli-reference.md:167,281,289`: missed lineage and deep-loop runner keychain-only claims

- **File:line:** `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/cli-reference.md:167`, `:281`, `:289`
- **Input:** reading the CLI reference sections on hand dispatch and lineage dispatch on Linux.
- **What goes wrong:** line 167 says “The deep-loop runners read the shared keychain sign-in, fail closed … when the entry is missing”; line 281 says a fan-out lineage gets “a disposable `VIBE_HOME` per lineage … rendered repository hooks in that home”; line 289 says the context budget is carried “through the lineage's own `VIBE_HOME` config file”. On Linux file sign-in the deep-loop runners use the shared `~/.vibe` home, put config/hooks in `<lineage>/.vibe`, and do not require the keychain entry; the lineage's config file is `<lineage>/.vibe/config.toml`, not its own `VIBE_HOME`.
- **Smallest repair:** qualify those three sentences to macOS/keychain hosts and add the Linux file-sign-in layout (shared `VIBE_HOME`, settings in `<lineage>/.vibe`).
- **Proof:** `node .git/tmp/p1-vibe-file-path.cjs`: `VIBE_HOME is shared operator home= true`; `settings in lineage/.vibe= config.toml,hooks.toml`; build succeeds with `security` exit 44.

## 8. P2 — `backend/tests/executor-login.vitest.ts:354`: new test reads the token file content, against rule 1

- **File:line:** `.skilled/skills/system-skilled-bots/backend/tests/executor-login.vitest.ts:354`
- **Input:** running the new “runs on the plan sign-in in the home of a Linux host” case.
- **What goes wrong:** the test calls `readFileSync(join(home, 'oidc_tokens.json'), 'utf8')` and compares it with `MARKER`. The rule says no code of ours reads the token file (and the production paths otherwise use only `lstatSync` metadata). This is test code, but it is still repository code opening the token file; under a real fixture it would read the secret into the test process.
- **Smallest repair:** replace the content comparison with `statSync` facts (size, mtimeMs before/after) or just assert the file still exists and has the same size; keep the receipt/log marker checks (they read logs, not the token file).
- **Proof:** `read only` for the test execution (vitest not run by rule); source line shown by `nl -ba .skilled/skills/system-skilled-bots/backend/tests/executor-login.vitest.ts | sed -n '350,356p'` contains the `readFileSync(... 'oidc_tokens.json')` call. Production no-read is proven by `node .git/tmp/p1-vibe-file-path.cjs` with the token chmod `000`: `vibeFileSignInHome(linux)= operator ~/.vibe` succeeds without opening it.

## 9. P2 — `backend/tests/sandbox.vitest.ts:353-371`: new sandbox test would pass without the `hostSignIn: false` code change

- **File:line:** `.skilled/skills/system-skilled-bots/backend/tests/sandbox.vitest.ts:353-371`
- **Input:** the new test sets up a token in `world.env.HOME/.vibe`, then calls `directDispatch` with a Vibe executor and expects `executor-unavailable`.
- **What goes wrong:** the builder receives `env` from `buildSandboxEnv`, whose `HOME` is always `/tmp/skilled-bot/home`, not `world.env.HOME`. The token is therefore at a path the builder never reads. My proof calls the builder with the sandbox-shaped `HOME=/tmp/skilled-bot/home`: it refuses with the same `executor-unavailable` both with `hostSignIn:false` (new code) and with the option omitted (old sandbox.ts). The case also passes without the Linux file-sign-in change at all because the stub `security` exits 44. It does not exercise rule 6's `hostSignIn:false` guard.
- **Smallest repair:** make the refusal case fail without `hostSignIn:false`, for example create the signed-in home under the exact `HOME` the sandbox builder receives (and clean it up), or add a focused test asserting that `hostSignIn:false` overrides a valid file sign-in; keep the existing `fanout-run.vitest.ts` `build({ hostSignIn: false })` assertion as the unit-level check.
- **Proof:** `node .git/tmp/p2-sandbox-test-gap.cjs` prints:
  - `virtual sandbox HOME /tmp/skilled-bot/home/.vibe exists on host= false`
  - `without hostSignIn (old sandbox.ts) => refused: no Vibe keychain sign-in (ai.mistral.vibe.oidc), sign in with vibe --setup`
  - `with hostSignIn:false (new sandbox.ts) => refused: no Vibe keychain sign-in (ai.mistral.vibe.oidc), sign in with vibe --setup`

## New test verdicts (would each fail without the code change?)

| Test | Fail without code change? | Basis |
|---|---|---|
| `system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` modified Vibe shim/leftover list (lines 1053-1055, 1105-1107) | **Yes** | Without adding `.vibe` to `VIBE_RUN_ENTRIES`, the shim-created `<packet>/.vibe/config.toml` remains and `leftoverRunEntries(packet)` returns `['.vibe']`, failing `toEqual([])`; read only (vitest not run). |
| `system-deep-loop/runtime/tests/unit/vibe-account-home.vitest.ts` two new `vibeFileSignInHome` cases (lines 128-151) | **Yes** | The export/function does not exist before the change; calling it throws `TypeError` (undefined); assertions also fail for old keychain-only behavior. Read only. |
| `system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` new Linux file-sign-in case (lines 1968-2023) | **Yes** | Before the change, `build` on platform linux ignores `platform`, runs the security stub (exit 44), and `assertVibeKeychainSignIn` throws before any command is returned; the `VIBE_HOME`/`VIBE_AUTH_MECHANISM`/`.vibe` assertions cannot be reached. Read only. |
| `system-skilled-bots/backend/tests/browser-run.vitest.ts` new shared-home handover case (lines 405-418) | **Yes** | Without the `sharesHome` change, `applyBrowserHandover` writes to `home/config.toml` (operator home) and leaves `root/.vibe/config.toml` unchanged; both content assertions fail. Read only. |
| `system-skilled-bots/backend/tests/executor-login.vitest.ts` new Linux plan case (lines 330-358) | **Yes** | Without the builder change, the custom `buildLineageCommand` call with `platform:'linux'` and no key hits the missing keychain (security exit 44) and returns `executor-unavailable` before dispatch; `expect(outcome.dispatched).toBe(true)` fails. Read only. |
| `system-skilled-bots/backend/tests/run-cost.vitest.ts` changed assertions (lines 195-206) | **Yes** | Old `billingBasis` returns `metered` for `{}` on linux and old `readRunCost` labels `executor@metered`; new expectations are `subscription` and `executor@subscription`. Read only. |
| `system-skilled-bots/backend/tests/sandbox.vitest.ts` new “only a sign-in of this host” case (lines 353-371) | **No** | Proof `p2-sandbox-test-gap.cjs`: both old (no `hostSignIn` option) and new code refuse with the same `executor-unavailable` because `world.env.HOME/.vibe` is not the builder's `HOME=/tmp/skilled-bot/home`. |

## What I tried that held

- **Rule 1 (no production code reads/copies/links/logs token file): held.** `vibeFileSignInHome` in `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs:102-113` uses `lstatSync` on `oidc_tokens.json` and reads only `auth_mechanism.json`; proof `p1-vibe-file-path.cjs` succeeds with the token chmod `000` and prints the shared home entries without opening it. No production change copies or links the token file. The only violation is the test read in finding 8.
- **Rule 2 (macOS and chosen metered key build same command): held.** `node .git/tmp/p4-darwin-same.cjs` prints `darwin env= {"VIBE_HOME":".../lineage/vibe-home","SPECKIT_DIST_AUTO_REBUILD":"0"}`, `darwin settings= config.toml,hooks.toml,trusted_folders.toml`, `darwin lineage/.vibe exists= false`. The keyed path in `p1-vibe-file-path.cjs` prints `keyed env= {"VIBE_HOME":".../keyed/vibe-home"} own home= true`.
- **Rule 3 (no unchosen API key billed): held by inspection.** On Linux `meteredKeysReaching` still counts `MISTRAL_API_KEY` (dispatch.ts:2129-2134) and the guard refuses `vibe-metered-key` unless metered; on the file path `VIBE_AUTH_MECHANISM` is set to `''` in built env (`p1`: `linux env= {"VIBE_HOME":"...","VIBE_AUTH_MECHANISM":""}`), and `auth_mechanism.json` must be `oidc` before the sign-in home is selected. The bots dispatch merges `built.env` after the kind filter (dispatch.ts:1939-1965), not just on the `ls` path. TS modules were not executed because `node_modules`/zod are absent; this bullet is source/read-only plus the changed test assertions.
- **Rule 4 (repository hooks load on new path or run refused): held.** `node .git/tmp/p1-vibe-file-path.cjs` prints `settings in lineage/.vibe= config.toml,hooks.toml`, `hooks anchor repo= true`, `--trust in args= true`. `node .git/tmp/p5-hooks-refusal.cjs` prints `missing hooks => refused: cli-mistral-vibe repository hooks are missing: .vibe/hooks.toml`. `render-home-hooks.cjs` refuses writing into the operator home (`assertNotOperatorHome`).
- **Rule 5 (shared home never written by our code; artifact run folder cleans settings): held by inspection/proof.** `p1` uses `settingsDir = <lineage>/.vibe`, copies config/hooks there, and the shared home entries remain only `auth_mechanism.json,oidc_tokens.json`; the builder does not write `config.toml`/`hooks.toml`/`trusted_folders.toml` into the operator home. `dispatch-iteration.cjs` adds `.vibe` to `VIBE_RUN_ENTRIES` and calls `removeVibeRunEntries(artifactDir)` in `finally` (source read only; vitest not run). `browser-run.ts` selects `lineageDir/.vibe` when `config.toml` exists there, so the browser entry stays in the run folder.
- **Rule 6 (remote sandbox never relies on host sign-in file): held in shipping code.** `sandbox.ts:269` passes `hostSignIn: false`; `buildSandboxEnv` sets `HOME=/tmp/skilled-bot/home` and passes no `MISTRAL_API_KEY` (`p3` output); `p2` shows the builder refuses with the host token present under the host HOME. The related new sandbox test still does not prove the guard (finding 9).
- **Changed sentences verified true against code:**
  - `SKILL.md:41` (Linux `~/.vibe` sign-in): `vibeFileSignInHome` requires regular non-empty `oidc_tokens.json` and `auth_mechanism.json` with `oidc`; `p1` shows `vibeFileSignInHome(linux)= operator ~/.vibe`, `vibeFileSignInHome(darwin)= null`.
  - `SKILL.md:116` (Linux file home, `.vibe/` settings, `--trust`, keychain-only hand dispatch/quota-failover): `p1` output and `quota-failover-run.cjs:343` `assertVibeKeychainSignIn(childEnv)`.
  - `SKILL.md:120` (fail closed when sign-in absent): builder throws before home creation when no keychain/file; `p5` refusal uses the hooks check earlier; source lines 5573-5585.
  - `providers-and-models.md:181-189` (Linux file layout, `--trust`, `VIBE_AUTH_MECHANISM` clearing, refusal, fan-out/dispatch-iteration/bots path, quota-failover keychain only): `p1` plus `vibe-account-home.cjs`/`fanout-run.cjs`/`dispatch-iteration.cjs`/`quota-failover-run.cjs` inspection; line 189's “bots” excludes remote-sandbox refusal covered in finding 2.
  - `fallback-router.md:52,63` (file sign-in off macOS, test row): matches `vibeFileSignInHome`; `p1` output.
  - `scripts/lib/README.md:27` and `scripts/lib/README.md:26` updated rows: matches `vibeFileSignInHome` and `nativeVibeEnv` source.
  - `INSTALL-GUIDE.md:457` Linux plan part and `:465` login-file blind spot: environment-only checks in `dispatch.ts`/`installer.ts` (`METERED_KEYS`, `meteredKeysReaching`, installer lines 615/1478) read no `opencode/auth.json`/`pi-agent/auth.json`; `p1` confirms Linux plan path. `docker/README.md:90-91` matches `/home/bots/.vibe` home and metered-key split by inspection.
  - `USER-GUIDE.md:1024,3181`: matches `run-cost.ts:491-493` (`platform darwin ? unknown : MISTRAL_API_KEY nonblank ? metered : subscription`) and `vibe-metered-key` guard; tests in `run-cost.vitest.ts` cover it.
  - `bot-template.txt:88` for local Linux runs: `p1` shows Linux file home when no key; caveat is remote sandbox (finding 2).
  - `backend/lib/README.md:118` (browser-run Vibe config in per-run home or `.vibe` of run when sharing sign-in home): matches `browser-run.ts:609-620` `sharesHome`/`folder`.
  - `backend/tests/README.md:101` (“A Vibe fake on Linux runs on a sign-in file without a key”): matches new executor-login test and `p1`.
  - Changelogs `cli-mistral-vibe/v1.0.8.0.md`, `system-deep-loop/v2.3.20.0.md`, `system-skilled-bots/v1.14.0.0.md`: statements match the code except the sandbox claim in v1.14.0.0 line 23 (finding 2). `v2.3.20.0.md` “macOS unchanged” matches `p4`.

OPEN: 0 P0, 4 P1, 5 P2

---

# Round 2

On 2026-12-29 by `muse-ember-1.1#max`, on the repairs of round 1. The findings left open on purpose and the refused one are the four named at the top.

## Round 2: Old findings

- [C1] review-code P1, single-iteration Vibe bills an inherited `MISTRAL_API_KEY` — closed: `runMistralVibe` deletes the key from a `process.env` copy passed as `guardContext.env` (`.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:912-913`, `:939`) and from `dispatchEnv`, so the audit merge has no inherited key to admit; `.git/tmp/review2-proofs/proof-c1-dispatch-key.cjs` → `spawnEnvMistral: null`, `processEnvUntouched: true`.
- [C2] review-code P1, fan-out lineage `.vibe/` settings land in the committed artifact folder — closed: `.gitignore:419` gains `specs/**/lineages/*/.vibe/` and `BULK_PATHS` gains `.vibe` (`.skilled/skills/system-deep-loop/runtime/scripts/review-archive-retention.cjs:42`); `.git/tmp/review2-proofs/proof-c2-gitignore-retention.cjs` → `gitignoreMatchesAll: true`, older packet-root and lineage `.vibe` removed, newest archive kept whole.
- [C3] review-code P2, browser hand-over picks the config folder by existence — open (left open on purpose; excluded from the OPEN count): `browser-run.ts` is unchanged in `git diff`, so the `existsSync` folder choice remains; read only.
- [C4] review-code P2, builder follows a symlinked lineage settings folder/config — open (left open on purpose; excluded from the OPEN count): the copy at `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5598` still precedes the render assert at `:5621`, unchanged in `git diff`; read only.
- [C5] review-code P2, sandboxed runs upload hooks anchored to the host checkout path — open (left open on purpose; excluded from the OPEN count): `uploadLineageTree` still rewrites only `vibe-home/trusted_folders.toml` (`.skilled/skills/system-skilled-bots/backend/lib/sandbox.ts:310-312`), unchanged in `git diff`; read only.
- [C6] review-code P2, sandbox-conformance probe keeps `MISTRAL_API_KEY` — closed: the probe deletes the shell key from the merged child env for `cli-mistral-vibe` only (`.skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs:22`, `:452-454`) and its builder call never passes `allowProviderKey`, so no keyed probe path breaks; `.git/tmp/review2-proofs/proof-c6-conformance.cjs` → `vibeAfterRepair: null`, `otherKindUntouched: "planted-key"`, `builderNoAllowKey: true`.
- [D1] review-docs P1, `SKILL.md:212` lineage home sentence — closed: the paragraph now states that on a Linux file sign-in `VIBE_HOME` is the operator's `~/.vibe` with config and hooks in the lineage `.vibe/`, that single iteration "removes what the run wrote there", and that hooks render into each lineage's own settings (`.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:212`); `.git/tmp/review2-proofs/proof-docs-builder.cjs` → `linuxFileOidc.signInHomeIsOperator: true`.
- [D2] review-docs P1, remote sandbox "still needs that key" — closed: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:457` (in the Linux-host section 3.10), `.skilled/skills/system-skilled-bots/changelog/v1.14.0.0.md:23` ("refused from a Linux host"), `.skilled/skills/system-skilled-bots/assets/bot-template.txt:88-89` ("a run on the host"), and `providers-and-models.md:189` ("bots that run on the host"); `proof-docs-builder.cjs` → `linuxSandboxShape.refused: true`.
- [D3] review-docs P1, `SKILL.md:112-118` keychain-only preflight — closed: lines 112 and 114 are scoped "On macOS", and line 118 scopes the `security` check to macOS while stating the Linux check (token file exists unopened, `auth_mechanism.json` names `oidc`); `proof-docs-builder.cjs` → Linux file sign-in builds with `security` exit 44, `vibeFileSignInHome(darwin)` is null.
- [D4] review-docs P1, `providers-and-models.md` keychain-only §2/§8 sentences — closed: `:53`, `:155`, `:161`, `:165` and `:169` are scoped to the shared sign-in / macOS Keychain where they apply, and §8's Linux subsection (`:179-189`) states the file layout, `--trust` settings, mechanism clearing and refusal; same proof as D3.
- [D5] review-docs P2, `fallback-router.md:31` fresh-home/keychain sentence — closed: the sentence now opens "on macOS" and adds "On Linux a lineage with a sign-in file shares the operator's `~/.vibe` and keeps its config and hooks in `.vibe/`" (`.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md:31`), with the `quota-failover-run.cjs` keychain-only statements at `:35` and `:51` retained.
- [D6] review-docs P2, `ENV-REFERENCE.md:447` keychain-only and per-lineage `VIBE_HOME` claims — closed: the paragraph adds the Linux file/shared-home exception, scopes the `security` presence check to macOS, and states a fan-out lineage sets the operator's `~/.vibe` "when a sign-in file lies there" (`.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:447`).
- [D7] review-docs P2, `cli-reference.md:167,281,289` runner claims — closed: `:167` now reads "The deep-loop runners read the shared sign-in, on Linux from `~/.vibe`", `:281` adds the Linux operator-home/`.vibe` exception, and `:289` reads "in its `VIBE_HOME` or on a Linux file sign-in in its `.vibe/` folder, never the operator's".
- [D8] review-docs P2, `executor-login.vitest.ts:354` test reads the token file — closed (refused per brief; excluded from the OPEN count): the test still reads its own stand-in token file, disposition refused.
- [D9] review-docs P2, `sandbox.vitest.ts` case would pass without `hostSignIn: false` — closed: the case now spies on the shared engine shim exports (`.skilled/skills/system-skilled-bots/backend/tests/sandbox.vitest.ts:368`), `sandbox.ts` looks up `buildLineageCommand` on that object at call time (`sandbox.ts:237`, `:251`) with options as argument 4 carrying `hostSignIn: false` (`sandbox.ts:269`), and asserts exactly that call; `.git/tmp/review2-proofs/proof-d9-spy-identity.cjs` → `sameObject: true`, `spySawCall: true`, `spySawHostSignInFalse: true` (native require-cache layer; the vitest run itself is read only).

## Round 2: New findings

None.

OPEN: 0 P0, 0 P1, 0 P2
