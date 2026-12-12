# Predicates the checker reuses

Located on `0b276ed2397`, 2026-12-12.

- `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:295` reads the repository config with `readRepoConfig(checkoutRoot)`.
- `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:297` is the gate: `if (!config.value.gitHookTrigger) return { ok: true, value: [] };`. A commit-triggered bot gets no request unless the flag is true, and `repo-config.ts` defaults it to false.
- `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:616` puts the value into the prompt as `Bound spec folder: <path>. Treat it as the answer to the spec folder question.`, so the child takes the path as given, relative to the checkout.

The checker reads the same `readRepoConfig` result it already holds and the same `gitHookTrigger` field, so the two cannot disagree.
