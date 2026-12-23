---
title: "Skill Advisor: Prompt Routing Context"
description: "Adds skill-routing context to prompts for the runtimes that register the advisor."
trigger_phrases:
  - "skill advisor hook reference"
  - "native-first advisor hooks"
  - "advisor hook runtime matrix"
  - "opencode plugin bridge"
  - "advisor hook smoke tests"
  - "skill advisor claude hook"
  - "claude user prompt submit"
  - "advisor shim resolution"
  - "skill advisor codex hook"
  - "codex user prompt submit"
  - "codex advisor adapter"
  - "skill advisor opencode plugin"
  - "opencode system transform advisor"
  - "opencode advisor status tool"
  - "skill advisor pi hook"
  - "pi prompt advisor"
  - "pi advisor extension"
  - "skill advisor vibe hook"
  - "vibe prompt advisor"
  - "vibe advisor adapter"
importance_tier: normal
contextType: reference
version: 3.6.32.0
---

# Skill Advisor: Prompt Routing Context

---

## 1. OVERVIEW

Puts the skill advisor's routing hint in front of the agent on every prompt, so the right expert loads without you asking. `.skilled/hooks/skill-advisor/` adds routing context when the advisor has a recommendation, and the brief names a skill or command for the work. Use it when you want the right skill or command to load without wording the request to match. It only advises. When the advisor cannot answer, your prompt goes through anyway.

The shared handler is the [Claude prompt handler](claude/user-prompt-submit.ts). It builds and renders the brief for the native prompt adapters. OpenCode uses its own prompt transform.

The concern key is `skill-advisor`. Its switch is `SYSTEM_SKILL_ADVISOR_DISABLED`. `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED` and `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED` work as aliases. `SYSTEM_HOOKS_DISABLED` disables all repository hooks.

---

## 2. HOW IT WORKS

The exported `handleClaudeUserPromptSubmit` accepts a prompt payload. It checks `skippedAdvisorResultFor` before calling `buildSkillAdvisorBriefFromCli`. `renderAdvisorBrief` formats a recommendation. `renderAdvisorFallbackDirective` supplies context when no brief is available.

`stripReportBlocks` first removes whole `<task-notification>` and `<system-reminder>` blocks, which the host writes and nobody types. The opening tag must start a line. Without a closing tag that stands alone on a later line, the block runs to the end of the prompt. Two block forms count as unclosed for that reason: one closed on its opening line and one with CRLF line breaks. Text typed behind either is dropped with it. The spec gate reads a block by the same rule, but on Claude it removes only `<task-notification>` blocks and leaves a system reminder in. When nothing else is left, the handler returns `{}` with a `skipped` diagnostic. It does not call the scorer, and the stored route and the directive state stay as they were. Text typed before or after a block is scored on its own.

The OpenCode plugin needs no such filter. OpenCode stores a background result as a `synthetic` message, and the plugin reads only `user` messages.

`stripLeadingPastedReply` removes a leading pasted advisor reply before the CLI fallback and lexical scoring use the prompt. The handler stores each session's last delivered confident route in `$TMPDIR/speckit-advisor/route-receipts` by default and can return the skipped result for a later weak follow-up whose top route only meets the confidence floor and differs from that receipt.

`decideDirectiveLifecycleDelivery` reduces repeated context for a known session. It keeps the brief head and drops the repeated `Directives:` block. The handler returns `hookSpecificOutput.additionalContext`. It returns `{}` when its switch is off. It also returns `{}` when input is invalid. When its own code throws, it returns the outage fallback, or the skipped fallback for a skipped prompt. It returns `{}` only when the payload carries no prompt string, the prompt holds nothing but host-written blocks or that fallback cannot be rendered.

Pi calls the shared handler from its input extension. Vibe's turn-start composer calls `buildAdvisorPart`. The OpenCode plugin handles its own `experimental.chat.system.transform` event. A dispatched child session (`AI_SESSION_CHILD=1`) is skipped like a disabled hook: the handler returns `{}` with a `skipped` diagnostic and the OpenCode plugin injects nothing, because a child's prompt is a fixed task rather than a user request to route.

---

## 3. RUNTIME COVERAGE

