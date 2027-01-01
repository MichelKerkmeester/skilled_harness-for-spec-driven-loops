---
name: cli-mistral-vibe
description: "Mistral Vibe (vibe) CLI executor for pinned one-task print-mode dispatch: DeepSeek V4.1 Flash and Mistral 5 Flash."
allowed-tools: [Bash, Read, Glob, Grep]
version: 1.0.10.0
---

# Mistral Vibe CLI Orchestrator - Cross-AI Task Delegation

> **Experimental mode.** Print mode is pinned on vibe 3.2 from 3.2.4, with captures in this repository.
> The roster row is hand-written, `allowed_models` closes the roster by model name, and ACP
> (`vibe-acp`) is deferred.

> **CRITICAL: SELF-INVOCATION PROHIBITED**
>
> This skill dispatches to the Mistral Vibe binary (`vibe`). If the agent reading this skill is itself running inside Vibe, the skill MUST refuse to load and build no `vibe` command. The detection signals are `VIBE_SESSION=1` in the environment, which Vibe 3.2.4 sets on every shell command it spawns (`vibe/core/utils/shell.py` in the installed package), and `vibe-rs` or `vibe-app-server` in the process ancestry.
>
> A running CLI skill never dispatches itself. The cli-X skills are for **cross-AI delegation only**, never self-invocation.

Orchestrate Mistral Vibe (`vibe`, uv tool package `mistral-vibe`) for one-task print-mode runs: a read-only review, a single scoped implementation or an independent second opinion, with the model fixed by a hand-written roster row.
The packet's one pin record is [cli-reference.md](./references/cli-reference.md) section 1, and every flag it names was captured from a 3.2.4 run or read from the code that writes the record.
Each live result applies only to the route and behavior the saved capture exercised. Keep every behavior outside the saved captures marked UNKNOWN with the reason.

**Core principle**: the model row owns reasoning effort, so the caller owns composition. Every dispatch names exactly one roster alias, runs print mode from a scratch cwd with a disposable `VIBE_HOME`, and counts as complete only when `export.json` records `exit_code` 0 and `outcome` `finished`.

---

## 1. WHEN TO USE

### Activation Triggers

- **Explicit Vibe dispatch**: the task names Mistral Vibe or `vibe -p`.
- **Cross-AI validation**: an independent review or second opinion from a Vibe run that is not the calling runtime.
- **One-task print-mode work**: a bounded task that answers once and exits, with `export.json` as the outcome record.
- **Roster checks**: proving an alias resolves to a `mistral`-provider row with `thinking = "max"` before any model call.

### When NOT to Use

- **You ARE Vibe already.** If `VIBE_SESSION=1` is set, or `vibe-rs` or `vibe-app-server` is in the process ancestry, this skill refuses to load. Self-invocation creates a circular dispatch loop and burns tokens for no value. Do the work in the current session instead.
- `vibe` is not on PATH, or `vibe --version` does not print `vibe 3.2.4` or a later 3.2 patch.
- No Vibe sign-in is present, in the shared macOS Keychain entry `ai.mistral.vibe.oidc` or on Linux in `~/.vibe`. Sign in once with `vibe --setup`.
- The task needs ACP (`vibe-acp`), an interactive session, a human answer mid-run or a persistent client.
- The task needs a model outside `deepseek-flash` and `mistral-5-flash`, or reasoning effort other than the row's `max`. `mistral-5-flash` may also run at `high`.
- The task needs the `.vibe/` runtime folder, a hook or the deep-loop executor kind, none of which this packet builds.
- The only cwd available is the repository root.

---

## 2. SMART ROUTING

The hub routes here through its `cli-mistral-vibe` entries in `mode-registry.json` and `hub-router.json`, on signals such as "mistral vibe", "ask vibe to", "use vibe to", "vibe -p", "delegate to vibe" and "vibe print mode". The bare word "vibe" does not route here, because it is ordinary design language. Naming this packet's path also reaches the contract.
`command -v vibe` and `vibe --version` decide whether a local dispatch can run, and both run before every dispatch.
Every run loads [cli-reference.md](./references/cli-reference.md) and [prompt-quality-card.md](./assets/prompt-quality-card.md) first, before any intent selection.
Read [`ROUTER.md`](./ROUTER.md) before selecting skill-local resources, and open only the matched files.

