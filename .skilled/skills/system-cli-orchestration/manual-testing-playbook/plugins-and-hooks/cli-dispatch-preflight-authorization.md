---
title: "CLI Dispatch Preflight Authorization"
description: "The shared dispatch inspector classifies quoted executor names and the Pi preflight gate allows or denies."
trigger_phrases:
  - "dispatch preflight authorization"
  - "quoted executor bypass"
  - "shouldDenyPiDispatch"
  - "inspectDispatch classification"
  - "cli-dispatch-preflight-authorization"
id: CE-P04
stage: routing
expected_intent: UNKNOWN
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
version: 1.4.6.0
---

# CLI Dispatch Preflight Authorization

---

## 1. OVERVIEW

The dispatch preflight authorization surface decides, before a Bash tool call runs, whether a command is an external-CLI dispatch and — under Pi — whether that dispatch is authorized. It is built on one shared, runtime-neutral inspector consumed by every dispatch hook:

- Shared inspector: `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` (`inspectDispatch` / `matchDispatchShape`). `inspectDispatch` tokenizes a bounded shell command without evaluating it and returns one of three classifications: `direct` (exactly one proven command-position executor), `ambiguous` (an executor-shaped candidate that cannot be pinned to a single direct executor — variable/alias/substitution/unknown-wrapper/multi-segment forms), or `none` (no dispatch evidence). A shell `-c` wrapper (`bash`, `sh`, `zsh`, `dash`) is unwrapped and classified by the command it runs, and a variable counts as an executor only in command position, so `mkdir -p "$DIR"` is `none`.
- Pi authorization gate: `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` (`shouldDenyPiDispatch`, wired via the `tool_call` handler). It resolves the command first: a `none` reading that resolves to exactly one packet (a wrapper such as `command` or `nohup` in front of `codex exec` or `opencode run`, or a heredoc a shell runs) is gated as a direct dispatch of that packet, several packets read as ambiguous, and an ambiguous reading is never upgraded. It then maps the kind to an allow/deny decision: `none` → no-op (not a dispatch), `ambiguous` → deny (the command does not prove one direct executor), `direct` → deny unless the user's own request asks for the matching executor by skill name, by a multi-word natural name such as `Claude Code` or by a one-word name after an intent verb such as `use codex` (or a `/deep:* --executor=cli-X` override), and that override counts only when it is not quoted, not inside backticks and not negated earlier in its sentence.
- Cross-runtime consumers: the same shared inspector feeds the Claude and Codex dispatch hooks (`dispatch-preflight-lint.mjs` and `dispatch-audit-posttooluse.mjs` under each runtime folder) and the observational audit trail (`matchDispatchShape`, which records the first packet the shared resolver names). A classification change in the shared inspector therefore changes behavior for all three inspector runtimes at once.

**Quote-safe executor normalization.** A quoted command-position token still names the binary the shell will run, so `"claude" -p x` invokes `claude` exactly as the bare form does. The inspector classifies such a quote-safe executor as `direct` (by exact basename membership), identical to its unquoted twin. Because exact basename membership admits only a real executor name, multi-word quoted prose (`"claude -p task"` as a single token) and a quoted token used as an argument (`echo "claude" -p "hi"`) correctly remain `none`.

This scenario validates: the shared inspector's unit suite; the Pi preflight suite; live in-process classification of quote-safe, prose, argument, and non-dispatch commands; and the live Pi deny decision for a quote-safe dispatch with and without an explicit user-level executor exemption.

---

## 2. SCENARIO CONTRACT

