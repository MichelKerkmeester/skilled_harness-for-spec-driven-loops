# Transcriber: files that name the old paths

Reported by the TRANSCRIBER session on 2026-12-31, read on branch repair at ed1f558fc. Not checked by this session. Rebuild the list with `git grep -lE "feature-catalog|benchmark/" -- . ':!specs'`.

- App catalog checks: `scripts/checks/check_catalog_anchors.py`, `check_notice_lines.py`, `check_playbook_scenarios.py`, their tests and `scripts/checks/README.md`. The anchors check reads 274 entries and 1290 file:line anchors with 0 violations. Compare that count before and after.
- App pages: `README.md`, `ROADMAP.md`, `app/README.md`, `app/maintenance/README.md`.
- App playbook: 275 files name a catalog path. The largest group to rewrite.
- `sk-code--skilled-transcriber`: two templates in `assets/templates/`, `references/docs-alignment.md`, `privacy.md`, `verification.md`, `swiftui/design-system-folder.md`.
- `sk-cli--skilled-transcriber`: README, SKILL, `leaf-aliases.json`, `leaf-manifest.config.json`, `leaf-manifest.json`, its playbook and four references. Some may mean the app catalog.
- `benchmark/`: README, SKILL and playbook files of sk-cli, sk-code and sk-setup, and the app playbook index.

Timing: branch from public main after the repair version is pushed. Message that session before the start and before the landing. The Barter copy follows from public main at its next sync, so it needs no commit of its own here.