---

## 3. HOW IT WORKS

### Execution Ownership

This packet owns the dispatch contract: the hard rules, the roster, the argv shape and the prompt mechanics.
The deep-loop executor kind, the `.vibe/` runtime folder and the hook bundle belong to sibling packets and are not built here. Do not add a packet-local wrapper, spawn path or command builder.

**Print mode is the only dispatch surface.** `vibe -p TEXT`, a pipe into a bare `vibe -p`, and `vibe --prompt-file PATH` all run headless. ACP (`vibe-acp`) is a stdio JSON-RPC agent that writes no `export.json` and has no exit taxonomy, so it is deferred and is not a dispatch surface.

**Closed roster: non-roster aliases are FORBIDDEN.** Exactly two aliases exist, `deepseek-flash` and `mistral-5-flash`. Each is a `mistral`-provider row with `thinking = "max"`, and a dispatch may run `mistral-5-flash` at `high` with `--thinking high`. Mistral serves only the 1017 DeepSeek build, so DeepSeek has one row. [providers-and-models.md](./references/providers-and-models.md) section 3 is the one place the ids and rows are recorded. Vibe refuses an unknown id, but its built-in catalog rows (`mistral-large-4-0`, `mistral-5-0-flash`, `mistral-5-0-nano`, `zai-glm-5-3`, `zai-glm-5-3-flash` and the `deepseek-v4-1-flash-1017` row that shares a roster model name but runs at `high`) sit beside the roster, and `allowed_models` lists the model names only through the repository config in a trusted folder. The preflight is the only gate.

### The Dispatch Shape

```bash
cd "$RUN_DIR" && node "$REPO/.vibe/plugins/repo-guards/render-home-hooks.cjs" "$RUN_DIR/.vibe-home" && AI_SESSION_CHILD=1 VIBE_SPEC_FOLDER="$REPO/$SPEC_FOLDER" VIBE_HOME="$RUN_DIR/.vibe-home" vibe -p "$PROMPT" --model deepseek-flash --output-dir "$RUN_DIR/out" </dev/null
```

`$RUN_DIR` is a fresh temp directory outside the checkout. `deepseek-flash` is the default roster alias, `mistral-5-flash` is the other one, and no other value is allowed. The shape carries no `--trust`, because the run starts outside the checkout and there is no project config to trust. The repository hooks reach the run through the home instead: `node "$REPO/.vibe/plugins/repo-guards/render-home-hooks.cjs" "$VIBE_HOME"` writes `$VIBE_HOME/hooks.toml` with every guard and the session-start hook anchored to the checkout by absolute path, and Vibe loads the home file whatever the cwd. `AI_SESSION_CHILD=1` keeps the spec gate from denying the child's writes, and `VIBE_SPEC_FOLDER` names the packet whose goal slice the session-start hook injects; drop it when the task is bound to no packet. A run that writes files outside its cwd, such as a speckit implement task, adds `--add-dir "$TARGET_DIR"` before `--output-dir`, with `$TARGET_DIR` a scratch directory outside any checkout. The default `accept-edits` policy then runs `write_file` and `edit` with no approval flag, and `--auto-approve` is added only when the task needs the shell. The write-run shape is in [cli-reference.md](./references/cli-reference.md) section 4. The annotated shape, the flag set and the four budgets are in [cli-reference.md](./references/cli-reference.md) sections 3 and 4.

### Dispatch Lifecycle

