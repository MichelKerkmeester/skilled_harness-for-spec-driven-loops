VERDICT: FAIL

**P1 — stale mode count, hub quick start**

- `.skilled/skills/system-cli-orchestration/README.md:79` — "An `action` of `defer` or `clarify` means the prompt named no clear executor. Name one of the eight modes and run the command again." The same file's troubleshooting table at line 166 already reads "Name one of the five modes and run the router again", so the file contradicts itself in live text. The hub has five modes.

**P1 — stale mode count and ordinal, Mistral Vibe catalog page**

- `.skilled/skills/system-cli-orchestration/feature-catalog/mistral-vibe-dispatch-mode/mistral-vibe-dispatch-mode.md:3` — "`cli-mistral-vibe` is the eighth workflow mode."
- Same file `:17` — "`cli-mistral-vibe` is the eighth workflow mode. It composes and checks a one-task `vibe -p` print-mode dispatch..."
- Same file `:79` — "the hub routing that selects this mode among the eight."
- The catalog it hangs from, `feature-catalog/feature-catalog.md:123`, says the opposite: "`cli-mistral-vibe` is the fifth workflow mode." One of these two pages is wrong, and the registry holds five modes.

**P1 — stale aggregate mode count, repository README**

- `README.md:33` — "**14 On-Demand Skills** - eight parent hubs with 47 modes, plus standalone skills for specs, git and prompts"
- `README.md:282` — "Eight of them are parent hubs. A hub holds several modes and routes each request to the mode that fits, 47 modes in all."
- The eight parent hubs are still eight, but their registries now hold 44 modes: 5 (system-cli-orchestration) + 15 (sk-doc) + 5 (sk-code) + 6 (mcp-tooling) + 4 (system-skilled-bots) + 3 (mcp-browser-use) + 3 (sk-design) + 3 (system-deep-loop). 47 was the count with the eight CLI modes, so both lines are off by the three this change removed.

**P1 — adjacent, a live rule names an executor that does not exist**

- `.skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:235` — "(L4) For multi-phase / phase-parent targets, prefer `cli-copilot` + `gpt-6-sol --reasoning-effort high` over the DeepSeek V4 Flash default, after confirming that model on the Copilot surface."
- `.skilled/skills/system-cli-orchestration/cli-opencode/references/destructive-scope-violations.md:141` — "for multi-phase deep-review work, prefer `cli-copilot` with `gpt-6-sol --reasoning-effort high`..."
- No `cli-copilot` packet exists anywhere under `.skilled` and it is not in `mode-registry.json`, so an operator following the ALWAYS rule cannot dispatch it. This predates this change and sits outside the two categories you asked for, but it is live text a reader would act on.

**P2 — inline archive path that does not match the tree**

- `.skilled/skills/system-cli-orchestration/benchmark/README.md:52` — "Compiled-routing parity runs archive under `benchmark/compiled-routing/<run-label>/`". The tree keeps them at `benchmark/reports/compiled-routing/<run-label>/`, and `benchmark/` holds only `README.md` and `reports/`. It is an inline path rather than a markdown link.

**P2 — hub README advertises a release version four minor versions behind**

- `.skilled/skills/system-cli-orchestration/README.md:17` — `version: 1.8.14.0`, while `SKILL.md:5`, `mode-registry.json:3`, `hub-router.json:3` and `description.json:4` all say `2.1.4.0`.

**Broken markdown links: none found in the set I walked.** Every relative target I resolved exists on disk, including the out-of-hub ones: the four `../../../../specs/system-cli-orchestration/...` links in `cli-mistral-vibe/SKILL.md`, the mistral-vibe contract and research evidence links, `../sk-doc/sk-create-skill/references/parent-skill/parent-skills-nested-packets.md` from the hub `ROUTER.md:205`, `../../system-spec-kit/references/cli/{shared-smart-router,memory-handback}.md`, `../../../sk-prompt/...`, `../../../system-skilled-advisor/feature-catalog/cli-surface/advisor-recommend.md`, `../../../system-spec-kit/feature-catalog/governance/feature-flag-governance.md`, and every `leaf-manifest.json` leaf across the five packets. The name checker's claim also holds on disk: no `cli-devin`, `cli-cursor` or `cli-deepseek-harness` reference survives outside `changelog/`.

I checked `eight|seven|six|8|7|6` near `cli|mode|executor|dispatch` across the hub minus `changelog/`, plus every relative markdown link and JSON-routed leaf path in the hub root docs, the five packet `SKILL.md`/`ROUTER.md`/`README.md` sets, `feature-catalog/`, `benchmark/` and `manual-testing-playbook/`, and `README.md`/`AGENTS.md` at the repository root. I did not walk every scenario file or any changelog entry.

Operator to do: decide whether to correct the four in-scope count items in the hub README, the Mistral Vibe catalog page and the repository README. Nothing was modified.
