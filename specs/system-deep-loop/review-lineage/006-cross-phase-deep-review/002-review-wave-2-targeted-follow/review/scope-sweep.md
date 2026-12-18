# Scope sweep

The review target is this run's own phase child, whose `spec.md` names about thirty phases built on `main` from 2026-12-17. The scope file was therefore built from git, not from term seeding.

| Source | Rule | Files |
|--------|------|-------|
| `git log --since=2026-12-17T00:00 --no-merges --name-only 58f3c34bde9` | Every file a non-merge commit touched, minus trigger-index rebuilds, last-active-child pointer rebases, the bots 005 metadata refresh, the mobbin manual toggle and the two repo-wide retired-CLI sweeps (`fae480c772f`, `0ac353fef2e`) | 1027 existing files |
| `git show --name-only e82298c5005 da21f3e7f38` | The retired-CLI record deletions and track-root edits that still exist | added |
| `specs/z_other/011-deprecated-cli-remnant-removal/**/*.md` | The packet that owns the retired-CLI removal | added |
| filter | Dropped images, `graph-metadata.json` and `description.json` | 918 kept, plus this run's `spec.md` |

The describing-doc sweep adds no further files: the in-scope commits already touched the READMEs, SKILL.md files, feature catalogs and playbooks that describe their changes, and those files are in the list above.
