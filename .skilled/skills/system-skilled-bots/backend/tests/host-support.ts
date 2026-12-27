// ───────────────────────────────────────────────────────────────────
// MODULE: Host Support for Tests
// ───────────────────────────────────────────────────────────────────
//
// What differs between a macOS and a Linux host for a test that installs a
// job: the property list tool, the folder of the job files and the record of
// a disabled label. A case that starts the real CLI writes its job file where
// that CLI looks on the system the suite runs on.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type CommandResult, defaultSeams } from '../lib/installer.js';

/**
 * Check or convert a job file in a temp folder. macOS runs the real `plutil`, which reads the file
 * as launchd does. A system without that program gets the reader the Linux seams answer with.
 *
 * @param args - The arguments `plutil` takes, with the file last.
 * @returns The exit status and the text of both streams.
 */
export function plutil(args: string[]): CommandResult {
  if (process.platform !== 'darwin') return defaultSeams('linux').plutil(args);
  const run = spawnSync('/usr/bin/plutil', args, { encoding: 'utf8' });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** The folder a CLI on this system keeps its job files in, for one account home. */
export function jobFolder(home: string): string {
  return process.platform === 'linux' ? join(home, '.config', 'skilled-bots', 'jobs') : join(home, 'Library', 'LaunchAgents');
}

/**
 * The labels an intercepted CLI disabled.
 *
 * @param calls - The scheduler calls the intercept logged. launchd is told each label.
 * @param home - The account home. systemd has no hold of its own, so there the label stands in a file.
 */
export function disabledLabels(calls: string[][], home: string): string[] {
  if (process.platform !== 'linux') return calls.filter((call) => call[0] === 'disable').map((call) => (call[1] as string).split('/').at(-1) as string);
  const holds = join(jobFolder(home), 'held-labels.json');
  return existsSync(holds) ? JSON.parse(readFileSync(holds, 'utf8')) as string[] : [];
}
