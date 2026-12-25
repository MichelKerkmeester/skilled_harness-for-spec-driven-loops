// ───────────────────────────────────────────────────────────────────
// MODULE: runtime/ Vitest Config
// ───────────────────────────────────────────────────────────────────
//
// The suite runs from this skill root (npm test) and collects only the
// *.vitest.ts files, the naming every Skilled runtime uses.
//
// The suite is three projects rather than one. A file that starts processes
// competes for cores, so those files run with fewer workers, and the files
// that start none run first. A file that asserts a wall-clock bound runs
// last and alone, because contention from the other projects can push a
// correct measurement past its bound. Wall-clock bounds run only in the stress
// run, `npm run test:stress`, which tests/stress-support.ts switches on.

import { configDefaults, defineConfig } from 'vitest/config';

/** The suite files that start no process, so they can run wide. */
export const LIGHT_FILES = [
  'tests/action-kind.vitest.ts',
  'tests/channel-setup.vitest.ts',
  'tests/cli-channel-setup.vitest.ts',
  'tests/conversation.vitest.ts',
  'tests/cron-translator.vitest.ts',
  'tests/definition.vitest.ts',
  'tests/dispatch.vitest.ts',
  'tests/label.vitest.ts',
  'tests/needs-you.vitest.ts',
  'tests/posture.vitest.ts',
  'tests/repo-config.vitest.ts',
  'tests/request-queue.vitest.ts',
  'tests/request-record.vitest.ts',
  'tests/routine-state.vitest.ts',
  'tests/routine.vitest.ts',
  'tests/secret-matcher.vitest.ts',
  'tests/setup-bootstrap.vitest.ts',
  'tests/setup-steps.vitest.ts',
  'tests/skills.vitest.ts',
  'tests/slot-lister.vitest.ts',
  'tests/switches.vitest.ts',
  'tests/suite-shape.vitest.ts',
];

/** The suite files that assert a wall-clock bound, so they run alone and last. */
export const TIMING_FILES = ['tests/spend-window-timing.vitest.ts'];

/**
 * How many workers the process-starting project may use. Four workers leave
 * the suite waiting and eight slow each other's process starts.
 */
const PROCESS_WORKERS = 6;

/**
 * Time limits for the process-starting project. Its tests run git, node and
 * shell children, so on a machine busy with other work a correct test can pass
 * the light project's limits. Every failure these limits replaced was a test
 * that passed when run alone; a wrong result still fails on its assertion.
 */
const PROCESS_TEST_TIMEOUT_MS = 120_000;
const PROCESS_HOOK_TIMEOUT_MS = 60_000;

/**
 * The variables every test worker gets. A Skilled tree in `/tmp` is refused as
 * writable by a bot, and `/tmp` is the temp folder of Linux alone, so there the
 * temp folders go to the other one every Linux has.
 */
const WORKER_ENV: Record<string, string> = process.platform === 'linux' ? { TMPDIR: '/var/tmp' } : {};

/** Holds the Vitest config for the runtime suite. */
export default defineConfig({
  test: {
    testTimeout: 30_000,
    environment: 'node',
    env: WORKER_ENV,
    projects: [
      {
        extends: true,
        test: {
          name: 'light',
          include: LIGHT_FILES,
          maxWorkers: 8,
          sequence: { groupOrder: 0 },
        },
      },
      {
        extends: true,
        test: {
          name: 'process',
          include: ['tests/**/*.vitest.ts'],
          exclude: [...configDefaults.exclude, ...LIGHT_FILES, ...TIMING_FILES],
          maxWorkers: PROCESS_WORKERS,
          testTimeout: PROCESS_TEST_TIMEOUT_MS,
          hookTimeout: PROCESS_HOOK_TIMEOUT_MS,
          sequence: { groupOrder: 1 },
        },
      },
      {
        extends: true,
        test: {
          name: 'timing',
          include: TIMING_FILES,
          maxWorkers: 1,
          sequence: { groupOrder: 2 },
        },
      },
    ],
  },
});
