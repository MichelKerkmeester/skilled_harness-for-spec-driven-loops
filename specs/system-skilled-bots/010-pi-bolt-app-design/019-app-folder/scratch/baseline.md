# Baseline

- App suite before the split, on macOS and Linux: 2,004 passed, 0 failed, 2 ignored, from phase 018 on commit 9daf6b1c037.
- Engine suite before the split: to be read from the job Bots Runtime Tests of commit 262d5fe89c6.
- Callers of the old paths outside `specs/`: 21 files outside the skill and about 300 in it, found with `git grep -lE "system-skilled-bots/(runtime|scripts)|bots-tui"`.
- `git ls-files` counted 1,105 files under `runtime/`, 568 of them the app.
