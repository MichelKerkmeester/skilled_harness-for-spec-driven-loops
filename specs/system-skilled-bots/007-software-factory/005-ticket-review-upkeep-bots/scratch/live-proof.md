# Live proof of the ticket, review and upkeep bots

No live run was made yet. The operator's answer and the cap come here first, then one row per run.

## Suite numbers

| When | Type check | Runtime suite | Recipe check |
|------|------------|---------------|--------------|
| Start of the worktree at `8d2317fcf78`, before any factory code | exit 0 | 3,558 passed, 9 skipped, 1 failed under load that passed alone, so 3,559 | not counted |
| 2026-12-25, commit `27e5af18255` | exit 0 | 6,119 passed, 11 skipped, 0 failed | 14 `PASS`, 0 `FAIL` |

The difference is 2,560 more passed tests. It holds the work of every packet that landed since then, not of the factory alone. The 33 factory test files hold 1,812 of the passed tests, with none skipped. The recipe check prints 14 lines and not the 11 planned, because later phases added three recipes.
