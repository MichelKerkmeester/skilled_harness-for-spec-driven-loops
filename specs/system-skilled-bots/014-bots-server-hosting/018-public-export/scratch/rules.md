# What travels and what stays

Written from the rule table in `scripts/public-export.mjs` of the bots skill on 2026-12-28. The table decides, this page only shows it.

## Each part of the bots skill

| Part | Travels | Exceptions |
|---|---|---|
| `ARCHITECTURE.md` | Yes | None |
| `INSTALL-GUIDE.md` | Yes | None |
| `README.md` | Yes | None |
| `ROUTER.md` | Yes | None |
| `SKILL.md` | Yes | None |
| `THIRD-PARTY-NOTICES.md` | Yes | None |
| `USER-GUIDE.md` | Yes | None |
| `WORK-IN-PROGRESS.md` | Yes | None |
| `app` | Yes | None |
| `assets` | Yes | `assets/public-repo`: these files are copied to the root of the new tree with new names. `assets/recipes/factory-`: factory recipes stay with the factory |
| `backend` | Yes | `backend/factory`: the software factory stays in the source repository. `backend/tests/factory-`: factory suites cannot load without the factory folder. `backend/tests/public-export.vitest.ts`: this suite tests the export script and that script stays in the source repository. `backend/tests/support/factory-support.ts`: only factory suites use this support file and it loads the factory folder. `backend/tests/support/factory-publisher-support.ts`: only factory suites use this support file and it loads factory support. `backend/tests/support/factory-feeder-driver.cjs`: only factory suites run this driver. `backend/tests/support/factory-publish-driver.cjs`: only factory suites run this driver. `backend/tests/support/fake-clickup.ts`: only factory suites use this fake |
| `benchmark` | No, benchmarks stay in the source repository | None |
| `changelog` | Yes | None |
| `command-metadata.json` | Yes | None |
| `description.json` | Yes | None |
| `docker` | Yes | None |
| `feature-catalog` | Yes | `feature-catalog/factory`: factory feature entries stay with the factory |
| `graph-metadata.json` | Yes | None |
| `hub-router.json` | Yes | None |
| `leaf-manifest.json` | Yes | None |
| `manual-testing-playbook` | Yes | `manual-testing-playbook/factory`: factory playbook cases stay with the factory |
| `mode-registry.json` | Yes | None |
| `scripts` | Yes | `scripts/factory.cjs`: the factory front door stays with the factory folder. `scripts/public-export.mjs`: the export script stays in the source repository. `scripts/public-export-known-values.json`: the known values list belongs to the export scan in the source repository |
| `shared` | Yes | None |
| `skilled-bot-creation` | Yes | None |
| `skilled-bot-execution` | Yes | None |
| `skilled-bot-scheduling` | Yes | None |
| `skilled-bot-status` | Yes | None |

## Files from the rest of Skilled that travel

- `LICENSE`
- `.github/workflows/bots-image.yml`
- `.github/workflows/bots-ui-release.yml`
- `.skilled/bin/bots.cjs`
- `.skilled/bin/worktree-session.sh`
- `.skilled/bin/worktree-reaper.sh`
- `.skilled/bin/fsmonitor-daemon-reaper.sh`
- `.skilled/bin/heavy-run`
- `.skilled/scripts/git-hooks/lib/bounded-git.sh`
- `.skilled/skills/sk-code/shared/scripts/lib/repository-identity.cjs`
- `.skilled/skills/sk-git/scripts/worktree-naming.sh`
- `.skilled/skills/sk-git/scripts/worktree-provision-paths.txt`
- `.skilled/hooks/goal/bin/goal.cjs`
- `.skilled/hooks/goal/lib/goal-core.cjs`
- `.skilled/hooks/goal/lib/goal-slice.cjs`
- `.skilled/hooks/env-secret-guard/lib/env-secret-guard.cjs`
- `.skilled/hooks/shared/hook-flags.cjs`
- `.skilled/hooks/shared/payload-dir.mjs`
- `.skilled/hooks/shared/env-aliases.cjs`
- `.skilled/commands/bots`
- `.skilled/commands/doctor/bots.md`
- `.skilled/commands/doctor/assets/doctor-bots-auto.yaml`
- `.skilled/commands/doctor/assets/doctor-bots-confirm.yaml`
- `.skilled/commands/doctor/assets/doctor-bots-presentation.txt`
- `.claude/commands/bots`
- `.claude/commands/doctor/bots.md`
- `.vibe/config.toml`
- `.vibe/plugins/repo-guards/env-secret-guard.mjs`
- `.vibe/plugins/repo-guards/lib/hook-io.mjs`
- `.vibe/plugins/repo-guards/render-home-hooks.cjs`

The engine files come on top. Their list is made by `backend/scripts/engine-files.mjs` from the code and is not kept by hand.