| Runtime | Event | Entry in this folder | Real file | What the runtime shows |
|---|---|---|---|---|
| **Claude** | `UserPromptSubmit` | `.skilled/hooks/skill-advisor/claude/user-prompt-submit.js`, the compiled adapter the runtime runs | [Claude source shim, compiled to `dist/`](../../system-spec-kit/runtime/hooks/claude/user-prompt-submit.ts) | `Advisor:` text in `hookSpecificOutput.additionalContext`, or `{}` when disabled or when the shim itself fails. A crash inside the handler returns the outage fallback. |
| **Codex** | `UserPromptSubmit` | `.skilled/hooks/skill-advisor/codex/user-prompt-submit.js`, the compiled adapter the runtime runs | [Codex source shim, compiled to `dist/`](../../system-spec-kit/runtime/hooks/codex/user-prompt-submit.ts) | Advisor context in the hook response. No response is emitted when the child has no output. |
| **OpenCode** | `experimental.chat.system.transform` | [OpenCode plugin entry](../../../hooks/skill-advisor/opencode/system-skilled-advisor.js) | [OpenCode plugin file](../../../../.opencode/plugins/system-skilled-advisor.js) | Appends the advisor brief to `output.system`. A caught error adds a fallback directive when enabled. |
| **Pi** | `input` | [Pi extension entry](../../../hooks/skill-advisor/pi/prompt-advisor.ts) | [Pi extension file](pi/prompt-advisor.ts) | Transforms the input to add advisor context. Without context the input stays unchanged, unless `SPECKIT_PI_ADVISOR_DEBUG` is on and adds its debug block. |
| **Vibe** | `pre_agent` | [Vibe adapter entry](../../../hooks/skill-advisor/vibe/prompt-advisor.mjs) | [Vibe adapter file](vibe/prompt-advisor.mjs) | Adds advisor text to `additional_context`. A failed part adds no text. |

Claude registers the compiled adapter in [Claude settings](../../../../.claude/settings.json). The event is `UserPromptSubmit` with an empty matcher. The timeout is 3 seconds. It runs `.skilled/skills/system-spec-kit/runtime/dist/hooks/claude/user-prompt-submit.js`.

Codex registers the compiled adapter in [Codex hooks](../../../../.codex/hooks.json). It uses `UserPromptSubmit` with a 3-second timeout. It runs `.skilled/skills/system-spec-kit/runtime/dist/hooks/codex/user-prompt-submit.js`.

The `.opencode/plugins/` glob loads the plugin's default export from `.opencode/plugins/system-skilled-advisor.js`. Pi loads [the Pi extension entry](../../../../.pi/extensions/prompt-advisor.ts), which re-exports the advisor adapter.

Vibe registers `turn-start` in [.vibe/hooks.toml](../../../../.vibe/hooks.toml). The turn-start composer calls `buildAdvisorPart`.

---

## 4. DIRECTORY TREE

```text
.skilled/hooks/skill-advisor/
+-- README.md
+-- claude/
+-- codex/
+-- opencode/
+-- pi/
`-- vibe/
```

`README.md` is a symlink to `.skilled/skills/system-skilled-advisor/hooks/skill-advisor-hook.md`. The runtime folders index their adapter files with symlinks.

---

## 5. KEY FILES

| File | Responsibility |
|---|---|
| `claude/user-prompt-submit.ts` | Shared prompt handler. |
| `lib/skill-advisor-cli-fallback.ts` | Calls the advisor CLI for the shared handler. |
| `lib/route-receipt.ts` | Stores and checks session route receipts for weak follow-ups. |
| `.skilled/hooks/shared/hook-flags.cjs` | Resolves the concern switch and the master switch. |
| `.opencode/plugins/system-skilled-advisor.js` | Adds advisor context through OpenCode's system transform. |
| `.pi/extensions/prompt-advisor.ts` | Re-exports the Pi advisor extension. |
| `.skilled/hooks/session-lifecycle/vibe/turn-start.mjs` | Calls the Vibe advisor part. |

---

## 6. CONFIGURATION

The advisor is enabled by default. Set one of these switches to disable it.

| Switch | Effect |
|---|---|
| `SYSTEM_SKILL_ADVISOR_DISABLED=1` | Disables the skill advisor across runtimes. |
| `SYSTEM_SKILLED_ADVISOR_DISABLED=1` | Disables the skill advisor through a supported alias. |
| `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED=1` | Disables the skill advisor through a supported alias. |
| `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED=1` | Disables the skill advisor through a supported alias. |
| `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` | Disables the shared handler through a supported alias. |
| `SYSTEM_HOOKS_DISABLED=1` | Disables all repository hooks. |

The resolver treats `1`, `true`, `yes` and `on` as active values, in any letter case. Set a switch in the environment or in `.skilled/hooks/hook-flags.env`. The environment takes precedence.

---

## 7. VALIDATION

Run these focused hook checks from the repository root.

```bash
npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/hooks/advisor-runtime-list-parity.vitest.ts
```

Expected result: Vitest exits 0 and reports no runtime-list gaps.

```bash
npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/hooks/claude-user-prompt-submit-hook.vitest.ts -t 'AS4 respects SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1 without calling the producer'
```

Expected result: the switch smoke test passes. The hook returns `{}` and does not call the producer.

```bash
npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/hooks/route-receipt.vitest.ts
```

Expected result: the route-receipt checks pass.

---

## 8. RELATED

- [Validation playbook](skill-advisor-hook-validation.md): broader checks for the advisor hook.
- [Hooks tree index](../../../hooks/README.md): the hook folder map and switch index.

