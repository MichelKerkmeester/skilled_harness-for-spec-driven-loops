# Baseline

- App suite before the split, on macOS and Linux: 2,004 passed, 0 failed, 2 ignored, from phase 018 on commit 9daf6b1c037.
- Engine suite before the split, from GitHub run 52150038636 on commit 262d5fe89c6, three shards added up: 211 test files and 6,715 tests on each system. Linux: 6,669 passed, 46 skipped, 0 failed. macOS: 6,682 passed, 33 skipped, 0 failed.
- The commands: `npx vitest run` in the engine folder and `cargo test --locked` in the app folder.
- Callers of the old paths outside `specs/`: 21 files outside the skill and about 300 in it, found with `git grep -lE "system-skilled-bots/(runtime|scripts)|bots-tui"`.
- `git ls-files` counted 1,105 files under `runtime/`, 568 of them the app.