- Preconditions: `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs`, `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`, `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts`, and `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts` all exist. Node is on `PATH`; `npx vitest` and `npx tsx` are resolvable.
- Real user-facing trigger: an agent under any inspector runtime runs a Bash tool call, or a Pi session issues a `bash` `tool_call`, whose command is (or resembles) an external-CLI dispatch — including forms where the executable token is quoted or path-qualified.
- Expected signals: the shared inspector suite passes in full; the Pi preflight suite passes in full; a quote-safe command-position executor (`"claude" -p "task"`) classifies as `{ kind: "direct", executor: "cli-claude-code" }` and is recorded by `matchDispatchShape` as `{ skill: "cli-claude-code" }`; multi-word quoted prose and a quoted argument classify as `none`; and `shouldDenyPiDispatch` denies the quote-safe dispatch when the user did not name the executor, allows it when the user named `cli-claude-code`, and allows a `cli-pi` dispatch when the operator named `cli-pi` but denies it when they did not.
- Desired user-visible outcome: a concise pass/fail verdict citing exact captured command output, with no fabricated JSON.
- Pass/fail: PASS if both suites pass, the quote-safe executor classifies as a single direct executor (and is audit-visible), the prose/argument/non-dispatch controls stay `none`, and the Pi deny decisions match the authorization contract above. FAIL if a quote-safe executor classifies as `none` (bypass), if a prose/argument control is misclassified as a dispatch (false positive), if the deny decision contradicts the contract, or if any inspector entry throws instead of failing closed to `none`.

---

## 3. TEST EXECUTION

### Commands

1. Run the shared inspector unit suite (covers the `direct`/`ambiguous`/`none` table including the quote-safe rows):

```bash
npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs --reporter=dot
```

2. Run the Pi preflight suite (covers `shouldDenyPiDispatch` and the `tool_call` gate):

```bash
npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts --reporter=dot
```

3. Live in-process classification + Pi deny decision against the real modules (quote-safe, env-wrapped, unquoted, prose, argument, and self-dispatch cases):

```bash
NODE_PRESERVE_SYMLINKS=1 npx tsx -e '
(async () => {
  const { inspectDispatch, matchDispatchShape } = await import("./.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs");
  const { shouldDenyPiDispatch } = await import("./.pi/extensions/dispatch-preflight-lint.ts");
  const rows = ["\"claude\" -p \"task\"", "env KEY=v \"pi\" --offline -p \"x\"", "claude -p task", "\"claude -p task\"", "echo \"claude\" -p \"hi\""];
  for (const c of rows) { const i = inspectDispatch(c); const s = matchDispatchShape(c); console.log(JSON.stringify({cmd:c, kind:i.kind, executor:i.executor??null, auditSkill:s?.skill??null})); }
  console.log("--- deny ---");
  const deny = (cmd, userText) => { const i = inspectDispatch(cmd); const ds = i.kind==="direct"? i.executor: null; return {cmd, kind:i.kind, dispatchSkill:ds, denied: shouldDenyPiDispatch({runtime:"pi",toolName:"bash",command:cmd,dispatchSkill:ds,inspectedExecutor:ds,inspectionKind:i.kind,userText})}; };
  console.log(JSON.stringify(deny("\"claude\" -p \"task\"", "run the thing")));
  console.log(JSON.stringify(deny("\"claude\" -p \"task\"", "use cli-claude-code")));
  console.log(JSON.stringify(deny("\"pi\" --offline -p \"x\"", "use cli-pi")));
  console.log(JSON.stringify(deny("\"pi\" --offline -p \"x\"", "run the thing")));
})();
'
```

### Expected

- Step 1: `Test Files 1 passed (1)`, `Tests 132 passed (132)`, no failures.
- Step 2: `Test Files 1 passed (1)`, `Tests 296 passed (296)`, no failures.
- Step 3: `"claude" -p "task"`, the env-wrapped quoted `pi`, and the unquoted `claude -p task` each classify as a single `direct` executor and carry a matching non-null `auditSkill`; `"claude -p task"` (one quoted token) and `echo "claude" -p "hi"` (quoted argument) classify as `none` with a null `auditSkill`; the quote-safe `claude` dispatch is `denied:true` with no explicit executor mention, `denied:false` when the user names `cli-claude-code`, and the `pi` dispatch is `denied:false` when the operator named `cli-pi` and `denied:true` when they did not.

---

## 4. EVIDENCE

Shared inspector unit suite:

```bash
npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs --reporter=dot
```

```text
 Test Files  1 passed (1)
      Tests  132 passed (132)
```

Pi preflight suite:

```bash
npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts --reporter=dot
```

