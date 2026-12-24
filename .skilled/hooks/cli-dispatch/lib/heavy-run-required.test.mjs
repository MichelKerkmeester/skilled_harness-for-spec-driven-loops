// ───────────────────────────────────────────────────────────────────
// MODULE: Heavy Run Required Rule Tests
// ───────────────────────────────────────────────────────────────────

// Dependency-free tests for the lock rule. Run: node --test <this file>
// Every command below is a literal string judged by the rule. None of them is ever run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateDispatch, evaluateHeavyRun } from './dispatch-rule-checks.mjs';
import { HEAVY_RUN_GUARD, HEAVY_RUN_RULE_ID, heavyRunMessage, heavyRunTarget } from './heavy-run-required.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SKILLS_ROOT = path.join(REPO_ROOT, '.skilled', 'skills');
const ENABLE = 'SYSTEM_HEAVY_RUN_GUARD_ENABLED';

const REFUSED = [
  'npm test', 'npm t', 'npm run test', 'npm run test:unit -- --coverage', 'npm --prefix pkg test', 'npm run build',
  'npm run --silent build', 'pnpm test', 'pnpm build', 'yarn test', 'yarn vitest run', 'pnpm exec vitest run',
  'npx vitest', 'npx vitest@3 run', 'vitest run --no-coverage', 'node_modules/.bin/vitest run', 'vitest run tests/',
  'node node_modules/vitest/vitest.mjs run', 'vitest run "tests/*.test.ts"',
  'vitest run a.test.ts b.test.ts c.test.ts d.test.ts e.test.ts f.test.ts',
  'cargo build --release', 'cargo +nightly test', 'cargo test -v', 'cargo clippy', 'swift build -c release',
  'swift test --filter Foo', 'xcrun swift build', 'xcodebuild -scheme App build',
  'cd pkg && npm test', 'npm test 2>&1 | tail -20', '(cd pkg; swift test)', 'CI=true npm test', 'nice -n 10 npm test',
  'timeout 600 npm test', 'bash -c "npm test"', "zsh -lc 'cd x && cargo test'", 'out=$(npm test)', 'eval "npm test"',
  'heavy-run status && npm test',
  'yarn workspace pkg test', 'yarn workspace pkg run build', 'yarn workspaces foreach -A run test', 'yarn workspaces run test',
  'pnpm recursive run test', 'pnpm -r test', 'node --test', 'node --test tests/', 'node --test "tests/*.test.mjs"',
  'node --import ./setup.mjs --test tests/', 'node --test --test-reporter spec',
];

const ALLOWED = [
  '.skilled/bin/heavy-run run -- npm test', 'cd pkg && ../.skilled/bin/heavy-run run npm run build',
  'heavy-run run -- bash -c "npm test && npm run build"',
  'npx vitest run src/a.test.ts', 'vitest run a.test.ts b.spec.tsx', 'npm test -- a.test.ts', 'vitest --version',
  'node --test a.test.mjs', 'node --test --test-name-pattern slot a.test.cjs', 'node --import tsx --test a.test.ts',
  'node script.mjs --test', 'yarn workspace pkg add left-pad', 'pnpm recursive install', 'npm install', 'npm ci', 'npm run lint', 'npm run typecheck', 'npm build', 'npx tsc --noEmit',
  'cargo check', 'cargo fmt', 'cargo test --help', 'swift --version', 'swift package resolve', 'swift build --help',
  'xcodebuild -version', 'xcodebuild -list', 'grep -rn "npm test" .', 'echo npm test', 'git commit -m "fix npm test"',
  "cat <<'EOT' > notes.md\nnpm test\nEOT", 'rg "swift build"', '',
];

/** Run a check with the switch set to one value, so the checkout's own flag file has no say. */
function withSwitch(value, check) {
  const before = process.env[ENABLE];
  process.env[ENABLE] = value;
  try {
    return check();
  } finally {
    if (before === undefined) delete process.env[ENABLE];
    else process.env[ENABLE] = before;
  }
}

test('refuses suites and builds that start outside the lock', () => {
  for (const command of REFUSED) assert.notEqual(heavyRunTarget(command), null, command);
});

test('passes the lock itself, targeted checks and commands that only name a suite', () => {
  for (const command of ALLOWED) assert.equal(heavyRunTarget(command), null, command);
});

test('is off until the switch is set, and then names the lock in its verdict', () => {
  assert.equal(withSwitch('0', () => evaluateHeavyRun('npm test')), null);
  const verdicts = withSwitch('1', () => evaluateDispatch('npm test', SKILLS_ROOT));
  assert.deepEqual(verdicts.map(({ skill, violations }) => [skill, violations[0].id, violations[0].severity]),
    [[HEAVY_RUN_GUARD, HEAVY_RUN_RULE_ID, 'block']]);
  assert.match(heavyRunMessage('npm test'), /bin\/heavy-run run -- <command>/);
});

test('the Claude preflight denies the call when the switch is on', () => {
  const adapter = path.join(REPO_ROOT, '.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs');
  const decide = (value) => spawnSync(process.execPath, [adapter], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: REPO_ROOT, SYSTEM_HOOKS_DISABLED: '0', [ENABLE]: value },
    encoding: 'utf8',
  }).stdout;
  assert.equal(JSON.parse(decide('1')).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(decide('0'), '');
});
