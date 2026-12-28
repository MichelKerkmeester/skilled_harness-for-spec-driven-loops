# Trial: the bots skill outside Skilled

Run on the Mac on 2026-12-28, on commit e95a6555a82. It feeds the plan for a public repository of the bots.

## What the backend takes from the engine

`node specs/system-skilled-bots/014-bots-server-hosting/scratch/engine-closure.mjs "$PWD/.skilled/skills/system-skilled-bots/backend"` follows the static imports.

- `backend/lib` needs 76 TypeScript files of `system-deep-loop/runtime/lib`, 28,926 lines. The factory needs the same 76.
- Most lines come through one import: `mode-append-gateway` pulls in the ledger schemas of deep research and deep review.
- Beside them it requires plain JavaScript files: `lifecycle-taxonomy.cjs`, `observability-events.cjs`, `trial-stats.cjs`, `cli-guards.cjs`, `fanout-run.cjs` and what that one requires. The script does not follow these.
- None of the 76 files needs `@spec-kit/shared`.
- `backend/lib` never imports `backend/factory`. `bots.cjs` loads `factory/setup.ts` only for `bots setup factory`.

## What a cut copy needs

The copy held `bots.cjs`, the bots skill without `backend/factory` and `scripts/factory.cjs`, `system-deep-loop/runtime` (lib, scripts, package files), `system-deep-loop/deep-loop/scripts` and `sk-code/shared/scripts/lib`. 2,200 files, 28 MB of git data. The installed packages were linked from Skilled and the AI tools were the stub executors.

| Try | Result |
|---|---|
| `bots help`, `setup --check`, `status`, `workflow check` | Work |
| A run in the shared checkout | Completed |
| A run with `isolation: worktree` | Refused, `worktree-shared-paths-unresolved: launcher unreadable (ENOENT)` |
| The same with `sk-git/scripts/worktree-naming.sh`, `.skilled/bin/worktree-session.sh` and a set `speckit.worktreeBase` | Completed |
| A bot with `skills: [sk-doc]` | Refused, `skill-unknown` |
| A bot with `spec_folder` and `spec_validate: true` | Completed, because the run changed nothing in the folder. A run that changes it was not tried, and `validate.sh` is not there |
| Type check without the factory tests and their two support files | No other error |
| Relative links in the documents | 26 of 1,479 point outside the copy |

## Not tried

- A real AI tool, `npm ci` from nothing, the build of the terminal app, the Docker image and the test suites in the copy.
- The type check uses the TypeScript of `system-spec-kit`. A copy needs its own.
- 72 of 218 test files name something outside the bots skill, by a plain text search that also counts the factory. 33 test files are the factory's.