```text
 Test Files  1 passed (1)
      Tests  296 passed (296)
```

Live in-process classification + Pi deny decision (real command run against the real modules, output read back verbatim):

```text
{"cmd":"\"claude\" -p \"task\"","kind":"direct","executor":"cli-claude-code","auditSkill":"cli-claude-code"}
{"cmd":"env KEY=v \"pi\" --offline -p \"x\"","kind":"direct","executor":"cli-pi","auditSkill":"cli-pi"}
{"cmd":"claude -p task","kind":"direct","executor":"cli-claude-code","auditSkill":"cli-claude-code"}
{"cmd":"\"claude -p task\"","kind":"none","executor":null,"auditSkill":null}
{"cmd":"echo \"claude\" -p \"hi\"","kind":"none","executor":null,"auditSkill":null}
--- deny ---
{"cmd":"\"claude\" -p \"task\"","kind":"direct","dispatchSkill":"cli-claude-code","denied":true}
{"cmd":"\"claude\" -p \"task\"","kind":"direct","dispatchSkill":"cli-claude-code","denied":false}
{"cmd":"\"pi\" --offline -p \"x\"","kind":"direct","dispatchSkill":"cli-pi","denied":false}
{"cmd":"\"pi\" --offline -p \"x\"","kind":"direct","dispatchSkill":"cli-pi","denied":true}
```

Reading of the evidence:

- The quote-safe executor `"claude" -p "task"` classifies as `direct cli-claude-code` and is audit-visible (`auditSkill: cli-claude-code`) — identical to the unquoted `claude -p task`. The env-wrapped quoted `pi` resolves through the `env KEY=v` wrapper to `direct cli-pi`.
- The two controls hold: a single quoted prose token (`"claude -p task"`) and a quoted argument to `echo` both stay `none`, so the normalization does not manufacture false positives.
- At the Pi gate, the now-`direct` quote-safe dispatch is denied when the user did not name the executor (the bypass is closed: an unauthorized quoted CLI can no longer slip through as `none`), allowed when the user explicitly named `cli-claude-code`, and a `cli-pi` dispatch is allowed when the operator named `cli-pi` (the first new line, `denied:false`, operator text `use cli-pi`) but denied when they did not (the second new line, `denied:true`, operator text `run the thing`).

---

## 5. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [Shared Dispatch Inspector And Pi Authorization Gate](../../references/feature-catalog/features.md#shared-dispatch-inspector-and-pi-authorization-gate) | Matching feature catalog entry |

- Shared inspector core: `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` (`inspectDispatch`, `matchDispatchShape`, `directExecutor`)
- Shared inspector unit suite: `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`
- Pi authorization gate: `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` (`shouldDenyPiDispatch`)
- Pi preflight suite: `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts`
- Cross-runtime preflight twins (same shared inspector): `.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs`, `.skilled/hooks/cli-dispatch/codex/dispatch-preflight-lint.mjs`
- Observational audit twin (records only `direct`): `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` (`recordDispatch`) — see [cli-dispatch-audit-trail.md](../plugins-and-hooks/cli-dispatch-audit-trail.md)

---

## 6. SOURCE METADATA

- Group: Plugins And Hooks
- Playbook ID: cli-dispatch-preflight-authorization
- Canonical root source: manual-testing-playbook.md
- Feature file path: plugins-and-hooks/cli-dispatch-preflight-authorization.md

---

## 7. PASS/FAIL

**PASS**

Run the shared inspector suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`) and the Pi preflight suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts`). All cases are expected to pass. A live in-process run against the real modules classified the quote-safe executor `"claude" -p "task"` as `direct cli-claude-code` (audit-visible), resolved the env-wrapped quoted `pi` to `direct cli-pi`, and matched the unquoted `claude -p task` classification exactly — while a single quoted prose token and a quoted `echo` argument both correctly stayed `none`. The Pi authorization gate denied the quote-safe dispatch when the user named no executor and allowed it when the user named `cli-claude-code`. A `cli-pi` dispatch is allowed when the operator named `cli-pi` and denied when they did not. Every JSON line above was written by a real process invocation and read back; no fabricated output was used.