1. Create the scratch cwd, point `VIBE_HOME` at a fresh directory inside it, copy `$REPO/.vibe/config.toml` to `$VIBE_HOME/config.toml`, and render the repository hooks into the home with `render-home-hooks.cjs`. Do not copy a token file into the home: the run reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`.
2. Run the child without `MISTRAL_API_KEY` and leave `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING` and `VIBE_CLI_OIDC_ENABLED` unset. Run `command -v vibe` and `vibe --version </dev/null`, and refuse anything but `vibe 3.2.4` or a later 3.2 patch.
3. Pick exactly one roster alias and confirm the run's home carries its row.
4. Compose the prompt with [prompt-quality-card.md](./assets/prompt-quality-card.md): the child preamble first, then the inlined persona, then the task.
5. Run the dispatch shape, keeping stdout, stderr and the exit code apart.
6. Read `out/export.json` and require `exit_code` 0 with `outcome` `finished`, then check the diff and the tests.

### Dispatch-Critical Gotchas

- **A clean stdout proves nothing.** `--output` carries no exit code, and a denied tool call returns to the model as a tool error while the turn continues, so a run whose tool calls were denied can still exit 0. Read `export.json`.
- **`--thinking` overrides the row, so a dispatch omits it unless it wants `mistral-5-flash` at `high`.** Effort is the model row's `thinking` field, and the row carries `max`. Vibe 3.2.4 added `--thinking <LEVEL>`, and a `--thinking low` run recorded row `thinking` `low` in `export.json`. `vibe-closed-roster` refuses any value but `max`, and `high` for `mistral-5-flash`. A run that passed `--thinking max` beside the row finished with the row at `max`.
- **Print mode approves by policy, and the policy is `accept-edits`.** `write_file` and `edit` run with no flag, and `bash` is denied with `Tool call denied: file_system.bash (needs approval, which a headless run cannot give)` while the run still exits 0 and records `finished`. `--auto-approve` lets `bash` run, and `config.tools` in `export.json` shows which posture applied: `write_file` and `edit` at `always` by default, `{}` under `--auto-approve`. `--approval-policy` is not adopted, because `--auto-approve` already says the same thing and the lineage runner uses it.
- **Vibe can upgrade itself.** `enable_auto_update` and `enable_update_checks` default to `true`, and the installed binary moved from 3.1.2 to 3.2.4 with no re-pin. The cause of that upgrade is UNKNOWN. A later patch of 3.2 no longer stops a run. The version preflight refuses an older patch, a pre-release and any other minor or major release. Both keys written at the top of a `config.toml` recorded `false` in `export.json`, so an operator can set them in `~/.vibe/config.toml`, though whether that stops an upgrade is UNKNOWN. The repository's `.vibe/config.toml` is unchanged.
- **An empty home offers only catalog rows.** A fresh `VIBE_HOME` with no `config.toml` answers `Available: deepseek-v4-1-flash-1017, mistral-large-4-0, zai-glm-5-3, zai-glm-5-3-flash`, so `--model deepseek-flash` exits 1 with `usage_error`. The home a dispatch uses must carry the roster row, so the caller copies the repository's `.vibe/config.toml` into it first: `cp "$REPO/.vibe/config.toml" "$VIBE_HOME/config.toml"`. That copy also brings `allowed_models`, which names the roster rows.
- **The typed command leaves the process table.** `vibe` is a Python launcher that execs the bundled Rust `vibe-rs`, which talks to `vibe-app-server`, so a recursion guard matches `vibe-rs` and `vibe-app-server`.
- **Interactive Vibe exits 1.** A bare `vibe`, or a pipe with no `-p`, fails with `Error: Interactive mode needs a terminal. Use -p/--prompt to run without one.`
- **`--output-dir` is the only audit trail.** It writes `export.json` and the session journal on every exit, whatever the exit code.
- **`--add-dir` loads that folder's hooks too, and 3.2.4 behaves the same.** A build run that writes into the checkout passes `--add-dir "$REPO"`, and Vibe then also loads `$REPO/.vibe/hooks.toml`. Those hooks find the checkout with `git rev-parse --show-toplevel`, which prints nothing from a cwd outside git, so every hook fails with `Cannot find module '/.vibe/plugins/repo-guards/spec-gate.mjs'` and every tool call is skipped. Start such a run from a scratch folder inside the checkout, below its root, with `VIBE_HOME` still outside it. The captured run finished and wrote into the checkout, and Vibe 3.2.4 prints `Duplicate hook name` for each of the 18 hooks, because the home copy and the checkout's own `.vibe/hooks.toml` declare the same names. The warnings go to stderr and change no outcome. A scratch directory outside any checkout needs none of this: `--add-dir "$RUN_DIR/target"` from a scratch cwd wrote its file with every guard loading cleanly.

### Headless Lead Pattern

A detached deep-loop run is led by a headless process of its own. Version one supports a Claude Code lead only, because the `one` form needs a conversation that can be resumed by id. When a Vibe dispatch is used as a headless lead in a later version, the same pattern applies:

- **Own session and process group.** Start the lead with its own session and process group, from a foreground call that returns. A background job of the calling shell cannot lead: it parks the Stop hook and dies with the session process.
- **Short pointer prompt.** Name the packet and say what to read. The lead reads the recorded state itself.
- **Allow list of variables.** Start the lead with only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent, plus the variables the run needs. A child inherits session variables from the parent, so an inherited environment leaks the parent's session.
- **No ceiling on background waits.** No variable caps how long a background wait runs.
- **Permission prompts none, with a recorded yes.** The lead runs without permission prompts. The operator records the yes first.
- **Output to a file.** Use `--output-dir`, never a pipe.
- **Never a stop by process name.** Stop by recorded pid and start time. The process names `vibe-rs` and `vibe-app-server` are not a safe match.

### Provider Preflight

On macOS Vibe signs in natively through its Keychain store, service `ai.mistral.vibe.oidc`. On a machine with no sign-in, a person runs `vibe --setup` once in their own terminal and completes the browser step. Mistral bills that sign-in to the plan's Vibe budget, and any `MISTRAL_API_KEY` bills the separate API budget.

On macOS every dispatch runs in its own fresh disposable `VIBE_HOME` with the repository config and rendered hooks, and reads the shared keychain sign-in. Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, and re-reads the stored token after taking the lock, so 20 or more concurrent runs in separate temp homes share one sign-in safely. No token file is copied into the run home or back out, no token-store switch is set, and `MISTRAL_API_KEY` is dropped from the child env. There is no machine-wide run lock.

On Linux without a keyring Vibe keeps the sign-in in a file of `~/.vibe`, and its refresh lock lies beside that file. A bot run and a fan-out lineage then use that folder itself as `VIBE_HOME`. They put the config and the rendered hooks in `.vibe/` of their own run folder, which `--trust` loads over the home. Never copy or link the token file. A dispatch typed by hand and `quota-failover-run.cjs vibe` support the keychain only.

A missing sign-in fails closed with an error that ends with `sign in with vibe --setup`. On macOS the check reads the keychain entry's presence with `security find-generic-password -s ai.mistral.vibe.oidc` and never prints the secret. On Linux it checks that `~/.vibe/oidc_tokens.json` exists, without opening it, and that `auth_mechanism.json` names `oidc`. A usage limit ends the run with a clear message. The full setup and the limits are in [providers-and-models.md](./references/providers-and-models.md) §8.

Fail closed when the sign-in is absent, when `command -v vibe` fails, or when `vibe --version` does not print `vibe 3.2.4` or a later 3.2 patch. Surface the missing item and stop. Never pass a key in a prompt or write one into the checkout.

---

## 4. RULES

The eight fail-closed rules live in [hard-rules.json](./hard-rules.json): `print-mode-only`, `isolated-vibe-home`, `output-dir-required`, `vibe-closed-roster`, `no-repo-root-cwd`, `stdin-redirect-required`, `rendered-home-hooks` and `shared-keychain-sign-in`.

### ✅ ALWAYS

1. Run `command -v vibe` and `vibe --version </dev/null` before every dispatch, and refuse anything but `vibe 3.2.4` or a later 3.2 patch.
2. Keep `VIBE_HOME` fresh and leave `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING` and `VIBE_CLI_OIDC_ENABLED` unset, so the run reads the shared keychain sign-in. Never carry `MISTRAL_API_KEY` in the child env.
3. Dispatch print mode: `vibe -p TEXT ... </dev/null`, a pipe into a bare `vibe -p`, or `vibe --prompt-file PATH ... </dev/null`.
4. Set `VIBE_HOME` to a fresh directory outside the checkout, on the same command line as the run, and render the repository hooks into it before the run.
5. Set `AI_SESSION_CHILD=1` on the run, and `VIBE_SPEC_FOLDER` to the absolute packet path when the task is bound to a packet.
6. Run from a scratch cwd outside the checkout, never the repository root. A write run that passes `--add-dir` runs from a scratch folder inside the checkout instead, as the `--add-dir` gotcha explains.
7. Name one roster alias with `--model`, and pass `--output-dir DIR`.
8. Count a run complete only when `DIR/export.json` records `exit_code` 0 and `outcome` `finished`.
9. Compose every dispatch as `{child preamble + resolved agent persona + task prompt}`, inlining the persona block, because the fresh `VIBE_HOME` a dispatch builds holds only `config.toml` and the rendered `hooks.toml`, never the `.vibe/agents/` profiles. Canonical contract: `../../sk-prompt/assets/cli-prompt-quality-card.md` section 6 "PERSONA INJECTION".
10. Set `AI_SESSION_CHILD=1` in the child's environment and copy the preamble from [`shared/references/child-dispatch-preamble.md`](../shared/references/child-dispatch-preamble.md) to the top of the prompt.
11. Give a build dispatch one change per brief: the file, the edit and the check that proves it.
12. Keep status specific: print mode is pinned, ACP is deferred, and unresolved behaviors remain UNKNOWN with their evidence gap.

### ⛔ NEVER

1. Never dispatch interactive `vibe`, a pipe with no `-p`, or `vibe-acp`.
2. Never start a run with the repository root as its cwd.
3. Never run with `VIBE_HOME` unset or inside the checkout.
4. Never read the outcome from stdout, from `--output json` or from the exit status alone.
5. Never name an alias other than `deepseek-flash` or `mistral-5-flash`, and never write a model row for one.
6. Never pass `--thinking` with a level other than `max`, except `high` for `mistral-5-flash`. The row already carries `max`, so a dispatch at `max` omits the flag.
7. Never put a key, dotenv content or a credential value in a prompt or a file in the checkout.
8. Never set `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1` on a Vibe dispatch. A private token copy forks the shared keychain sign-in and revokes it for every other run.
9. Never dispatch Vibe from inside a Vibe run, and never rely on `vibe` as the process name a guard matches.
10. Never make Vibe a default route. The `opencode-go/deepseek-v4.1-flash` route is the direct-dispatch default on cli-opencode and cli-pi. A deep-loop lineage of either kind that names no model is refused.
11. Never build a second Vibe adapter, a packet-local wrapper or a hub row inside this packet.

### ⚠️ ESCALATE IF

1. `vibe` is missing from PATH or `vibe --version` does not print `vibe 3.2.4` or a later 3.2 patch.
2. The shared keychain sign-in entry is missing, or a run ends on a usage limit message or with `402 API budget exhausted`.
3. The task needs a model outside the roster aliases, or reasoning effort other than the row's `max` or `high` for `mistral-5-flash`.
4. The task needs ACP, a hook, the `.vibe/` runtime folder or the deep-loop executor kind.
5. `export.json` is absent, or its pair is not `0`/`finished`.
6. The task depends on behavior still marked UNKNOWN: a run with no keychain sign-in, or the `allowed_models` close.

---

## 5. REFERENCES

### Core References

- [cli-reference.md](./references/cli-reference.md) - The version pin, the three prompt sources, the flag set, the four budgets, the dispatch shape, the output payloads, the `export.json` fields, the exit taxonomy and the process names
- [providers-and-models.md](./references/providers-and-models.md) - The `mistral` provider row, the roster aliases, the `allowed_models` close, the catalog result, the default route, the two billing budgets and the shared keychain sign-in setup
- [runtime-folder-and-sync.md](./references/runtime-folder-and-sync.md) - The `.vibe/` folder, the trust gate, the generators and `VIBE_HOME` isolation, built by the runtime-folder packet
- [guards-and-hooks.md](./references/guards-and-hooks.md) - The seven hook types, the per-plugin seam that phases 014 to 019 built, and the captured wire format

### Templates and Assets

- [prompt-quality-card.md](./assets/prompt-quality-card.md) - Thin delegator to the canonical prompt card, plus the Vibe print-mode addenda

### External Sources

- [Contract pin evidence](../../../../specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/004-vibe-contract-pin/evidence/export.json) - The captured outcome record, with the prompt-source, catalog, payload and process-name captures beside it
- [Research synthesis](../../../../specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/001-deep-research/research/research.md) - The source-backed design behind every rule

---

## 6. SUCCESS CRITERIA

### Dispatch Completion

- `vibe` is on PATH at `vibe 3.2.4` or a later 3.2 patch, the shared keychain sign-in entry `ai.mistral.vibe.oidc` is present and no token-store switch is set.
- The argv carries print mode, one roster alias, `--output-dir`, `</dev/null`, a disposable `VIBE_HOME`, `AI_SESSION_CHILD=1` and a scratch cwd, and the home holds the rendered `hooks.toml`.
- `export.json` records `exit_code` 0 and `outcome` `finished`, and the workspace changes pass the caller's verification gates.

### Packet Quality

- Every flag this contract names appears in the captured help text or in the flag table that grounds it separately.
- The roster is exactly two aliases, each with `thinking = "max"`. Mistral serves only the 1017 DeepSeek build, so DeepSeek has one row. ACP is deferred, and every remaining UNKNOWN has a reason.
- No hub registration, router row or default-route claim is made here.

---

## 7. INTEGRATION POINTS

### Hub Integration

The hub owns advisor identity, mode registration and router policy. This packet owns only the Vibe dispatch contract, and it must not add `description.json` or `graph-metadata.json`. `mode-registry.json` and `hub-router.json` both carry a `cli-mistral-vibe` row, so the mode is registered and routed.

### Deep-Loop Integration

The shared runtime is the sole process adapter for lineages, through its `cli-mistral-vibe` executor kind. This packet supplies the rules, the roster and the prompt mechanics. Vibe runs as a fan-out lineage, or as the single executor of `/deep:review` and `/deep:research`, where `dispatch-iteration.cjs` builds the same command, starts it in the artifact folder and removes what the run wrote there. The runner gives each lineage its own `VIBE_HOME` with the repository config and rendered hooks. On a Linux file sign-in `VIBE_HOME` is the operator's `~/.vibe`, and the config and hooks go to `.vibe/` in the lineage folder. It leaves the token-store switches unset, reads the shared sign-in, closes stdin and scores the lineage from `export.json`. A usage limit ends the lineage. A lineage with no `sandboxMode` runs with `--auto-approve` and has no confinement. A `read-only` lineage runs with only the `read_file` tool, because 3.2.4 reports `grep` as matching no tool, a compensating tool allowlist rather than an OS boundary, and `parseExecutorConfig` rejects any other `sandboxMode`. The runner renders the repository hooks into each lineage's own settings and passes `VIBE_SPEC_FOLDER`, so the guards and the goal slice reach the lineage even though it trusts only its own folder; the spec gate stays off there, because the runner sets `SYSTEM_SPEC_GATE_DISABLED=1` for every lineage.

### Code and Spec Integration

sk-code owns code verification. system-spec-kit owns Gate 3, spec folders and continuity. Name the established spec folder in a delegated prompt when the parent workflow has one.

### Session Handover Integration

Session handover is on by default for Vibe, as for Claude Code, Codex and OpenCode. Pi is off by default. `SYSTEM_SESSION_HANDOVER_VIBE_ENABLED=0`, or the global `SYSTEM_SESSION_HANDOVER_ENABLED=0` while that one is blank, turns it off, and `prepare` then refuses and names both switches. In an untrusted checkout, start the loop as `skilled-loop vibe --trust`, so both the sender and the receiver load `.vibe/config.toml` and `.vibe/hooks.toml`. The tiers and the claim flow are in `.skilled/hooks/session-handover/README.md`.

### Tool Roles

- Bash runs the probes and the dispatch.
- Read, Glob and Grep inspect prompts, references, `export.json` and returned changes.
- This packet grants no new external tools.

---

## 8. REFERENCES AND RELATED RESOURCES

Start with the CLI reference and the prompt-quality card, then load only the references matching the task. This file is the packet's entry point, and [ROUTER.md](./ROUTER.md) maps each request to the resources it loads. The packet has no prompt templates yet.

Related skills: cli-pi, cli-opencode, cli-claude-code and cli-codex for sibling CLI dispatch, sk-code for code standards and system-spec-kit for packet handback.
